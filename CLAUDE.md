@AGENTS.md

# Euro Elite: project guide for Claude Code

EuroLeague stats site (players, teams, standings, form) built on the official
EuroLeague API. Live at https://euro-elite.vercel.app, repo `Vasic11/euro-elite`.
Portfolio project of a 3rd-year Software Engineering student (RAF) who wants to
learn through the work.

## How to work with the owner

- Reply in **Serbian, Latin script**. Code, comments, commit messages and the UI
  stay in **English**.
- Explain the *why* briefly when introducing a concept or pattern (he is
  learning), but don't lecture on things already done in this repo.
- He is on **Windows**: PowerShell (no `&&`, give commands one per line) and
  Git Bash. Local path `C:\Users\user\Desktop\euro-elite`.
- Before giving git commands, check the real local state (`git status`,
  `git stash list`, current branch). Never `git stash drop`, `reset --hard`,
  `push --force` or rewrite history without asking first.
- He can paste screenshots (Alt+V on Windows) — use them for UI feedback.
- `gh` is not installed (don't run it): after a push, give the link
  `https://github.com/Vasic11/euro-elite/compare/main...<branch>`.

## Workflow rules

- Never commit to `main`. One branch per task (`feat/…`, `fix/…`, `docs/…`),
  then a pull request. Vercel builds a preview per PR; merge triggers deploy.
- Before saying a task is done, run all four checks (same as CI):
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`.
  Run `npm run format` after edits (Prettier + Tailwind class sorting).
- After every UI change, with `npm run dev` running, run `npm run shots` for
  the pages you changed, at least 390 and 1280 in both themes, e.g.
  `npm run shots -- --page /players/012597 --width 390,1280` (in Git Bash
  prefix `MSYS_NO_PATHCONV=1`, otherwise `/path` becomes a Windows path).
  Read the PNGs in `screenshots/<width>-<theme>/` (`<name>.top.png` = first
  screen, readable; `<name>.png` = full page) and the problems it prints
  (overflow, console/page errors, broken images, status). Fix the obvious
  ones **before** asking the owner for a screenshot, and say in the report
  what you saw. Pages live in `scripts/shots-pages.mjs`; add new routes there.
  Touch gestures (dragging a panel, sticky bars during a real scroll) and
  motion still need a check on a real phone (screenshots use reduced motion).
- Commits: Conventional Commits (`feat(players): …`). On this project keep the
  Claude `Co-Authored-By` trailer. On *other* projects ask how to sign first.
- Small, reviewable PRs. Update `README.md` when structure or data flow changes.
- Schema changes: `npm run db:generate` → `npm run db:migrate` (DEV) → push →
  the Vercel Preview reads the dev DB → before merge the **owner** runs
  `npm run db:migrate:prod` → merge. Migrations must stay backward compatible
  (prod schema is ahead of prod code until the merge deploys).

## Security rules

- Two databases (separate Neon projects): `.env.local` = **DEV**
  (`euro-elite-dev`; `npm run dev`, tests, every script by default),
  `.env.production.local` = **PROD**, used only via the `:prod` scripts.
- **Claude never runs `:prod` scripts** (or `scripts/prod-db.mjs`); the owner
  does. They are denied in `.claude/settings.json`.
- Secrets live only in `.env.local` / `.env.production.local` (gitignored) and
  Vercel env settings. Claude never reads or edits any `.env*` file; the owner
  fills in values. Never print, read aloud, commit or paste `DATABASE_URL` or
  any token. `.env.example` lists variable names only.
- Validate every external response with Zod (`lib/euroleague/schemas.ts`).
- Code that touches the API or DB is `import "server-only"`.

## Commands

| Command | What |
| --- | --- |
| `npm run dev` | dev server (Turbopack) on :3000 |
| `npm run build` | production build (prerenders ~430 pages, hits the real API) |
| `npm run lint` / `typecheck` / `test` / `format:check` | CI checks |
| `npm run format` | fix formatting |
| `npm run shots` | headless Chromium screenshots (320/390/1024/1280/1920, light/dark) + layout checks against `BASE_URL` (default :3000, dev server must run); `-- --page <path> --width 390,1280 --theme dark` to narrow, `--dpr 3` for a 3x phone (also flags blurry player photos) |
| `npm run db:generate` / `db:migrate` / `db:studio` | Drizzle migrations (direct `DATABASE_URL`) and table browser, DEV DB |
| `npm run db:last-sync` / `db:backfill-history` | last syncs / past seasons for H2H, DEV DB |
| `npm run db:backfill-pbp` | play-by-play of played games that have none, DEV DB; resumable, `-- --dry-run`, `--limit 5`, `--game 144`; prints table sizes |
| `npm run db:migrate:prod` / `db:studio:prod` / `db:last-sync:prod` / `db:backfill-history:prod` / `db:backfill-pbp:prod` | same on PROD via `scripts/prod-db.mjs` (banner + 5 s wait); **owner only** |

## Stack (versions matter — Next 16 differs from training data)

Next.js 16.2 App Router + Turbopack, React 19, TypeScript, Tailwind CSS 4
(`@theme` tokens in `app/globals.css`), Zod 4, framer-motion, Vitest, Prettier.
Read `node_modules/next/dist/docs/` before using a Next API you're unsure of.
Next 16 facts already used here: `params`/`searchParams` are Promises,
`unstable_retry` in `error.tsx`, `template.tsx` for page transitions,
`generateStaticParams` in a layout, route handlers not cached by default,
`turbopack.root` set in `next.config.ts` (a stray lockfile in the user's home
folder confused root detection), the dev server's cache (`unstable_cache`
entries) is in `.next/dev/cache`, not `.next/cache`: delete that folder to
see fresh data in dev.

## Architecture

```
app/            routes; pages are Server Components that fetch data
components/     UI by feature (players/, teams/, games/, standings/, home/, ui/)
lib/data/       what pages import: players, games, standings; assemble.ts (pure, tested)
lib/euroleague/ everything that knows the EuroLeague API (fetch, schemas); used by sync + health
lib/stats/      pure functions (aggregation, form, standings, leaders) + tests
lib/stats/pbp/  play-by-play: parse, lineups, shots, periods, check, encode (pure, tested;
                stored by the sync, no page reads it yet, plan in docs/plans/pbp.md)
lib/db/         Drizzle schema (10 tables), getDb(), queries.ts (season read), health.ts,
                history.ts (H2H of past seasons, tag "history")
lib/sync/       API → DB: rows.ts (pure mapping + rules, tested), run.ts (runSync),
                pbp.ts + pbpRows.ts (play-by-play step, shared with the backfill)
scripts/        last-sync.mjs (`npm run db:last-sync`), backfill-history.mjs
                (`npm run db:backfill-history`, pure part history-rows.mjs),
                backfill-pbp.ts (`npm run db:backfill-pbp`, runs lib/sync/pbp.ts via tsx),
                prod-db.mjs (`:prod` wrapper, pure part db-target.mjs),
                screenshots.mjs (`npm run shots`, pure part shots-pages.mjs),
                vercel-ignore.mjs (`ignoreCommand` in vercel.json: Vercel skips
                `dependabot/*` branches, pure part build-filter.mjs)
drizzle/        generated SQL migrations, committed
.github/        ci.yml (checks on every push), health.yml (daily /api/health),
                sync.yml (manual "Run workflow" → /api/cron/sync),
                dependabot.yml (weekly npm + actions)
```

DB sync: Vercel Schedules (`vercel.json` `schedules`, beta: hourly 18:05–23:05
UTC and 04:00 UTC, GET, 15 min jitter on Hobby) → `/api/cron/sync` (Bearer `CRON_SECRET`) →
`runSync()`: upsert clubs, rosters, schedule, then box scores of played games
that are missing or from the last 3 days, each game in one `db.batch`. Plus
`*/15 18-22` → `/api/cron/sync-evening` → `runEveningSync()`: API schedule
only, `isGameEvening` (`lib/sync/evening.ts`: a game started < 6 h ago, or
< 48 h and not played) false → `skipped: "no-games"` with no Neon query; else
`runSync({ mode: "evening" })` (no clubs/rosters, box scores < 6 h). One sync
at a time: partial unique index `sync_runs_one_running`, `claimRun` marks
`running` rows > 5 min old failed and inserts `ON CONFLICT DO NOTHING`
(`lib/sync/claim.ts`) → `skipped: "overlap"`. Both routes share
`lib/sync/cronRoute.ts`. Last step, `syncPbp`: play-by-play and shots of up to
12 games without a `game_pbp` row (evening: 2) plus one refresh per game 14 h
after tip-off. It never throws and never changes the run's status (a bad game
would block the "ok" run `/api/health` needs): problems go to
`sync_runs.error`. Its rows are not in `rows_changed`, so they mark no page
stale until a page reads them. Upserts
only touch rows whose values differ (`lib/sync/upsert.ts`, `IS DISTINCT FROM` +
`RETURNING`); `revalidateTag("db", "max")` runs only when rows changed
(`sync_runs.rows_changed`, `cache_invalidated`) — every stale entry costs
Vercel Runtime Cache writes. Then, in production only, the route warms up to
90 pages in `after()` (`lib/sync/warm.ts` picks them from `runSync`'s
`touched`, `lib/sync/warmPages.ts` waits for `/` to be STALE then fresh, then
3 at a time), log line `[warm] … units≈N`, also stored on the run (`sync_runs.warmed`,
`warm_failed`, `warm_units`, `warm_ms`, shown by `db:last-sync`); `WARM_PAGES=off` disables it
(needs a Vercel Redeploy). `staleTimes.static` is 30 s.

Data flow: API → sync → Neon → `lib/db/queries.ts` (`getCompactSeasonFromDb`:
the whole season as ONE `unstable_cache` entry, key `season-db-v10`, tag `"db"`,
with per-player/club totals summed in SQL instead of raw box lines (every box
score column, for the club page), stored
compact (`lib/data/seasonCache.ts`: clubs by code, long lists as tables,
~160 KB instead of ~513 KB; Vercel counts every cache read in 8 KB units and
every render reads this entry); `getSeason` expands it back to `SeasonData`;
form, game log and stat tables read a small per-player entry,
`getPlayerGamesFromDb` (the player page reads only these two entries, ~23
units per render; its tabs Overview / Game log / Stats / Info reuse `GameTabs`
with `stickUnder="navbar"`, hashes `#log`, `#stats`, `#info`; a stuck tab bar on a phone
shows `BackIcon` (`back` prop) and hides the floating Back pill via `data-tabs-stuck` on `<html>`;
the Overview's "Next game" comes from the season schedule, no extra read; the
Form card is colored by trend and its window adds DNP columns from
`roundSlots` via `formColumns`); the game page reads one ~10 KB entry per game,
`getGameFromDb` (key `game-v4`: also arena capacity and referees from
`games.venue_capacity` / `games.referees`, shown in "Match information"), after checking the code exists in the season schedule so a
made-up URL never writes a cache entry; the game center tabs (played:
Overview, Box score, Statistics, H2H; scheduled: Preview, H2H) are one
static page, every panel rendered on the server and `GameTabs` only
toggling which is visible (active tab in the URL hash: `#box`, `#stats`,
`#h2h`, old `#box-score`/`#team-stats` still work; `GameTabLink` opens a tab
from inside a panel); the box score renders twice (full table from `lg`,
`BoxScoreMobile` with one team and one column group below it; its `BoxGroupTable`
and `ScrollShadow` are shared with the player game log), a player's
name opens `PlayerPanel` (native `<dialog>`), "in N days" is computed in the
browser (`RelativeDay`), so nothing time-based is frozen into the page; the
pre-game overview (`getGamePreview`) is computed from the season entry only; the games index `/games`,
`/games/round/[n]`, `/games/date/[day]` (Belgrade `dayKey`, "By date" opens the
first game day >= today), `/games/team/[code]` reads only the season entry;
`/games/round/[n]` and `/games/date/[day]` keep `dynamicParams` on so rounds/days added later render,
param checked against the schedule → `notFound()`; `/teams/[code]` (one page, hash
tabs Overview/`#roster`/`#games`/`#stats`/`#standings`, old subroutes are 308
redirects in `next.config.ts`, display math in `lib/stats/teamView.ts`)
and `/games/team/[code]` have `dynamicParams = false`, so an unknown club is a
404 without reading anything) → `lib/data/*`
(`assemble.ts` builds `Player`/`Team` with `lib/stats`) → server page → client
components only where state/animation is needed. The Stats section (`/stats`
Leaders, `/players`, `/teams`, `/standings`, `/mvp`) reads only the season
entry (MVP also `mvp-v1`); each page wraps itself in `StatsShell` (no shared
layout: `/players/[code]` and `/teams/[code]` must not get the menu). The
Players and Teams tables are `components/stats/DataTable` with columns from
`lib/stats/tableColumns.ts`; player seasons are summed over clubs
(`playersTableView.ts`) and sent to the browser packed as number lists; sort
and mode of `/players` live in the query, read in the browser
(`useQueryParams`), so the page stays static; so do the category and mode of
Leaders (`/stats?cat=3p&mode=totals`), whose percentage lists also show
made–attempted (per game or totals, `formatShotSplit`). `/standings` on a phone shows
one column group at a time (Basic / Points / Form, fixed table, never
scrolls) plus All / Home / Away tables, and a "View" menu (Standard, Games
behind, Calendar, Margins, Streaks; `lib/stats/standingsView.ts`, data from the
season entry via `getStandingsViews`, view and venue in the query like
`/players`; Calendar scrolls sideways inside the card with the club sticky); `/mvp` puts the leader in `MvpHero`
and switches Month / Season on a phone. A club's name in the UI is always
`team.shortName` (the sponsor name only in page titles). Components never use raw API
or DB shapes. Navigation reads the path through `sitePath(usePathname())`: on
Vercel the server's pathname of `/` after ISR is `/index` (React #418). Rendering: ISR with no time-based expiry (no `revalidate` on the
caches); pages refresh only after a sync that changed rows. Production builds
prerender only some game and player pages (`lib/data/prerender.ts`: last 2
played rounds + next round + unplayed games < 72 h; top 100 players by
minutes), since building all of them filled Vercel Deployment Storage; the
rest render on first visit (`dynamicParams` on) and are cached like any ISR
page; the warm-up after a sync adds up to 10 games tipping off < 24 h
(`warmUpcomingCodes` → `touched.upcoming`). Preview builds
prerender a 20-player and 20-game sample and 3 rounds / 3 MVP months
(`lib/data/previewSample.ts`); club pages are always built in full. Images use a custom
loader (`lib/images/cdnLoader.ts`): the EuroLeague CDNs (imgproxy) resize, not
Vercel Image Optimization.
Analytics: Vercel Web Analytics (`<Analytics />` from `@vercel/analytics/next`
in `app/layout.tsx`), pageviews only, no custom events (Hobby), no cookies,
50k events/month on Hobby.
Home (`/`): season bar, featured game and default round follow the
browser's clock (`useClock` + pure `lib/stats/homeView.ts`), from the season
entry; the server only sends the candidate games, so nothing time-based is
frozen into the static page. No live data: "live" is derived (started, not
played, < 3 h; `lib/stats/live.ts`), shown on the featured card, in every
game row (`LiveTime`) and on the game page (header `LiveCenter`,
`LivePeriods`, `StickyScoreBar`), all via `components/games/useLiveView`:
score, skeleton until the first answer (10 s at most), tip-off while the API
says pregame, else "Live score unavailable right now" (`liveAvailability`).
Live: `/api/live` (Header of every game live by the DB) and, on the game page
instead of it, `/api/live/game/[code]` (Header + Boxscore, 404 without any API
call unless the DB sees that code live; `lib/live/scores.ts`, memo 15 s per
endpoint and game, one 429 pause; nothing live → CDN 30 s if a game starts
< 10 min, 300 s < 2 h, else 1800 s). `LIVE_SCORES=off` (needs a Redeploy):
both routes answer `off` with no DB/API, the browser stops polling. A game
turning `final` makes `LiveFinalRefresh` (root layout) `router.refresh()` at
+2/6/12/20 min until the page has it `played`. Live states say "4th · 03:06"
(`periodLabel`; condensed "Q4" reads "04"), only the points-by-quarter table
says "Q4" (`PeriodText`). `newerSnapshot` refuses an answer older than the
one shown (CDN copies differ), unless the server insists for 60 s. The browser store `useLiveScore.ts` polls
one of them: `useLiveBox` (from `LiveGameTabs`) focuses the game. Score per
team = the higher of Header and box (`mergeLiveScore`). Dev: `LIVE_FIXTURES`
(`lib/live/devFixtures.ts`) serves recorded fixtures to both routes.
`/api/health` is dynamic: API checks + last `ok` sync < 36 h, returns 200/503.

