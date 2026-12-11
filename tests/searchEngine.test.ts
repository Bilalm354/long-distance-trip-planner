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

  it("enables both Stay-at-Home toggles by default and returns verified winter EMA + RIX routes", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    expect(baseQuery.includeVisitFirstHome).toBe(true);
    expect(baseQuery.includeVisitSecondHome).toBe(true);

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
    expect(slugs).toContain("east-midlands");
    expect(slugs).toContain("riga");
    expect(slugs).toContain("prague");
    expect(slugs).toContain("vienna");
    expect(slugs).toContain("malaga");
    expect(slugs).toContain("alicante");

    // Summer-only or discontinued routes must NOT appear in January exact Fri-Mon search
    expect(slugs).not.toContain("barcelona");
    expect(slugs).not.toContain("milan");
    expect(slugs).not.toContain("rome");
    expect(slugs).not.toContain("venice");
    expect(slugs).not.toContain("budapest");
    expect(slugs).not.toContain("dubrovnik");
    expect(slugs).not.toContain("palma");

    // Verify real active carriers on EMA -> PRG (Jet2, NOT discontinued Ryanair) & EMA -> VIE (Jet2)
    const prague = response.matches.find((m) => m.destination.slug === "prague")!;
    const bilalPrgLeg = prague.bestPairing.legs.find((l) => l.originCode === "EMA")!;
    const anoushkaPrgLeg = prague.bestPairing.legs.find((l) => l.originCode === "RIX")!;
    expect(bilalPrgLeg.airline).toBe("Jet2");
    expect(bilalPrgLeg.flightCode).toBe("LS667");
    expect(anoushkaPrgLeg.airline).toBe("airBaltic");

    const vienna = response.matches.find((m) => m.destination.slug === "vienna")!;
    expect(vienna.bestPairing.legs.find((l) => l.originCode === "EMA")?.airline).toBe("Jet2");
    expect(vienna.bestPairing.legs.find((l) => l.originCode === "RIX")?.airline).toBe("airBaltic");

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

  it("validates return weekday as well as departure weekday for direct flights", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    // Jet2 EMA -> PRG & EMA -> VIE operate Mon (1) and Fri (5), NOT Sun (0).
    // A Fri (2027-01-15) -> Sun (2027-01-17) search must NOT return PRG/VIE when directOnly=true.
    const friSunRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-01-15",
        returnDate: "2027-01-17",
        directOnly: true,
      },
      REF_DATE
    );
    const friSunSlugs = friSunRes.matches.map((m) => m.destination.slug);
    expect(friSunSlugs).not.toContain("prague");
    expect(friSunSlugs).not.toContain("vienna");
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

  it("handles seasonal routes in flexible mode (excludes summer routes in Jan, includes in Jun, omits discontinued direct RIX->DBV)", () => {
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
    expect(janSlugs).not.toContain("barcelona");
    expect(janSlugs).not.toContain("budapest");

    const junRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "flexible",
        flexibleMonth: "2027-06",
        flexibleLength: "long_weekend",
        dayPreference: "fri_mon",
        directOnly: true,
      },
      REF_DATE
    );
    const junSlugs = junRes.matches.map((m) => m.destination.slug);
    expect(junSlugs).toContain("barcelona");
    expect(junSlugs).toContain("milan");
    expect(junSlugs).toContain("rome");
    expect(junSlugs).toContain("budapest");
    expect(junSlugs).toContain("palma");
    // RIX -> DBV has no direct flights anymore, so Dubrovnik is excluded when directOnly=true
    expect(junSlugs).not.toContain("dubrovnik");

    // With connecting routes allowed, Dubrovnik appears via 1-stop RIX fallback
    const junConnRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "flexible",
        flexibleMonth: "2027-06",
        flexibleLength: "long_weekend",
        dayPreference: "fri_mon",
        directOnly: false,
      },
      REF_DATE
    );
    expect(junConnRes.matches.map((m) => m.destination.slug)).toContain("dubrovnik");

    const pragueJun = junRes.matches.find((m) => m.destination.slug === "prague");
    expect(pragueJun).toBeDefined();
    expect(pragueJun!.alternativeWindows.length).toBeGreaterThanOrEqual(2);
  });

  it("detects split airports (Rome CIA vs FCO) in summer and filters them when sameAirportOnly is enabled", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);

    const allAirportsRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-06-11",
        returnDate: "2027-06-14",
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
        departDate: "2027-06-11",
        returnDate: "2027-06-14",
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
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
      },
      REF_DATE
    );

    const checkedRes = searchMeetupTrips(
      {
        ...baseQuery,
        dateMode: "exact",
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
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

  it("supports both Stay-at-Home toggles independently with £0 base stay & £0 local traveler flight", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);

    // Default has both checked
    const bothEnabled = searchMeetupTrips(baseQuery, REF_DATE);
    const bothSlugs = bothEnabled.matches.map((m) => m.destination.slug);
    expect(bothSlugs).toContain("east-midlands");
    expect(bothSlugs).toContain("riga");

    const emaHome = bothEnabled.matches.find((m) => m.destination.slug === "east-midlands")!;
    expect(emaHome.defaultHotel.nightlyGbp).toBe(0);
    const bilalEmaLeg = emaHome.bestPairing.legs.find((l) => l.originCode === "EMA");
    const anoushkaEmaLeg = emaHome.bestPairing.legs.find((l) => l.originCode === "RIX");
    expect(bilalEmaLeg?.isHomeBaseZeroFlight).toBe(true);
    expect(bilalEmaLeg?.totalFlightGbp).toBe(0);
    expect(anoushkaEmaLeg?.destAirportCode).toBe("EMA");
    expect(anoushkaEmaLeg?.airline).toBe("Ryanair");
    expect(anoushkaEmaLeg?.flightCode).toBe("FR1665");

    const rigaHome = bothEnabled.matches.find((m) => m.destination.slug === "riga")!;
    expect(rigaHome.defaultHotel.nightlyGbp).toBe(0);
    expect(
      rigaHome.bestPairing.legs.find((l) => l.originCode === "RIX")?.isHomeBaseZeroFlight
    ).toBe(true);

    // Disable only Bilal's home visit (EMA)
    const onlySecond = searchMeetupTrips(
      { ...baseQuery, includeVisitFirstHome: false, includeVisitSecondHome: true },
      REF_DATE
    );
    expect(onlySecond.matches.map((m) => m.destination.slug)).not.toContain("east-midlands");
    expect(onlySecond.matches.map((m) => m.destination.slug)).toContain("riga");

    // Disable only Anoushka's home visit (RIX)
    const onlyFirst = searchMeetupTrips(
      { ...baseQuery, includeVisitFirstHome: true, includeVisitSecondHome: false },
      REF_DATE
    );
    expect(onlyFirst.matches.map((m) => m.destination.slug)).toContain("east-midlands");
    expect(onlyFirst.matches.map((m) => m.destination.slug)).not.toContain("riga");

    // Disable both
    const neither = searchMeetupTrips(
      { ...baseQuery, includeVisitFirstHome: false, includeVisitSecondHome: false },
      REF_DATE
    );
    expect(neither.matches.map((m) => m.destination.slug)).not.toContain("east-midlands");
    expect(neither.matches.map((m) => m.destination.slug)).not.toContain("riga");
  });

  it("marks secondary hub fallbacks honestly instead of fabricating airline names or flight codes", () => {
    const baseQuery = buildDefaultSearchQuery(REF_DATE);
    const lhrRes = searchMeetupTrips(
      {
        ...baseQuery,
        departDate: "2027-01-15",
        returnDate: "2027-01-18",
        travelers: [
          { ...baseQuery.travelers[0], airportCode: "LHR" },
          baseQuery.travelers[1],
        ],
      },
      REF_DATE
    );

    const prague = lhrRes.matches.find((m) => m.destination.slug === "prague")!;
    const lhrLeg = prague.bestPairing.legs.find((l) => l.originCode === "LHR")!;
    expect(lhrLeg.isEstimatedHubFallback).toBe(true);
    expect(lhrLeg.airline).toBe("Estimated carriers (check live)");
    expect(lhrLeg.flightCode).toBe("");
    expect(
      buildAirlineDirectUrl(
        lhrLeg.airline,
        "LHR",
        "PRG",
        "2027-01-15",
        "2027-01-18",
        { isDirect: lhrLeg.isDirect, isEstimatedHubFallback: lhrLeg.isEstimatedHubFallback }
      )
    ).toBeNull();
  });
});

