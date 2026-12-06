// Pure helpers for scripts/prod-db.mjs. No I/O here, so it is tested
// (db-target.test.ts).

/** The env file with the production database; read only by scripts/prod-db.mjs. */
export const PROD_ENV_FILE = ".env.production.local";

/** The connection variables whose host the prod banner shows. */
export const DB_URL_VARS = ["DATABASE_URL", "DATABASE_URL_POOLED"];

/**
 * The first label of a connection string's host, e.g. "ep-cool-name-123456"
 * or "ep-cool-name-123456-pooler" for a Neon URL. Never returns the user,
 * password, path or query, so it is safe to print.
 * @param {string | undefined} url
 */
export function hostLabel(url) {
  if (!url) return "(not set)";
  try {
    const host = new URL(url).hostname;
    return host ? host.split(".")[0] : "(invalid URL)";
  } catch {
    return "(invalid URL)";
  }
}

/**
 * The lines of the warning printed before anything runs against prod.
 * @param {Record<string, string | undefined>} env
 */
export function prodBanner(env) {
  return [
    "",
    "  ==========================  PROD DATABASE  ==========================",
    ...DB_URL_VARS.map((name) => `  ${name.padEnd(20)} -> ${hostLabel(env[name])}`),
    "  ====================================================================",
    "",
  ];
}
