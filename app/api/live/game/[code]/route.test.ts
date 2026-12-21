import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LiveGames } from "@/lib/live/liveGames";
import type { LiveGameResponse } from "@/lib/stats/liveView";

// The database is mocked: the route never touches Neon in tests.
const getLiveGames = vi.fn<(now?: number) => Promise<LiveGames>>();
vi.mock("@/lib/live/liveGames", () => ({ getLiveGames }));

const fixture = (moment: string, endpoint: "header" | "boxscore") =>
  readFileSync(
    new URL(
      `../../../../../fixtures/live/176/${moment}-${endpoint}.json`,
      import.meta.url,
    ),
  );

type Answer = Buffer | number;

/** Fake upstream: Header and Boxscore each answer with their next body (or a status). */
function stubApi(answers: { header: Answer[]; boxscore: Answer[] }) {
  const calls: string[] = [];
  const next = (list: Answer[]) => (list.length > 1 ? list.shift()! : list[0]);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string) => {
      calls.push(String(url));
      const answer = String(url).includes("/Header?")
        ? next(answers.header)
        : next(answers.boxscore);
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
    }),
  );
  return calls;
}

const moment = (name: string) => ({
  header: [fixture(name, "header")],
  boxscore: [fixture(name, "boxscore")],
});

const live = (
  codes: number[],
  soon: number[] = [],
  startsWithin2h = soon.length > 0,
): LiveGames => ({
  live: codes.map((gameCode) => ({ gameCode, date: "2026-12-18T17:30:00Z" })),
  soon,
  startsSoon: soon.length > 0,
  startsWithin2h,
});

const IDLE = "public, max-age=0, s-maxage=300";
const IDLE_LONG = "public, max-age=0, s-maxage=1800";
const LIVE = "public, max-age=0, s-maxage=30, stale-while-revalidate=30";
const ERROR = "public, max-age=0, s-maxage=120";

/** A fresh module each test: the in-memory memo and back-off start empty. */
async function load() {
  const { GET } = await import("./route");
  return async (code: string) => {
    const res = await GET(new Request(`http://localhost/api/live/game/${code}`), {
      params: Promise.resolve({ code }),
    });
    return { res, body: (await res.json()) as LiveGameResponse | null };
  };
}

