import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LiveGames } from "@/lib/live/liveGames";
import type { LiveResponse } from "@/lib/stats/liveView";

// The database is mocked: the route never touches Neon in tests.
const getLiveGames = vi.fn<(now?: number) => Promise<LiveGames>>();
vi.mock("@/lib/live/liveGames", () => ({ getLiveGames }));

const fixture = (moment: string) =>
  readFileSync(
    new URL(`../../../fixtures/live/176/${moment}-header.json`, import.meta.url),
  );

/** Fake upstream: every call answers with the next body (or a status). */
function stubApi(...answers: (Buffer | number)[]) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: URL | string) => {
    calls.push(String(url));
    const answer = answers.length > 1 ? answers.shift()! : answers[0];
    if (typeof answer === "number") {
      return new Response("rate limited", {
        status: answer,
        headers: { "retry-after": "300" },
      });
    }
    return new Response(new Uint8Array(answer), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

const live = (...codes: number[]): LiveGames => ({
  live: codes.map((gameCode) => ({ gameCode, date: "2026-12-18T17:30:00Z" })),
  soon: [],
  startsSoon: false,
  startsWithin2h: false,
});

/** A fresh module each test: the in-memory memo and back-off start empty. */
async function call() {
  const { GET } = await import("./route");
  const res = await GET();
  return { res, body: (await res.json()) as LiveResponse };
}

beforeEach(() => {
  vi.resetModules();
  getLiveGames.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse("2026-12-18T18:03:05Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/live", () => {
  it("no live game, none within 2 h: empty list, cached 30 min, no API call", async () => {
    getLiveGames.mockResolvedValue({
      live: [],
      soon: [],
      startsSoon: false,
      startsWithin2h: false,
    });
    const calls = stubApi(fixture("03-q2-box-ahead"));
    const { res, body } = await call();
    expect(body).toEqual({ games: [] });
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=1800");
    expect(calls).toHaveLength(0);
  });

  it("no live game, one tips off within 2 h: empty list, cached 5 min", async () => {
    getLiveGames.mockResolvedValue({
      live: [],
      soon: [],
      startsSoon: false,
      startsWithin2h: true,
    });
    const { res } = await call();
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=300");
  });

  it("a game about to start: empty list cached only 30 s", async () => {
    getLiveGames.mockResolvedValue({
      live: [],
      soon: [999],
      startsSoon: true,
      startsWithin2h: true,
    });
    stubApi(fixture("03-q2-box-ahead"));
    const { res } = await call();
    expect(res.headers.get("cache-control")).toContain("s-maxage=30,");
  });

  it("two live games: one Header each, state from liveState", async () => {
    getLiveGames.mockResolvedValue(live(176, 179));
    const calls = stubApi(fixture("03-q2-box-ahead"), fixture("04-halftime"));
    const { res, body } = await call();
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=30, stale-while-revalidate=15",
    );
    expect(calls).toEqual([
      "https://live.euroleague.net/api/Header?gamecode=176&seasoncode=E2026",
      "https://live.euroleague.net/api/Header?gamecode=179&seasoncode=E2026",
    ]);
    expect(body.games).toEqual([
      {
        gameCode: 176,
        phase: "live",
        period: 2,
        clock: "06:42",
        score: [23, 31],
        quarters: [
          [20, 25],
          [3, 6],
        ],
      },
      expect.objectContaining({ gameCode: 179, phase: "halftime", score: [38, 45] }),
    ]);
  });

  it("reuses a Header for 15 s, then asks again", async () => {
    getLiveGames.mockResolvedValue(live(176));
    const calls = stubApi(fixture("03-q2-box-ahead"), fixture("04-halftime"));
    const { GET } = await import("./route");
    await GET();
    vi.setSystemTime(Date.now() + 10_000);
    const second = (await (await GET()).json()) as LiveResponse;
    expect(calls).toHaveLength(1);
    expect(second.games[0].phase).toBe("live");
    vi.setSystemTime(Date.now() + 10_000);
    const third = (await (await GET()).json()) as LiveResponse;
    expect(calls).toHaveLength(2);
    expect(third.games[0].phase).toBe("halftime");
  });

  it("a 429 serves the last good score, cached 2 min, and pauses the API", async () => {
    getLiveGames.mockResolvedValue(live(176));
    const calls = stubApi(fixture("03-q2-box-ahead"), 429);
    const { GET } = await import("./route");
    await GET();
    vi.setSystemTime(Date.now() + 20_000);
    const res = await GET();
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=120");
    expect(((await res.json()) as LiveResponse).games[0].score).toEqual([23, 31]);
    expect(calls).toHaveLength(2);
    // Retry-After 300 s: no call 2 min later, the last good score again.
    vi.setSystemTime(Date.now() + 120_000);
    const paused = (await (await GET()).json()) as LiveResponse;
    expect(calls).toHaveLength(2);
    expect(paused.games[0].score).toEqual([23, 31]);
  });

  it("an API error without a previous score leaves the game out", async () => {
    getLiveGames.mockResolvedValue(live(176));
    stubApi(500);
    const { res, body } = await call();
    expect(body).toEqual({ games: [] });
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=120");
  });

  it("the empty pre-game body is a pregame state, not an error", async () => {
    getLiveGames.mockResolvedValue(live(176));
    stubApi(Buffer.from(""));
    const { res, body } = await call();
    expect(body.games[0]).toMatchObject({ gameCode: 176, phase: "pregame", score: null });
    expect(res.headers.get("cache-control")).toContain("s-maxage=30,");
  });

  it("a database error: empty list, cached 2 min", async () => {
    getLiveGames.mockRejectedValue(new Error("Neon down"));
    const calls = stubApi(fixture("03-q2-box-ahead"));
    const { res, body } = await call();
    expect(body).toEqual({ games: [] });
    expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=120");
    expect(calls).toHaveLength(0);
  });

  it("dev fixtures: no database, no API, never in production", async () => {
    vi.stubEnv("LIVE_FIXTURES", "371=176/04-halftime,372=176/08-final");
    const calls = stubApi(fixture("03-q2-box-ahead"));
    const { body } = await call();
    expect(body.games.map((g) => [g.gameCode, g.phase])).toEqual([
      [371, "halftime"],
      [372, "final"],
    ]);
    expect(getLiveGames).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);

    vi.stubEnv("NODE_ENV", "production");
    getLiveGames.mockResolvedValue(live());
    const prod = await call();
    expect(prod.body).toEqual({ games: [] });
    expect(getLiveGames).toHaveBeenCalled();
  });

  it("LIVE_SCORES=off: off and no games for 30 min, no database, no API", async () => {
    getLiveGames.mockResolvedValue(live(176));
    const calls = stubApi(fixture("03-q2-box-ahead"));
    for (const value of ["off", "OFF", " off "]) {
      vi.stubEnv("LIVE_SCORES", value);
      const { res, body } = await call();
      expect(body).toEqual({ games: [], off: true });
      expect(res.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=1800");
    }
    expect(getLiveGames).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it("LIVE_SCORES set to anything else keeps live scores on", async () => {
    vi.stubEnv("LIVE_SCORES", "on");
    getLiveGames.mockResolvedValue(live(176));
    stubApi(fixture("03-q2-box-ahead"));
    const { body } = await call();
    expect(body.games).toHaveLength(1);
    expect(body.off).toBeUndefined();
  });
});
