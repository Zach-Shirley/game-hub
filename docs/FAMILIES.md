# Game families (variant tiles)

Some games come in families: one starter repo and several variants, each its own repo and its own site. The hub shows a family as **one tile** that opens a **picker page** with a card per variant. Every variant still plays at its own `/play/<id>/` like any other game.

Live now: **Chess Variants** at `/chess/` (Chess, Diplomatic, Amnesia, Remorse, Cooldown, Chess 960, King of the Hill, Three-Check, Atomic, Fog of War, Horde, Dice Chess, Spawner, Maharajah; Knight Checkers stays a separate card) and **Poker Variants** at `/poker/`.

## How it works

- `public/games.json` has a `families` list. Each family has `id`, `name`, `section`, `page` (the picker's path, such as `/chess/`), `pitch`, `tags`, `accent`, `thumb` and `members` (game ids, in picker order).
- Each member is a normal game entry with two extra fields: `family` (the family id) and `twist` (the one line shown on the picker card).
- The hub grid hides family members and shows the family tile where the first member would have been. Search finds the tile when any variant matches (try "amnesia"). The tag filter uses the family's own `tags`.
- `scripts/build.mjs` writes `dist/<page>/index.html` for each family from `templates/family.html`. `public/app.js` sees `data-family` on that page and renders the variant cards from `games.json`, so the picker needs no per-family code.
- "Jump back in" and "Surprise me" work on single games, so they can land straight on a variant.
- The family tile image is the members' real screenshots fanned out: `node scripts/family-thumb.mjs <family-id>` (run it after the members' own thumbnails exist). It fans at most five cards: the family's optional `fan` list of member ids, else its first five members.
- `scripts/verify-live.mjs` opens every family tile, checks the picker lists exactly `members`, then clicks every variant. It also fails if any game in `games.json` has no card on the hub or a picker.

## Adding a variant to an existing family

1. Add the game entry as usual (README, "Adding a game"), plus `"family": "<family-id>"` and `"twist": "…"`.
2. Add its id to the family's `members`.
3. Take its thumbnail, then rerun `node scripts/family-thumb.mjs <family-id>`.
4. If it has in-app routes (`/local`, `/bot`), add a rewrite in `vercel.json` like the chess ones.
5. Build, serve and run `node scripts/verify-live.mjs http://localhost:5340`.

Repos copied from `chess-starter` or `poker-starter` need no patches: they take `--base`, use relative manifests, name their caches by scope and prefix their storage keys with the variant id. Rename the variant id when copying a starter, or two variants share saves.

## Poker Variants

Live since 2026-12-03 at `/poker/` (the picker path doesn't clash with Poker Simulator's `/play/poker/`). Members, in picker order: Texas Hold'em (`holdem`, built from `poker-starter`), Joker Hold'em, Communist Poker, Split or Steal Poker, Pot-Limit Omaha, Crazy Pineapple, Bounty Hold'em, Short Deck Hold'em (added 2026-12-04), and Poker Simulator as the coach and trainer entry. None needed patches.

Spades, Lanternfall, Smelt, Driftstack, Plummet and Lanternwick are standalone cards (no `family`).
