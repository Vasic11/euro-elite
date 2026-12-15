import { describe, expect, it } from "vitest";

import type { StatRow } from "./boxScore";
import {
  pickColumns,
  playerShotColumns,
  playerStatColumns,
  sortKeyOf,
  teamColumns,
} from "./tableColumns";
import type { TeamTableLine } from "./teamView";

const row: StatRow = {
  mode: "averages",
  games: 10,
  starts: 8,
  values: {
    seconds: 1694,
    points: 15.26,
    twoMade: 4.2,
    twoAttempted: 8,
    threeMade: 1.5,
    threeAttempted: 4,
    ftMade: 2,
    ftAttempted: 2.5,
    offRebounds: 1,
    defRebounds: 3,
    rebounds: 4,
    assists: 2,
    steals: 1,
    turnovers: 1.5,
    blocks: 0.3,
    blocksAgainst: 0.2,
    foulsCommitted: 2.4,
    foulsDrawn: 3.1,
    plusMinus: 2.5,
    pir: 17.04,
  },
  twoPct: 52.5,
  threePct: 37.5,
  ftPct: 80,
};

type Item = { row: StatRow | null };
const columns = playerStatColumns<Item>((i) => i.row);
const col = (key: string) => pickColumns(columns, [key])[0];

describe("playerStatColumns", () => {
  it("formats per-game numbers, minutes, made-attempted and plus-minus", () => {
    expect(col("pts").text({ row })).toBe("15.3");
    expect(col("min").text({ row })).toBe("28:14");
    expect(col("2ma").text({ row })).toBe("4.2-8.0");
    expect(col("2p").text({ row })).toBe("52.5");
    expect(col("pm").text({ row })).toBe("+2.5");
    expect(col("pir").value({ row })).toBe(17.04);
  });

  it("shows a dash and sorts last without games", () => {
    expect(col("pts").text({ row: null })).toBe("—");
    expect(col("pts").value({ row: null })).toBeNull();
  });

  it("phone shooting columns sort like the percentage column", () => {
    const [two] = playerShotColumns<Item>((i) => i.row);
    expect(sortKeyOf(two)).toBe("2p");
    expect(two.value({ row })).toBe(52.5);
    expect(two.sub?.({ row })).toBe("52.5%");
  });
});

describe("teamColumns", () => {
  const line = {
    mode: "averages",
    wins: 9,
    losses: 5,
    games: 14,
    boxed: 14,
    values: { points: 84.36, pointsAllowed: 80, pointDiff: 4.36 },
    twoPct: null,
    threePct: null,
    ftPct: null,
  } as unknown as TeamTableLine;
  const team = (key: string) => teamColumns().find((c) => c.key === key)!;

  it("shows the record, a signed difference and fewer allowed points as better", () => {
    expect(team("wl").text(line)).toBe("9-5");
    expect(team("diff").text(line)).toBe("+4.4");
    expect(team("opp").lowerIsBetter).toBe(true);
  });
});
