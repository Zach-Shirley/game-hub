// End-to-end check of the arcade, local or live:  node scripts/verify-live.mjs [url]
// 1. Every card on the hub points at this site's /play/<id>/ (no other domains).
// 2. Every game page loads from the card: title, visible text, no page errors, no failed same-origin requests.
// 3. Chess games: in-app navigation stays under /play/<id>/, and a deep link reloads correctly.
// 4. Installable games and the hub: Chrome reports no installability errors, and they reload with the network off.
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = (process.argv[2] || 'https://foundry-arcade.vercel.app').replace(/\/$/, '');
const origin = new URL(base).origin;
fs.mkdirSync('shots/verify', { recursive: true });
const b = await chromium.launch();
let problems = 0;
const bad = (...m) => { problems++; console.log('  ✗', ...m); };

async function freshContext() { return b.newContext({ viewport: { width: 1440, height: 900 } }); }

// 1 + 2
{
  const ctx = await freshContext();
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const cards = await page.$$eval('.card', cs => cs.map(c => ({ id: c.dataset.id, href: c.querySelector('.play').href, target: c.querySelector('.play').target })));
  console.log(`hub: ${cards.length} cards`);
  for (const c of cards) {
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
    await page.goto(base + '/', { waitUntil: 'networkidle' });
  }
  await ctx.close();
}

// 3
for (const id of ['knight-checkers', 'remorse-chess', 'cooldown-chess']) {
  const ctx = await freshContext();
  const page = await ctx.newPage();
  await page.goto(`${base}/play/${id}/`, { waitUntil: 'networkidle' });
  const btn = page.getByRole('button', { name: /pass & play|same screen/i }).first();
  await btn.click().catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /start game/i }).first().click().catch(() => {}); // setup sheet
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
for (const id of ['', 'firelight', 'keystrokle', 'order-up', 'afterimage']) {
  const ctx = await freshContext();
  const page = await ctx.newPage();
  const url = id ? `${base}/play/${id}/` : `${base}/`;
  await page.goto(url, { waitUntil: 'networkidle' });
  const cdp = await ctx.newCDPSession(page);
  const inst = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors;
  const man = await cdp.send('Page.getAppManifest');
  await page.evaluate(() => navigator.serviceWorker.ready);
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
