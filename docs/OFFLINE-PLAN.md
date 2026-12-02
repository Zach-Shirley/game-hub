# Phase 2: offline downloads (plan)

Status: planned, not built. Written 2026-12-01.

## Goal

Each static game gets a **Download for offline** button on its hub card. It downloads one self-contained `.html` file: all JavaScript, CSS, fonts, images and sounds inlined, so it runs from a double-click with no internet. Where a game is already an installable PWA (Firelight), the card also explains the install path.

These files are for playing offline: on a plane, in a car, on a laptop with no Wi-Fi. They are plain local copies of the games. Nothing here proxies traffic, mirrors the site on other domains or disguises what it is.

## How a single-file build works

1. Build the game as usual (`vite build`, or the plain files for Firelight).
2. Inline everything into `index.html`:
   - Vite games: `vite-plugin-singlefile` (inlines JS and CSS, turns assets into `data:` URIs). Run it as a separate build mode (`vite build --mode offline`) so the normal web build is unchanged.
   - Fonts from Google Fonts: download the `woff2` files at build time and inline them as `data:` URIs, otherwise text falls back offline.
3. Fix what breaks under `file://`:
   - **ES module imports and `fetch()` of local files fail from `file://`.** Everything must be inline (inline `<script type="module">` works). Any `fetch('sounds/x.ogg')` must read from an embedded base64 table instead, then `decodeAudioData`.
   - **Service workers don't run from `file://`.** The offline build must skip `navigator.serviceWorker.register`.
   - **`localStorage` works** (Chrome and Edge keep it per file), so saved progress and high scores still work, but they are separate from the web version's saves.
   - Web Workers and WASM need to be inlined as blob URLs if a game uses them.
4. Add a small "Offline copy · version X · made <date>" label in the corner so an old copy is easy to spot.
5. Smoke-test each file headless from `file://` (Playwright): it loads, has no console errors, and the first screen works with the network blocked.

## Where the files live

Each game's repo builds its own offline file in CI or on deploy (`npm run build:offline` → `dist-offline/<game>.html`) and serves it from its own Vercel site at `/offline/<game>.html`. The hub's `games.json` gets one field per game, `"offline": "https://<game>.vercel.app/offline/<game>.html"`, and the card shows the button when it is set. That keeps each game's file in sync with its own deploys and keeps repos separate.

The download link uses the `download` attribute so the browser saves it instead of opening it.

## Per-game plan and size estimates

Sizes are estimates from each repo's current production build; inlining base64 media adds about a third.

| Game | Offline file? | What works offline | Estimated size |
| --- | --- | --- | --- |
| **Firelight** (proof #1) | Yes, plus PWA install | Everything except future online leaderboards. `sound.js` fetches `sounds/manifest.json` and each sound file; that loader switches to an embedded table. | **~2.7 MB** with all sound effects (1.6 MB of sounds today). The 8.3 MB easter-egg track (`music/rip-and-tear.mp3`) would push it to ~14 MB, so the offline copy leaves it out or offers it as a separate "full" download. |
| **Keystrokle** (proof #2, simplest) | Yes | Daily puzzle and practice; no `fetch()` calls in the source, so the answer list is in the bundle. | **~50 KB** |
| Chaos Pendulum | Yes (good next candidate) | Sandbox, butterfly mode and Call It; static build with no `fetch()` calls. Check how the daily puzzle picks its date offline. | ~80 KB (64 KB build) |
| Order Up | Yes | Everything; music and sound are generated in code | ~100 KB |
| Afterimage | Yes | Everything; music and sound are generated in code | ~100 KB |
| Pastra | Yes | Bots | ~120 KB |
| Poker Simulator | Yes | Everything (single player) | ~500 KB |
| Hex Balance | Yes | Bot and hot-seat; online mode hidden | ~260 KB |
| Hearts | Yes, if bot mode runs without the server (online code is isolated in `src/net/useOnline.ts`, so it likely does; check with the network blocked) | Bots only; online rooms hidden | ~870 KB |
| Knight Checkers | Yes | Bot and pass & play; multiplayer hidden | ~1.8 MB |
| Remorse Chess | Yes | Bot and pass & play (README says both work offline) | ~2 MB |
| Cooldown Chess | Yes | Bot and same-screen | ~2 MB |
| Handicap Duel | Maybe | Needs two devices over the internet; only the one-keyboard practice mode would work. Ship only if that mode is fun alone. | ~220 KB |
| Floorwise (tool) | Yes | Everything; 3D textures make it the biggest | ~3.5 MB |

## Order of work

1. Firelight: offline build mode, embedded audio, no service worker under `file://`, `file://` smoke test. Report the real size.
2. Keystrokle: `vite-plugin-singlefile`, inline font, smoke test. Report the real size.
3. Add the `offline` field and button to the hub, plus a short "How to play offline" note (download, double-click; or install Firelight from its page).
4. Roll out to the rest one game at a time, checking that each multiplayer game's bot mode really works with the network blocked.

Each game's code lives in its own repo and project chat, so step 1 and step 2 change Firelight's and Keystrokle's repos. Coordinate with those chats before touching them.

## Roughly how long

Proofs: about 2 to 3 hours (Firelight's audio loader is most of it), medium confidence. Each remaining Vite game: about 20 to 40 minutes, more for the chess games if their engine runs in a Worker.
