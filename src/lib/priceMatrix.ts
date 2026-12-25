import { DESTINATIONS } from "@/data/destinations";
import { getRoutesForOriginAndDestination } from "@/data/routes";
import { makeLiveLegKey } from "@/lib/liveOverlay";
import {
  addDaysIso,
  evaluateDestinationOnDates,
  formatIsoDateUtc,
  getBaggageFee,
  getDayOfWeekUtc,
  parseIsoDateUtc,
  pickHotelForTier,
} from "@/lib/searchEngine";
import type {
  CityWeekendMatrix,
  Destination,
  HeatTier,
  LiveCalendarEntry,
  SavedFare,
  SavedFareMap,
  SearchQuery,
  TravelerInput,
  WeekendMatrixCell,
  WeekendMatrixTravelerFare,
  WeekendPattern,
} from "@/lib/types";

export interface LiveCalendarTravelerResult {
  status: "live" | "no_results";
  entries: LiveCalendarEntry[];
}

export interface WeekendWindowSpec {
  departDate: string;
  returnDate: string;
  pattern: WeekendPattern;
}

export function getMonthWeekendWindows(
  monthIso: string,
  nights: number,
  referenceIso: string
): WeekendWindowSpec[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [];

  const monthStart = formatIsoDateUtc(Date.UTC(year, month - 1, 1));
  const nextMonthStart = formatIsoDateUtc(Date.UTC(year, month, 1));
  const monthEnd = addDaysIso(nextMonthStart, -1);
  const minStart = addDaysIso(referenceIso, 1);
  const minStartMs = parseIsoDateUtc(minStart);
  const monthEndMs = parseIsoDateUtc(monthEnd);

  const windows: WeekendWindowSpec[] = [];
  let cursor = monthStart;

  while (parseIsoDateUtc(cursor) <= monthEndMs) {
    if (parseIsoDateUtc(cursor) >= minStartMs) {
      const dow = getDayOfWeekUtc(cursor);
      if (dow === 4 || dow === 5) {
        const pattern: WeekendPattern = dow === 5 ? "fri_mon" : "thu_sun";
        windows.push({
          departDate: cursor,
          returnDate: addDaysIso(cursor, nights),
          pattern,
        });
      }
    }
    cursor = addDaysIso(cursor, 1);
  }

  return windows;
}

export function getCalendarDateRangeForMonth(
  monthIso: string,
  referenceIso: string
): { dateRangeStart: string; dateRangeEnd: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthIso);
  if (!match) {
    const start = addDaysIso(referenceIso, 1);
    return { dateRangeStart: start, dateRangeEnd: addDaysIso(start, 30) };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const monthStart = formatIsoDateUtc(Date.UTC(year, month - 1, 1));
  const nextMonthStart = formatIsoDateUtc(Date.UTC(year, month, 1));
  const monthEnd = addDaysIso(nextMonthStart, -1);
  const minStart = addDaysIso(referenceIso, 1);

  const dateRangeStart =
    parseIsoDateUtc(monthStart) < parseIsoDateUtc(minStart)
      ? minStart
      : monthStart;
  const dateRangeEnd =
    parseIsoDateUtc(monthEnd) < parseIsoDateUtc(dateRangeStart)
      ? dateRangeStart
      : monthEnd;

  return { dateRangeStart, dateRangeEnd };
}

export function getHomeBaseCodes(dest: Destination): string[] {
  return (
    dest.homeBaseAirportCodes ??
    (dest.homeVisitAirportCode ? [dest.homeVisitAirportCode] : [])
  ).map((c) => c.toUpperCase());
}

export function isHomeDestinationAllowed(
  dest: Destination,
  query: SearchQuery
): boolean {
  if (!dest.homeVisitAirportCode) return true;
  const homeCodes = getHomeBaseCodes(dest);
  const firstAtHome = query.travelers[0]
    ? homeCodes.includes(query.travelers[0].airportCode.toUpperCase())
    : false;
  const secondAtHome = query.travelers[1]
    ? homeCodes.includes(query.travelers[1].airportCode.toUpperCase())
    : false;
  const otherAtHome = query.travelers
    .slice(2)
    .some((t) => homeCodes.includes(t.airportCode.toUpperCase()));

  if (!firstAtHome && !secondAtHome && !otherAtHome) return false;
  if (firstAtHome && !query.includeVisitFirstHome) return false;
  if (secondAtHome && !query.includeVisitSecondHome) return false;
  if (
    !firstAtHome &&
    !secondAtHome &&
    otherAtHome &&
    !query.includeVisitFirstHome &&
    !query.includeVisitSecondHome
  ) {
    return false;
  }
  return true;
}

