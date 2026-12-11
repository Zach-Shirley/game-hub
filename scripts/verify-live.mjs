// End-to-end check of the arcade, local or live:  node scripts/verify-live.mjs [url]
// 1. Every card on the hub points at this site's /play/<id>/ (no other domains); family tiles open their
//    picker page, which lists exactly the family's members, and every game in games.json has a card somewhere.
// 2. Every game page loads from the card: title, visible text, no page errors, no failed same-origin requests.
// 3. Chess games: in-app navigation stays under /play/<id>/, and a deep link reloads correctly.
// 4. Every game marked installable in games.json, and the hub: Chrome reports no installability errors, and they reload with the network off.
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = (process.argv[2] || 'https://foundry-arcade.vercel.app').replace(/\/$/, '');
const origin = new URL(base).origin;
const reg = await (await fetch(base + '/games.json')).json();
fs.mkdirSync('shots/verify', { recursive: true });
const b = await chromium.launch({ args: ['--mute-audio'] });
let problems = 0;
const bad = (...m) => { problems++; console.log('  ✗', ...m); };

async function freshContext() { return b.newContext({ viewport: { width: 1440, height: 900 } }); }

// 1 + 2
{
  const ctx = await freshContext();
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const read = () => page.$$eval('.card', cs => cs.map(c => ({ id: c.dataset.id, family: c.classList.contains('family'), href: c.querySelector('.play').href })));
  const hubCards = await read();
  // Featured games sit in the banner at the top rather than in a section: check its Play link too.
  const heroIds = new Set();
  for (const g of reg.games.filter(x => x.featured)) {
    const h = await page.$eval('#hero .big-play', a => a.getAttribute('href')).catch(() => null);
    if (h === g.play) heroIds.add(g.id); else bad(g.id, 'featured game is not in the banner (banner links to', h, ')');
  }
  console.log(`hub: ${hubCards.length} cards (${hubCards.filter(c => c.family).length} family tiles)`);
  // Every game card to click, with the page it sits on: the hub, or a family's picker page.
  const targets = [];
  for (const c of hubCards) {
    if (!c.family) { targets.push({ ...c, from: base + '/' }); continue; }
    const fam = reg.families.find(f => f.id === c.id);
    const u = new URL(c.href);
    if (u.origin !== origin || u.pathname !== fam?.page) { bad(c.id, 'family tile points at', c.href); continue; }
    const errs = []; const onErr = e => errs.push(e.message.slice(0, 140));
    page.on('pageerror', onErr);
    await page.click(`.card[data-id="${c.id}"] .play`);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForSelector('#games .card', { timeout: 10000 }).catch(() => {});
    page.off('pageerror', onErr);
    const members = await read();
    await page.screenshot({ path: `shots/verify/family-${c.id}.png`, fullPage: true });
    console.log(`${c.id.padEnd(16)} ${u.pathname.padEnd(26)} picker with ${members.length} variants: ${members.map(m => m.id).join(', ')}`);
    if (JSON.stringify(members.map(m => m.id)) !== JSON.stringify(fam.members)) bad(c.id, 'picker shows', members.map(m => m.id), 'expected', fam.members);
    if (errs.length) bad(c.id, 'picker page errors:', errs);
    for (const m of members) targets.push({ ...m, from: c.href });
    await page.goto(base + '/', { waitUntil: 'networkidle' });
  }
  const listed = new Set([...targets.map(t => t.id), ...heroIds]);
  for (const g of reg.games) if (!listed.has(g.id)) bad(g.id, 'no card for this game on the hub or a picker');
  for (const c of targets) {
    if (page.url() !== c.from) { await page.goto(c.from, { waitUntil: 'networkidle' }); await page.waitForSelector('#games .card').catch(() => {}); }
    if (new URL(c.href).origin !== origin || !new URL(c.href).pathname.startsWith(`/play/${c.id}/`)) bad(c.id, 'card points off-site:', c.href);
    const errs = [], failed = [];
    const onErr = e => errs.push(e.message.slice(0, 140));
    const onResp = r => { if (r.url().startsWith(origin) && r.status() >= 400) failed.push(`${r.status()} ${new URL(r.url()).pathname}`); };
    page.on('pageerror', onErr); page.on('response', onResp);
    await page.click(`.card[data-id="${c.id}"] .play`);
    await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const title = await page.title();
    const text = (await page.evaluate(() => document.body.innerText.trim().length));
    const where = new URL(page.url()).pathname;
    await page.screenshot({ path: `shots/verify/${c.id}.png` });
    console.log(`${c.id.padEnd(16)} ${where.padEnd(26)} "${title}" text ${text}`);
    if (!where.startsWith(`/play/${c.id}/`)) bad(c.id, 'ended up at', page.url());
    if (text < 50) bad(c.id, 'almost no visible text');
    if (errs.length) bad(c.id, 'page errors:', errs);
    if (failed.length) bad(c.id, 'failed requests:', failed);
    page.off('pageerror', onErr); page.off('response', onResp);
  }
  await ctx.close();
}

