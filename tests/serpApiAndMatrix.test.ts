import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "@/data/destinations";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  applyLiveOverridesToMatch,
  applyLiveOverridesToResponse,
  makeLiveLegKey,
} from "@/lib/liveOverlay";
import {
  buildCityWeekendMatrix,
  buildMultiCityWeekendMatrix,
  getCalendarDateRangeForMonth,
  getMonthWeekendWindows,
} from "@/lib/priceMatrix";
import {
  parseSerpApiCalendarResponse,
  parseSerpApiFlightsResponse,
} from "@/lib/providers/serpApiAdapter";
import { searchMeetupTrips } from "@/lib/searchEngine";
import type { LiveLegOverride } from "@/lib/types";

describe("SerpApi Google Flights adapter parsing", () => {
  const FIXED_NOW = "2026-12-10T20:00:00.000Z";

  it("extracts cheapest Ryanair live fare from other_flights when best_flights is empty", () => {
    const payload = {
      best_flights: [],
      other_flights: [
        {
          flights: [
            {
              departure_airport: { name: "East Midlands", id: "EMA", time: "2027-01-15 14:10" },
              arrival_airport: { name: "Málaga", id: "AGP", time: "2027-01-15 18:05" },
              duration: 175,
              airline: "Ryanair",
              flight_number: "FR 4458",
            },
          ],
          total_duration: 175,
          price: 49,
          type: "Round trip",
        },
        {
          flights: [
            {
              departure_airport: { name: "East Midlands", id: "EMA", time: "2027-01-15 07:00" },
              arrival_airport: { name: "Málaga", id: "AGP", time: "2027-01-15 10:55" },
              duration: 175,
              airline: "Ryanair",
              flight_number: "FR 4456",
            },
          ],
          total_duration: 175,
          price: 68,
          type: "Round trip",
        },
      ],
      price_insights: {
        lowest_price: 49,
        price_level: "low",
        typical_price_range: [55, 180],
      },
    };

    const parsed = parseSerpApiFlightsResponse(payload, true, FIXED_NOW);
    expect(parsed.status).toBe("live");
    if (parsed.status !== "live") return;

    expect(parsed.offer.airline).toBe("Ryanair");
    expect(parsed.offer.flightCode).toBe("FR4458");
    expect(parsed.offer.totalPriceGbp).toBe(49);
    expect(parsed.offer.departLocal).toBe("14:10");
    expect(parsed.offer.arriveLocal).toBe("18:05");
    expect(parsed.offer.durationMins).toBe(175);
    expect(parsed.offer.stops).toBe(0);
    expect(parsed.offer.priceLevel).toBe("low");
    expect(parsed.offer.typicalPriceRangeGbp).toEqual([55, 180]);
    expect(parsed.offer.source).toBe("serpapi_live");
  });

  it("enforces directOnly filter and parses connecting offers only when directOnly is false", () => {
    const payload = {
      best_flights: [],
      other_flights: [
        {
          flights: [
            {
              departure_airport: { id: "EMA", time: "2027-01-15 08:00" },
              arrival_airport: { id: "STN", time: "2027-01-15 09:00" },
              airline: "Ryanair",
              flight_number: "FR 100",
            },
            {
              departure_airport: { id: "STN", time: "2027-01-15 11:00" },
              arrival_airport: { id: "PRG", time: "2027-01-15 13:55" },
              airline: "Ryanair",
              flight_number: "FR 101",
            },
          ],
          total_duration: 295,
          price: 78,
        },
      ],
    };

    const strictRes = parseSerpApiFlightsResponse(payload, true, FIXED_NOW);
    expect(strictRes.status).toBe("no_direct_found");

    const flexRes = parseSerpApiFlightsResponse(payload, false, FIXED_NOW);
    expect(flexRes.status).toBe("live");
    if (flexRes.status === "live") {
      expect(flexRes.offer.stops).toBe(1);
      expect(flexRes.offer.totalPriceGbp).toBe(78);
    }
  });

  it("distinguishes no-results errors from quota exhaustion", () => {
    const noRes = parseSerpApiFlightsResponse(
      { error: "Google Flights hasn't returned any results for this query." },
      true,
      FIXED_NOW
    );
    expect(noRes.status).toBe("no_direct_found");

    const quotaRes = parseSerpApiFlightsResponse(
      { error: "Your account has run out of searches." },
      true,
      FIXED_NOW
    );
    expect(quotaRes.status).toBe("quota_exhausted");
  });

  it("parses google_flights_calendar prices cleanly", () => {
    const calPayload = {
      prices: [
        { outbound_date: "2027-01-01", return_date: "2027-01-04", price: 112 },
        { outbound_date: "2027-01-15", return_date: "2027-01-18", price: 49, low_price: true },
        { outbound_date: "2027-01-22", return_date: "2027-01-25", price: 50 },
      ],
    };

    const cal = parseSerpApiCalendarResponse(calPayload, FIXED_NOW);
    expect(cal.status).toBe("live");
    expect(cal.entries).toHaveLength(3);
    expect(cal.entries[1]).toEqual({
      outboundDate: "2027-01-15",
      returnDate: "2027-01-18",
      priceGbp: 49,
      lowPrice: true,
    });
  });
});

