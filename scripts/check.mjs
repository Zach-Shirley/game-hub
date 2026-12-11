// Screenshots the hub at desktop and phone width and reports errors. node scripts/check.mjs <url>
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:5340';
const b = await chromium.launch({ args: ['--mute-audio'] });
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const p = await b.newPage({ viewport: vp });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const cards = await p.$$eval('.card', cs => cs.length);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await p.screenshot({ path: `shots/hub-${name}.png`, fullPage: name === 'desktop' });
  console.log(name, { cards, overflow, errs });
}
await b.close();
