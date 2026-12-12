// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Room enumeration: which screen /join answers with, and whether a join route
// redirects to another game, both reveal that a six-digit code is a live room.
// Every such lookup must go through the counted live_room_lookup, and a network
// that has spent its code-guessing budget must learn nothing from it.

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  createServiceSupabaseClient: vi.fn(),
  bingoAvailable: vi.fn(),
  raceAvailable: vi.fn(),
  polygonAvailable: vi.fn()
}));

vi.mock("@/lib/supabase/service", () => ({ createServiceSupabaseClient: mocks.createServiceSupabaseClient }));
vi.mock("@/features/games/math-bingo-live/document", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/games/math-bingo-live/document")>()),
  renderMathBingoLivePlayerDocument: () => "BINGO-SCREEN"
}));
vi.mock("@/features/games/math-race-champions/document", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/games/math-race-champions/document")>()),
  renderMathRaceChampionsJoinDocument: () => "RACE-SCREEN"
}));
vi.mock("@/features/games/polygon-showdown/document", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/games/polygon-showdown/document")>()),
  renderPolygonShowdownJoinDocument: () => "POLYGON-SCREEN"
}));
vi.mock("@/lib/games/math-bingo-live/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/math-bingo-live/server")>()),
  isMathBingoLiveAvailable: mocks.bingoAvailable
}));
vi.mock("@/lib/games/math-race-champions/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/math-race-champions/server")>()),
  isMathRaceChampionsAvailable: mocks.raceAvailable
}));
vi.mock("@/lib/games/polygon-showdown/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/polygon-showdown/server")>()),
  isPolygonShowdownAvailable: mocks.polygonAvailable
}));

import { POST as bingoPlay } from "@/app/api/games/math-bingo-live/play/route";
import { POST as racePlay } from "@/app/api/games/math-race-champions/play/route";
import { GET as join } from "@/app/join/route";
import { liveGameSubject } from "@/lib/games/math-bingo-live/server";

let lookupAnswer: string | null = null;

function rpcCalls(fn: string): Array<Record<string, unknown>> {
  return mocks.rpc.mock.calls.filter(([name]) => name === fn).map(([, args]) => args as Record<string, unknown>);
}

function joinPage(code: string | null, address = "203.0.113.9"): Request {
  const url = new URL("https://mathnexa.test/join");
  if (code) url.searchParams.set("code", code);
  return new Request(url, { headers: { "x-vercel-forwarded-for": address } });
}

function playJoin(game: "math-bingo-live" | "math-race-champions", code: string, address = "203.0.113.9"): Request {
  return new Request(`https://mathnexa.test/api/games/${game}/play`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-mathnexa-game": game,
      "sec-fetch-site": "same-origin",
      origin: "https://mathnexa.test",
      host: "mathnexa.test",
      "x-vercel-forwarded-for": address
    },
    body: JSON.stringify({ action: "join", code, name: "Ava" })
  });
}

beforeEach(() => {
  vi.stubEnv("MVH_AUTH_RATE_LIMIT_SECRET", "live-room-lookup-test-secret-0123456789");
  lookupAnswer = null;
  mocks.rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === "live_room_lookup") return { data: lookupAnswer, error: null };
    if (fn === "bingo_join_room" || fn === "race_join_room") return { data: { result: "not-found" }, error: null };
    return { data: null, error: { message: `unexpected ${fn}` } };
  });
  mocks.createServiceSupabaseClient.mockReset().mockReturnValue({ rpc: mocks.rpc });
  mocks.bingoAvailable.mockReset().mockResolvedValue(true);
  mocks.raceAvailable.mockReset().mockResolvedValue(true);
  mocks.polygonAvailable.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /join?code= is a counted lookup", () => {
  it("asks the counted lookup, and counts a miss, before choosing a screen", async () => {
    lookupAnswer = "polygon_showdown";
    const response = await join(joinPage("482391"));
    expect(await response.text()).toBe("POLYGON-SCREEN");
    expect(rpcCalls("live_room_game_for_code")).toHaveLength(0);
    const [call] = rpcCalls("live_room_lookup");
    expect(call).toMatchObject({ p_code: "482391", p_count_miss: true });
    expect(call?.p_subject_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives a network that has spent its budget the default screen, exactly as for a code that is nothing", async () => {
    lookupAnswer = "rate-limited";
    const spent = await (await join(joinPage("482391"))).text();
    lookupAnswer = null;
    const nothing = await (await join(joinPage("100001"))).text();
    expect(spent).toBe("BINGO-SCREEN");
    expect(spent).toBe(nothing);
  });

  it("does not look anything up without a code", async () => {
    expect(await (await join(joinPage(null))).text()).toBe("BINGO-SCREEN");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("the join routes refuse a spent network before revealing another game's room", () => {
  it("Bingo: a spent network gets rate-limited, not an other-game redirect", async () => {
    lookupAnswer = "rate-limited";
    const response = await bingoPlay(playJoin("math-bingo-live", "482391"));
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: "rate-limited" });
    expect(rpcCalls("bingo_join_room")).toHaveLength(0);
  });

  it("Bingo: a miss is left to bingo_join_room to count, under the same subject", async () => {
    const response = await bingoPlay(playJoin("math-bingo-live", "100001"));
    expect(response.status).toBe(404);
    const [lookup] = rpcCalls("live_room_lookup");
    const [joinCall] = rpcCalls("bingo_join_room");
    expect(lookup).toMatchObject({ p_code: "100001", p_count_miss: false });
    expect(joinCall?.p_subject_hash).toBe(lookup?.p_subject_hash);
  });

  it("Bingo: another game's room is still a redirect, not a failure", async () => {
    lookupAnswer = "polygon_showdown";
    const response = await bingoPlay(playJoin("math-bingo-live", "482391"));
    expect(await response.json()).toMatchObject({ result: "other-game", game: "polygon_showdown" });
    expect(rpcCalls("bingo_join_room")).toHaveLength(0);
  });

  it("Race: a spent network gets rate-limited, not an other-game redirect", async () => {
    lookupAnswer = "rate-limited";
    const response = await racePlay(playJoin("math-race-champions", "482391"));
    expect(response.status).toBe(429);
    expect(rpcCalls("race_join_room")).toHaveLength(0);
  });

  it("Race: a miss is left to race_join_room to count, under the same subject", async () => {
    await racePlay(playJoin("math-race-champions", "100001"));
    const [lookup] = rpcCalls("live_room_lookup");
    const [joinCall] = rpcCalls("race_join_room");
    expect(lookup).toMatchObject({ p_code: "100001", p_count_miss: false });
    expect(joinCall?.p_subject_hash).toBe(lookup?.p_subject_hash);
  });
});

describe("the code-guessing budget belongs to a network", () => {
  const subject = (address: string) => liveGameSubject(new Headers({ "x-vercel-forwarded-for": address }));

  it("puts every address of one IPv6 /64 in one budget", () => {
    expect(subject("2001:db8:1:2::1")).toBe(subject("2001:db8:1:2:ffff:ffff:ffff:fffe"));
    expect(subject("2001:db8:1:2::1")).not.toBe(subject("2001:db8:1:3::1"));
  });

  it("keeps each IPv4 address its own budget, and never stores the address", () => {
    expect(subject("203.0.113.9")).not.toBe(subject("203.0.113.10"));
    expect(subject("203.0.113.9")).toMatch(/^[0-9a-f]{64}$/);
  });
});