describe("Per-leg live fare overlay & baggage preservation", () => {
  const REF_DATE = "2026-12-10";

  it("applies live fares onto selected legs while keeping selected baggage fees and honest mixed badges", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const cabinQuery = {
      ...baseQuery,
      dateMode: "exact" as const,
      departDate: "2027-01-15",
      returnDate: "2027-01-18",
      travelers: baseQuery.travelers.map((t) => ({
        ...t,
        baggageTier: "cabin" as const,
      })),
    };

    const baseline = searchMeetupTrips(cabinQuery, REF_DATE);
    const prague = baseline.matches.find((m) => m.destination.slug === "prague")!;
    const emaLeg = prague.bestPairing.legs.find((l) => l.originCode === "EMA")!;
    const rixLeg = prague.bestPairing.legs.find((l) => l.originCode === "RIX")!;

    const overrides: Record<string, LiveLegOverride> = {
      [makeLiveLegKey("EMA", emaLeg.destAirportCode, "2027-01-15", "2027-01-18", true)]: {
        status: "no_direct_found",
        checkedAtIso: "2026-12-10T20:00:00.000Z",
      },
      [makeLiveLegKey("RIX", rixLeg.destAirportCode, "2027-01-15", "2027-01-18", true)]: {
        status: "live",
        airline: "airBaltic",
        flightCode: "BT483",
        departLocal: "11:25",
        arriveLocal: "12:35",
        durationMins: 130,
        stops: 0,
        baseReturnGbp: 118,
        priceLevel: "low",
        typicalPriceRangeGbp: [130, 220],
        checkedAtIso: "2026-12-10T20:00:00.000Z",
      },
    };

    const mixedPrague = applyLiveOverridesToMatch(prague, overrides, true);
    expect(mixedPrague.dataSource).toBe("mixed_live");

    const updatedEma = mixedPrague.bestPairing.legs.find((l) => l.originCode === "EMA")!;
    const updatedRix = mixedPrague.bestPairing.legs.find((l) => l.originCode === "RIX")!;

    expect(updatedEma.liveStatus).toBe("no_direct_found");
    expect(updatedEma.totalFlightGbp).toBe(emaLeg.totalFlightGbp); // fallback kept
    expect(updatedRix.pricingSource).toBe("serpapi_live");
    expect(updatedRix.baseReturnGbp).toBe(118);
    expect(updatedRix.totalFlightGbp).toBe(118 + rixLeg.baggageFeeGbp);
    expect(updatedRix.priceLevel).toBe("low");

    // Full live check on Visit Bilal (East Midlands): only Anoushka flies -> serpapi_live!
    const emaHome = baseline.matches.find((m) => m.destination.slug === "east-midlands")!;
    expect(emaHome.dataSource).toBe("estimates");
    const emaOverrides: Record<string, LiveLegOverride> = {
      [makeLiveLegKey("RIX", "EMA", "2027-01-15", "2027-01-18", true)]: {
        status: "live",
        airline: "Ryanair",
        flightCode: "FR1665",
        departLocal: "11:10",
        arriveLocal: "12:10",
        durationMins: 180,
        stops: 0,
        baseReturnGbp: 60,
        priceLevel: "low",
        checkedAtIso: "2026-12-10T20:00:00.000Z",
      },
    };

    const overlaidResponse = applyLiveOverridesToResponse(
      baseline,
      { ...overrides, ...emaOverrides },
      "cheapest",
      true
    );
    const updatedHome = overlaidResponse.matches.find(
      (m) => m.destination.slug === "east-midlands"
    )!;
    expect(updatedHome.dataSource).toBe("serpapi_live");
    expect(overlaidResponse.dataSource).toBe("mixed_live");
    expect(updatedHome.bestPairing.combinedFlightCostGbp).toBe(
      60 + updatedHome.bestPairing.legs[1].baggageFeeGbp
    );
  });
});

