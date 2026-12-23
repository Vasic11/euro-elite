---
paths:
  - "lib/**"
  - "app/api/**"
---

# EuroLeague API: what we learned

Base `https://api-live.euroleague.net`, no API key. Competition `E`, season
from `SEASON_CODE` in `lib/euroleague/config.ts` (env `EUROLEAGUE_SEASON`,
default `E2026` = 2026-27). All calls go through `euroleagueFetch(path, schema,
{ query, revalidate })` in `client.ts`; never call `fetch` on the API elsewhere.

## Endpoints we use

| Endpoint                                                | Shape             | Notes                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/v2/competitions/E/seasons/{s}/clubs`                  | `{ data, total }` | 20 clubs                                                                                                                                                                                                                                                                           |
| `/v2/competitions/E/seasons/{s}/clubs/{code}/people`    | array             | `type` `J` = player, `E` = coach; a player can appear more than once — keep the entry with the latest `startDate` (`latestActive`)                                                                                                                                                 |
| `/v2/competitions/E/seasons/{s}/games`                  | `{ data }`        | **newest first**; `local`/`road` with `club` and `score`, `played`, `utcDate`, `round`, `gameCode`; `venue.capacity`; `referee1..4` (`{ name }` or null, null until published; names like `"PUKL,SASA"` or with trailing spaces, use `formatPersonName`)                           |
| `/v3/competitions/E/seasons/{s}/games/{gameCode}/stats` | box score         | `local.players` / `road.players`; `player.person.code`; `timePlayed` in **seconds**; `valuation` = PIR; `fieldGoalsMade2/Attempted2`, `fieldGoalsMade3/Attempted3`, `freeThrowsMade/Attempted`, `totalRebounds`, `assistances`, `steals`, `blocksFavour`, `turnovers`, `startFive` |

## Past seasons (`history_games`, `npm run db:backfill-history`)

- `/v2/.../seasons/{s}/games` has games from **E2000** (2000-01); E1996–E1999
  return `data: []`. 160–400 games, 380 KB–1 MB per season.
- Always send `Accept: application/json` (XML otherwise) and check the
  `content-type` anyway: the CDN (`max-age=7200`) once served XML. Many
  season-sized calls in a row → Cloudflare **429** (error 1015) with
  `Retry-After` for the whole IP: pause between calls.
- `winner` is the **season's champion**, not the game's winner: compute it
  from the scores.
- Phases: `RS`, `TS` (Top 16, 2001–2015), `PI` (play-in, 2023 →), `PO`, `FF`.
  The FF game is only in `group.rawName`, untidy: "CHAMPIONSHIP GAME \t",
  "3RD PLACE GAME" / "THIRD PLACE GAME", "Semifinal A" (`finalFourStage`).
- Unplayed past games: E2019 (stopped season, 0-0) and E2021 (cancelled);
  forfeits are recorded as results (E2003 TEL 20-0 PAM).
- Club code = club across seasons (names follow sponsors; never use `tvCode`:
  Panathinaikos' is "PAO", PAOK's code). One exception: `ULK` until E2005 is
  Ülkerspor, Fenerbahçe after → `CLUB_ALIASES` in `lib/stats/h2h.ts`.

## Live endpoints (Header by `/api/live`, Header + Boxscore by `/api/live/game/[code]`)

Live data is not on `api-live` v3 (`/playbyplay`, `/points`, `/header` → 404).
It is on `https://live.euroleague.net/api/<Name>?gamecode={n}&seasoncode={s}`,
`cache-control: public, max-age=60`. Raw recordings: `npm run record:live -- --game <code>`.

