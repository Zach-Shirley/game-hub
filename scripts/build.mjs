// Builds the whole arcade into dist/:
//   dist/              the hub (copied from public/)
//   dist/play/<id>/    each game, built from its own GitHub repo at the commit pinned in games.json
//   dist/<family>/     a picker page per family of variants (e.g. /chess/)
//
// Per game: fetch the pinned commit into a cache, apply patches/<id>/*.patch, install, build with
// base /play/<id>/, copy overlays/<id>/ on top (PWA manifest, service worker, icons), and inject the
// shared arcade script into its index.html.
//
// Usage: node scripts/build.mjs [id ...]     (no ids = everything)
// Env:   ARCADE_CONCURRENCY (default 3)
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
// Kept under node_modules so Vercel's build cache can restore it between deploys.
const CACHE = path.join(ROOT, 'node_modules', '.cache', 'arcade-src');
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'games.json'), 'utf8'));
const only = process.argv.slice(2);
const games = registry.games.filter(g => g.source && (!only.length || only.includes(g.id)));
const isWin = process.platform === 'win32';

const log = (id, msg) => console.log(`[${id}] ${msg}`);

// Runs git on one game's checkout only. GIT_DIR and GIT_WORK_TREE are pinned to that folder, so git
// can never walk up into an enclosing repository (such as this hub's own) if the cache is damaged.
function git(cwd, ...args) {
  return gitT(cwd, 0, ...args);
}
// Fetches pass stdio 'ignore': a killed git can leave its https helper holding piped output open.
function gitT(cwd, timeout, ...args) {
  const env = { ...process.env, GIT_DIR: path.join(cwd, '.git'), GIT_WORK_TREE: cwd, GIT_CEILING_DIRECTORIES: path.dirname(cwd) };
  const stdio = timeout ? 'ignore' : ['ignore', 'pipe', 'pipe'];
  return String(execFileSync('git', args, { cwd, env, timeout, stdio }) ?? '').trim();
}

// Fetches one commit, giving up after 90s and trying once more, so one stalled GitHub connection
// doesn't hang for git's own 300s timeout and fail the whole build.
const FETCH_MS = Number(process.env.ARCADE_FETCH_TIMEOUT) || 90000;
function fetchRef(g, dir, repo, ref) {
  try { gitT(dir, FETCH_MS, 'fetch', '-q', '--depth', '1', repo, ref); }
  catch (e) {
    log(g.id, `fetch failed (${e.message.split('\n')[0].trim()}), retrying once`);
    gitT(dir, FETCH_MS, 'fetch', '-q', '--depth', '1', repo, ref);
  }
}

function run(id, cwd, cmd, args, env = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, shell: isWin, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.on('close', code => code === 0 ? resolve(out) : reject(new Error(`[${id}] ${cmd} ${args.join(' ')} failed (${code}):\n${out.slice(-3000)}`)));
  });
}

function copyDir(src, dst, skip = new Set()) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, skip); else fs.copyFileSync(s, d);
  }
}

// Puts the pinned commit of a game's repo in dir. Fetches by URL, so no remote config is needed.
function syncSource(g, dir) {
  const repo = g.repo.endsWith('.git') ? g.repo : `${g.repo}.git`;
  const ref = g.source.ref;
  if (!fs.existsSync(path.join(dir, '.git', 'HEAD'))) {
    fs.rmSync(path.join(dir, '.git'), { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    git(dir, 'init', '-q');
  }
  // Build caches (Vercel's included) drop empty folders, and git rejects a .git without refs/:
  // put them back so the cached checkout is reused instead of fetched again.
  for (const d of ['refs/heads', 'refs/tags', 'objects/info', 'objects/pack']) fs.mkdirSync(path.join(dir, '.git', d), { recursive: true });
  // Same bytes on Windows and Linux, so patches apply everywhere.
  git(dir, 'config', 'core.autocrlf', 'false');
  let head = '';
  try { head = git(dir, 'rev-parse', 'HEAD'); } catch { /* nothing checked out yet */ }
  if (!head.startsWith(ref)) {
    log(g.id, `fetching ${ref.slice(0, 7)}`);
    fetchRef(g, dir, repo, ref);
    git(dir, 'checkout', '-q', '--force', 'FETCH_HEAD');
  } else {
    git(dir, 'checkout', '-q', '--force', 'HEAD');
  }
  git(dir, 'clean', '-qfdx', '-e', 'node_modules');
}

async function checkout(g) {
  const dir = path.join(CACHE, g.id);
  try {
    syncSource(g, dir);
  } catch (e) {
    // A cache restored by the build host can be missing parts of .git: start that game over.
    log(g.id, `cache unusable (${e.message.split('\n')[0].trim()}), re-fetching`);
    fs.rmSync(dir, { recursive: true, force: true });
    syncSource(g, dir);
  }
  const patchDir = path.join(ROOT, 'patches', g.id);
  if (fs.existsSync(patchDir)) {
    for (const p of fs.readdirSync(patchDir).filter(f => f.endsWith('.patch')).sort()) {
      log(g.id, `patch ${p}`);
      git(dir, 'apply', '--whitespace=nowarn', path.join(patchDir, p));
    }
  }
  return dir;
}

async function build(g) {
  const t0 = Date.now();
  const src = await checkout(g);
  const out = path.join(DIST, 'play', g.id);
  fs.rmSync(out, { recursive: true, force: true });
  const base = `/play/${g.id}/`;
  if (g.source.kind === 'vite') {
    const lockStamp = path.join(src, 'node_modules', '.arcade-lock');
    const lock = fs.readFileSync(path.join(src, 'package-lock.json'), 'utf8');
    const stamp = String(lock.length) + ':' + lock.slice(-200);
    if (!fs.existsSync(lockStamp) || fs.readFileSync(lockStamp, 'utf8') !== stamp) {
      log(g.id, 'npm ci');
      await run(g.id, src, 'npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' });
      fs.writeFileSync(lockStamp, stamp);
    }
    log(g.id, `vite build --base=${base}`);
    // Relative outDir: Windows shell spawning splits absolute paths that contain spaces.
    await run(g.id, src, 'npx', ['vite', 'build', `--base=${base}`, '--outDir', '.arcade-out', '--emptyOutDir'], { ...(g.source.env || {}) });
    copyDir(path.join(src, '.arcade-out'), out);
  } else if (g.source.kind === 'static') {
    copyDir(src, out, new Set(['.git', 'node_modules', 'tests', 'tools', 'docs', '.github', 'package.json', 'package-lock.json', 'README.md', '.gitignore', '.vercel', 'vercel.json']));
  } else {
    throw new Error(`[${g.id}] unknown source.kind ${g.source.kind}`);
  }
  const overlay = path.join(ROOT, 'overlays', g.id);
  if (fs.existsSync(overlay)) copyDir(overlay, out);
  injectArcade(g, out);
  if (g.pwa === 'arcade') writeGameWorker(g, out);
  log(g.id, `done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

function listFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? listFiles(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`]);
}