export function resolveTravelerDestAirport(
  originCode: string,
  dest: Destination
): string {
  const origin = originCode.toUpperCase();
  const homeCodes = getHomeBaseCodes(dest);
  if (homeCodes.includes(origin)) {
    return dest.homeVisitAirportCode ?? origin;
  }
  const routes = getRoutesForOriginAndDestination(origin, dest.slug);
  const preferred = routes.find((r) => r.isDirect) ?? routes[0];
  return preferred?.destAirportCode ?? dest.primaryAirportCode;
}

export function countFlyingTravelers(
  dest: Destination,
  travelers: TravelerInput[]
): number {
  const homeCodes = getHomeBaseCodes(dest);
  return travelers.filter(
    (t) => !homeCodes.includes(t.airportCode.toUpperCase())
  ).length;
}

function resolveBaggageFeeForTraveler(
  originCode: string,
  dest: Destination,
  destAirportCode: string,
  tier: TravelerInput["baggageTier"]
): number {
  if (tier === "underseat") return 0;
  const routes = getRoutesForOriginAndDestination(
    originCode.toUpperCase(),
    dest.slug
  );
  const route =
    routes.find((r) => r.destAirportCode === destAirportCode) ?? routes[0];
  if (!route) return 0;
  return getBaggageFee(route, tier);
}

function classifyHeatTier(
  total: number,
  sortedTotals: number[]
): HeatTier {
  if (sortedTotals.length <= 1) return "low";
  const min = sortedTotals[0];
  const max = sortedTotals[sortedTotals.length - 1];
  if (min === max) return "low";

  const idx = sortedTotals.findIndex((v) => v >= total);
  const ratio = idx / Math.max(1, sortedTotals.length - 1);
  if (ratio <= 0.3) return "low";
  if (ratio >= 0.7) return "high";
  return "mid";
}

function findSavedFare(
  savedFares: SavedFareMap,
  originCode: string,
  destAirportCodes: Array<string | undefined>,
  window: WeekendWindowSpec,
  directOnly: boolean
): { fare: SavedFare; destAirportCode: string } | null {
  for (const destAirportCode of destAirportCodes) {
    if (!destAirportCode) continue;
    const fare =
      savedFares[
        makeLiveLegKey(
          originCode,
          destAirportCode,
          window.departDate,
          window.returnDate,
          directOnly
        )
      ];
    if (fare) return { fare, destAirportCode };
  }
  return null;
}

function resolveCellSource(
  flyingCount: number,
  liveCount: number,
  savedCount: number
): WeekendMatrixCell["dataSource"] {
  if (liveCount + savedCount === 0) return "estimates";
  if (liveCount === flyingCount) return "serpapi_live";
  if (liveCount + savedCount === flyingCount) return "saved";
  return liveCount > 0 ? "mixed_live" : "mixed_saved";
}