Head-to-head history: past seasons (E2000 → last season) are in
`history_games`, filled only by `npm run db:backfill-history` (the sync never
touches it). `getPairHistoryFromDb` (`lib/db/history.ts`, key `h2h-history-v2` +
season + `pairKey`, ~1 KB each) caches one pair's summary, read with a query
for only that pair, under its **own tag `"history"`**, so
`revalidateTag("db")` never drops it;
`getHeadToHead` (`lib/data/h2h.ts`) adds this season from the season entry,
never counting the game itself. Club identity is the code, except
`CLUB_ALIASES` in `lib/stats/h2h.ts` (`ULK` until E2005 = Ülkerspor). Season
rollover: backfill the finished season, then change `EUROLEAGUE_SEASON`.

Details for the API live in `.claude/rules/euroleague-api.md`; UI and design
rules in `.claude/rules/ui.md` (both load automatically for matching files).
Project history, decisions and lessons: `docs/HISTORY.md` — read it when the
reason behind something is unclear.

## Roadmap (agreed order)

1. **Database** (Neon Postgres, Frankfurt, already created; `DATABASE_URL` and
   `DATABASE_URL_POOLED` in `.env.production.local` for prod, in `.env.local`
   for the separate dev project `euro-elite-dev`) with Drizzle: clubs, players,
   player-club history (transfers), schedule, full box score per player per
   game. Nightly sync (Vercel Cron) from the API; site reads from DB; health
   check keeps working. Branch `feat/database`.
   **PR 1 done** (schema, migration, sync). **PR 2 done** (`feat/db-reads`):
   pages read from DB, health checks the last `ok` sync (< 36 h), evening
   sync via GitHub Actions, `npm run db:last-sync`.
