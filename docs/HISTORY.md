# Project history, decisions and lessons

Short log of why things are the way they are. Newest decisions at the bottom
of each section.

## What exists (Nov 2026)

- Home: featured player, club strip, season leaders (6 categories, min games =
  half of max), next round with ranks, compact standings top 10, top performers.
- `/players`: explorer with search, position/sort segmented controls, nation
  dropdown, 24 per page. `/players/[code]`: photo panel in club colors, radar,
  shooting, form (last 3/5/10 games, trend threshold 15% and ≥1.5), PIR chart,
  full-season game log with opponent links.
- `/teams`, `/teams/[code]` with tabs as real routes: roster by position with
  coach and missed-last-game badges, results, schedule, standings.
- `/standings`: full table (wins → point diff → points for). Since
  `feat/standings`: official tiebreak, euroleague.net columns (Win%, PTS±,
  H, A, OT, L10, place change), zone lines, sticky club column.
- `/api/health` + daily GitHub Action; CI on every push; 35 Vitest tests.
- Deployed on Vercel Hobby (free), ~430 prerendered pages, ISR 1h.

## Decisions

- **Data source:** only the official EuroLeague API; the old "agency" mock
  data was removed.
- **Rosters per club**, not the season `/people` endpoint (it missed players).
- **Averages computed from box scores**, not the v3 traditional stats endpoint.
- **Form windows 3/5/10** instead of a single 5-game window.
- **Prerender all player and team pages** (`generateStaticParams`) after
  Vercel showed "Stats didn't load" on dynamic renders; `?from=` moved to the
  client so pages stay static.
- **Hosting:** Vercel Hobby + Neon Postgres (free tiers).
- **Back = browser back (Dec 2026, `feat/clickable-rows`):** `?from=` with
  "Back to round 5" labels was replaced by one `BackButton` ("Back"):
  `router.back()` when the Navigation API says the previous entry in the tab
  is ours, else the default list. Restores the exact place and scroll, and
  links are canonical again. Team tabs switched to `replace` (like the game
  tabs' `replaceState`), or Back would step through tabs. Rows became single
  click targets; the short "last games" table on the profile was removed (the
  full game log has the same data). Name suffixes ("III") fixed, cache keys
  bumped (`season-db-v7`, `game-v3`).
- **Game page (Dec 2026, `feat/game-page`):** `/games/[code]`, one route that
  picks its view by `gameState` (final / scheduled; live comes next). One
  cache entry per game (tag `"db"`, no expiry), measured at 10.0–10.5 KB for a
  played game and 0.6 KB for a scheduled one; production prerenders all played
  games (140 after round 14). The code is checked against the cached season
  schedule first, so a made-up `/games/99999` never writes a cache entry. Team
  totals sum only players who played; the team's +/- shows "—" (the sum is
  five times the margin). Whole `GameRow` is a link via a stretched `::after`,
  team links sit above it (`relative z-10`), since `<a>` in `<a>` is invalid.
- **Commit attribution:** Claude stays as co-author on this project only.
- **Database (Nov 2026, `feat/database`):** Drizzle **0.45 stable** (npm
  `latest`), not the 1.0 RC. Neon HTTP driver (`drizzle-orm/neon-http`) with
  `db.batch` for atomic writes; migrations via `drizzle-kit generate` +
  `migrate` on the direct `DATABASE_URL`, runtime on `DATABASE_URL_POOLED`.
  Natural keys from the API (club/person code, season + game code). Neon runs
  Postgres 18.
- **Sync:** Vercel **Cron** (`vercel.json`), not the newer Schedules (still
  beta). Hobby allows once a day with ±59 min precision, so evening results
  will come from a GitHub Action (hourly 18–23 UTC) in the next PR; the 04:00
  cron stays as a fallback. First full sync: ~10 s.
- **Sync has its own Zod schemas** (`sync*` in `schemas.ts`, built with
  `.extend`), so new required fields can only break the sync, never the live
  site that still reads the API directly.
- **Pages read the database (Nov 2026, `feat/db-reads`).** Only the source of
  four primitives changed (clubs, roster, schedule, box scores →
  `SeasonData`); `lib/stats` and the domain types stayed, so numbers match by
  construction. Before the swap a temporary dev-only route diffed API vs DB:
  0 differences across 380 games, 3254 box lines, 344 players, 20 teams and
  the standings. The page-facing modules moved to `lib/data/` (they no longer
  "know the API"); `lib/euroleague` is now only used by the sync and health.