export function buildCityWeekendMatrix(
  dest: Destination,
  query: SearchQuery,
  monthIso: string,
  nights: number,
  referenceIso: string,
  liveCalendarsByTraveler?: Record<string, LiveCalendarTravelerResult>,
  windowsOverride?: WeekendWindowSpec[],
  savedFares: SavedFareMap = {}
): CityWeekendMatrix {
  const windows =
    windowsOverride ?? getMonthWeekendWindows(monthIso, nights, referenceIso);
  const homeCodes = getHomeBaseCodes(dest);
  const hotel = pickHotelForTier(dest, query.hotelTier);
  const hotelTotalGbp = hotel.nightlyGbp * nights;
  const homeAllowed = isHomeDestinationAllowed(dest, query);
  const liveCreditCost = countFlyingTravelers(dest, query.travelers);

  const calendarMaps = new Map<string, Map<string, LiveCalendarEntry>>();
  let anyCalendarNoResults = false;
  let anyCalendarLive = false;

  if (liveCalendarsByTraveler) {
    for (const traveler of query.travelers) {
      const cal = liveCalendarsByTraveler[traveler.id];
      if (!cal) continue;
      if (cal.status === "live" && cal.entries.length > 0) {
        anyCalendarLive = true;
        const map = new Map<string, LiveCalendarEntry>();
        for (const entry of cal.entries) {
          map.set(`${entry.outboundDate}::${entry.returnDate}`, entry);
        }
        calendarMaps.set(traveler.id, map);
      } else if (cal.status === "no_results") {
        anyCalendarNoResults = true;
      }
    }
  }

  const rawCells: WeekendMatrixCell[] = windows.map((w) => {
    if (!homeAllowed) {
      return {
        departDate: w.departDate,
        returnDate: w.returnDate,
        nights,
        pattern: w.pattern,
        available: false,
        combinedTotalGbp: null,
        flightTotalGbp: null,
        hotelTotalGbp,
        perPersonAvgGbp: null,
        perTravelerFares: [],
        dataSource: "estimates",
        heatTier: null,
      };
    }

    const baseline = evaluateDestinationOnDates(
      dest,
      {
        ...query,
        sameAirportOnly: query.sameAirportOnly,
        maxArrivalGapMins: 0,
      },
      w.departDate,
      w.returnDate
    );

    const fares: WeekendMatrixTravelerFare[] = [];
    let missingLiveDirect = false;
    let missingBaseline = false;

    for (const traveler of query.travelers) {
      const origin = traveler.airportCode.toUpperCase();
      if (homeCodes.includes(origin)) {
        fares.push({
          travelerId: traveler.id,
          travelerName: traveler.name,
          originCode: origin,
          destAirportCode: dest.homeVisitAirportCode ?? origin,
          priceGbp: 0,
          baggageFeeGbp: 0,
          source: "estimates",
          isHomeBaseZeroFlight: true,
        });
        continue;
      }

      const calMap = calendarMaps.get(traveler.id);
      if (calMap && calMap.size > 0) {
        const entry = calMap.get(`${w.departDate}::${w.returnDate}`);
        const destAirportCode = resolveTravelerDestAirport(origin, dest);
        const bagFee = resolveBaggageFeeForTraveler(
          origin,
          dest,
          destAirportCode,
          traveler.baggageTier
        );
        if (!entry) {
          missingLiveDirect = true;
          break;
        }
        fares.push({
          travelerId: traveler.id,
          travelerName: traveler.name,
          originCode: origin,
          destAirportCode,
          priceGbp: entry.priceGbp + bagFee,
          baggageFeeGbp: bagFee,
          source: "serpapi_live",
        });
      } else {
        const baseLeg = baseline?.bestPairing.legs.find(
          (l) => l.travelerId === traveler.id
        );
        const saved = findSavedFare(
          savedFares,
          origin,
          // Under "same airport only", keep to the pairing that satisfies it.
          query.sameAirportOnly
            ? [baseLeg?.destAirportCode]
            : [baseLeg?.destAirportCode, resolveTravelerDestAirport(origin, dest)],
          w,
          query.directOnly
        );
        if (saved) {
          const bagFee = resolveBaggageFeeForTraveler(
            origin,
            dest,
            saved.destAirportCode,
            traveler.baggageTier
          );
          fares.push({
            travelerId: traveler.id,
            travelerName: traveler.name,
            originCode: origin,
            destAirportCode: saved.destAirportCode,
            priceGbp: saved.fare.priceGbp + bagFee,
            baggageFeeGbp: bagFee,
            source: "saved",
            seenAtIso: saved.fare.seenAtIso,
          });
          continue;
        }
        if (!baseLeg) {
          missingBaseline = true;
          break;
        }
        fares.push({
          travelerId: traveler.id,
          travelerName: traveler.name,
          originCode: origin,
          destAirportCode: baseLeg.destAirportCode,
          priceGbp: baseLeg.totalFlightGbp,
          baggageFeeGbp: baseLeg.baggageFeeGbp,
          source: "estimates",
        });
      }
    }

    if (missingLiveDirect || missingBaseline) {
      return {
        departDate: w.departDate,
        returnDate: w.returnDate,
        nights,
        pattern: w.pattern,
        available: false,
        combinedTotalGbp: null,
        flightTotalGbp: null,
        hotelTotalGbp,
        perPersonAvgGbp: null,
        perTravelerFares: [],
        dataSource: "estimates",
        heatTier: null,
        noLiveDirect: missingLiveDirect,
      };
    }

    const flightTotalGbp = fares.reduce((sum, f) => sum + f.priceGbp, 0);
    const combinedTotalGbp = flightTotalGbp + hotelTotalGbp;
    const perPersonAvgGbp = Math.round(
      combinedTotalGbp / Math.max(1, fares.length)
    );

    const flyingFares = fares.filter((f) => !f.isHomeBaseZeroFlight);
    const liveCount = flyingFares.filter(
      (f) => f.source === "serpapi_live"
    ).length;
    const seenTimes = flyingFares
      .flatMap((f) => (f.seenAtIso ? [f.seenAtIso] : []))
      .sort();
    const cellSource = resolveCellSource(
      flyingFares.length,
      liveCount,
      seenTimes.length
    );

    return {
      departDate: w.departDate,
      returnDate: w.returnDate,
      nights,
      pattern: w.pattern,
      available: true,
      combinedTotalGbp,
      flightTotalGbp,
      hotelTotalGbp,
      perPersonAvgGbp,
      perTravelerFares: fares,
      dataSource: cellSource,
      seenAtIso: seenTimes[0],
      heatTier: "mid",
    };
  });

  const availableTotals = rawCells
    .filter((c): c is WeekendMatrixCell & { combinedTotalGbp: number } =>
      c.available && c.combinedTotalGbp !== null
    )
    .map((c) => c.combinedTotalGbp)
    .sort((a, b) => a - b);

  const cheapestTotalGbp =
    availableTotals.length > 0 ? availableTotals[0] : null;

  const cells = rawCells.map((c) => {
    if (!c.available || c.combinedTotalGbp === null) return c;
    return {
      ...c,
      heatTier: classifyHeatTier(c.combinedTotalGbp, availableTotals),
      isCheapest:
        cheapestTotalGbp !== null && c.combinedTotalGbp === cheapestTotalGbp,
    };
  });

  const availableCells = cells.filter((c) => c.available);
  const liveCellCount = availableCells.filter(
    (c) => c.dataSource === "serpapi_live"
  ).length;
  const mixedCellCount = availableCells.filter(
    (c) => c.dataSource === "mixed_live" || c.dataSource === "serpapi_live"
  ).length;

  let dataSource: CityWeekendMatrix["dataSource"] = "estimates";
  if (availableCells.length > 0 && liveCellCount === availableCells.length) {
    dataSource = "serpapi_live";
  } else if (mixedCellCount > 0) {
    dataSource = "mixed_live";
  }

  let liveNote: string | undefined;
  if (anyCalendarNoResults && !anyCalendarLive) {
    liveNote =
      "Google Flights calendar had no live fares for this route (common on Jet2) — showing modeled seasonal estimates. Click a weekend to run a direct live fare check.";
  } else if (anyCalendarNoResults && anyCalendarLive) {
    liveNote =
      "One traveler's route had no Google Flights calendar feed — combined totals mix live Google Flights + seasonal estimates.";
  }

  return {
    slug: dest.slug,
    city: dest.city,
    country: dest.country,
    isHomeVisit: Boolean(dest.homeVisitAirportCode),
    monthIso,
    nights,
    cells,
    cheapestTotalGbp,
    dataSource,
    liveCreditCost,
    liveNote,
  };
}