2. Detailed player stat tables like euroleague.net: season totals/averages and
   per game, all box score columns (2FG/3FG/FT made-att-%, OREB/DREB, AST, STL,
   TO, BLK for/against, fouls committed/drawn, PIR, minutes as mm:ss), sticky
   first column on mobile.
3. Live scores (poll every 20–30 s only while a game is in progress).
4. Fantasy corner: next-round projections, best team for a budget
   (knapsack/ILP + captain), transfer tips, schedule difficulty, coaches.
   Prices are not in the official API — find the source first.
5. Hardening: **done in `chore/hardening`:** LF via `.gitattributes`, Next
   16.4.6, Dependabot, security headers (no CSP). Still open: branch protection
   on `main`, CSP, rate limit on `/api/health`.

## Which skill or tool to use

Pick the most specific one that fits; check `/skills` and `/plugin` for what is
installed.

- New or reshaped UI, visual direction → a frontend design skill
  (`frontend-design`), together with `.claude/rules/ui.md`.
- Motion, transitions, hover effects → an animation skill if installed
  (`animate`, `emil-design-eng`); otherwise framer-motion with restraint.
- Mobile feel (tap states, 100vh, sticky hover) → `mobile-native` if installed.
- Charts (PIR trend, radar, shooting) → `dataviz` if installed: one axis,
  thin marks, legend for ≥2 series, colors validated.
- Reviewing a PR or diff → `code-review` plugin / `/review`; security-sensitive
  change (DB, cron, env, API route) → also a security review.
- Exploring a lot of code → a subagent, so the main context stays small.
- Database work → read Drizzle and Neon docs first (they change often).
