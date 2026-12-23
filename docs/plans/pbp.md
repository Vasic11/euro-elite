# Play-by-play and shots: plan

Goal: game flow, team stats by quarter, a play-by-play tab, lineups and
connections, shot maps, player splits by quarter and clutch. Design: the "P14"
screens in the "Euro Elite – novi izgled" canvas. Measured on games 144, 139,
176 and 112 (overtime).

## Pull requests

| PR                     | What                                                                                           | Status |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ------ |
| a1 `feat/pbp-parse`    | migration `0005`, parsing and checks (`lib/stats/pbp/`), fixtures, tests                       | done   |
| a2 `feat/pbp-sync`     | sync step, `db:backfill-pbp` (+ `:prod`), size measured on dev                                 | done   |
| b `feat/game-flow`     | score difference over time, largest lead, runs, lead changes, team stats by quarter (Overview) |        |
| c `feat/pbp-tab`       | play-by-play tab, filters by period, team and scoring plays, loaded when opened                |        |
| d `feat/lineups`       | five-man lineups (min. 2:00 together), pairs (min. 5:00), best connections (Statistics)        |        |
| e `feat/shot-map`      | shot map of a game (team, player, quarter) and of a player (season, last 5, home, away)        |        |
| f `feat/player-splits` | player by quarter and clutch                                                                   |        |

Order: a1, a2, b, c, then d, e, f in any order.

## Storage

Rule: what SQL filters or sums across games is rows; what is always read whole
is jsonb.

| Table                 | One row per             | Why                                                                                                                                                   | Season estimate |
| --------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `game_pbp`            | game (plays in jsonb)   | flow, lineups, connections and the tab read all plays of one game; as rows it would be ~236k rows and about 5x the space, with no query that needs it | ~5 MB           |
| `shots`               | field goal attempt      | a player's shot map over the season                                                                                                                   | ~9 MB           |
| `player_game_periods` | player, game and period | splits over the season                                                                                                                                | ~6 MB           |

The estimates add up to about 20 MB per season, of 512 MB on Neon Free. Measured
in a2: ~15 MB.

- `period` 9 = clutch overlaps 4 and 5. Never add it: `sumPeriods` skips it,
  SQL needs `period <> 9`.
- Lineups, flow and quarter stats are computed when read, so a changed formula
  needs a new cache key, not a new sync.
- Team stats by quarter come from the plays, not from `player_game_periods`:
  team rebounds and team turnovers have no player.

## a2: sync

- Last step of the sync (`lib/sync/pbp.ts`): played games with a box score and
  no `game_pbp` row, newest first, then one refresh 14 h after tip-off (the
  league corrects stats). At most 12 games per run (evening: 2, no refresh), one
  at a time with 1 s between them; no new game after 60 s (evening: 20 s). A 429
  ends the step.
- `checkGame` before writing: not `complete` or not `scoreOk` → write nothing,
  try again next run. Not `lineupsOk` → write with `lineups_ok = false`, the UI
  hides lineups.
- Final score right but baskets listed out of order → write with
  `flowOk: false` inside `events` (absent = fine, read with `isFlowOk`). It says
  nothing about lineups: `lineups_ok` is only for those.
- The run's status does not change: `/api/health` needs an `ok` run every 36 h,
  and one permanently bad game would block it. Problems go to `sync_runs.error`.
- One game = one `db.batch`: rows no longer in the data are deleted, the rest
  are upserted only where different (this also catches a correction in Points
  alone). Not counted in `rows_changed` until a page reads the tables: PR b adds
  them, with a new cache key.
- `npm run db:backfill-pbp`: same code, 1.5 s pauses, waits on a 429, resumable.
  The owner runs `:prod`.

Measured on dev (all 190 played games, Dec 2026): all stored, 3 with
`flowOk: false` (4, 125, 150), 18 with `lineups_ok = false` (4 and 125 too).
7.1 MB with indexes, 38 KB per game, ~15 MB for a season of 400. On the first
171 games shots and period totals equal the box score, except one assist in
game 116.

## b: game flow

- `isFlowOk` false → no flow chart and no biggest runs; everything else is shown.
- `lineups_ok` false → no lineups (PR d).

## Cache

- Game page: flow, quarters, lineups and shots go into the per-game entry
  (~10 KB → ~19 KB, 2 → 3 units per render).
- The plays list is not in the page: a route handler reads its own entry when
  the tab opens, cached on the CDN.
- Player page: shots get their own small entry.

## Not in the data

- "Dunk" and "jump shot" from the design: the API only says "Two Pointer" and
  "Three Pointer". The tab says "2-pt shot".
- Clutch = last 5 min of Q4 or any overtime, margin ≤ 5 before the play.
- Paint / mid-range is computed from coordinates (`shotArea`).
