import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "@/data/destinations";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { makeLiveLegKey } from "@/lib/liveOverlay";
import {
  buildCityWeekendMatrix,
  resolveTravelerDestAirport,
} from "@/lib/priceMatrix";
import {
  formatSeenAgo,
  formatSeenAgoShort,
  getSavedTripTotal,
  mergeLiveOverrides,
  mergeSavedFareRows,
} from "@/lib/savedFares";
import { searchMeetupTrips } from "@/lib/searchEngine";
import type { SavedFareMap } from "@/lib/types";

const NOW = Date.parse("2026-12-25T12:00:00Z");

describe("last seen labels", () => {
  it.each([
    ["2026-12-25T11:40:00Z", "just now", "just now"],
    ["2026-12-25T11:00:00Z", "1 hour ago", "1h ago"],
    ["2026-12-24T13:00:00Z", "23 hours ago", "23h ago"],
    ["2026-12-24T11:00:00Z", "1 day ago", "1d ago"],
    ["2026-12-23T12:00:00Z", "2 days ago", "2d ago"],
    ["2026-12-25T12:05:00Z", "just now", "just now"],
  ])("%s reads as %s", (seen, long, short) => {
    expect(formatSeenAgo(seen, NOW)).toBe(long);
    expect(formatSeenAgoShort(seen, NOW)).toBe(short);
  });
});

describe("merging saved fares", () => {
  const row = {
    originCode: "EMA",
    destAirportCode: "PRG",
    departDate: "2027-02-05",
    returnDate: "2027-02-08",
    priceGbp: 50,
    seenAtIso: "2026-12-23T12:00:00.000Z",
  };
  const key = makeLiveLegKey("EMA", "PRG", "2027-02-05", "2027-02-08", true);

  it("keeps the newest fare whichever order they arrive in", () => {
    const checked = mergeLiveOverrides(
      {},
      {
        [key]: {
          status: "live",
          baseReturnGbp: 70,
          checkedAtIso: "2026-12-25T09:00:00.000Z",
        },
      }
    );
    expect(mergeSavedFareRows(checked, [row], true)[key].priceGbp).toBe(70);
  });

  it("ignores checks that found no fare, and keeps direct-only separate", () => {
    const saved = mergeSavedFareRows({}, [row], true);
    const after = mergeLiveOverrides(saved, {
      [key]: {
        status: "no_direct_found",
        checkedAtIso: "2026-12-25T09:00:00.000Z",
      },
    });
    expect(after[key].priceGbp).toBe(50);
    expect(Object.keys(mergeSavedFareRows({}, [row], false))).not.toContain(key);
  });
});

describe("saved fares in the weekend matrix", () => {
  const query = {
    ...buildDefaultSearchQuery("2026-12-25"),
    directOnly: true,
    sameAirportOnly: false,
  };
  const build = (dest: (typeof DESTINATIONS)[number], saved?: SavedFareMap) =>
    buildCityWeekendMatrix(
      dest,
      query,
      "2027-02",
      3,
      "2026-12-25",
      undefined,
      undefined,
      saved
    );
  const dest = DESTINATIONS.find(
    (d) =>
      !d.homeVisitAirportCode &&
      d.airportCodes.length === 1 &&
      build(d).cells.some((c) => c.available)
  )!;
  const target = build(dest).cells.find((c) => c.available)!;
  const keyFor = (origin: string) =>
    makeLiveLegKey(
      origin,
      resolveTravelerDestAirport(origin, dest),
      target.departDate,
      target.returnDate,
      true
    );
  const [first, second] = query.travelers.map((t) => t.airportCode);
  const cellWith = (saved: SavedFareMap) =>
    build(dest, saved).cells.find((c) => c.departDate === target.departDate)!;

  it("uses saved fares plus bags, and dates the cell by its oldest fare", () => {
    const cell = cellWith({
      [keyFor(first)]: { priceGbp: 11, seenAtIso: "2026-12-24T00:00:00.000Z" },
      [keyFor(second)]: { priceGbp: 22, seenAtIso: "2026-12-20T00:00:00.000Z" },
    });
    const bags = cell.perTravelerFares.reduce((s, f) => s + f.baggageFeeGbp, 0);
    expect(cell.dataSource).toBe("saved");
    expect(cell.flightTotalGbp).toBe(33 + bags);
    expect(cell.seenAtIso).toBe("2026-12-20T00:00:00.000Z");
  });

  it("marks a cell with one real and one estimated fare as mixed", () => {
    const cell = cellWith({
      [keyFor(first)]: { priceGbp: 11, seenAtIso: "2026-12-24T00:00:00.000Z" },
    });
    expect(cell.dataSource).toBe("mixed_saved");
    expect(cell.perTravelerFares.map((f) => f.source)).toEqual([
      "saved",
      "estimates",
    ]);
  });

  it("leaves other weekends as estimates", () => {
    const others = build(dest, {
      [keyFor(first)]: { priceGbp: 11, seenAtIso: "2026-12-24T00:00:00.000Z" },
    }).cells.filter((c) => c.departDate !== target.departDate);
    expect(others.every((c) => c.dataSource === "estimates")).toBe(true);
  });
});

describe("trip total from saved fares", () => {
  const match = searchMeetupTrips(
    buildDefaultSearchQuery("2026-12-25"),
    "2026-12-25"
  ).matches.find((m) => !m.destination.homeVisitAirportCode)!;
  const legs = match.bestPairing.legs;
  const fares = (seen: string[]): SavedFareMap =>
    Object.fromEntries(
      seen.map((seenAtIso, i) => [
        makeLiveLegKey(
          legs[i].originCode,
          legs[i].destAirportCode,
          match.departDate,
          match.returnDate,
          true
        ),
        { priceGbp: 100, seenAtIso },
      ])
    );
  const recent = "2026-12-24T12:00:00Z";
  const older = "2026-12-22T12:00:00Z";

  it("adds bags and hotel to the real fares and quotes the oldest check", () => {
    const hotel = match.combinedTotalGbp - match.bestPairing.combinedFlightCostGbp;
    const bags = legs.reduce((sum, l) => sum + l.baggageFeeGbp, 0);
    expect(getSavedTripTotal(match, fares([recent, older]), true, NOW)).toEqual({
      totalGbp: hotel + bags + 200,
      legFaresGbp: legs.map((l) => 100 + l.baggageFeeGbp),
      seenAtIso: older,
    });
  });

  it("needs a recent fare for every flight", () => {
    const stale = "2026-12-10T12:00:00Z";
    expect(getSavedTripTotal(match, fares([recent]), true, NOW)).toBeNull();
    expect(getSavedTripTotal(match, fares([recent, stale]), true, NOW)).toBeNull();
  });
});
