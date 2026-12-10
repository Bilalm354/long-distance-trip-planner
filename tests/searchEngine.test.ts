import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "@/data/destinations";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  buildAirlineDirectUrl,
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
  extractDestSlugFromParams,
} from "@/lib/shareState";
import { calculateCoupleSplit } from "@/lib/splitCalculator";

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

  it("recalculates combined totals when switching global stay tier (budget < boutique < splurge)", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const budgetRes = searchMeetupTrips(
      {
        ...baseQuery,
        hotelTier: "budget",
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
      },
      REF_DATE
    );
    const boutiqueRes = searchMeetupTrips(
      {
        ...baseQuery,
        hotelTier: "boutique",
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
      },
      REF_DATE
    );
    const splurgeRes = searchMeetupTrips(
      {
        ...baseQuery,
        hotelTier: "splurge",
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
      },
      REF_DATE
    );

    const prgBudget = budgetRes.matches.find((m) => m.destination.slug === "prague")!;
    const prgBoutique = boutiqueRes.matches.find((m) => m.destination.slug === "prague")!;
    const prgSplurge = splurgeRes.matches.find((m) => m.destination.slug === "prague")!;

    expect(prgBudget.defaultHotel.tier).toBe("budget");
    expect(prgBoutique.defaultHotel.tier).toBe("boutique");
    expect(prgSplurge.defaultHotel.tier).toBe("splurge");
    expect(prgBudget.combinedTotalGbp).toBeLessThan(prgBoutique.combinedTotalGbp);
    expect(prgBoutique.combinedTotalGbp).toBeLessThan(prgSplurge.combinedTotalGbp);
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

describe("Deep links, split calculator & share URL encoding", () => {
  it("builds valid pre-filled deep links including direct airline URLs and Skyscanner direct filter", () => {
    const gf = buildGoogleFlightsUrl("EMA", "PRG", "2027-02-12", "2027-02-15", "GBP");
    expect(gf).toContain("google.com/travel/flights");
    expect(gf).toContain("PRG");
    expect(gf).toContain("EMA");

    const sky = buildSkyscannerUrl("RIX", "PRG", "2027-02-12", "2027-02-15", true);
    expect(sky).toBe(
      "https://www.skyscanner.net/transport/flights/rix/prg/270212/270215/?adults=1&cabinclass=economy&preferdirects=true"
    );

    const skyConn = buildSkyscannerUrl("RIX", "PRG", "2027-02-12", "2027-02-15", false);
    expect(skyConn).not.toContain("preferdirects=true");

    const ryanair = buildAirlineDirectUrl("Ryanair", "EMA", "KRK", "2027-02-12", "2027-02-15");
    expect(ryanair?.label).toBe("Book on Ryanair");
    expect(ryanair?.url).toContain("ryanair.com");
    expect(ryanair?.url).toContain("originIata=EMA");

    const airBaltic = buildAirlineDirectUrl("airBaltic", "RIX", "PRG", "2027-02-12", "2027-02-15");
    expect(airBaltic?.label).toBe("Book on airBaltic");
    expect(airBaltic?.url).toContain("airbaltic.com");

    const jet2 = buildAirlineDirectUrl("Jet2", "EMA", "PRG", "2027-02-12", "2027-02-15");
    expect(jet2?.url).toBe("https://www.jet2.com/en/cheap-flights/east-midlands/prague");

    const jet2Palma = buildAirlineDirectUrl("Jet2", "EMA", "PMI", "2027-06-11", "2027-06-14");
    expect(jet2Palma?.url).toBe("https://www.jet2.com/en/cheap-flights/east-midlands/majorca");

    const jet2Fallback = buildAirlineDirectUrl("Jet2", "LHR", "ZZZ", "2027-02-12", "2027-02-15");
    expect(jet2Fallback?.url).toBe("https://www.jet2.com/en/cheap-flights");

    const easyJet = buildAirlineDirectUrl("easyJet", "BHX", "PRG", "2027-02-12", "2027-02-15");
    expect(easyJet?.label).toBe("Book on easyJet");
    expect(easyJet?.url).toContain("https://www.easyjet.com/deeplink?");
    expect(easyJet?.url).toContain("dep=BHX");
    expect(easyJet?.url).toContain("dest=PRG");
    expect(easyJet?.url).toContain("dd=2027-02-12");
    expect(easyJet?.url).toContain("rd=2027-02-15");

    const wizz = buildAirlineDirectUrl("Wizz Air", "RIX", "BUD", "2027-02-12", "2027-02-15");
    expect(wizz?.label).toBe("Book on Wizz Air");
    expect(wizz?.url).toBe(
      "https://www.wizzair.com/en-gb/booking/select-flight/RIX/BUD/2027-02-12/2027-02-15/1/0/0/null"
    );

    expect(buildAirlineDirectUrl("Local Base", "RIX", "RIX", "2027-02-12", "2027-02-15")).toBeNull();

    const bkg = buildBookingHotelUrl("Prague", "Czech Republic", "2027-02-12", "2027-02-15", 2);
    expect(bkg).toContain("booking.com/searchresults.html");
    expect(bkg).toContain("checkin=2027-02-12");

    const rigaBkg = buildBookingHotelUrl("Riga (Visit Ansouska)", "Latvia", "2027-02-12", "2027-02-15", 2);
    expect(rigaBkg).toContain("ss=Riga%2C+Latvia");
    expect(rigaBkg).not.toContain("Visit");

    const gh = buildGoogleHotelsUrl("Prague", "2027-02-12", "2027-02-15", 2);
    expect(gh).toContain("google.com/travel/hotels/Prague");

    const rigaGh = buildGoogleHotelsUrl("Riga (Visit Ansouska)", "2027-02-12", "2027-02-15", 2);
    expect(rigaGh).toContain("google.com/travel/hotels/Riga?");

    const tf = buildTheForkUrl("Prague");
    expect(tf).toBe("https://www.thefork.com/search?cityName=Prague");

    const rigaTf = buildTheForkUrl("Riga (Visit Ansouska)");
    expect(rigaTf).toBe("https://www.thefork.com/search?cityName=Riga");

    const gm = buildGoogleMapsFoodUrl("Lokal Dlouha", "Prague");
    expect(gm).toContain("google.com/maps/search");

    const rigaGm = buildGoogleMapsFoodUrl("Riga Central Market", "Riga (Visit Ansouska)");
    expect(rigaGm).toContain("query=Riga+Central+Market%2C+Riga");
    expect(rigaGm).not.toContain("Visit");
  });

  it("ensures all curated destinations have unique image paths that exist on disk", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const seen = new Set<string>();

    expect(DESTINATIONS.length).toBe(19);
    for (const dest of DESTINATIONS) {
      expect(seen.has(dest.image)).toBe(false);
      seen.add(dest.image);

      const filePath = path.join(publicDir, dest.image.replace(/^\//, ""));
      expect(fs.existsSync(filePath)).toBe(true);
    }
  });

  it("calculates 50/50 couple settlement accurately across flights and shared hotel", () => {
    const travelers = [
      { id: "t-1", name: "Bilal" },
      { id: "t-2", name: "Ansouska" },
    ];

    const split = calculateCoupleSplit(travelers, {
      flightByTraveler: { "t-1": "72", "t-2": "84" },
      hotel: "140",
      hotelPaidByTravelerId: "t-1",
    });

    // Total = 72 + 84 + 140 = 296 -> 148 each
    // Bilal paid 72 + 140 = 212; Ansouska paid 84 -> Ansouska sends Bilal 64
    expect(split.totalSpent).toBe(296);
    expect(split.equalShare).toBe(148);
    expect(split.transfers).toEqual([
      { fromName: "Ansouska", toName: "Bilal", amount: 64 },
    ]);

    const emptySplit = calculateCoupleSplit(travelers, {
      flightByTraveler: {},
      hotel: "",
      hotelPaidByTravelerId: "t-1",
    });
    expect(emptySplit.totalSpent).toBe(0);
    expect(emptySplit.transfers).toEqual([]);
  });

  it("round-trips SearchQuery with hotelTier and dest slug via URL query parameters", () => {
    const fallback = buildDefaultSearchQuery("2026-12-10");
    const custom = {
      ...fallback,
      dateMode: "flexible" as const,
      flexibleMonth: "2027-03",
      hotelTier: "splurge" as const,
      sameAirportOnly: true,
      includeVisitHome: true,
      currency: "EUR" as const,
    };

    const qs = encodeSearchQueryToParams(custom, "prague");
    const decoded = decodeSearchQueryFromParams(qs, fallback);
    expect(decoded.dateMode).toBe("flexible");
    expect(decoded.flexibleMonth).toBe("2027-03");
    expect(decoded.hotelTier).toBe("splurge");
    expect(decoded.sameAirportOnly).toBe(true);
    expect(decoded.includeVisitHome).toBe(true);
    expect(decoded.currency).toBe("EUR");
    expect(extractDestSlugFromParams(qs)).toBe("prague");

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
