import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { clubs, games } from "@/lib/db/schema";

import { changedWhere, setFromExcluded, shouldInvalidateCache } from "./upsert";

const dialect = new PgDialect();
const render = (where: ReturnType<typeof changedWhere>) => dialect.sqlToQuery(where).sql;

describe("changedWhere", () => {
  it("compares every overwritten column with IS DISTINCT FROM", () => {
    const where = render(changedWhere(clubs, ["code"]));
    for (const column of [
      "name",
      "abbreviated_name",
      "editorial_name",
      "tv_code",
      "crest_url",
    ]) {
      expect(where).toContain(
        `"clubs"."${column}" IS DISTINCT FROM excluded."${column}"`,
      );
    }
    expect(where).toContain(" or ");
  });

  it("never compares conflict keys or updated_at", () => {
    const where = render(changedWhere(clubs, ["code"]));
    expect(where).not.toContain(`"clubs"."code"`);
    expect(where).not.toContain("updated_at");
  });

  it("leaves out bookkeeping columns kept out of the update", () => {
    const where = render(
      changedWhere(games, ["seasonCode", "gameCode", "boxScoreSyncedAt"]),
    );
    expect(where).not.toContain("box_score_synced_at");
    expect(where).toContain(`"games"."played" IS DISTINCT FROM excluded."played"`);
  });

  it("compares the match info columns of games", () => {
    // The first sync after they are added fills them once; later runs see no change.
    const where = render(
      changedWhere(games, ["seasonCode", "gameCode", "boxScoreSyncedAt"]),
    );
    for (const column of ["referees", "venue_capacity"]) {
      expect(where).toContain(
        `"games"."${column}" IS DISTINCT FROM excluded."${column}"`,
      );
    }
  });

  it("covers the same columns as setFromExcluded, minus updated_at", () => {
    const set = Object.keys(setFromExcluded(clubs, ["code"]));
    const where = render(changedWhere(clubs, ["code"]));
    const compared = where.match(/IS DISTINCT FROM/g)?.length ?? 0;
    expect(set).toContain("updatedAt");
    expect(compared).toBe(set.length - 1);
  });
});

describe("shouldInvalidateCache", () => {
  it.each([
    [0, false],
    [1, true],
    [250, true],
  ])("%i changed rows -> %s", (changed, expected) => {
    expect(shouldInvalidateCache(changed)).toBe(expected);
  });
});