describe("P2 Monthly Weekend Price Matrix engine", () => {
  const REF_DATE = "2026-12-10";

  it("builds Fri-Mon & Thu-Sun windows for a chosen month and applies live calendar overlays cleanly", () => {
    const windows = getMonthWeekendWindows("2027-01", 3, REF_DATE);
    // Jan 2027 has Thu/Fri on: Jan 1 (Fri), 7 (Thu), 8 (Fri), 14 (Thu), 15 (Fri), 21 (Thu), 22 (Fri), 28 (Thu), 29 (Fri)
    expect(windows.length).toBe(9);
    expect(windows[0]).toEqual({
      departDate: "2027-01-01",
      returnDate: "2027-01-04",
      pattern: "fri_mon",
    });

    const { dateRangeStart, dateRangeEnd } = getCalendarDateRangeForMonth(
      "2027-01",
      REF_DATE
    );
    expect(dateRangeStart).toBe("2027-01-01");
    expect(dateRangeEnd).toBe("2027-01-31");

    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const emaDest = DESTINATIONS.find((d) => d.slug === "east-midlands")!;

    // Baseline estimate matrix costs 1 SerpApi credit (only Anoushka flies) & £0 stay
    const estMatrix = buildCityWeekendMatrix(
      emaDest,
      baseQuery,
      "2027-01",
      3,
      REF_DATE
    );
    expect(estMatrix.liveCreditCost).toBe(1);
    expect(estMatrix.dataSource).toBe("estimates");

    // Overlay Anoushka live calendar where RIX -> EMA operates on Fridays £60..£95 (not Thursdays)
    const liveMatrix = buildCityWeekendMatrix(
      emaDest,
      baseQuery,
      "2027-01",
      3,
      REF_DATE,
      {
        "t-2": {
          status: "live",
          entries: [
            { outboundDate: "2027-01-08", returnDate: "2027-01-11", priceGbp: 95 },
            { outboundDate: "2027-01-15", returnDate: "2027-01-18", priceGbp: 60 },
            { outboundDate: "2027-01-22", returnDate: "2027-01-25", priceGbp: 74 },
          ],
        },
      }
    );

    expect(liveMatrix.dataSource).toBe("serpapi_live");
    expect(liveMatrix.cheapestTotalGbp).toBe(60);

    const jan15 = liveMatrix.cells.find((c) => c.departDate === "2027-01-15")!;
    expect(jan15.available).toBe(true);
    expect(jan15.combinedTotalGbp).toBe(60);
    expect(jan15.isCheapest).toBe(true);
    expect(jan15.heatTier).toBe("low");
    expect(jan15.dataSource).toBe("serpapi_live");

    // Unmatched window in populated live calendar marks noLiveDirect honestly
    const jan7Thu = liveMatrix.cells.find((c) => c.departDate === "2027-01-07")!;
    expect(jan7Thu.available).toBe(false);
    expect(jan7Thu.noLiveDirect).toBe(true);

    // Multi-city matrix in Jan 2027 ranks cheapest available destination first & respects Visit Home flags
    const multi = buildMultiCityWeekendMatrix(
      { ...baseQuery, includeVisitFirstHome: false },
      "2027-01",
      3,
      REF_DATE
    );
    expect(multi.rows.map((r) => r.slug)).not.toContain("east-midlands");
    expect(multi.rows.map((r) => r.slug)).toContain("riga");
    expect(multi.rows.map((r) => r.slug)).toContain("malaga");
  });
});
