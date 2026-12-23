// node scripts/prod-db.mjs [node options] <script> [args...]
//
// Runs a Node script against the PRODUCTION database, used by the `:prod` npm
// scripts (db:migrate:prod, db:studio:prod, ...). The default `.env.local` is
// the dev database; this loads .env.production.local instead, overriding
// anything already in the environment, sets DB_TARGET=prod (so
// drizzle.config.ts skips .env.local), prints a PROD DATABASE banner with the
// host name only (never the password) and waits a few seconds so Ctrl+C can
// abort. Only the owner runs it, on purpose.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { PROD_ENV_FILE, prodBanner } from "./db-target.mjs";

const WAIT_SECONDS = 5;

const [script, ...args] = process.argv.slice(2);
if (!script) {
  console.error("Usage: node scripts/prod-db.mjs <script> [args...]");
  process.exit(1);
}

// Node options may come before the script: name the file, not the first option.
const label = [script, ...args].find((arg) => /\.[cm]?[jt]s$/.test(arg)) ?? script;

let fileText;
try {
  fileText = readFileSync(PROD_ENV_FILE, "utf8");
} catch {
  console.error(
    `${PROD_ENV_FILE} not found: create it with the production database URLs.`,
  );
  process.exit(1);
}

const env = { ...process.env, ...parseEnv(fileText), DB_TARGET: "prod" };

const red = (s) => (process.stdout.isTTY ? `\x1b[1;31m${s}\x1b[0m` : s);
for (const line of prodBanner(env)) console.log(red(line));

for (let s = WAIT_SECONDS; s > 0; s--) {
  process.stdout.write(`  Running "${label}" on PROD in ${s} s (Ctrl+C to abort)...\r`);
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
process.stdout.write("\n\n");

const result = spawnSync(process.execPath, [script, ...args], { stdio: "inherit", env });
if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