- **One cache entry for the whole season** (`unstable_cache`, tag `"db"`),
  same idea as the old single box-score entry: ~430 pages, one Neon read.
  `runSync()` calls `revalidateTag("db", "max")` (Next 16 needs the second
  argument): stale-while-revalidate, so no visitor waits on the DB.
- **Players with equal PIR sort by name.** Before, ties kept the API's input
  order, which differs from the DB's; now the order is deterministic.
- **Evening sync via GitHub Actions** (`sync.yml`, hourly 18:05–23:05 UTC,
  `concurrency: sync`); `:05` because GitHub delays jobs on the full hour most.
  `/api/health` also fails when the last `ok` sync is older than 36 h.
- **Sync moved to Vercel Schedules (Nov 2026, `chore/hardening`).** GitHub
  Actions ran only ~1 of 6 evening syncs per night, so scheduled runs moved to
  `schedules` in `vercel.json` (beta; Hobby allows every 15 min, always with a
  15 min jitter): `5 18-23 * * *` and `0 4 * * *`, `requestMethod: "GET"`
  (path targets default to POST). `crons` was removed in the same change,
  otherwise the route runs twice. `sync.yml` is now manual only.
- **Hardening (same PR):** `.gitattributes` forces LF, Next 16.4.6 for the
  `npm audit --omit=dev` advisories, weekly Dependabot (minor/patch grouped),
  security headers in `next.config.ts` (no CSP yet).
- **Season cache without raw box lines (28 Nov 2026, `perf/season-cache`).**
  The season entry held every box score line and would have crossed Next's
  2 MB cache limit around game ~249 (round ~25): in production Next only logs
  a warning and every render would query Neon. Now Postgres sums
  per `(person_code, club_code)` (`count`/`sum … FILTER (WHERE seconds > 0)`,
  plus all squad games) and the entry holds those totals plus, per club, its
  games and the squad of its latest game (for "missed last game"). Division
  (averages, percentages) stays in JS (`averagesFromTotals`): integer sums are
  exact either way, so the numbers are bit-for-bit the same. The form/game
  log reads the per-player entry the stat tables already used. The squad rule
  lives once in `squadsFrom`, used by both the DB and the JS reference
  (`teamSquads`). Cache key bumped to `season-db-v2`.
  - Measured with `JSON.stringify` of the entry twice (Next stores the body
    as a JSON string inside JSON), after 140 games: **1.68 MB → 0.62 MB**
    (raw 1.18 → 0.45 MB). Box lines were 0.81 MB raw; totals are 84 KB.
  - End of season (380 RS + ~30 playoff games): the schedule already lists
    all 380 RS games, so only playoff games, signings and transfers add to it:
    **~0.65–0.7 MB**, flat instead of growing ~6.7 KB per game. The largest
    per-player entry is 16.5 KB for 14 games (~55 KB at the end).
  - Verified like PR 2, with a temporary dev route: old path (raw lines) vs
    new (SQL totals) over 140 games and 3350 lines — 0 differences for 344
    players (averages, order, `missedLastGame`; 2 transferred), 20 teams and
    the game log of 321 players (3148 entries).
- **"Missed last game" after a transfer (Nov 2026, `fix/missed-last-game`).**
  Chris Silva (ULK → PAR on 16 Nov) was flagged although he played PAR's last
  game: the rule checked every club a player had box score lines for, and he
  had been a ULK regular (7 of 14 games), missing from ULK's last game after
  he left. Now only the current club (latest active stint) counts, and the
  "regular" threshold counts that club's games since the contract
  `startDate`, so a mid-season signing can become a regular (Silva: 3 of 3
  PAR games). `TeamSquad` keeps game dates instead of a count (cache key
  `season-db-v3`). On live data: 50 → 48 flags (Silva, and Lauvergne who left
  PAR and is not shown anyway), none added. Derek Willis (1 of 14 PAR games)
  stays unflagged by design; an "Out since" label comes later with transfers.

- **Cache writes only on real changes** (`perf/cache-writes`, Dec 2026):
  Vercel Hobby warned at 75% of 200k Runtime Cache writes. Every cache miss
  of `getSeasonFromDb` / `getPlayerGamesFromDb` is a write; they expired
  hourly (crawlers re-filled ~300 player entries every hour) and every sync
  (7 a day) invalidated them even with nothing new. Now: no `revalidate` on
  the caches (tag only), upserts with `setWhere` `IS DISTINCT FROM` and
  `RETURNING` count changed rows, and the sync calls `revalidateTag` only
  when that count is > 0 (also after a failed run that wrote something).
  Logged in `sync_runs.rows_changed` / `cache_invalidated`. A local
  production build logs 9 `season` misses (one per build worker) and 302
  `player-games` misses; preview builds now render a 20-player sample
  (always 014220, 009664, 014196).
