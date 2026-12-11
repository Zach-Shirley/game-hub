import { chromium } from 'playwright';
import fs from 'node:fs';
const games = JSON.parse(fs.readFileSync('public/games.json','utf8')).games;
const only = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--mute-audio'] });
const report = [];
for (const g of games) {
  if (only.length && !only.includes(g.id)) continue;
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0,160)));
  page.on('console', m => { if (m.type()==='error') errors.push(m.text().slice(0,160)); });
  let status = 0;
  try {
    const r = await page.goto(g.url, { waitUntil: 'networkidle', timeout: 45000 });
    status = r.status();
  } catch (e) { errors.push('goto: '+e.message.slice(0,100)); }
  await page.waitForTimeout(3500);
  const text = (await page.evaluate(() => document.body.innerText || '')).trim();
  const title = await page.title();
  await page.screenshot({ path: `shots/${g.id}.png` });
  report.push({ id: g.id, status, title, textLen: text.length, sample: text.slice(0,80).replace(/\s+/g,' '), errors });
  await page.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 1));
