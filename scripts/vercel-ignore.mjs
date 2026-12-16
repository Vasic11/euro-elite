// Vercel's Ignored Build Step (`ignoreCommand` in vercel.json). Vercel runs it
// before every build: exit 0 cancels the build, exit 1 lets it run. Skips
// dependabot/* branches; main and our own branches build as before.
import { shouldSkipBuild } from "./build-filter.mjs";

const branch = process.env.VERCEL_GIT_COMMIT_REF;
const skip = shouldSkipBuild(branch);
console.log(
  `Branch ${branch ?? "(not set)"}: ${skip ? "skipping the build" : "building"}`,
);
process.exit(skip ? 0 : 1);
