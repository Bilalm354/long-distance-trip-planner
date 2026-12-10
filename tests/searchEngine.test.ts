import { describe, expect, it } from "vitest";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  buildBookingHotelUrl,
  buildGoogleFlightsUrl,
  buildGoogleHotelsUrl,
  buildGoogleMapsFoodUrl,
  buildSkyscannerUrl,
  buildTheForkUrl,
} from "@/lib/deepLinks";
import { searchMeetupTrips } from "@/lib/searchEngine";
import {
  buildWhatsAppSummary,
  decodeSearchQueryFromParams,
  encodeSearchQueryToParams,
} from "@/lib/shareState";

describe("TwoWay multi-origin search engine", () => {
  const REF_DATE = "2026-12-10";

  it("returns verified EMA + RIX destinations with exact combined flight + hotel cost math", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const response = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
      },
      REF_DATE
    );

    const slugs = response.matches.map((m) => m.destination.slug);
    expect(slugs).toContain("prague");
    expect(slugs).toContain("krakow");
    expect(slugs).toContain("budapest");
    expect(slugs).toContain("milan");
    expect(slugs).toContain("rome");
    expect(slugs).toContain("barcelona");

    for (const match of response.matches) {
      const legsSum = match.bestPairing.legs.reduce(
        (sum, leg) => sum + leg.totalFlightGbp,
        0
      );
      expect(match.bestPairing.combinedFlightCostGbp).toBe(legsSum);
      const expectedTotal = legsSum + match.defaultHotel.nightlyGbp * match.nights;
      expect(match.combinedTotalGbp).toBe(expectedTotal);
      expect(match.nights).toBe(3);
    }
  });

  it("handles seasonal routes in flexible mode (excludes summer-only DBV/PMI in Jan, includes in Jun)", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);

    const janRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "flexible",
        flexibleMonth: "2027-01",
        flexibleLength: "long_weekend",
        dayPreference: "fri_mon",
      },
      REF_DATE
    );
    const janSlugs = janRes.matches.map((m) => m.destination.slug);
    expect(janSlugs).not.toContain("dubrovnik");
    expect(janSlugs).not.toContain("palma");

    const junRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "flexible",
        flexibleMonth: "2027-06",
        flexibleLength: "long_weekend",
        dayPreference: "fri_mon",
      },
      REF_DATE
    );
    const junSlugs = junRes.matches.map((m) => m.destination.slug);
    expect(junSlugs).toContain("dubrovnik");
    expect(junSlugs).toContain("palma");

    const pragueJun = junRes.matches.find((m) => m.destination.slug === "prague");
    expect(pragueJun).toBeDefined();
    expect(pragueJun!.alternativeWindows.length).toBeGreaterThanOrEqual(2);
  });

  it("detects split airports (Rome CIA vs FCO) and filters them when sameAirportOnly is enabled", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);

    const allAirportsRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-02-12",
        returnDate: "2027-02-15",
        sameAirportOnly: false,
      },
      REF_DATE
    );

    const romeAll = allAirportsRes.matches.find(
      (m) => m.destination.slug === "rome"
    );
    expect(romeAll).toBeDefined();
    expect(romeAll!.bestPairing.sameAirport).toBe(false);
    expect(romeAll!.bestPairing.arrivalAirports).toContain("CIA");
    expect(romeAll!.bestPairing.arrivalAirports).toContain("FCO");

    const sameAirportRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-02-12",
        returnDate: "2027-02-15",
        sameAirportOnly: true,
      },
      REF_DATE
    );
    const slugs = sameAirportRes.matches.map((m) => m.destination.slug);
    expect(slugs).not.toContain("rome");
    expect(slugs).toContain("milan");
    expect(slugs).toContain("prague");

    const milanSame = sameAirportRes.matches.find(
      (m) => m.destination.slug === "milan"
    );
    expect(milanSame!.bestPairing.sameAirport).toBe(true);
    expect(milanSame!.bestPairing.arrivalAirports).toEqual(["BGY"]);
  });

  it("adds baggage fees accurately when upgrading from underseat to cabin or checked bags", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const underseatRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-02-12",
        returnDate: "2027-02-15",
      },
      REF_DATE
    );

    const checkedRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-02-12",
        returnDate: "2027-02-15",
        travelers: baseQuery.travelers.map((t) => ({
          ...t,
          baggageTier: "checked",
        })),
      },
      REF_DATE
    );

    const prgUnder = underseatRes.matches.find(
      (m) => m.destination.slug === "prague"
    )!;
    const prgChecked = checkedRes.matches.find(
      (m) => m.destination.slug === "prague"
    )!;

    expect(prgChecked.bestPairing.combinedFlightCostGbp).toBeGreaterThan(
      prgUnder.bestPairing.combinedFlightCostGbp
    );
    expect(
      prgChecked.bestPairing.legs.every((l) => l.baggageFeeGbp > 0)
    ).toBe(true);
  });

  it("includes direct Riga home-visit option with £0 flight for Ansouska when includeVisitHome is enabled", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);

    const withoutHome = searchMeetupTrips(
      {
        ...baseQuery,
        includeVisitHome: false,
      },
      REF_DATE
    );
    expect(withoutHome.matches.map((m) => m.destination.slug)).not.toContain(
      "riga"
    );

    const withHome = searchMeetupTrips(
      {
        ...baseQuery,
        includeVisitHome: true,
      },
      REF_DATE
    );
    const riga = withHome.matches.find((m) => m.destination.slug === "riga");
    expect(riga).toBeDefined();
    const ansouskaLeg = riga!.bestPairing.legs.find(
      (l) => l.originCode === "RIX"
    );
    expect(ansouskaLeg?.totalFlightGbp).toBe(0);
    expect(ansouskaLeg?.isHomeBaseZeroFlight).toBe(true);
  });
});

