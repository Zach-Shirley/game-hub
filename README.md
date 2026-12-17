# Foundry Arcade

**Every game I've built, playable in one place.** One site that hosts all my browser games under one address, and installs as an app you can pin to the taskbar. Several games also install as their own apps and play offline.

**Live:** https://foundry-arcade.vercel.app

**Status:** live. All 110 games are built into this site and play at `/play/<game>/`. 103 of them install as their own apps and work offline (every game except Hearts, Pastra, Poker Simulator, Hex Balance and the Knight/Remorse/Cooldown chess games). Planned: a custom domain and a shared high-score backend ([docs/API.md](docs/API.md)). "Foundry Arcade" is a working name.

![The hub: the Featured banner, a category jump bar and category sections of game cards](docs/hub.jpg)

## What's on it

110 games, listed in `public/games.json`. The page opens with **Featured**: the games Zach develops in depth (`"featured": true`; Firelight for now). Below it, every other game sits in a category section, in the order of the `categories` list: Chess & Poker Variants (two family tiles), Card & Board, Classics, .io Arenas, Puzzle, Arcade & Action, Idle & Sim. A jump bar links to each section and search filters across all of them. Cards use plain genre names with each game's own title as a small subtitle. Every game page has a small "← Arcade" pill back to the hub. Handicap Duel and Floorwise were taken off the hub on 2026-12-04 (not arcade games); their repos are unchanged.

A family of variants shows as one tile that opens a picker page (`/poker/`, `/chess/`) with a card per variant. How families work, and the plan for Poker Variants, is in [docs/FAMILIES.md](docs/FAMILIES.md).

Each card has a real screenshot, a one-line pitch, tags and a Play button that opens the game on this site. Features: the Featured banner, category sections with a jump bar, search, "Surprise me", a "Jump back in" row (stored only in your browser), and an install button. Every game page shows a small "← Arcade" pill to get back.

## How games get onto the site

Each game keeps its own GitHub repo. The arcade builds them from source on every deploy:

