// Family tile image: the members' real screenshots fanned out like a hand of cards.
//   node scripts/family-thumb.mjs <family-id>      → public/thumbs/<family-id>.webp (via shots/<family-id>.png)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const reg = JSON.parse(fs.readFileSync('public/games.json', 'utf8'));
const fam = reg.families.find(f => f.id === process.argv[2]);
if (!fam) { console.error('usage: node scripts/family-thumb.mjs <family-id>'); process.exit(1); }
// Fans at most 5 cards so each stays readable: the family's optional `fan` list, else its first 5 members.
const shown = (fam.fan || fam.members).slice(0, 5);
const n = shown.length;
const img = id => 'data:image/webp;base64,' + fs.readFileSync(`public/thumbs/${id}.webp`).toString('base64');
const cards = shown.map((id, i) => {
  const t = n === 1 ? 0 : i / (n - 1) - 0.5;          // -0.5 … 0.5
  return `<img src="${img(id)}" style="transform: translate(${t * 300}px, ${Math.abs(t) * 46}px) rotate(${t * 22}deg); z-index:${i}">`;
}).join('');
const html = `<html><body style="margin:0;width:640px;height:400px;overflow:hidden;background:radial-gradient(420px 260px at 50% 40%, ${fam.accent}44, #0b0507 75%);display:grid;place-items:center">
<style>img{position:absolute;left:50%;top:50%;width:280px;height:175px;margin:-100px 0 0 -140px;border-radius:14px;object-fit:cover;box-shadow:0 18px 40px -8px #000c;border:1px solid #ffffff22;transform-origin:50% 120%}</style>${cards}</body></html>`;
const b = await chromium.launch({ args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
await p.setContent(html);
const png = path.join('shots', `${fam.id}.png`);
await p.screenshot({ path: png });
await b.close();
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, `public/thumbs/${fam.id}.webp`]);
console.log('wrote', `public/thumbs/${fam.id}.webp`);