- **Images resized by the EuroLeague CDN** (`perf/cache-writes`): Image
  Optimization Transformations were at 69% of 5,000. Both CDNs run imgproxy
  (checked with curl: `?width=200&format=webp` on a 650 KB 750×1000 PNG gives
  ~11 KB WebP), so a custom `loaderFile` asks them for the width instead of
  `/_next/image`. Rejected `unoptimized`: phones would download 650 KB
  originals. `deviceSizes` capped at 1080 (originals are 750 px wide).
- **Match information** (`feat/match-info`): referees (`referee1..4`) and
  `venue.capacity` come from the schedule endpoint the sync already calls,
  stored in `games.referees` (`text[]`, raw "SURNAME, NAME", formatted on
  read) and `games.venue_capacity`, both nullable. No referees before a game
  → null, so `IS DISTINCT FROM` sees no change until the league publishes
  them. Arena and attendance moved from the game header to the Overview card,
  so nothing shows twice: header = when and what, card = where and who.
  Game cache key bumped to `game-v2`.
- **Live fixtures** (`chore/live-fixtures`): before building live scores we
  record one real game, because mid-game responses (quarter breaks,
  half-time, final whistle before and after confirmation) cannot be fetched
  afterwards. `npm run live:record -- <gameCode>` (`scripts/record-live.mjs`)
  polls every 60 s (quarter breaks are 2 min) and saves every body byte for
  byte, never parsed first, to `fixtures/live-raw/<code>/` (gitignored, ~20 MB
  per game) plus `index.jsonl` (HTTP status, size, cache headers or error).
  Endpoints: `live.euroleague.net/api/{Header,Boxscore,PlayByPlay,Points}`
  (live data is not on `api-live` v3) plus our `v2 games/{code}` and
  `v3 .../stats`. End = PBP `"EG"` or v2 `played`; Header `Live` was expected
  to be false at half-time (it was not, see below), so it is only logged. After the end it polls every 5 min until
  `played`, then one more cycle (max 60 min after the end, 4 h overall).
  Recorded: game 144, ULK–RED, 2026-12-03 17:45 UTC (backup 145, MAD–BAR).
  Afterwards 6–8 snapshots (pre-game, Q1, half-time, quarter break, Q4, end
  before confirmation, confirmed end) go to `fixtures/live/`, which Prettier
  ignores and Git keeps byte-exact (`-text`). No DB, sync or Vercel changes.
  `chore/live-fixtures-144`: 11 cycles of game 144 (156 recorded) × 6
  endpoints copied byte for byte to `fixtures/live/144/` (~1.5 MB), table in
  its `README.md`. What the recording showed:
  - Header `Live` is true ~7 min before tip-off, with `Quarter` "" and no
    clock (`RemainingPartialTime` null).
  - `Quarter` is `"1"`..`"4"` (a string), "" in breaks and after the end.
  - Start of a quarter: `Quarter` is set but the clock is "" for ~1 min.
  - `Live` stays true at half-time.
  - Quarter break, half-time and the end look the same in Header (`Live`
    true, `Quarter` "", `"00:00"`).
  - PBP `"EG"` arrives ~5 min after the buzzer; v2 `played` true and Header
    `Live` false ~10 min after it.
  - The clock can stand still for minutes (timeout, review: `07:38` for 3
    min), and the score can jump several baskets between two responses
    (`max-age=60`).
- **MVP race** (`feat/mvp-race`): home cards + `/mvp`, `/mvp/[month]`. The
  league's month is a set of ROUNDS (October = 1–9 although 1–2 were in
  September), so `lib/stats/mvpMonths.ts` is a hand-kept map; December on is
  proposed from game dates and marked `confirmed: false` until announced.
  We show rank + index, never odds (the league picks the monthly award, the
  season MVP is a vote). Weights were chosen on real data (read-only SQL):
  the first idea (60 % of games, PIR × (0.5 + 0.5 × team win share)) put the
  real October winner Shorts 5th; 70 % of games and PIR × (0.8 + 0.2 × win
  share) puts him 2nd (tie with Bryant broken by points) and Hifi 2nd in
  November. Vezenkov is 1st in both months under every variant tried: the
  league's pick has an editorial part no weight reproduces. Season: PIR ×
  √(games share) × (1 − 0.015 × (table rank − 1)), ≥ 50 % of games. Data: ONE
  query, lines per (player, club, month) with the month as an inlined `CASE`
  (bound parameters would differ between SELECT and GROUP BY), entry `mvp-v1`
  tag `"db"`: 565 rows / 59.5 KB after 14 rounds, ~230 KB expected at season
  end. The season race sums the same lines, so playoff games never count.
  All 7 month pages are prerendered, unstarted ones say "Starts with round N".
  `PlayerAvatar` was extracted from `LeaderTable` so MVP rows request the same
  image widths (`sizes="(min-width: 640px) 96px, 66px"`, crests `width={44}`).
