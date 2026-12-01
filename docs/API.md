# Shared backend: API design

Status: designed, not built. No paid resources created. Written 2026-12-01.

One small Render service that every game can call for **player profiles, high scores and leaderboards**, per game and across all games. Games keep working with no backend; the backend only adds online scores.

## Who it's for, and what that means

The main players are about 11 to 13. Children under 13 are covered by COPPA in the US, which restricts collecting personal information from them. So the design collects **none**:

- **No email, password, real name, birthday, photo or free-text chat.**
- A player is an anonymous ID plus a **nickname picked from word lists** ("Crimson Fox", "Silent Ember") with a number. No typed nicknames, so no bad words and no real names on a public leaderboard.
- The device keeps a random secret token in `localStorage`. To move to another device, the player gets a short one-time **link code** (like a game room code), types it on the new device, and the profile moves.
- No IP addresses stored (rate limiting uses them in memory only).

If accounts with email or social sign-in are ever wanted, that is a separate decision with a privacy notice and probably age gating.

## Stack

- Node 22 + Fastify (small, fast, good validation), TypeScript.
- Postgres (Render Postgres). Three tables, no ORM needed.
- One repo `Zach-Shirley/arcade-api`, deployed on Render from GitHub with auto-deploy.
- CORS allowlist built from the game origins in the hub's `games.json`.

## Data

```sql
players (
  id uuid primary key,
  nickname text not null,           -- from word lists, e.g. "Crimson Fox 42"
  token_hash text not null,         -- sha256 of the device secret
  created_at timestamptz default now(),
  last_seen timestamptz
);

games (
  id text primary key,              -- matches games.json ids: "firelight", "order-up"
  higher_is_better boolean not null,
  max_score bigint,                 -- plausibility cap, rejects obvious fakes
  modes text[] not null default '{default}'
);

scores (
  id bigserial primary key,
  player_id uuid references players(id) on delete cascade,
  game_id text references games(id),
  mode text not null default 'default',   -- "normal", "hard", "daily-2026-12-01"
  score bigint not null,
  duration_ms integer,
  meta jsonb,                              -- small, game-specific: nights survived, ending
  created_at timestamptz default now()
);
create index on scores (game_id, mode, score desc);

link_codes (code text primary key, player_id uuid, expires_at timestamptz);
```

## Endpoints (v1)

All bodies are JSON. Authenticated calls send `Authorization: Bearer <device token>`.

| Method and path | What it does |
| --- | --- |
| `GET /v1/health` | `{ ok: true }` for Render's health check |
| `GET /v1/nicknames` | Word lists for the nickname picker |
| `POST /v1/players` | Body `{ adjective, noun }`. Creates a player, returns `{ playerId, nickname, token }`. The token is shown once and kept in `localStorage`. |
| `GET /v1/players/me` | Profile plus personal bests per game |
| `PATCH /v1/players/me` | Change nickname (word lists only) |
| `POST /v1/players/me/link-code` | Returns a 6-character code valid for 10 minutes |
| `POST /v1/players/claim` | Body `{ code }`. Returns a fresh token for the same player on the new device |
| `DELETE /v1/players/me` | Deletes the player and every score |
| `POST /v1/runs` | Body `{ gameId, mode }`. Returns `{ runId }`, a signed token with a start time |
| `POST /v1/scores` | Body `{ runId, score, durationMs, meta }`. Rejects scores over `max_score`, runs that are impossibly short, and more than one submit per run |
| `GET /v1/leaderboards/:gameId?mode=&period=day\|week\|all&limit=25` | Top scores, one row per player (their best), plus the caller's own rank when authenticated |
| `GET /v1/leaderboards/overall?period=week` | Cross-game board: each player earns points for their rank in each game (1st = 100, 2nd = 90, …), summed |

Client side, each game adds a tiny shared helper (`arcade.js`, about 2 KB) with `arcade.submit(gameId, mode, score)` and `arcade.top(gameId, mode)`. If the API is down or the player has no profile, it does nothing and the game carries on.

## Cheating

Scores are submitted by the browser, so a determined player can fake one. For a family-and-friends arcade, the run token, plausibility caps, one-submit-per-run and rate limits are enough. If a game ever needs more, it can submit its input log for the server to replay (Firelight's seeded simulation would allow that).

## Firelight

Firelight already plans per-mode online leaderboards on Render. This shared API should **be** that backend, with Firelight's difficulty modes as `modes`, rather than a second service. Coordinate with the Firelight chat before either is built.

## Cost and when to click

Recommended, all in Zach's **personal** Render workspace (never Rigveda's):

| Piece | Render plan | About |
| --- | --- | --- |
| API | Web Service, **Starter** | $7/month, no sleeping |
| Database | Postgres, **Basic-256mb** | $6/month |
| **Total** | | **about $13/month** |

Check the prices on render.com/pricing when you click; they change. A cheaper option is the $7 web service plus a free MongoDB Atlas cluster, at the cost of one more account. The free Render Postgres expires after 30 days, so it's only good for testing.

When it's time (after the API code exists and is tested locally):

1. Go to dashboard.render.com and check the workspace switcher top left says your **personal** workspace, not Rigveda.
2. **New → Postgres.** Name `arcade-db`, region Oregon (or the one your other services use), plan **Basic-256mb**. Create. Copy the **Internal Database URL**.
3. **New → Web Service → GitHub → `Zach-Shirley/arcade-api`.** Name `arcade-api`, same region, runtime Node, build `npm ci && npm run build`, start `npm start`, plan **Starter**, health check path `/v1/health`.
4. Under **Environment**, add `DATABASE_URL` (the internal URL from step 2) and `TOKEN_SECRET` (click **Generate**).
5. Create. When the deploy is green, send the agent the service URL; it runs the migrations and wires the games to it.