export function buildMultiCityWeekendMatrix(
  query: SearchQuery,
  monthIso: string,
  nights: number,
  referenceIso: string,
  liveCalendarsByCity?: Record<
    string,
    Record<string, LiveCalendarTravelerResult>
  >,
  savedFares: SavedFareMap = {}
): {
  windows: WeekendWindowSpec[];
  rows: CityWeekendMatrix[];
} {
  const windows = getMonthWeekendWindows(monthIso, nights, referenceIso);
  const rows: CityWeekendMatrix[] = [];

  for (const dest of DESTINATIONS) {
    if (query.vibe !== "all" && dest.vibe !== query.vibe) {
      continue;
    }
    if (!isHomeDestinationAllowed(dest, query)) {
      continue;
    }

    const row = buildCityWeekendMatrix(
      dest,
      query,
      monthIso,
      nights,
      referenceIso,
      liveCalendarsByCity?.[dest.slug],
      windows,
      savedFares
    );

    const hasAnyAvailable = row.cells.some((c) => c.available);
    const loadedLive = Boolean(liveCalendarsByCity?.[dest.slug]);
    if (!hasAnyAvailable && !loadedLive) {
      continue;
    }

    rows.push(row);
  }

  rows.sort((a, b) => {
    const priceA = a.cheapestTotalGbp ?? Infinity;
    const priceB = b.cheapestTotalGbp ?? Infinity;
    return priceA - priceB;
  });

  return { windows, rows };
}