- **Head-to-head history (`feat/h2h-history`, Dec 2026).** The game page
  shows the clubs' all-time EuroLeague record (since 2000-01, the API's first
  season) and last 10 meetings, before and after the game. Past results live
  in a separate table `history_games`, not in `games`: `games` has FKs to
  `clubs` (most old clubs aren't there), columns old seasons don't need, and
  a dozen season filters in sync and queries; a separate table can't leak
  into either. Filled once by `npm run db:backfill-history` (one call per
  season, upsert with `IS DISTINCT FROM`, a second run changes 0 rows; 26
  seasons, 6 603 games). Club identity = club code: listing every code's
  names per season found no club under two codes, and one code shared by two
  clubs: `ULK` was Ülkerspor until 2005-06 (dissolved), Fenerbahçe after.
  `CLUB_ALIASES` + `canonicalClub(code, season)` split it, so 48 Ülkerspor
  games don't count for Fenerbahçe. Cached as ONE entry of per-pair summaries
  (not the ~3 000 games): 214 KB, 177 pairs, own tag `"history"` so the
  sync's `revalidateTag("db")` never throws it away. This season comes from
  the season entry; the game itself never counts, so the record means the
  same before and after it. Only this season's games link (older ones have no
  page). The card replaced "Meetings this season" in the Form card.
  Then, at the owner's request: meeting rows look like schedule rows
  (`ScoreBoxes` and `ClubCrest` extracted from `GameRow`, crest always at
  width 64 so the CDN reuses cached images), and the full H2H moved to its
  own tab, `#h2h`, before (Preview · Head to head) and after the game (fourth
  tab); Overview / Preview keep a one-row summary that opens it via
  `GameTabLink` (replaceState like a tab click, scrolls the tab bar under the
  navbar and sticky Back with `scroll-mt-28`, focuses the tab). Under `sm`
  tabs are tighter and H2H is labelled "H2H": 4 tabs measure 317 of 358 px
  at 390 px.
- **Separate dev database (Dec 2026, `chore/dev-database`):** until then
  `.env.local` pointed at production, so `npm run dev`, local syncs,
  migrations and backfills all wrote to the live DB. Now a second Neon
  **project** (`euro-elite-dev`) is the default in `.env.local`, and prod
  lives in `.env.production.local`, reached only through the `:prod` scripts
  (`scripts/prod-db.mjs`: loads that file over the environment, sets
  `DB_TARGET=prod` so `drizzle.config.ts` skips `.env.local`, prints a
  `PROD DATABASE` banner with only the `ep-…` host label, waits 5 s). Why a
  project and not a Neon branch: on the Free plan compute hours and network
  transfer are counted **per project**, and all branches of a project share
  that one pool, so dev syncs, backfills and Studio sessions on a branch
  would spend production's budget. A separate project has its own. Vercel
  Preview points at dev, so a PR preview never touches prod. Claude never
  runs `:prod` scripts (denied in `.claude/settings.json`); the owner runs
  `npm run db:migrate:prod` before merging a schema change.
- **Redesign step 1: theme foundation (Dec 2026, `feat/redesign-foundation`):**
  light and dark tokens in `globals.css` (raw variables per theme, mapped to
  the existing Tailwind names with `@theme inline`, so components kept their
  classes). "System" is pure CSS (`prefers-color-scheme`, works without JS);
  a choice is `data-theme` on `<html>`, set by an inline `<head>` script
  before the first paint (no flash) with `suppressHydrationWarning` on
  `<html>`. Fonts moved from `@fontsource` CSS to `next/font/local` with
  separate latin / latin-ext calls joined by `unicode-range`; the latin calls
  have `adjustFontFallback: false`, because next/font's Arial fallback inside
  the variable would otherwise sit before latin-ext and catch š/č/đ.
