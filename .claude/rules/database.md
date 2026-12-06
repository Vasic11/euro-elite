---
paths:
  - "lib/db/**"
  - "lib/sync/**"
  - "drizzle/**"
  - "drizzle.config.ts"
  - "scripts/**"
  - "package.json"
---

# Database: dev vs prod

- Two separate Neon projects. `.env.local` = **DEV** (`euro-elite-dev`):
  `npm run dev`, tests and every `db:*` script by default.
  `.env.production.local` = **PROD**, read only by `scripts/prod-db.mjs`
  (the `:prod` scripts). Vercel: Production env → prod DB, Preview env → dev DB.
- Never read, print or edit any `.env*` file (including `.env.example`
  unless the owner asks); the owner fills in values.
- **Never run `:prod` scripts or `scripts/prod-db.mjs`** (denied in
  `.claude/settings.json`). When prod needs a migration or backfill, tell the
  owner the exact command, e.g. `npm run db:migrate:prod`.
- Migration flow: edit `lib/db/schema.ts` → `npm run db:generate` →
  `npm run db:migrate` (dev) → push → Preview reads dev → owner runs
  `npm run db:migrate:prod` before merge → merge. Keep migrations backward
  compatible (add, don't drop or rename in the same PR): prod runs the old code
  on the new schema until the deploy.
- A new script that touches the DB gets a `:prod` twin in `package.json`:
  `node scripts/prod-db.mjs <script>`. It must read the URL from
  `process.env` only and never print it (`hostLabel` in `scripts/db-target.mjs`
  is the only safe way to show which host).
- `drizzle.config.ts` loads `.env.local` unless `DB_TARGET=prod` (set by the
  wrapper), so dev values never leak into a prod run.
- The dev DB is not synced on a schedule (Vercel Schedules run on production
  only). Local sync: `npm run dev`, then
  `curl.exe -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/cron/sync`.
