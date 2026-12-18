import { describe, expect, it } from "vitest";

import { claimResult, STALE_RUN_MS, staleRunCutoff } from "./claim";

describe("staleRunCutoff", () => {
  it("is five minutes before now", () => {
    const now = new Date("2026-12-18T21:00:00Z");
    expect(staleRunCutoff(now).toISOString()).toBe("2026-12-18T20:55:00.000Z");
    expect(STALE_RUN_MS).toBe(300_000);
  });
});

describe("claimResult", () => {
  it("skips when the insert hit the one-running index", () => {
    expect(claimResult([])).toEqual({ skipped: "overlap" });
  });

  it("returns the id of the inserted row", () => {
    expect(claimResult([{ id: 7 }])).toEqual({ runId: 7 });
  });
});