// Installable games without their own worker get templates/game-sw.js with every built file precached.
function writeGameWorker(g, out) {
  const files = listFiles(out).filter(f => f !== 'sw.js');
  const hash = crypto.createHash('sha1');
  for (const f of files.sort()) hash.update(f).update(fs.readFileSync(path.join(out, f)));
  const sw = fs.readFileSync(path.join(ROOT, 'templates', 'game-sw.js'), 'utf8')
    .replaceAll('__ID__', g.id)
    .replace('__HASH__', hash.digest('hex').slice(0, 10))
    .replace('__FILES__', JSON.stringify(['', ...files]));
  fs.writeFileSync(path.join(out, 'sw.js'), sw);
}

const ARCADE_JS = fs.readFileSync(path.join(ROOT, 'public', 'arcade', 'game.js'), 'utf8').replace(/^\/\/.*\r?\n/gm, '').trim();

// Every game page gets public/arcade/game.js inlined (the "← Arcade" pill; games.json "back" places it),
// plus a manifest link and service worker registration when overlays/<id>/ provides them.
function injectArcade(g, out) {
  const file = path.join(out, 'index.html');
  let html = fs.readFileSync(file, 'utf8');
  if (html.includes('data-arcade')) return;
  // Inlined rather than linked, so a game's own offline worker never has to fetch a file outside its scope.
  const back = g.back ? ` data-back='${JSON.stringify(g.back).replace(/'/g, '&#39;')}'` : '';
  let tags = `<script data-arcade="${g.id}"${back}>${ARCADE_JS}</script>`;
  if (g.pwa === 'arcade' && fs.existsSync(path.join(out, 'manifest.webmanifest'))) {
    html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '');
    tags += `<link rel="manifest" href="/play/${g.id}/manifest.webmanifest">`;
    tags += `<link rel="apple-touch-icon" href="/play/${g.id}/app-icons/apple-touch-icon.png">`;
    tags += `<script data-arcade-sw>if('serviceWorker' in navigator)navigator.serviceWorker.register('/play/${g.id}/sw.js',{scope:'/play/${g.id}/'});</script>`;
  }
  html = html.replace(/<\/head>/i, `${tags}</head>`);
  fs.writeFileSync(file, html);
}

// One picker page per family in games.json (e.g. dist/chess/index.html), from templates/family.html.
// The page itself is static; app.js fills in the variant cards from games.json.
function writeFamilyPages() {
  const tpl = fs.readFileSync(path.join(ROOT, 'templates', 'family.html'), 'utf8');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  for (const f of registry.families || []) {
    if (!/^\/[a-z0-9-]+\/$/.test(f.page)) throw new Error(`family ${f.id}: page must look like /name/, got ${f.page}`);
    const html = tpl.replaceAll('__ID__', esc(f.id)).replaceAll('__NAME__', esc(f.name))
      .replaceAll('__PITCH__', esc(f.pitch)).replaceAll('__THUMB__', esc(f.thumb || ''));
    fs.mkdirSync(path.join(DIST, f.page), { recursive: true });
    fs.writeFileSync(path.join(DIST, f.page, 'index.html'), html);
  }
}

async function main() {
  const t0 = Date.now();
  if (!only.length) fs.rmSync(DIST, { recursive: true, force: true });
  copyDir(path.join(ROOT, 'public'), DIST);
  writeFamilyPages();
  fs.mkdirSync(CACHE, { recursive: true });
  const queue = [...games];
  const n = Math.max(1, +process.env.ARCADE_CONCURRENCY || 3);
  const failures = [];
  await Promise.all(Array.from({ length: n }, async () => {
    while (queue.length) {
      const g = queue.shift();
      try { await build(g); } catch (e) { failures.push(g.id); console.error(e.message); }
    }
  }));
  console.log(`\nBuilt ${games.length - failures.length}/${games.length} games in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (failures.length) { console.error('FAILED:', failures.join(', ')); process.exit(1); }
}

main();