| Name         | Size    | State fields                                                                                                                                                                  |
| ------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Header`     | ~1 KB   | `Live`, `Quarter` ("1".."4", "" in breaks), `RemainingPartialTime` "mm:ss", `GameTime`, `ScoreA/B` (**strings**), `ScoreQuarter1..4A/B`, `ScoreExtraTimeA/B`, fouls, timeouts |
| `Boxscore`   | ~14 KB  | `Live`, `ByQuarter`, `Stats[].PlayersStats[]` (`Minutes` "mm:ss", `IsPlaying`, `Plusminus`, `Player_ID` "P015244 " padded)                                                    |
| `PlayByPlay` | ~150 KB | `Live`, `ActualQuarter`, `FirstQuarter…ForthQuarter`, `ExtraTime`; `PLAYTYPE` "BP" begin period, "EG" end game; `MARKERTIME`, `POINTS_A/B`                                    |
| `Points`     | ~58 KB  | `Rows[]` shots: `ID_ACTION` ("2FGA"), `COORD_X/Y`, `ZONE`, `CONSOLE` clock, `UTC` "yyyyMMddHHmmss"                                                                            |

- Before tip-off they answer **200 with an empty body**: never `JSON.parse`
  without checking.
- Codes are space-padded (`"MAD       "`): trim.
- The end is PBP `"EG"` or v2 `played`, never Header alone.
- Recorded game 144 (`fixtures/live/144/`, table in its README):
  - Header `Live` is true ~7 min before tip-off, with `Quarter` "" and
    `RemainingPartialTime` null.
  - `Quarter` is `"1"`..`"4"` (string), "" in breaks and after the end.
  - Start of a quarter: `Quarter` set, clock "" for ~1 min.
  - `Live` stays true at half-time.
  - Quarter break, half-time and the end look alike in Header (`Live`
    true, `Quarter` "", `"00:00"`), but `GameTime` (whole minutes played)
    tells them apart: 10:00 / 30:00 break, 20:00 half-time, 40:00 the end
    (tied → overtime; OT breaks 45:00, 50:00… assumed, never recorded).
    Rules in `liveState` (`lib/stats/liveState.ts`).
  - `"EG"` arrives ~5 min after the buzzer; v2 `played` true and `Live`
    false ~10 min after it.
  - The clock can stand still for minutes (timeout, review), and the score
    can jump several baskets between two responses (`max-age=60`).
- Recorded game 176 (`fixtures/live/176/`, table in its README):
  - Header's end (40:00, `Quarter` "") came 2 min before `EG`/`played` and
    4 min before `Live` false.
  - A period can start with the clock `null` (tip-off) or `"00:00"`.
  - Header and Boxscore are cached apart (score differs in ~13 % of
    responses), and Header's cumulative `ScoreQuarterN` can differ from its
    own `ScoreA/B`: the current quarter is the score minus the previous one.
  - v3 `/stats` is empty during the game, full once `played`.
  - Live Boxscore leaves technical/flagrant fouls out of `FoulsCommited`
    (PIR one higher each): after the game the v3 box score in the DB wins.
  - PlayByPlay now answers `no-store`; Header/Boxscore `max-age=60` with
    `Age` cycling 0–30 s.
- Zod: `liveHeaderSchema`, `liveBoxscoreSchema`, `parseLiveBody` (empty body
  → null) in `schemas.ts`; fetch only via `euroleagueLiveFetch` in
  `client.ts` (`no-store`). `lib/live/scores.ts` calls it (Header and
  Boxscore of games live by the DB, memo 15 s per endpoint and game, 2 min+
  pause after a 429); the browser polls our `/api/live` or, on the game page,
  `/api/live/game/[code]` (CDN `s-maxage=30`), never the API.
- Header and Boxscore can each be a basket ahead (176/03 box ahead, 176/09
  Header ahead): show the higher score per team (`mergeLiveScore`).
- PlayByPlay and Points of a finished game (`lib/stats/pbp/`, fetched only by
  `lib/sync/pbp.ts`, one game at a time, a 429 ends the step):
  - Order = position in the list. `NUMBEROFPLAY` jumps back 8–10 times a game;
    use it only to join `Points.NUM_ANOT` (matches 100 %).
  - `POINTS_A/B` are set only on baskets, and are null while that team has 0:
    count the score from the baskets, compare with the API's.
  - `MARKERTIME` = time left, "" on `BP`/`EP`/`EG`; it can go up by 1–3 s.
  - Substitutions in a break come before `BP`: a new overtime starts after
    `EP`. All overtimes share `ExtraTime`.
  - Coach and bench fouls (`C`, `B`) have `PLAYER_ID` "CO_A"/"CO_B": not a
    person. `CMT2` second technical, `CMTI` throw-in foul.
  - Starters (v3 `startFive`) + `IN`/`OUT` give the official +/- for all
    24 players in ~90 % of games (else `lineups_ok = false`). Seconds can
    differ: 1–2 s, or a whole minute for players substituted right before an
    overtime (112), so never check seconds.
  - In 3 of 174 games (4, 125, 150) baskets are listed out of order: the final
    score is right, the running one is not (`flowOk: false` in
    `game_pbp.events`, read with `isFlowOk`).
  - An assist (`AS`) comes right after its basket. Team rebounds, team
    turnovers and timeouts have no player.
  - Coordinates are cm from the rim, both teams on one half; free throws are
    (-1, -1), missed ones are only in PlayByPlay. `ZONE` letters do not follow
    the lane; no shot type beyond two/three (no dunks, layups).
- Person codes are not always digits: long-time players and coaches have three
  letters (`TGB` = Sergio Llull, `JUJ` = Marcelinho Huertas). They are real
  people, never filter codes by `^\d+$`.
- v2 `gameStatus` is `"Confirmed"` even for an unplayed game (it is about the
  date, not the result).

## Do not use

- Season-wide `/v2/.../people`: paginated and silently misses players
  (e.g. Tubelis at Žalgiris was missing). Use per-club rosters.
- `/v3/.../statistics/players/traditional`: omits players. We compute season
  averages ourselves from box scores (`lib/stats/aggregate.ts`), percentages
  from totals, not averages of percentages.

## Conventions

- Only the sync (`lib/sync/run.ts`, `revalidate: 0`) and `/api/health` call
  the API; pages read the database. Fetch box scores with `mapLimit(…, 8)`; a
  failed box score is skipped (sync status `partial`), not fatal.
- "Latest game" means max `utcDate`, never array index.
- `missedLastGame` only looks at the player's current club (latest active
  stint, `latestActive`), never a former one, and only flags regulars: in the
  squad for ≥ half of that club's games since his contract `startDate`
  (otherwise every bench player, or nobody signed mid-season, gets flagged).
- `outSince` (`playersOutSince`): current club only; he was in its squad at
  least once, the club then played ≥ `OUT_MIN_GAMES` (3) boxed games without
  him, and before that he was in the squad for ≥ half of its games since his
  contract `startDate`. The date is the first missed game. It replaces
  `missedLastGame` (one badge, not both). Never in the new club's squad → no badge.
- Career timeline (`careerStints`): player stints by `startDate`, same-club
  stints merged, shown only with ≥ 2 clubs. Contract dates are zoneless and
  stored as UTC, so they are displayed in UTC (`formatStintDate`), not Belgrade.
- Short display names come from `SHORT_NAMES` in `mappers.ts` (RED =
  "Crvena Zvezda", not "Crvena"); full name plus table rank in game rows.
- Dates are shown in `Europe/Belgrade` (`formatGameDate`).
- Search normalization: `đ`/`dj` → `d` (`normalizeForSearch`).
- Pure logic goes in `lib/stats/` with a `*.test.ts` next to it.
- Standings (`computeStandings`, Bylaws): regular season games only
  (`phase === "RS"`; play-in, playoffs and Final Four never count). Same wins → head-to-head wins, then
  head-to-head point difference among all tied clubs, **only once every game
  between them is played** (each pair twice); otherwise skip to point
  difference → points scored → sum of PTS+/PTS- quotients. A tie split only
  partly restarts the procedure with the clubs still tied. **Overtime points
  never count** (table or tiebreak): use `homeRegulation`/`awayRegulation`
  (first 4 partials, = the API's `standingsScore`); the winner still comes from
  the final score. Matches the official table for every round of E2025 and
  E2026 (test fixture: `lib/stats/__fixtures__/standings-e2026-r14.json`).
- `/v3/competitions/E/seasons/{s}/rounds/{r}/basicstandings` is the official
  table (position, `positionChange`, home/away/OT/last-10 records). Use it only
  to verify our numbers, never in the app (pages read the DB).
- Headshots: some players have no `headshot` this season (`images: {}` on the
  roster entry and on `/v2/people/{code}`; e.g. Nedeljković 012948, Simjanovski
  014196 at RED in E2026). We deliberately show only the current season's photo
  (as euroleague.net does) and never fall back to an older season's (old
  jersey, extra API calls); `PlayerImage` draws a silhouette with initials.
- Never change a Zod schema to `.passthrough()`/`any` to silence an error —
  find what the API actually returns.