beforeEach(() => {
  vi.resetModules();
  getLiveGames.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse("2026-12-18T19:09:13Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/live/game/[code]", () => {
  it("a code that is not a number: 404 for 30 min, no database, no API", async () => {
    const calls = stubApi(moment("09-q4-header-ahead"));
    const { res } = await (await load())("abc");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe(IDLE_LONG);
    expect(getLiveGames).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it("a game the database does not see live: 404, no API call", async () => {
    getLiveGames.mockResolvedValue(live([179]));
    const calls = stubApi(moment("09-q4-header-ahead"));
    const get = await load();
    const { res } = await get("176");
    expect(res.status).toBe(404);
    // No game within 2 h: 30 min.
    expect(res.headers.get("cache-control")).toBe(IDLE_LONG);
    expect(calls).toHaveLength(0);
    // A game tips off within 2 h: 5 min.
    vi.resetModules();
    getLiveGames.mockResolvedValue(live([179], [], true));
    const within = await (await load())("176");
    expect(within.res.headers.get("cache-control")).toBe(IDLE);
  });

  it("not live yet but tipping off within 10 min: 404 cached only 30 s", async () => {
    getLiveGames.mockResolvedValue(live([], [176]));
    const calls = stubApi(moment("09-q4-header-ahead"));
    const { res } = await (await load())("176");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe(LIVE);
    expect(calls).toHaveLength(0);
  });

  it("another game tipping off soon does not shorten this one's 404", async () => {
    getLiveGames.mockResolvedValue(live([], [181]));
    stubApi(moment("09-q4-header-ahead"));
    const { res } = await (await load())("176");
    expect(res.headers.get("cache-control")).toBe(IDLE);
  });

  it("a live game: Header and Boxscore, the higher score per team, the box", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    const calls = stubApi(moment("09-q4-header-ahead"));
    const { res, body } = await (await load())("176");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LIVE);
    expect(calls.toSorted()).toEqual([
      "https://live.euroleague.net/api/Boxscore?gamecode=176&seasoncode=E2026",
      "https://live.euroleague.net/api/Header?gamecode=176&seasoncode=E2026",
    ]);
    // Header 52:69, box 52:66: Header is ahead for the away team.
    expect(body!.game).toMatchObject({
      gameCode: 176,
      phase: "live",
      period: 4,
      clock: "08:44",
      score: [52, 69],
    });
    const players = body!.box!.players;
    expect(players).toHaveLength(24);
    expect(players.filter((p) => p.isHome && p.onCourt)).toHaveLength(5);
    expect(players.filter((p) => !p.isHome && p.onCourt)).toHaveLength(5);
  });

  it("box ahead of Header (176/03): the box score's total wins", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    stubApi(moment("03-q2-box-ahead"));
    const { body } = await (await load())("176");
    expect(body!.game.score).toEqual([26, 31]);
    expect(body!.game.clock).toBe("06:42");
  });

  it("reuses both answers for 15 s", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    const calls = stubApi(moment("09-q4-header-ahead"));
    const get = await load();
    await get("176");
    vi.setSystemTime(Date.now() + 10_000);
    await get("176");
    expect(calls).toHaveLength(2);
    vi.setSystemTime(Date.now() + 10_000);
    await get("176");
    expect(calls).toHaveLength(4);
  });

  it("a 429 on Boxscore keeps the last good box, cached 2 min", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    const calls = stubApi({
      header: [fixture("09-q4-header-ahead", "header")],
      boxscore: [fixture("09-q4-header-ahead", "boxscore"), 429],
    });
    const get = await load();
    await get("176");
    vi.setSystemTime(Date.now() + 20_000);
    const { res, body } = await get("176");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(ERROR);
    expect(body!.box!.players).toHaveLength(24);
    expect(calls).toHaveLength(4);
  });

  it("the empty pre-game Boxscore body is no box, not an error", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    stubApi({
      header: [fixture("01-live-before-tipoff", "header")],
      boxscore: [Buffer.from("")],
    });
    const { res, body } = await (await load())("176");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe(LIVE);
    expect(body).toMatchObject({ game: { phase: "pregame" }, box: null });
  });

  it("Header fails with no earlier answer: 503, cached 2 min", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    stubApi({ header: [500], boxscore: [fixture("09-q4-header-ahead", "boxscore")] });
    const { res, body } = await (await load())("176");
    expect(res.status).toBe(503);
    expect(body).toBeNull();
    expect(res.headers.get("cache-control")).toBe(ERROR);
  });

  it("a database error: 404 cached 2 min, no API call", async () => {
    getLiveGames.mockRejectedValue(new Error("Neon down"));
    const calls = stubApi(moment("09-q4-header-ahead"));
    const { res } = await (await load())("176");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe(ERROR);
    expect(calls).toHaveLength(0);
  });

  it("dev fixtures: no database, no API, unmapped code 404, never in production", async () => {
    vi.stubEnv("LIVE_FIXTURES", "371=176/09-q4-header-ahead");
    const calls = stubApi(moment("03-q2-box-ahead"));
    const get = await load();
    const { res, body } = await get("371");
    expect(res.status).toBe(200);
    expect(body!.game).toMatchObject({ gameCode: 371, score: [52, 69] });
    expect(body!.box!.players).toHaveLength(24);
    expect((await get("372")).res.status).toBe(404);
    expect(getLiveGames).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);

    vi.stubEnv("NODE_ENV", "production");
    getLiveGames.mockResolvedValue(live([]));
    const prod = await get("371");
    expect(prod.res.status).toBe(404);
    expect(prod.res.headers.get("cache-control")).toBe(IDLE_LONG);
    expect(getLiveGames).toHaveBeenCalled();
  });

  it("LIVE_SCORES=off: { off: true } for 30 min, no database, no API", async () => {
    getLiveGames.mockResolvedValue(live([176]));
    const calls = stubApi(moment("09-q4-header-ahead"));
    for (const value of ["off", "OFF", " off "]) {
      vi.stubEnv("LIVE_SCORES", value);
      const { res, body } = await (await load())("176");
      expect(res.status).toBe(200);
      expect(body).toEqual({ off: true });
      expect(res.headers.get("cache-control")).toBe(IDLE_LONG);
    }
    expect(getLiveGames).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });
});
