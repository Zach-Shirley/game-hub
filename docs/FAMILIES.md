# Game families (variant tiles)

Some games come in families: one starter repo and several variants, each its own repo and its own site. The hub shows a family as **one tile** that opens a **picker page** with a card per variant. Every variant still plays at its own `/play/<id>/` like any other game.

Live now: **Chess Variants** at `/chess/` (Chess, Diplomatic Chess, Amnesia Chess, Remorse Chess, Cooldown Chess). Knight Checkers stays a separate card.

## How it works

- `public/games.json` has a `families` list. Each family has `id`, `name`, `section`, `page` (the picker's path, such as `/chess/`), `pitch`, `tags`, `accent`, `thumb` and `members` (game ids, in picker order).
- Each member is a normal game entry with two extra fields: `family` (the family id) and `twist` (the one line shown on the picker card).
- The hub grid hides family members and shows the family tile where the first member would have been. Search finds the tile when any variant matches (try "amnesia"). The tag filter uses the family's own `tags`.
- `scripts/build.mjs` writes `dist/<page>/index.html` for each family from `templates/family.html`. `public/app.js` sees `data-family` on that page and renders the variant cards from `games.json`, so the picker needs no per-family code.
- "Jump back in" and "Surprise me" work on single games, so they can land straight on a variant.
- The family tile image is the members' real screenshots fanned out: `node scripts/family-thumb.mjs <family-id>` (run it after the members' own thumbnails exist).
- `scripts/verify-live.mjs` opens every family tile, checks the picker lists exactly `members`, then clicks every variant. It also fails if any game in `games.json` has no card on the hub or a picker.

## Adding a variant to an existing family

1. Add the game entry as usual (README, "Adding a game"), plus `"family": "<family-id>"` and `"twist": "…"`.
2. Add its id to the family's `members`.
3. Take its thumbnail, then rerun `node scripts/family-thumb.mjs <family-id>`.
4. If it has in-app routes (`/local`, `/bot`), add a rewrite in `vercel.json` like the chess ones.
5. Build, serve and run `node scripts/verify-live.mjs http://localhost:5340`.

Repos copied from `chess-starter` or `poker-starter` need no patches: they take `--base`, use relative manifests, name their caches by scope and prefix their storage keys with the variant id. Rename the variant id when copying a starter, or two variants share saves.

## Plan: Poker Variants (batch 2)

Same pattern, no new code:

| Field | Value |
| --- | --- |
| family id | `poker-variants` |
| page | `/poker-variants/` (`/play/poker/` is already Poker Simulator, so the picker gets a distinct path) |
| members | `holdem` (from `poker-starter`, shown as "Texas Hold'em"), `joker-holdem`, `communist-poker`, `split-or-steal` |
| tags | `card`, `bots` (plus `multiplayer` if any variant ships online play) |

Steps when the repos exist:

1. For each repo: pin it (`source.kind: "vite"`, `pwa: "own"`, `installable: true` if it keeps the starter's worker), give it a `twist`, take a thumbnail.
2. Add the `poker-variants` family and run `node scripts/family-thumb.mjs poker-variants`.
3. Add each variant to the offline list in `verify-live.mjs` if it is installable.
4. Build, verify locally, push, verify live.

Checked 2026-12-03: `poker-starter` already builds under a sub-path, writes its own scoped offline worker, and keys its settings storage per game name.

**Open question for Zach:** Poker Simulator (No-Limit Hold'em with a coach) is not a starter copy. The plan keeps it as its own card. It could join the family as a fifth tile if he would rather have all poker in one place.

**Later standalone cards:** Spades and Lanternfall (the Catan-style game) are normal entries with no `family`.
