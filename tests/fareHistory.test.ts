import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  formatAge,
  readLastSeenFares,
  recordFareChecks,
  type FareCheck,
  type RunQuery,
} from "@/lib/fareHistory";
import { applyLiveOverridesToResponse } from "@/lib/liveOverlay";
import { searchMeetupTrips } from "@/lib/searchEngine";

const NOW = Date.parse("2026-12-25T12:00:00Z");
const TRIP = { departDate: "2027-01-29", returnDate: "2027-02-01" };
const KEY = "RIX::PRG::2027-01-29::2027-02-01::1";

// Runs the real SQL against an in-memory Postgres.
let runQuery: RunQuery;
const check = (patch: Partial<FareCheck>): FareCheck => ({
  ...TRIP,
  origin: "RIX",
  destination: "PRG",
  directOnly: true,
  priceGbp: 105,
  checkedAtIso: "2026-12-23T10:00:00.000Z",
  ...patch,
});

beforeAll(async () => {
  const db = new PGlite();
  const schema = await readFile("db/schema.sql", "utf8");
  await db.exec(schema);
  await db.exec(schema); // builds re-apply it, so it must be repeatable
  runQuery = async (text, params) =>
    (await db.query<Record<string, unknown>>(text, params)).rows;

  await recordFareChecks(runQuery, [
    check({ priceGbp: 95.4, checkedAtIso: "2026-12-20T10:00:00.000Z" }),
    check({ airline: "Ryanair", arriveLocal: "07:00", stops: 0 }),
    check({ priceGbp: 1, checkedAtIso: "2026-10-01T10:00:00.000Z" }),
    check({ origin: "EMA", priceGbp: null }),
    check({ departDate: "2027-02-05", returnDate: "2027-02-08", priceGbp: 60 }),
  ]);
});

describe("fare history", () => {
  it("returns the newest fare with the range seen this month", async () => {
    const seen = await readLastSeenFares(runQuery, ["RIX"], [TRIP], NOW);
    expect(Object.keys(seen)).toEqual([KEY]);
    expect(seen[KEY]).toMatchObject({
      baseReturnGbp: 105,
      airline: "Ryanair",
      checkedAtIso: "2026-12-23T10:00:00.000Z",
      lastSeen: { age: "2d ago", lowGbp: 95, highGbp: 105, checks: 2, hasTimes: true },
    });
  });

  it("remembers that no direct flight was on sale", async () => {
    const seen = await readLastSeenFares(runQuery, ["EMA"], [TRIP], NOW);
    expect(Object.values(seen)).toEqual([
      { status: "no_direct_found", checkedAtIso: "2026-12-23T10:00:00.000Z" },
    ]);
  });

  it("marks calendar prices as having no flight times", async () => {
    const trip = { departDate: "2027-02-05", returnDate: "2027-02-08" };
    const seen = await readLastSeenFares(runQuery, ["RIX"], [trip], NOW);
    expect(Object.values(seen)[0].lastSeen?.hasTimes).toBe(false);
  });

  it("does not count a cached lookup twice", async () => {
    await recordFareChecks(runQuery, [check({})]);
    const seen = await readLastSeenFares(runQuery, ["RIX"], [TRIP], NOW);
    expect(seen[KEY].lastSeen?.checks).toBe(2);
  });

  it("replaces the estimate without calling it live", async () => {
    const query = { ...buildDefaultSearchQuery("2026-12-25"), ...TRIP };
    const seen = await readLastSeenFares(runQuery, ["EMA", "RIX"], [TRIP], NOW);
    const { matches } = applyLiveOverridesToResponse(
      searchMeetupTrips(query, "2026-12-25"),
      seen,
      query.sortBy,
      query.directOnly
    );
    const prague = matches.find((m) => m.destination.slug === "prague")!;
    const leg = prague.bestPairing.legs.find((l) => l.originCode === "RIX")!;
    expect(leg.totalFlightGbp).toBe(105);
    expect(leg.pricingSource).toBe("last_seen");
    expect(prague.dataSource).toBe("estimates");
  });

  it("describes age in plain words", () => {
    expect(formatAge(NOW - 60_000, NOW)).toBe("just now");
    expect(formatAge(NOW - 5 * 3_600_000, NOW)).toBe("5h ago");
    expect(formatAge(NOW - 49 * 3_600_000, NOW)).toBe("2d ago");
  });
});