- **Runtime Cache Reads (Dec 2026, `perf/runtime-cache`).** Vercel warned
  that the Hobby team used 100% of its 1M Runtime Cache Reads. Since Oct
  2026 `unstable_cache` goes through Runtime Cache and every read costs
  ceil(bytes / 8 KB) units. React `cache()` already deduplicated reads within
  a render, so the cost was size × renders: every render read the 574 KB
  season entry (71 units) and every game page also the 255 KB H2H entry (32);
  a production build (~650 pages) was ~52k units, a preview build ~15k, and
  after each sync that changed rows every page regenerates on its next visit.
  Fixes: the season entry is stored compact (`season-db-v8`,
  `lib/data/seasonCache.ts`: each game and roster entry repeated its full
  club, every row repeated every key; now clubs by code and tables, expanded
  back to the same `SeasonData` in `getSeason`, round trip tested on real
  data); H2H is one ~1 KB entry per pair (`h2h-history-v2`) read with a
  query for that pair only; preview builds sample rounds and MVP months too;
  `/teams/[code]` and `/games/team/[code]` got `dynamicParams = false` (a
  made-up club is a 404 without reading the season). Rounds keep
  `dynamicParams` on: play-in and playoff rounds appear in the schedule
  after the last deploy. Not done yet: fewer invalidations per game night,
  splitting the season entry per route.
- **Club page redesign (Dec 2026, `feat/redesign-team`):** `/teams/[code]` is
  one static page with hash tabs (Overview, `#roster`, `#games`, `#stats`,
  `#standings`) through `GameTabs`, like the player and game pages; the old
  `/results`, `/schedule` and `/standings` routes are 308 redirects in
  `next.config.ts` (Next 16 keeps the `#` in the `Location` header, checked
  with curl). 80 prerendered club pages became 20. The roster shows each
  player's numbers for this club only, so the season entry's totals got
  `starts` and the detailed columns (OR, DR, AG, CM, RV, +/-) summed in the
  same SQL (`season-db-v9`, +~6 KB, still 20 units of 8 KB). Display math is in
  `lib/stats/teamView.ts` (club ranks share places like `leagueRanks`;
  transfers come from `careerStints`; a player who only had this club and is
  no longer active left the league). The heading shows `shortName`, the
  sponsor name stays in the page title.
  Follow-up on the same branch: a big crest on a club-color band (full width
  on phones, left band from `lg`, through `ClubCrest` for the scale and focus
  fixes); Overview got a records strip (home, away, last 10, streak, close
  games), a point-difference bar chart of the last 10 games (the player
  Form pattern), the next 3 games and the table around the club
  (`StandingsTable offset`); Stats splits by venue, opponent's place (1–6,
  7–10, 11–20), margin (close <= 5, big >= 15), overtime, recent and month,
  all from final scores (`teamSplits`, no new reads). On a phone the splits
  use short labels and drop Win% below 390 px; the group heading is split
  in two cells so a hidden column does not leave an empty one.
- **Stats redesign (Dec 2026, PR #48 `feat/redesign-stats`, PR #49
  `feat/redesign-standings-mvp`):** one Stats section (Leaders, Players,
  Teams, Standings, MVP) with a side menu, `StatsShell` per page instead of
  a shared layout. Players and Teams are `DataTable` with fixed phone tables
  (a filter sheet on a phone); `npm run shots` also reports a number wider
  than its cell. Standings: phone groups Basic / Points / Form, green
  playoffs and blue play-in zones, All / Home / Away, streak and last five;
  under 360 px Basic drops GP so full club names fit. MVP: leader card on
  the club color when it keeps 4.5:1 (`clubSurface`), months in one row,
  Month / Season on a phone; under 360 px rows 2-10 show only PIR and PTS.
  Club names are `shortName` everywhere in the UI (crests, tables, MVP);
  the sponsor name stays only in page titles. No new cache entries.
