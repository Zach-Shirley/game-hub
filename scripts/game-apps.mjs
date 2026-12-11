// Generates overlays/<id>/ (manifest + icons) for games marked "pwa": "arcade" in games.json.
// Icons come from each game's own favicon.svg (in the build cache, so run build.mjs first).
//   node scripts/game-apps.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const reg = JSON.parse(fs.readFileSync('public/games.json', 'utf8'));
const b = await chromium.launch({ args: ['--mute-audio'] });
for (const g of reg.games.filter(x => x.pwa === 'arcade')) {
  const src = path.join('node_modules/.cache/arcade-src', g.id);
  const svg = fs.readFileSync(path.join(src, 'public/favicon.svg'), 'utf8');
  const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  const theme = (html.match(/theme-color" content="([^"]+)"/) || [])[1] || '#0b0507';
  const bg = g.app?.background || theme;
  const out = path.join('overlays', g.id);
  fs.mkdirSync(path.join(out, 'app-icons'), { recursive: true });
  const data = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const shots = [
    ['icon-192.png', 192, 1, 'transparent'],
    ['icon-512.png', 512, 1, 'transparent'],
    ['maskable-512.png', 512, 0.72, bg],
    ['apple-touch-icon.png', 180, 0.86, bg],
  ];
  for (const [name, size, scale, fill] of shots) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    const s = Math.round(size * scale);
    await p.setContent(`<style>html,body{margin:0;background:${fill};display:grid;place-items:center;height:100%}</style><img src="${data}" width="${s}" height="${s}">`);
    await p.screenshot({ path: path.join(out, 'app-icons', name), omitBackground: fill === 'transparent' });
    await p.close();
  }
  const manifest = {
    id: `/play/${g.id}/`,
    name: g.name,
    short_name: g.app?.shortName || g.name,
    description: g.pitch,
    start_url: `/play/${g.id}/?app`,
    scope: `/play/${g.id}/`,
    display: 'standalone',
    background_color: bg,
    theme_color: theme,
    categories: ['games'],
    icons: [
      { src: 'app-icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'app-icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'app-icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(g.id, 'theme', theme);
}
await b.close();