// 3
for (const id of ['knight-checkers', 'remorse-chess', 'cooldown-chess', 'chess', 'diplomatic-chess', 'amnesia-chess', 'chess-960', 'king-of-the-hill-chess', 'three-check-chess', 'atomic-chess', 'fog-of-war-chess', 'horde-chess', 'dice-chess']) {
  const ctx = await freshContext();
  const page = await ctx.newPage();
  await page.goto(`${base}/play/${id}/`, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /pass & play|same screen/i }).first();
  await btn.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /start game/i }).first().click({ timeout: 3000 }).catch(() => {}); // setup sheet (not every game has one)
  await page.waitForTimeout(800);
  const after = new URL(page.url()).pathname;
  await page.reload({ waitUntil: 'networkidle' });
  const reloaded = (await page.evaluate(() => document.body.innerText.trim().length));
  console.log(`${id.padEnd(16)} local game route ${after}, reload text ${reloaded}`);
  if (after !== `/play/${id}/local`) bad(id, 'local-game route is', after);
  if (reloaded < 50) bad(id, 'deep link reload shows nothing');
  await ctx.close();
}

// 4
for (const id of reg.games.filter(g => g.installable).map(g => g.id).concat('').sort()) {
  const ctx = await freshContext();
  const page = await ctx.newPage();
  const url = id ? `${base}/play/${id}/` : `${base}/`;
  await page.goto(url, { waitUntil: 'networkidle' });
  const cdp = await ctx.newCDPSession(page);
  const inst = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors;
  const man = await cdp.send('Page.getAppManifest');
  // Some games only register their worker off localhost (honk-empire), so don't wait forever.
  const ready = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 15000))]));
  if (!ready) { bad(id || 'hub', 'no service worker registered within 15 s'); await ctx.close(); continue; }
  await page.waitForTimeout(id === 'firelight' ? 6000 : 2500); // let precaching finish
  await page.reload({ waitUntil: 'networkidle' }); // page now controlled by its worker
  await ctx.setOffline(true);
  const errs = [];
  page.on('pageerror', e => errs.push(e.message.slice(0, 140)));
  let offlineText = 0;
  try {
    await page.reload({ waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(1500);
    offlineText = await page.evaluate(() => document.body.innerText.trim().length);
  } catch (e) { errs.push('offline reload: ' + e.message.slice(0, 100)); }
  await page.screenshot({ path: `shots/verify/offline-${id || 'hub'}.png` });
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.scope);
  console.log(`${(id || 'hub').padEnd(16)} manifest ${man.url ? new URL(man.url).pathname : 'none'} | install errors ${JSON.stringify(inst)} | sw scope ${scope} | offline text ${offlineText}`);
  if (inst.length) bad(id || 'hub', 'not installable');
  if (offlineText < 50) bad(id || 'hub', 'blank offline');
  if (errs.length) bad(id || 'hub', 'offline errors:', errs);
  await ctx.close();
}

await b.close();
console.log(problems ? `\n${problems} problem(s)` : '\nall checks passed');
process.exit(problems ? 1 : 0);
