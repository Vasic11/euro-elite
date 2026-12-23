# Play-by-play and shots: plan

Goal: game flow, team stats by quarter, a play-by-play tab, lineups and
connections, shot maps, player splits by quarter and clutch. Design: the "P14"
screens in the "Euro Elite – novi izgled" canvas. Measured on games 144, 139,
176 and 112 (overtime).

## Pull requests

| PR                     | What                                                                                           | Status |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ------ |
| a1 `feat/pbp-parse`    | migration `0005`, parsing and checks (`lib/stats/pbp/`), fixtures, tests                       | done   |
| a2 `feat/pbp-sync`     | sync step, `db:backfill-pbp` (+ `:prod`), size measured on dev                                 | next   |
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

About 20 MB per season on top of ~36 MB, of 512 MB on Neon Free. These are
estimates: a2 measures the real size on dev before anything runs on prod.

- `period` 9 = clutch overlaps 4 and 5. Never add it: `sumPeriods` skips it,
  SQL needs `period <> 9`.
- Lineups, flow and quarter stats are computed when read, so a changed formula
  needs a new cache key, not a new sync.
- Team stats by quarter come from the plays, not from `player_game_periods`:
  team rebounds and team turnovers have no player.

## a2: sync

- New step after the box scores (starters are needed): played games with a box
  score and no `game_pbp` row, or one refresh ≥ 12 h later (the league corrects
  stats). At most 12 games per run, 2 requests each, `mapLimit(…, 2)`.
- `euroleagueLiveFetch` gets `PlayByPlay` and `Points`.
- `checkGame` before writing: not `complete` or not `scoreOk` → write nothing,
  try again next run (status `partial`). Not `lineupsOk` → write with
  `lineups_ok = false`, the UI hides lineups.
- One game = one `db.batch`: upsert `game_pbp`, delete + insert the other two
  only when the plays changed. `synced_at` alone is not a change: it must not
  count in `rows_changed` or invalidate the cache.
- Backfill: about 170 games, 2 requests each with ~3 s pauses (Cloudflare 429),
  ~20 min. Resumable: skips stored games. Dev first; the owner runs prod.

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