describe("Deep links, split calculator & share URL encoding", () => {
  it("builds accurate pre-filled deep links and suppresses invalid direct carrier links", () => {
    const gf = buildGoogleFlightsUrl("EMA", "PRG", "2027-02-12", "2027-02-15", "GBP", true);
    expect(gf).toContain("google.com/travel/flights");
    expect(gf).toContain("PRG");
    expect(gf).toContain("EMA");
    expect(gf).toContain("nonstop");
    expect(gf).toContain("gl=uk");
    expect(gf).toContain("hl=en");

    const sky = buildSkyscannerUrl("RIX", "PRG", "2027-02-12", "2027-02-15", true, "GBP");
    expect(sky).toBe(
      "https://www.skyscanner.net/transport/flights/rix/prg/270212/270215/?adults=1&cabinclass=economy&currency=GBP&market=UK&preferdirects=true"
    );

    const skyConnEur = buildSkyscannerUrl("RIX", "PRG", "2027-02-12", "2027-02-15", false, "EUR");
    expect(skyConnEur).toContain("currency=EUR");
    expect(skyConnEur).toContain("market=LV");
    expect(skyConnEur).not.toContain("preferdirects=true");

    const ryanair = buildAirlineDirectUrl("Ryanair", "EMA", "KRK", "2027-02-12", "2027-02-15");
    expect(ryanair?.label).toBe("Book on Ryanair");
    expect(ryanair?.url).toContain("ryanair.com");
    expect(ryanair?.url).toContain("originIata=EMA");

    const airBaltic = buildAirlineDirectUrl("airBaltic", "RIX", "PRG", "2027-02-12", "2027-02-15");
    expect(airBaltic?.label).toBe("Check dates on airBaltic");
    expect(airBaltic?.url).toContain("airbaltic.com/en/index");
    expect(airBaltic?.url).toContain("opentab=FLT");
    expect(airBaltic?.url).toContain("origin=RIX");
    expect(airBaltic?.url).toContain("destin=PRG");

    const jet2 = buildAirlineDirectUrl("Jet2", "EMA", "PRG", "2027-02-12", "2027-02-15");
    expect(jet2?.label).toBe("Check dates on Jet2");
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

    const wizz = buildAirlineDirectUrl("Wizz Air", "RIX", "BUD", "2027-02-12", "2027-02-15");
    expect(wizz?.label).toBe("Book on Wizz Air");
    expect(wizz?.url).toBe(
      "https://www.wizzair.com/en-gb/booking/select-flight/RIX/BUD/2027-02-12/2027-02-15/1/0/0/null"
    );

    expect(buildAirlineDirectUrl("Local Base", "RIX", "RIX", "2027-02-12", "2027-02-15")).toBeNull();
    expect(
      buildAirlineDirectUrl("1-stop (check live carriers)", "RIX", "DBV", "2027-06-11", "2027-06-14", {
        isDirect: false,
      })
    ).toBeNull();
    expect(
      buildAirlineDirectUrl("Estimated carriers (check live)", "STN", "PRG", "2027-02-12", "2027-02-15", {
        isEstimatedHubFallback: true,
      })
    ).toBeNull();

    const bkg = buildBookingHotelUrl("Prague", "Czech Republic", "2027-02-12", "2027-02-15", 2);
    expect(bkg).toContain("booking.com/searchresults.html");
    expect(bkg).toContain("checkin=2027-02-12");

    const rigaBkg = buildBookingHotelUrl("Riga (Visit Anoushka)", "Latvia", "2027-02-12", "2027-02-15", 2);
    expect(rigaBkg).toContain("ss=Riga%2C+Latvia");
    expect(rigaBkg).not.toContain("Visit");

    const emaBkg = buildBookingHotelUrl("East Midlands (Visit Bilal)", "United Kingdom", "2027-02-12", "2027-02-15", 2);
    expect(emaBkg).toContain("ss=East+Midlands%2C+United+Kingdom");
    expect(emaBkg).not.toContain("Bilal");

    const gh = buildGoogleHotelsUrl("Prague", "2027-02-12", "2027-02-15", 2);
    expect(gh).toContain("google.com/travel/hotels/Prague");

    const rigaGh = buildGoogleHotelsUrl("Riga (Visit Anoushka)", "2027-02-12", "2027-02-15", 2);
    expect(rigaGh).toContain("google.com/travel/hotels/Riga?");

    const tf = buildTheForkUrl("Prague");
    expect(tf).toBe("https://www.thefork.com/search?cityName=Prague");

    const rigaTf = buildTheForkUrl("Riga (Visit Anoushka)");
    expect(rigaTf).toBe("https://www.thefork.com/search?cityName=Riga");

    const gm = buildGoogleMapsFoodUrl("Lokal Dlouha", "Prague");
    expect(gm).toContain("google.com/maps/search");

    const rigaGm = buildGoogleMapsFoodUrl("Riga Central Market", "Riga (Visit Anoushka)");
    expect(rigaGm).toContain("query=Riga+Central+Market%2C+Riga");
    expect(rigaGm).not.toContain("Visit");
  });

  it("ensures all 20 curated destinations have unique image paths that exist on disk", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    const seen = new Set<string>();

    expect(DESTINATIONS.length).toBe(20);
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
      { id: "t-2", name: "Anoushka" },
    ];

    const split = calculateCoupleSplit(travelers, {
      flightByTraveler: { "t-1": "72", "t-2": "84" },
      hotel: "140",
      hotelPaidByTravelerId: "t-1",
    });

    expect(split.totalSpent).toBe(296);
    expect(split.equalShare).toBe(148);
    expect(split.transfers).toEqual([
      { fromName: "Anoushka", toName: "Bilal", amount: 64 },
    ]);

    const emptySplit = calculateCoupleSplit(travelers, {
      flightByTraveler: {},
      hotel: "",
      hotelPaidByTravelerId: "t-1",
    });
    expect(emptySplit.totalSpent).toBe(0);
    expect(emptySplit.transfers).toEqual([]);
  });

  it("round-trips SearchQuery with dual Stay-at-Home flags, hotelTier, and dest slug via URL params", () => {
    const fallback = buildDefaultSearchQuery("2026-12-10");
    const custom = {
      ...fallback,
      dateMode: "flexible" as const,
      flexibleMonth: "2027-03",
      hotelTier: "splurge" as const,
      sameAirportOnly: true,
      includeVisitFirstHome: false,
      includeVisitSecondHome: false,
      currency: "EUR" as const,
    };

    const qs = encodeSearchQueryToParams(custom, "prague");
    expect(qs).toContain("h1=0");
    expect(qs).toContain("h2=0");

    const decoded = decodeSearchQueryFromParams(qs, fallback);
    expect(decoded.dateMode).toBe("flexible");
    expect(decoded.flexibleMonth).toBe("2027-03");
    expect(decoded.hotelTier).toBe("splurge");
    expect(decoded.sameAirportOnly).toBe(true);
    expect(decoded.includeVisitFirstHome).toBe(false);
    expect(decoded.includeVisitSecondHome).toBe(false);
    expect(decoded.currency).toBe("EUR");
    expect(extractDestSlugFromParams(qs)).toBe("prague");

    // Legacy ?home=0 compatibility
    const legacy = decodeSearchQueryFromParams("home=0", fallback);
    expect(legacy.includeVisitSecondHome).toBe(false);
    expect(legacy.includeVisitFirstHome).toBe(true);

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
