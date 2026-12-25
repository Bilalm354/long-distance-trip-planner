import { describe, expect, it } from "vitest";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { getDemoFareLegs } from "@/lib/demoFareCheck";
import { DEMO_TRAVELERS, DEMO_TRIP_HREF, isDemoTrip } from "@/lib/demoTrip";
import {
  addDaysIso,
  getMatchScorePenalties,
  searchMeetupTrips,
} from "@/lib/searchEngine";
import { decodeSearchQueryFromParams } from "@/lib/shareState";

describe("demo trip", () => {
  it("opens as the demo from its link", () => {
    const fallback = buildDefaultSearchQuery("2026-12-25");
    const query = decodeSearchQueryFromParams(DEMO_TRIP_HREF.slice(1), fallback);
    expect(query).toEqual({ ...fallback, travelers: DEMO_TRAVELERS });
    expect(isDemoTrip(query.travelers)).toBe(true);
    expect(isDemoTrip(fallback.travelers)).toBe(false);
  });

  it.each(["2026-12-25", "2027-04-10", "2027-07-10", "2027-10-01"])(
    "has cities to compare from %s, and the points add up",
    (today) => {
      const query = {
        ...buildDefaultSearchQuery(today),
        travelers: DEMO_TRAVELERS,
      };
      const { matches } = searchMeetupTrips(query, today);
      expect(matches.length).toBeGreaterThanOrEqual(4);
      const [best] = matches;
      const lost = getMatchScorePenalties(
        best.combinedTotalGbp,
        best.nights,
        best.bestPairing
      );
      const total = Object.values(lost).reduce((sum, n) => sum - n, 100);
      expect(Math.round(total)).toBe(best.matchScore);
    }
  );

  it("keeps the same flights from one Thursday's fare check to the next", () => {
    // 2026-12-31 and 2027-07-08 are Thursdays.
    for (const thursday of ["2026-12-31", "2027-07-08"]) {
      const checked = getDemoFareLegs(thursday);
      expect(checked).toHaveLength(3);
      for (let day = 1; day < 7; day++) {
        expect(getDemoFareLegs(addDaysIso(thursday, day))).toEqual(checked);
      }
      expect(getDemoFareLegs(addDaysIso(thursday, 7))).not.toEqual(checked);
    }
  });
});
