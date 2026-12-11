// Renders the SVG icons to PNGs, and builds og.jpg from the hub itself.
import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ args: ['--mute-audio'] });
async function png(svg, size, out) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>html,body{margin:0;background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(fs.readFileSync(svg)).toString('base64')}" width="${size}" height="${size}">`);
  await p.screenshot({ path: out, omitBackground: true });
  await p.close();
}
await png('public/icons/icon.svg', 192, 'public/icons/icon-192.png');
await png('public/icons/icon.svg', 512, 'public/icons/icon-512.png');
await png('public/icons/maskable.svg', 512, 'public/icons/maskable-512.png');
await png('public/icons/maskable.svg', 180, 'public/icons/apple-touch-icon.png');
await b.close();
