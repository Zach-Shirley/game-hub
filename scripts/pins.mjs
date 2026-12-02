// Shows or updates the commit each game is built from.
//   node scripts/pins.mjs            list pinned vs latest main
//   node scripts/pins.mjs --update   pin every game to the latest commit on its default branch
//   node scripts/pins.mjs --update firelight hearts   only those games
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const file = 'public/games.json';
const reg = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const update = args.includes('--update');
const ids = args.filter(a => !a.startsWith('--'));
let changed = 0;
for (const g of reg.games) {
  if (!g.source) continue;
  const latest = execFileSync('git', ['ls-remote', g.repo, 'HEAD']).toString().split('\t')[0];
  const cur = g.source.ref;
  const behind = !latest.startsWith(cur);
  console.log(`${g.id.padEnd(16)} pinned ${cur.slice(0, 7)}  latest ${latest.slice(0, 7)}${behind ? '  <- newer available' : ''}`);
  if (update && behind && (!ids.length || ids.includes(g.id))) { g.source.ref = latest; changed++; }
}
if (update) {
  fs.writeFileSync(file, JSON.stringify(reg, null, 2) + '\n');
  console.log(`\n${changed} pin(s) updated. Commit and push to deploy.`);
}