describe("Deep links & share URL encoding", () => {
  it("builds valid pre-filled deep links for flights, hotels, and dining", () => {
    const gf = buildGoogleFlightsUrl("EMA", "PRG", "2027-02-12", "2027-02-15", "GBP");
    expect(gf).toContain("google.com/travel/flights");
    expect(gf).toContain("PRG");
    expect(gf).toContain("EMA");

    const sky = buildSkyscannerUrl("RIX", "PRG", "2027-02-12", "2027-02-15");
    expect(sky).toBe(
      "https://www.skyscanner.net/transport/flights/rix/prg/270212/270215/?adults=1&cabinclass=economy"
    );

    const bkg = buildBookingHotelUrl("Prague", "Czech Republic", "2027-02-12", "2027-02-15", 2);
    expect(bkg).toContain("booking.com/searchresults.html");
    expect(bkg).toContain("checkin=2027-02-12");

    const gh = buildGoogleHotelsUrl("Prague", "2027-02-12", "2027-02-15", 2);
    expect(gh).toContain("google.com/travel/hotels/Prague");

    const tf = buildTheForkUrl("Prague");
    expect(tf).toBe("https://www.thefork.com/search?cityName=Prague");

    const gm = buildGoogleMapsFoodUrl("Lokal Dlouha", "Prague");
    expect(gm).toContain("google.com/maps/search");
  });

  it("round-trips SearchQuery via URL query parameters and formats WhatsApp summary", () => {
    const fallback = buildDefaultSearchQuery("2026-12-10");
    const custom = {
      ...fallback,
      dateMode: "flexible" as const,
      flexibleMonth: "2027-03",
      sameAirportOnly: true,
      includeVisitHome: true,
      currency: "EUR" as const,
    };

    const qs = encodeSearchQueryToParams(custom);
    const decoded = decodeSearchQueryFromParams(qs, fallback);
    expect(decoded.dateMode).toBe("flexible");
    expect(decoded.flexibleMonth).toBe("2027-03");
    expect(decoded.sameAirportOnly).toBe(true);
    expect(decoded.includeVisitHome).toBe(true);
    expect(decoded.currency).toBe("EUR");
    expect(decoded.travelers[0].airportCode).toBe("EMA");
    expect(decoded.travelers[1].airportCode).toBe("RIX");

    const res = searchMeetupTrips(fallback, "2026-12-10");
    const top = res.matches[0];
    const waText = buildWhatsAppSummary(
      top,
      top.bestPairing,
      top.defaultHotel,
      "GBP"
    );
    expect(waText).toContain(top.destination.city);
    expect(waText).toContain("EMA");
    expect(waText).toContain("RIX");
  });
});