- **Home redesign (Dec 2026, `feat/redesign-home`):** season bar (round of
  38, games played, next day; regular season / play-in / playoffs / Final
  Four), a featured game and the round that is "current" by the clock
  (`lib/stats/homeView.ts`). The page is static (ISR without expiry) and the
  sync renders it only when rows change, so the server cannot know when a
  round is 24 h away or a game has started. It sends the few games the rule
  could pick (unplayed games of the next three rounds, the game of the last
  round) and the browser runs the same `pickFeatured` with its clock
  (`useClock`: server snapshot = the render's minute, so hydration matches).
  There is no live data yet: "live" means started, not played, < 3 h since
  tip-off; the score shows only once a sync has stored it, no quarters.
  All three card states have the same fixed rows, so swapping one for
  another after hydration does not shift the page. Times stay Belgrade, like
  every other page. No new cache entries or reads: the featured final's best
  player comes from the game entries the player of the round already reads.
  Follow-up on the same branch: club-color cards (winner's color, crest
  watermarks, a strip in both club colors) were tried and dropped: plain
  cards read better next to the rest of the page. Kept: a 3 px orange line
  on upcoming/final, a "why" chip (Derby from `DERBIES`, Top-4 clash, a win
  streak of 5+, else the places); the live rule in `lib/stats/live.ts` and
  `useClock` in `components/ui`, so every game row (`LiveTime`) shows
  "LIVE" by the browser's clock, never rendered on the server. xl:
  featured and player of the round beside the round (it spans both rows,
  the second row is 1fr), then one row of three equal columns starting
  level: MVP race | season leaders | standings.
- **Live game header** (`fix/game-live-header`): home and game rows said
  LIVE while the game page still showed "18:00 · Today" (Bešiktaš–Milano,
  16 Dec). The game page now uses the same rule (`liveStatus` = `isLiveAt` +
  `syncedScore`, through `useLive` → `useClock()`): `LiveCenter` in the
  header, the `StickyScoreBar` status and a calm `LiveNote` ("no live score
  yet") switch in the browser only, so the static HTML never says LIVE. The
  tabs stay Preview/H2H until `played`; after 3 h it is the scheduled view
  again, as on home. On a phone "In progress" and the tip-off are two lines
  (one line touched the club names at 390 px).
- **Warm pages after a sync** (`fix/warm-after-sync`): after a sync with
  changes the first visitor still saw the old home page and player pages
  (`revalidateTag("db", "max")` is stale-while-revalidate: the first request
  gets the stale page and only starts the new render). Kept `"max"`;
  `{ expire: 0 }` would make every first visit after a sync a blocking render
  (season reload from Neon, 1–3 s) and drop the stale page as a fallback when
  the DB fails. Instead the cron route requests up to 60 pages itself
  (`lib/sync/warm.ts`): global pages, the touched games, their clubs, and
  players whose row changed and who played (no DNP players, no
  `/games/team/<club>` for now). `runSync` returns `touched` (stats upsert now
  returns `person_code` instead of `1`). It waits for `/` to be STALE and then
  fresh (season entry refilled) and does the same for `/mvp`, so the other
  regenerations do not all reload the same entry; then 3 at a time, with a
  deadline inside `maxDuration`. `WARM_PAGES=off` turns it off (Vercel
  needs a Redeploy for env changes). The `[warm]` log line has an estimated
  Runtime Cache cost per page kind. In the browser `staleTimes.static` went
  from 5 min to 30 s (the minimum) so an open tab refetches prefetched pages sooner.
- **Evening sync every 15 min (Dec 2026, `feat/evening-sync`).** With one
  sync per hour a result reached the site up to ~90 min after the buzzer (the
  API sets `played` ~10 min after it). Vercel Schedules on Hobby allow every
  15 min (always a 15 min jitter, runs may overlap or be delivered twice; up
  to 100 static schedules per deployment), so a third schedule
  `*/15 18-22 * * *` calls `/api/cron/sync-evening`: typically +15–25 min,
  rarely ~+40. It first reads only the API schedule: without a game started
  in the last 6 h (or started in the last 48 h and still not `played`,
  `isGameEvening` in `lib/sync/evening.ts`) it stops with no Neon query. With
  games it runs a light sync: no clubs/rosters, the schedule it already has,
  box scores from the last 6 h. Cost with nothing new: 1 + N (≈0–5) API
  requests, 4 + N Neon requests; Neon stays awake ~5 min after each run (Free:
  fixed 5 min scale-to-zero), ≈0.3 CU-h per game evening on top of the hourly
  sync, ≈5–6 CU-h a month. Overlap: a partial unique index
  `sync_runs_one_running` allows one `running` row; `runSync` marks `running`
  rows older than 5 min (= maxDuration) failed and inserts with
  `ON CONFLICT DO NOTHING` in one transaction; no row → `skipped: "overlap"`
  (an `INSERT … WHERE NOT EXISTS` is not atomic). The warming result is now
  stored on the run (`warmed`, `warm_failed`, `warm_units`, `warm_ms`)
  because Hobby keeps runtime logs for 1 h; `db:last-sync` shows it.
- **Live recorder, second version (Dec 2026, `chore/live-recorder`).** Renamed
  to `npm run record:live -- --game <code>`. It can now be started hours ahead:
  it reads `utcDate` from game-v2 and waits until 10 min before tip-off
  (`--lead`). It never polls faster than the live endpoints' `max-age` (60 s)
  or a `Retry-After`, and a 429 pauses at least 2 min; game-v2's
  `max-age=7200` is ignored (CDN value, `played` flips within minutes). Stop
  rule simplified: 15 min after PBP `"EG"` or `played` (`--after-end`), at once
  when the game was already over, 4 h at most. Timers do not run while the
  computer sleeps, so a wait that ends > 30 s late is logged as a gap (and in
  `index.jsonl`). `--only header,playbyplay` limits the endpoints for a cheap
  test run.
- **Live box score (Dec 2026, `feat/live-box`).** `/api/live/game/[code]`
  answers Header + Boxscore of one game; the game page polls it instead of
  `/api/live` (the store's "focus", `useLiveBox`), so it is still one request
  per cycle. A code not live by the DB is a 404 without any API call, cached
  5 min, or 30 s when that game tips off within 10 min (`soon` in
  `liveGamesAt`), so a cached 404 cannot hide the first minutes. The score is
  the higher of Header and the box per team: they are cached apart and either
  can lead by a basket (fixture 176/09). The box tab exists only in the
  browser while live; after `played` the page renders the database's box
  score (the live one misses technical/flagrant fouls). Home: "+N more live"
  skips games whose live state is ended/final; the featured card shows the
  state ("Q4 · 08:44", "End Q1", "Halftime", "Final") under the score and no
  second clock in its corner.
- **Fewer prerendered pages (Dec 2026, `perf/fewer-prerender`).** The
  deployment was ~0.55 GB and filled Vercel Deployment Storage once: every
  played game page is ~1.8 MB of build output (HTML 0.8 MB, RSC 0.34 MB,
  segments 0.69 MB) and every player page ~0.5 MB. A production build now
  renders only the last 2 played rounds, the next round and unplayed games
  < 72 h ahead, plus the top 100 players by minutes (`lib/data/prerender.ts`);
  the rest render on first visit (`dynamicParams` on) and are cached as ISR.
  Local build: `.next/server` 597 MB → 247 MB (games 167 → 30 pages, players
  342 → 100). Before, unplayed games were never built ahead; now the next
  round is, and the warm-up after a sync requests up to 10 games tipping off
  within 24 h (`touched.upcoming`), after the played games, before clubs.
- **Live, second round (Dec 2026, `fix/live-round2`).** After the first real
  evening (22 Dec): one rule for what a live game shows (`liveAvailability`,
  `useLiveView`): skeleton until the first answer, then the score or "Live
  score unavailable right now". The clock no longer goes back when a CDN copy is older
  (`newerSnapshot`), with a 60 s way out, because referees do take baskets
  back. A player on the court with 0:00 is never "did not play" (`teamBox`
  `onCourt`). "4th" instead of "Q4" outside the quarters table. Live CDN
  `stale-while-revalidate` 30 → 15: oldest copy 45 s instead of 60, same bound
  on calls. `WARM_LIMIT` 60 → 90: two games need ~68 pages; at most ~690 more
  units per sync, roughly 4% of the monthly 1M at worst.
- **Play-by-play storage (Dec 2026, `feat/pbp-parse`).** Plays are one jsonb
  row per game (always read whole), shots and player periods are rows (queried
  over a season). No `games.pbp_synced_at`: a `game_pbp` row says the same, and
  existing tables stay untouched. Clutch is `period` 9 in the same table as the
  quarters, guarded by `sumPeriods` and a CHECK. Lineups are trusted when +/-
  equals the box score, not seconds: in game 112 the official minutes are off
  by one for the six players substituted right before overtime. Plan and next
  steps: `docs/plans/pbp.md`.
- **Play-by-play sync (Dec 2026, `feat/pbp-sync`).** Bad play-by-play never
  makes a run `partial`: health needs an `ok` run every 36 h. The backfill is
  TypeScript run through `tsx` with `--conditions=react-server` (makes
  `server-only` empty), so it shares the sync's code instead of copying it. No
  page reads the tables yet, so their changes do not invalidate the cache.
  Baskets out of order with the right final score are stored with
  `flowOk: false` in the jsonb (no migration), apart from `lineups_ok`.

## Known risks

- The imgproxy query parameters are not a documented API of the CDNs. If
  they stop working, images still load (originals), only heavier.
- Pages no longer expire on a timer. If a sync ever writes data without
  being counted as a change, pages stay stale until the next real change;
  `npm run db:last-sync` shows `changed`/`cache` for each run.
- Merging a schema change without `npm run db:migrate:prod` first deploys
  code that expects columns prod does not have. Migrations must be backward
  compatible, since prod runs the old code on the new schema until the
  deploy. The dev DB also drifts from prod data (no scheduled sync there).
- Game and player pages outside the prerendered set exist only after a first
  visit (or a warm-up). If the DB or the cache is down on that first visit,
  the visitor gets `error.tsx` instead of an older copy.
- Solved: the season cache entry outgrowing Next's 2 MB limit
  (`perf/season-cache`, see Decisions). Re-measure if something large is
  added to `SeasonData`; anything per game belongs in the per-player entry.

## Lessons (avoid repeating)

- Telling the owner to `git stash drop` lost work once (recovered with
  `git stash store`). Check local git state before any git instruction.
- PowerShell rejects `&&` — one command per line.
- Prettier reformats Tailwind classes and line breaks; after string-replace
  edits, re-read the file to confirm the edit landed.
- Health check once picked the oldest game because the schedule is newest
  first — always select by `utcDate`.
- `@types/node` had to be 22 for Vitest; Vitest config is `.mts` (ESM).
- Stale CSS in dev came from a stray `package-lock.json` in the user's home
  folder → fixed with `turbopack.root`.
- Postgres rejects `INSERT … ON CONFLICT DO UPDATE` that hits the same key
  twice in one statement; a transferred player is in two rosters. Dedupe rows
  before every upsert (`uniqueBy` in `lib/sync/rows.ts`).
- Two `NULL`s are distinct in a Postgres unique key by default; the roster
  stint key needs `NULLS NOT DISTINCT` or null start dates duplicate on every sync.
- Roster `startDate`/`endDate` have no time zone; we store them as UTC.
- `player_game_stats` keeps 0-second rows (squad membership), so every average
  must filter `seconds > 0` — go through `rowToBoxLine` + `averagesFromLines`.
- The league corrects box scores hours after a game (game 134: two players'
  PIR changed after the 04:22 sync). When comparing sources, fetch the API
  with `revalidate: 0`; the local dev fetch cache can be days old.
- `revalidateTag(tag, "max")` serves the stale entry on the first request
  after a sync and refreshes in the background — a check right after a sync
  needs a second request to see new data.
- In a route handler `revalidateTag` only queues the tag
  (`pendingRevalidatedTags`); Next applies it after the handler returns
  (`finalizeResponse` → `executeRevalidates`). Work that needs the
  invalidation live (warming) must run in `after()` and check for it.
- The bylaws' tiebreak text does not say what applies mid-season. Testing both
  readings against the official table of every round showed head-to-head is
  used only once the tied clubs have played all their mutual games; partial
  head-to-head matched 4 of 52 rounds. Check rules against real data.
- The API is behind Cloudflare: ~100 season-sized calls within minutes got
  429 (error 1015, `Retry-After` ~270 s) for the whole IP. Its CDN also once
  served XML for an `Accept: application/json` request. Scripts pause between
  calls, check `content-type` and honor `Retry-After`.
- React #418 on the home page only, only on Vercel: after ISR the server
  renders `/` with `usePathname()` = `/index`, so the header had no active
  link. `args[]=HTML` in the error means an element, not a text, differs;
  dev does not show it. Fixed with `sitePath` (`components/layout/nav.ts`).
- The v2 games `winner` field is the season's champion, not the game's winner.
- In Next 16 the dev server keeps `unstable_cache` entries in
  `.next/dev/cache` (fetch cache in `.next/dev/cache/fetch-cache`), not
  `.next/cache`; deleting `.next/cache` does not refresh dev data.
- Tailwind 4 puts arbitrary `max-[389px]:` rules before `max-lg:`, so
  `max-lg:w-10 max-[389px]:w-9` always gave 40 px: the narrower phone widths
  of the standings table never applied until they got `!`. Measure computed
  widths when a breakpoint width "does nothing".
- `core.autocrlf=true` + Prettier (LF) makes untouched files show as modified;
  `git add -A` normalizes them away, then check `git diff --cached --stat`.
- Crest corrections (`CREST_SCALE`, `CREST_FOCUS`) used a CSS `transform`,
  and the CDN was asked for the unscaled box (`sizes="64px"` for a crest drawn
  at 90 px): small enlarged crests (Panathinaikos at 20 px) looked soft and
  their stars seemed cut. Now `crestBox` places the image with top/left/size
  (layout, drawn sharp at its final size) and `ClubCrest` requests
  `width × scale` with x-descriptors. Playwright's `clip` screenshot was off
  by a few px after scrolling; screenshot the element itself to judge pixels.
