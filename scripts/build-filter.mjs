// Pure part of scripts/vercel-ignore.mjs (Vercel's Ignored Build Step). No
// I/O here, so it is tested (build-filter.test.ts).

/** Branches Vercel never builds: Dependabot's, whose PRs CI already checks. */
export const SKIPPED_PREFIXES = ["dependabot/"];

/**
 * True when Vercel should skip the build of this branch. A missing branch
 * (a local run, a deploy not from git) is built.
 * @param {string | undefined} branch `VERCEL_GIT_COMMIT_REF`
 */
export function shouldSkipBuild(branch) {
  return branch != null && SKIPPED_PREFIXES.some((prefix) => branch.startsWith(prefix));
}
