# Foundry Arcade

**Every game I've built, in one place.** A game hub that launches each of my browser games from one page, and installs as an app you can pin to the taskbar.

**Live:** https://foundry-arcade.vercel.app

**Status:** live, Phase 1 done (hub + installable app). Phase 2 (download any game as one offline file) and a shared high-score backend are planned; see [docs/OFFLINE-PLAN.md](docs/OFFLINE-PLAN.md) and [docs/API.md](docs/API.md). "Foundry Arcade" is a working name.

![The hub: a featured-game banner, tag filters and a grid of game cards](docs/hub.jpg)

## What's on it

14 entries, each with a real screenshot, a one-line pitch, tags and a Play button that opens the game on its own site:

Firelight · Keystrokle · Chaos Pendulum · Order Up · Afterimage · Hearts · Pastra · Poker Simulator · Handicap Duel · Hex Balance · Knight Checkers · Remorse Chess · Cooldown Chess, plus Floorwise under Tools.

Each game is its own repo and its own deployment. The hub only links to them, so a game can change without touching the hub.

Features: a rotating featured banner, filters (daily, multiplayer, card, memory, horror, strategy, physics), search, a "Surprise me" random pick, a "Jump back in" row of recently played games (stored only in your browser), and an install button.

## Adding a game

Everything comes from one file, [`public/games.json`](public/games.json). Add one line:

```json
{ "id": "new-game", "name": "New Game", "section": "games", "url": "https://new-game.vercel.app", "repo": "https://github.com/Zach-Shirley/new-game", "pitch": "One sentence that sells it.", "tags": ["memory"], "accent": "#ff5a1f", "status": "live" }
```

Then add a 640×400 screenshot at `public/thumbs/new-game.webp`. `node scripts/shoot.mjs new-game` takes it from the live site (it writes `shots/new-game.png`; convert with `ffmpeg -i shots/new-game.png -vf scale=640:400 public/thumbs/new-game.webp`).

Fields: `section` is `games` or `tools`; `status` is `live` or `broken` (a broken game stays on the page with a "Down right now" label); `featured: true` puts it first in the banner; `installable: true` shows a "Works offline" badge.

## Install it as an app

In Chrome or Edge on Windows, open the site and click **Install app** in the top bar (or the install icon in the address bar). It opens in its own window and can be pinned to the taskbar. The hub page itself works offline once installed; the games still load from their own sites, except Firelight, which is installable on its own.

## Run locally

No build step. Plain HTML, CSS and JavaScript in `public/`.

```
npm install          # only needed for the screenshot and check scripts (Playwright)
node scripts/serve.mjs 5340
```

Open http://localhost:5340.

## Verification

- `node scripts/shoot.mjs` loads every game URL in headless Chromium, records the HTTP status and console errors, and saves a screenshot. On 2026-12-01 all 13 returned 200, rendered their title screens and logged no errors.
- `node scripts/check.mjs <url>` loads the hub at desktop (1440 px) and phone (390 px) width, counts the cards, checks for sideways scrolling and console errors, and saves screenshots.
- `node scripts/verify-live.mjs` runs against the live site: clicks every card's Play button and confirms the right game opens with its title and no page errors (13/13 on 2026-12-01), asks Chrome for installability errors (none), and reloads with the network off to confirm the service worker serves the hub (13 cards offline).
- Not tested: clicking Install by hand and pinning to the taskbar (Chrome's installability check passes, but the prompt itself can't be automated), Safari and iPhone install, Firefox, real phones and tablets, screen readers.

## Known limitations

- Games open in a new tab; they aren't embedded.
- Thumbnails are static screenshots and need retaking when a game's look changes.
- No accounts or online scores yet (see [docs/API.md](docs/API.md)).

## Story

Over Thanksgiving 2026 my younger sister and cousin ended up playing most of my games, and sending them a dozen different links got old. This puts them all behind one link and one icon. It's also the front door for the portfolio.

## AI assistance and my role

Built with Claude Code (an AI coding agent), which wrote the code, took the screenshots and checked every link. I chose what goes on it, the look (dark, crimson, rounded) and who it's for, and I review what ships.

## Attribution

Fonts: Unbounded and Inter from Google Fonts (SIL Open Font License). Thumbnails are screenshots of my own games.

## License

All rights reserved; source is public to read.
