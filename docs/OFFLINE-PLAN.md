# Offline play

Updated 2026-12-02. **App install comes first.** Zach found that downloaded `.html` files often can't be opened on school Chromebooks, so the single-file download plan (below) is now low priority.

## How it works now: install a game as an app

Every game is served from the arcade itself under `/play/<id>/`. A game marked `"pwa"` in `games.json` also has:

- its own web app manifest (`/play/<id>/manifest.webmanifest`): its own name, icon and window, with `start_url` `/play/<id>/?app` and `scope` `/play/<id>/`;
- its own service worker (`/play/<id>/sw.js`), scoped to `/play/<id>/`, which saves every file of the game on the first visit so it plays with no internet afterwards.

To install: open the game on the arcade in Chrome or Edge, then click the install icon in the address bar (or menu → "Install …"). It opens in its own window and can be pinned to the taskbar or shelf.

| Game | Installable | How |
| --- | --- | --- |
| Firelight | Yes | Its own manifest and worker from the Firelight repo (relative paths, so they scope to `/play/firelight/`). One hub patch keeps its worker from deleting other games' caches and skipping the right music path. |
| Keystrokle | Yes | `"pwa": "arcade"`: manifest and icons in `overlays/keystrokle/`, worker generated from `templates/game-sw.js` with every built file precached |
| Order Up | Yes | `"pwa": "arcade"` |
| Afterimage | Yes | `"pwa": "arcade"` |
| Chess, Diplomatic, Amnesia, Chess 960, King of the Hill, Three-Check, Atomic, Fog of War, Horde | Yes | Their own manifest and worker from the chess-starter template: relative paths, caches named by scope, storage keys prefixed by variant id. No patches. |
| Texas Hold'em, Joker Hold'em, Communist Poker, Split or Steal, Omaha, Crazy Pineapple, Bounty Hold'em, Short Deck | Yes | Their own manifest and worker from the poker-starter template (cache names carry the package name and base; storage keyed by variant id). No patches. |
| Spades, Lanternfall | Yes | Their own manifest and worker (scope-relative; caches prefixed by game). Online rooms need the network; bots work offline. No patches. |
| Smelt, Driftstack, Plummet, Lanternwick, Wyrmlet, Reefbreak, Kiteflight, Thin Ice, Cloudhopper, Tiertop | Yes | Their own manifest and a generated worker that precaches the build (caches prefixed by game id). No patches. |
| Batch 4 (2026-12-04): Dice Chess, Cutthroat and Mirror Spades, Solitaire, Checkers, Dominoes, Tic-Tac-Toe, Hangman and 16 arcade games | Yes | Their own manifest and worker, scoped to their path. One hub patch: Goose Clicker's (`honk-empire`) worker deleted every cache on the origin; `patches/honk-empire/` limits it to its own. |
| The arcade itself | Yes | `public/manifest.webmanifest` + `public/sw.js` (hub pages only; it ignores `/play/`) |

The other games run on the arcade but aren't installable yet. To make one installable: add `"pwa": "arcade"` to its entry, run `node scripts/build.mjs <id>` then `node scripts/game-apps.mjs` (makes the manifest and icons from its favicon), rebuild, and check with `node scripts/verify-live.mjs`. Good next candidates: Pastra, Poker Simulator, Hex Balance (bots work offline). Online modes still need the internet.

### Rules that keep games from clashing on one site

- Each worker is scoped to `/play/<id>/` and only touches caches whose names start with `<id>-`. The hub worker only touches `arcade-` caches and never handles `/play/`.
- Every game already uses its own localStorage prefix (`firelight-`, `keystrokle:`, `order-up:`, `afterimage.`, `hearts.`, `pastra.`, `poker.`, `hd.`, `hex-balance-`, `knight-checkers:`, `remorse-chess:`, `cooldown-chess:`, `floorwise:`). New games must do the same. The hub's own keys use `arcade:` (sessionStorage) and `recent` (localStorage).
- Saves on the arcade are separate from saves on a game's old `*.vercel.app` site (different origin).

## Low priority: single-file `.html` downloads

Kept for reference in case it's wanted later (it would work on Windows and Mac laptops, not reliably on Chromebooks). Each game would build one `.html` file with everything inlined (`vite-plugin-singlefile`, inlined fonts, sounds as base64, no service worker under `file://`). Estimated sizes from the current builds: Firelight ~2.7 MB without its 8.3 MB easter-egg track, Keystrokle ~50 KB, Order Up and Afterimage ~100 KB, Pastra ~120 KB, Poker ~500 KB, Hearts ~870 KB, chess games ~2 MB each, Floorwise ~3.5 MB. Firelight would need its sound loader switched from `fetch('sounds/…')` to an embedded table.
