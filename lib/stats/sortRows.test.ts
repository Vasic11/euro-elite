import { describe, expect, it } from "vitest";

import { nextSort, sortRows } from "./sortRows";

type Item = { name: string; v: number | null };
const items: Item[] = [
  { name: "b", v: 2 },
  { name: "a", v: null },
  { name: "c", v: 5 },
  { name: "d", v: 2 },
];
const byName = (a: Item, b: Item) => a.name.localeCompare(b.name);

describe("sortRows", () => {
  it("sorts both ways and keeps missing values at the bottom", () => {
    expect(sortRows(items, (i) => i.v, "desc", byName).map((i) => i.name)).toEqual([
      "c",
      "b",
      "d",
      "a",
    ]);
    expect(sortRows(items, (i) => i.v, "asc", byName).map((i) => i.name)).toEqual([
      "b",
      "d",
      "c",
      "a",
    ]);
  });

  it("does not change the input", () => {
    sortRows(items, (i) => i.v, "desc");
    expect(items[0].name).toBe("b");
  });
});

describe("nextSort", () => {
  it("flips the same column and starts a new one from its best value", () => {
    expect(nextSort({ key: "pir", dir: "desc" }, "pir")).toEqual({
      key: "pir",
      dir: "asc",
    });
    expect(nextSort({ key: "pir", dir: "asc" }, "pts")).toEqual({
      key: "pts",
      dir: "desc",
    });
    expect(nextSort({ key: "pir", dir: "desc" }, "to", true)).toEqual({
      key: "to",
      dir: "asc",
    });
  });
});
