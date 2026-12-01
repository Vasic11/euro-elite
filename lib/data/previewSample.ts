/**
 * Preview deployments (one per pull request push) prerender only a sample of
 * player and game pages: enough to prove the pages still build from the database,
 * without ~400 cache writes per push. Production still builds every page.
 */

/** Players every preview build renders: the ones we used to check edge cases. */
export const PREVIEW_PLAYERS = ["014220", "009664", "014196"];

/**
 * Games every preview build renders (E2026 game codes): 66 went to overtime,
 * 119 has no attendance (the API sends 0), 140 is the latest round.
 */
export const PREVIEW_GAMES = ["66", "119", "140"];

export const PREVIEW_SAMPLE_SIZE = 20;

/** True on a Vercel preview deployment (also during its build). */
export function isPreviewBuild(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

/**
 * Up to `size` codes: the `mustHave` ones that exist first, then the rest in
 * code order, so the same data always gives the same sample. No duplicates.
 */
export function previewSample(
  codes: string[],
  mustHave: string[] = PREVIEW_PLAYERS,
  size: number = PREVIEW_SAMPLE_SIZE,
): string[] {
  const all = new Set(codes);
  const first = mustHave.filter((code) => all.has(code));
  const rest = [...all].filter((code) => !first.includes(code)).sort();
  return [...new Set(first), ...rest].slice(0, size);
}