1. [`public/games.json`](public/games.json) lists each game with its repo and a pinned commit (`source.ref`).
2. `node scripts/build.mjs` fetches each repo at that commit (cached under `node_modules/.cache/arcade-src`, which Vercel's build cache keeps), applies any patches in `patches/<id>/`, runs `npm ci` and `vite build --base=/play/<id>/` (Firelight has no build and is copied as-is), copies `overlays/<id>/` on top, and puts the result in `dist/play/<id>/`. The hub itself is copied from `public/` to `dist/`.
3. Vercel runs that same script on every push (`vercel.json`), so the live site is always built from the pinned sources.

To ship a game update: `node scripts/pins.mjs` lists pinned vs latest commits; `node scripts/pins.mjs --update [id …]` moves the pins; commit and push.

**Patches** (`patches/`) are small fixes so a game works under a sub-path, applied at build time without touching the game's repo:

| Game | Patch |
| --- | --- |
| Knight Checkers, Remorse Chess, Cooldown Chess | Their page routes (`/local`, `/bot`, `/multiplayer`) assumed the site root; now relative to `/play/<id>/`. Manifest paths made relative. |
| Firelight | Its service worker only deletes its own caches (it used to clear every cache on the site) and recognises the music path under a sub-path. |
| Keystrokle | Share text links to `/play/keystrokle/`, not the bare domain. |

They're harmless at a site root too, so they can be moved into the game repos whenever those projects want. Games built since the hub launched (the chess and poker starters and their variants, Spades, Lanternfall and the arcade games) need no patches: they take `--base` and ship their own scoped offline workers. The one exception is Goose Clicker (`honk-empire`), whose worker cleared every cache on the site.

**Overlays** (`overlays/<id>/`) add files to a built game: the app manifest and icons for installable games, made by `node scripts/game-apps.mjs` from each game's own favicon.

## Adding a game

1. Add an entry to `public/games.json`:

```json
{ "id": "new-game", "name": "New Game", "section": "games", "play": "/play/new-game/", "url": "https://new-game.vercel.app", "repo": "https://github.com/Zach-Shirley/new-game", "pitch": "One sentence that sells it.", "tags": ["memory"], "accent": "#ff5a1f", "status": "live", "source": { "kind": "vite", "ref": "<commit sha>" } }
```

2. Add a 640×400 screenshot at `public/thumbs/new-game.webp` (`node scripts/shoot.mjs new-game` takes one from `url`; convert with `ffmpeg -i shots/new-game.png -vf scale=640:400 public/thumbs/new-game.webp`).
3. `node scripts/build.mjs new-game`, serve, and run `node scripts/verify-live.mjs http://localhost:5340`. Fix anything that assumes the site root with a patch.

Fields: `category` is one of the `categories` ids and picks the section the card sits in; `featured: true` moves a game into the Featured banner at the top instead (one line to add a game there); `section` is `games` or `tools`; `family` and `twist` put a game under a family tile (see [docs/FAMILIES.md](docs/FAMILIES.md)); `status` is `live` or `broken` (shown with a "Down right now" label); `installable: true` shows a "Works offline" badge; `pwa` is `own` (the game ships its own manifest and worker) or `arcade` (the build adds them); `source.kind` is `vite` or `static`; `source.env` passes build-time variables. `url` is the game's original site, used only for screenshots.

`name` is a plain genre name that says what the game is ("Snake", "Brick Breaker", "Hex Settlers"); `aka` keeps the game's own title as a small subtitle on the card. Don't use near-copies of trademarked titles. `back` places the "← Arcade" pill that the build adds to every game page (`{"pos": "tl|tr|bl|br|tc", "x": 0, "y": 50}`; offsets in px from that edge, default top-left). Check a new game with `node scripts/back-check.mjs http://localhost:5340 new-game`, which reports what sits under the pill on desktop and phone.

## Install as an app

In Chrome or Edge, open the arcade and click **Install app** in the top bar. For a game app, open that game on the arcade and use the install icon in the address bar. Details, and how the games avoid clashing on one site, are in [docs/OFFLINE-PLAN.md](docs/OFFLINE-PLAN.md).

## Online play

Bot, solo, hot-seat and same-screen modes need no server. Online modes still connect to outside services:

- Spades and Lanternfall rooms use their own Render servers (`spades-server-qm2i`, `lanternfall-server-rncg`), which already list `https://foundry-arcade.vercel.app` in `CLIENT_ORIGINS`, so both the WebSocket and the fallback connection work from the arcade.
- Hearts, Knight Checkers, Remorse Chess and Cooldown Chess rooms use each game's own Render server (`*.onrender.com`; the free tier sleeps, so the first connection can take up to a minute). Rooms work from the arcade (tested 2026-12-02) because these games connect over WebSocket first, which the servers' allowed-origin list (`CLIENT_ORIGINS`) doesn't restrict. Their fallback connection (HTTP long-polling, used when a network blocks WebSockets) would be refused, because the list doesn't include the arcade yet. Adding `https://foundry-arcade.vercel.app` to `CLIENT_ORIGINS` closes that gap.
- Hex Balance online uses the public PeerJS broker, which accepts any site.

## Run locally

```
npm install                    # Playwright, for the screenshot and check scripts
node scripts/build.mjs         # builds every game into dist/ (first run takes a few minutes)
node scripts/serve.mjs 5340    # serves dist/, with the same fallbacks as vercel.json
```

## Verification

- `node scripts/verify-live.mjs [url]` checks a local or live build: every card points at this site's `/play/<id>/`; family tiles open a picker that lists exactly their members, and every game has a card somewhere; every game loads from its card with a title, visible text, no page errors and no failed requests; the chess games' in-game routes stay under their path and a deep link reloads; the hub and every game marked `installable` report no installability errors, register a worker scoped to their path, and reload with the network off.
- `node scripts/check.mjs [url]` loads the hub at desktop (1440 px) and phone (390 px) width and checks for sideways scrolling and errors.
- Not tested: clicking Install and pinning by hand (automation can't click the browser's install prompt), Safari and iPhone, Firefox, real phones and Chromebooks, screen readers.

## Known limitations

- On networks that block WebSockets, online rooms for the four Render games fail until the server change above is made.
- Saves on the arcade are separate from saves on each game's old site (different address).
- Thumbnails are static screenshots and need retaking when a game's look changes.

## Story

Over Thanksgiving 2026 my younger sister and cousin ended up playing most of my games, and sending them a dozen links got old. This puts every game behind one address and one icon. It's also the front door for the portfolio.

## AI assistance and my role

Built with Claude Code (an AI coding agent), which wrote the hub, the build pipeline and the patches, took the screenshots and tested every game. I chose what goes on it, the look (dark, crimson, rounded), who it's for and how it should work, and I review what ships.

## Attribution

Fonts: Unbounded and Inter from Google Fonts (SIL Open Font License). Each game's own assets and credits are in its repo.

## License

All rights reserved; source is public to read. The same applies to the game code this site builds from my other repos.
