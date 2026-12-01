// Clicks every Play button on the hub, confirms each game opens, checks PWA installability and offline load.
import { chromium } from 'playwright';
const url = process.argv[2] || 'https://foundry-arcade.vercel.app';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
const cdp = await ctx.newCDPSession(page);
const inst = await cdp.send('Page.getInstallabilityErrors');
const manifest = await cdp.send('Page.getAppManifest');
console.log('installability errors:', JSON.stringify(inst.installabilityErrors), 'manifest errors:', manifest.errors.length);
const ids = await page.$$eval('.card', cs => cs.map(c => c.dataset.id));
for (const id of ids) {
  const [popup] = await Promise.all([
    ctx.waitForEvent('page'),
    page.click(`.card[data-id="${id}"] .play`),
  ]);
  const errs = [];
  popup.on('pageerror', e => errs.push(e.message));
  await popup.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});
  await popup.waitForTimeout(1500);
  const title = await popup.title();
  const len = (await popup.evaluate(() => document.body.innerText.trim().length));
  console.log(id.padEnd(16), popup.url().padEnd(46), JSON.stringify(title), 'text', len, errs.length ? errs : 'ok');
  await popup.close();
}
const recent = await page.$$eval('#recent a', as => as.length);
console.log('recent row entries after clicks:', recent);
// offline: SW should serve the shell
await page.reload({ waitUntil: 'networkidle' });
const sw = await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
await ctx.setOffline(true);
await page.reload({ waitUntil: 'load' }).catch(e => console.log('offline reload error', e.message));
await page.waitForTimeout(1000);
console.log('sw active:', sw, '| offline cards:', await page.$$eval('.card', cs => cs.length));
await b.close();
