// Checks the "← Arcade" pill on every game: present, links to the hub, and what game UI sits underneath it.
//   node scripts/back-check.mjs [base] [id ...]   (base defaults to http://localhost:5340)
// Writes shots/back/<id>-<desk|phone>.png crops of the corner around the pill, expanded and shrunk.
import { chromium } from 'playwright';
import fs from 'node:fs';
const args = process.argv.slice(2);
const base = /^https?:/.test(args[0] || '') ? args.shift() : 'http://localhost:5340';
const reg = JSON.parse(fs.readFileSync('public/games.json', 'utf8'));
const ids = args.length ? args : reg.games.map(g => g.id);
const views = { desk: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };
const b = await chromium.launch({ args: ['--mute-audio'] });
let bad = 0;
for (const id of ids) {
  for (const [vn, opt] of Object.entries(views)) {
    const ctx = await b.newContext(opt);
    const p = await ctx.newPage();
    await p.goto(`${base}/play/${id}/`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(1200);
    const probe = async () => p.evaluate(() => {
      const host = document.getElementById('arcade-back');
      if (!host) return { missing: true };
      const a = host.shadowRoot.querySelector('a');
      const r = a.getBoundingClientRect();
      host.style.visibility = 'hidden';
      const hits = new Map();
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++) {
        const x = r.left + (r.width * i) / 6, y = r.top + (r.height * j) / 3;
        for (const el of document.elementsFromPoint(Math.min(x, innerWidth - 1), Math.min(y, innerHeight - 1))) {
          if (el === document.body || el === document.documentElement) continue;
          const er = el.getBoundingClientRect();
          if (er.width * er.height > innerWidth * innerHeight * 0.25) continue;   // backgrounds, full-screen canvases
          const interactive = el.matches('button,a,input,select,textarea,[role=button],[onclick],[tabindex]') || !!el.closest('button,a,[role=button]');
          const text = (el.innerText || '').trim().slice(0, 30);
          if (!interactive && !text && el.tagName !== 'IMG' && el.tagName !== 'svg') continue;
          const key = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
          hits.set(key, { interactive, text });
          break;
        }
      }
      host.style.visibility = '';
      return { href: a.getAttribute('href'), rect: [r.left, r.top, r.width, r.height].map(Math.round), hits: [...hits].map(([k, v]) => `${v.interactive ? 'BTN ' : ''}${k}${v.text ? ' "' + v.text.replace(/\s+/g, ' ') + '"' : ''}`) };
    });
    const big = await probe();
    await p.screenshot({ path: `shots/back/${id}-${vn}.png`, clip: { x: 0, y: 0, width: vn === 'desk' ? 420 : 390, height: 140 } });
    await p.waitForTimeout(3000);
    const small = await probe();
    console.log(`${id.padEnd(22)} ${vn.padEnd(5)} ${big.missing ? 'MISSING' : `href ${big.href} rect ${big.rect} | under: ${big.hits.join(', ') || '-'} | shrunk ${small.rect}: ${small.hits?.join(', ') || '-'}`}`);
    if (big.missing) bad++;
    await ctx.close();
  }
}
await b.close();
if (bad) { console.error(`${bad} pages without the pill`); process.exit(1); }
