import { DESTINATIONS } from "@/data/destinations";
import { getRoutesForOriginAndDestination } from "@/data/routes";
import type {
  BaggageTier,
  DateWindowCandidate,
  Destination,
  DestinationMatch,
  FlightLegOption,
  FlightPairing,
  HotelOption,
  RouteScheduleSlot,
  RouteTemplate,
  SearchQuery,
  SearchResponse,
  TravelerInput,
} from "@/lib/types";

const MONTH_FARE_MULTIPLIER: Record<number, number> = {
  1: 0.78,
  2: 0.8,
  3: 0.88,
  4: 1.04,
  5: 1.06,
  6: 1.2,
  7: 1.38,
  8: 1.4,
  9: 1.15,
  10: 0.96,
  11: 0.84,
  12: 1.12,
};

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function parseIsoDateUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function formatIsoDateUtc(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, days: number): string {
  return formatIsoDateUtc(parseIsoDateUtc(iso) + days * 86400000);
}

export function diffNightsIso(departIso: string, returnIso: string): number {
  const diff = Math.round(
    (parseIsoDateUtc(returnIso) - parseIsoDateUtc(departIso)) / 86400000
  );
  return Math.max(1, diff);
}

export function getDayOfWeekUtc(iso: string): number {
  return new Date(parseIsoDateUtc(iso)).getUTCDay();
}

export function getMonthNumber(iso: string): number {
  return new Date(parseIsoDateUtc(iso)).getUTCMonth() + 1;
}

export function formatDisplayDate(iso: string): string {
  const dt = new Date(parseIsoDateUtc(iso));
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const wd = weekdays[dt.getUTCDay()];
  const day = dt.getUTCDate();
  const mon = MONTH_SHORT_NAMES[dt.getUTCMonth()];
  return `${wd} ${day} ${mon}`;
}

export function getUpcomingDefaultDates(referenceIso: string): {
  departDate: string;
  returnDate: string;
} {
  // Aim ~32 days ahead and snap forward to the next Friday for a Fri -> Mon 3-night weekend
  const base = addDaysIso(referenceIso, 30);
  const dow = getDayOfWeekUtc(base);
  const daysToFri = (5 - dow + 7) % 7;
  const departDate = addDaysIso(base, daysToFri);
  const returnDate = addDaysIso(departDate, 3);
  return { departDate, returnDate };
}

export function getFlexibleMonthOptions(
  referenceIso: string
): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [
    { value: "next_3_months", label: "Next 3 Months (Best Value)" },
  ];
  const base = new Date(parseIsoDateUtc(referenceIso));
  const startYear = base.getUTCFullYear();
  const startMonth = base.getUTCMonth(); // 0-indexed

  for (let i = 0; i < 10; i++) {
    const dt = new Date(Date.UTC(startYear, startMonth + i, 1));
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const label = `${MONTH_SHORT_NAMES[dt.getUTCMonth()]} ${yyyy}`;
    options.push({ value: `${yyyy}-${mm}`, label });
  }
  return options;
}

export function hhmmToMins(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function getBaggageFee(route: RouteTemplate, tier: BaggageTier): number {
  if (tier === "underseat") return 0;
  if (tier === "cabin") return route.bagFeesGbp.cabin;
  return route.bagFeesGbp.checked;
}

function getDayFareMultiplier(departIso: string, returnIso: string): number {
  const dDow = getDayOfWeekUtc(departIso);
  const rDow = getDayOfWeekUtc(returnIso);
  const isMidweek =
    [1, 2, 3].includes(dDow) && [2, 3, 4].includes(rDow);
  if (isMidweek) return 0.84;
  if (dDow === 5 || rDow === 0) return 1.12;
  return 1.0;
}

function getNightsMultiplier(nights: number): number {
  if (nights <= 2) return 0.96;
  if (nights <= 4) return 1.0;
  return 1.08;
}

function buildLegsForTraveler(
  traveler: TravelerInput,
  dest: Destination,
  departDate: string,
  returnDate: string,
  directOnly: boolean
): FlightLegOption[] {
  const origin = traveler.airportCode.toUpperCase();
  const departMonth = getMonthNumber(departDate);
  const returnMonth = getMonthNumber(returnDate);
  const departDow = getDayOfWeekUtc(departDate);
  const returnDow = getDayOfWeekUtc(returnDate);
  const nights = diffNightsIso(departDate, returnDate);

  const homeCodes =
    dest.homeBaseAirportCodes ??
    (dest.homeVisitAirportCode ? [dest.homeVisitAirportCode] : dest.airportCodes);

  // If this traveler already lives at the destination's local base (e.g. Partner in RIX or You in EMA)
  if (homeCodes.includes(origin)) {
    return [
      {
        travelerId: traveler.id,
        travelerName: traveler.name,
        originCode: origin,
        destAirportCode: dest.homeVisitAirportCode ?? origin,
        airline: "Local Base",
        flightCode: "HOME",
        departLocal: "—",
        arriveLocal: "Local",
        durationMins: 0,
        baseReturnGbp: 0,
        baggageFeeGbp: 0,
        totalFlightGbp: 0,
        isDirect: true,
        isHomeBaseZeroFlight: true,
      },
    ];
  }

  const routes = getRoutesForOriginAndDestination(origin, dest.slug);
  const legs: FlightLegOption[] = [];

  for (const route of routes) {
    if (directOnly && !route.isDirect) continue;
    if (
      !route.seasonalMonths.includes(departMonth) ||
      !route.seasonalMonths.includes(returnMonth)
    ) {
      continue;
    }

    const monthMult = MONTH_FARE_MULTIPLIER[departMonth] ?? 1;
    const dayMult = getDayFareMultiplier(departDate, returnDate);
    const nightsMult = getNightsMultiplier(nights);
    const bagFee = getBaggageFee(route, traveler.baggageTier);

    const matchingSlots = route.slots.filter(
      (slot) =>
        slot.operatingDays.includes(departDow) &&
        slot.operatingDays.includes(returnDow)
    );

    if (matchingSlots.length > 0) {
      matchingSlots.forEach((slot: RouteScheduleSlot) => {
        const slotMult = slot.fareMultiplier ?? 1;
        const baseFare = Math.round(
          route.baseReturnFareGbp * monthMult * dayMult * nightsMult * slotMult
        );
        legs.push({
          travelerId: traveler.id,
          travelerName: traveler.name,
          originCode: origin,
          destAirportCode: route.destAirportCode,
          airline: slot.airline,
          flightCode: slot.typicalFlightCode ?? "",
          departLocal: slot.departLocal,
          arriveLocal: slot.arriveLocal,
          durationMins: slot.durationMins,
          baseReturnGbp: baseFare,
          baggageFeeGbp: bagFee,
          totalFlightGbp: baseFare + bagFee,
          isDirect: route.isDirect,
          isEstimatedHubFallback: route.isEstimatedHubFallback,
        });
      });
    } else if (!directOnly && route.slots.length > 0) {
      // Allow a 1-stop connecting estimate when direct-only is turned off
      const fallbackSlot = route.slots[0];
      const baseFare = Math.round(
        (route.baseReturnFareGbp + 42) * monthMult * dayMult
      );
      legs.push({
        travelerId: traveler.id,
        travelerName: traveler.name,
        originCode: origin,
        destAirportCode: route.destAirportCode,
        airline: "1-stop (check live carriers)",
        flightCode: "",
        departLocal: fallbackSlot.departLocal,
        arriveLocal: fallbackSlot.arriveLocal,
        durationMins: route.isDirect
          ? fallbackSlot.durationMins + 125
          : fallbackSlot.durationMins,
        baseReturnGbp: baseFare,
        baggageFeeGbp: bagFee,
        totalFlightGbp: baseFare + bagFee,
        isDirect: false,
        isEstimatedHubFallback: true,
      });
    }
  }

  return legs;
}

function cartesianLegs(lists: FlightLegOption[][]): FlightLegOption[][] {
  if (lists.length === 0) return [];
  return lists.reduce<FlightLegOption[][]>(
    (acc, curr) => {
      const next: FlightLegOption[][] = [];
      for (const prefix of acc) {
        for (const item of curr) {
          next.push([...prefix, item]);
        }
      }
      return next;
    },
    [[]]
  );
}

function scorePairing(
  legs: FlightLegOption[],
  idx: number
): FlightPairing {
  const flyingLegs = legs.filter((l) => !l.isHomeBaseZeroFlight);
  const arrivalAirports = Array.from(
    new Set(legs.map((l) => l.destAirportCode))
  );
  const sameAirport = arrivalAirports.length <= 1;

  let arrivalGapMinutes = 0;
  let durationFairnessMins = 0;

  if (flyingLegs.length >= 2) {
    const arriveTimes = flyingLegs.map((l) => hhmmToMins(l.arriveLocal));
    arrivalGapMinutes = Math.max(...arriveTimes) - Math.min(...arriveTimes);

    const durations = flyingLegs.map((l) => l.durationMins);
    durationFairnessMins = Math.max(...durations) - Math.min(...durations);
  }

  const combinedFlightCostGbp = legs.reduce(
    (sum, l) => sum + l.totalFlightGbp,
    0
  );

  // Pairing score favors low combined airfare, synced arrivals, same airport, and balanced durations
  const rawScore =
    100 -
    combinedFlightCostGbp * 0.14 -
    arrivalGapMinutes * 0.1 -
    (sameAirport ? 0 : 18) -
    durationFairnessMins * 0.05;

  const pairingScore = Math.max(10, Math.min(99, Math.round(rawScore)));

  return {
    id: `pair-${legs
      .map((l) => `${l.originCode}-${l.destAirportCode}-${l.flightCode || l.departLocal}`)
      .join("_")}-${idx}`,
    label: "Balanced Option",
    legs,
    arrivalGapMinutes,
    sameAirport,
    arrivalAirports,
    combinedFlightCostGbp,
    durationFairnessMins,
    pairingScore,
  };
}

function labelPairings(pairings: FlightPairing[]): FlightPairing[] {
  if (pairings.length === 0) return [];

  const bySync = [...pairings].sort(
    (a, b) =>
      (a.sameAirport === b.sameAirport ? 0 : a.sameAirport ? -1 : 1) ||
      a.arrivalGapMinutes - b.arrivalGapMinutes ||
      a.combinedFlightCostGbp - b.combinedFlightCostGbp
  );
  const byCost = [...pairings].sort(
    (a, b) =>
      a.combinedFlightCostGbp - b.combinedFlightCostGbp ||
      a.arrivalGapMinutes - b.arrivalGapMinutes
  );

  const bestSyncId = bySync[0].id;
  const cheapestId = byCost[0].id;

  return pairings.map((p) => {
    if (p.id === bestSyncId && p.id === cheapestId) {
      return { ...p, label: "Best Sync & Price" };
    }
    if (p.id === bestSyncId) {
      return { ...p, label: "Best Arrival Sync" };
    }
    if (p.id === cheapestId) {
      return { ...p, label: "Cheapest Combined" };
    }
    const maxArrive = Math.max(
      ...p.legs.filter((l) => !l.isHomeBaseZeroFlight).map((l) => hhmmToMins(l.arriveLocal))
    );
    if (maxArrive >= 17 * 60) {
      return { ...p, label: "Evening Reunion" };
    }
    return p;
  });
}

export function pickHotelForTier(
  dest: Destination,
  tier: SearchQuery["hotelTier"] = "budget"
): HotelOption {
  const exact = dest.hotels.find((h) => h.tier === tier);
  if (exact) return exact;
  return dest.hotels[0];
}

/** Points a trip loses, out of 100. Also shown on the How it works page. */
export function getMatchScorePenalties(
  combinedTotalGbp: number,
  nights: number,
  pairing: FlightPairing
) {
  return {
    cost: (combinedTotalGbp / Math.max(1, nights)) * 0.16,
    arrivalGap: pairing.arrivalGapMinutes * 0.08,
    splitAirport: pairing.sameAirport ? 0 : 14,
    unevenFlights: pairing.durationFairnessMins * 0.04,
  };
}

export function computeDestinationMatchScore(
  combinedTotalGbp: number,
  nights: number,
  pairing: FlightPairing
): number {
  const lost = getMatchScorePenalties(combinedTotalGbp, nights, pairing);
  const raw =
    100 -
    lost.cost -
    lost.arrivalGap -
    lost.splitAirport -
    lost.unevenFlights;
  return Math.max(15, Math.min(99, Math.round(raw)));
}

export function evaluateDestinationOnDates(
  dest: Destination,
  query: SearchQuery,
  departDate: string,
  returnDate: string
): DateWindowCandidate | null {
  const nights = diffNightsIso(departDate, returnDate);

  // Guard home-visit destinations with independent first / second traveler stay-at-home toggles
  if (dest.homeVisitAirportCode) {
    const homeCodes = dest.homeBaseAirportCodes ?? [dest.homeVisitAirportCode];
    const firstAtHome = query.travelers[0]
      ? homeCodes.includes(query.travelers[0].airportCode.toUpperCase())
      : false;
    const secondAtHome = query.travelers[1]
      ? homeCodes.includes(query.travelers[1].airportCode.toUpperCase())
      : false;
    const otherAtHome = query.travelers
      .slice(2)
      .some((t) => homeCodes.includes(t.airportCode.toUpperCase()));

    if (!firstAtHome && !secondAtHome && !otherAtHome) return null;
    if (firstAtHome && !query.includeVisitFirstHome) return null;
    if (secondAtHome && !query.includeVisitSecondHome) return null;
    if (
      !firstAtHome &&
      !secondAtHome &&
      otherAtHome &&
      !query.includeVisitFirstHome &&
      !query.includeVisitSecondHome
    ) {
      return null;
    }
  }

  const perTravelerLegs = query.travelers.map((t) =>
    buildLegsForTraveler(t, dest, departDate, returnDate, query.directOnly)
  );

  if (perTravelerLegs.some((list) => list.length === 0)) {
    return null;
  }

  // Avoid showing a destination if nobody actually needs to fly there
  if (
    perTravelerLegs.every((legs) => legs.every((l) => l.isHomeBaseZeroFlight))
  ) {
    return null;
  }

  const combos = cartesianLegs(perTravelerLegs);
  if (combos.length === 0) return null;

  let pairings = combos.map((legs, idx) => scorePairing(legs, idx));

  // Filter pairing choices if strict arrival or airport constraints are active
  const constrained = pairings.filter((p) => {
    if (query.sameAirportOnly && !p.sameAirport) return false;
    if (
      query.maxArrivalGapMins > 0 &&
      p.arrivalGapMinutes > query.maxArrivalGapMins
    ) {
      return false;
    }
    return true;
  });

  if (constrained.length === 0) {
    return null;
  }

  pairings = labelPairings(
    constrained.sort((a, b) => b.pairingScore - a.pairingScore)
  );

  const bestPairing = pairings[0];
  const defaultHotel = pickHotelForTier(dest, query.hotelTier);
  const defaultHotelTotalGbp = defaultHotel.nightlyGbp * nights;
  const combinedTotalGbp =
    bestPairing.combinedFlightCostGbp + defaultHotelTotalGbp;
  const perPersonAvgGbp = Math.round(
    combinedTotalGbp / Math.max(1, query.travelers.length)
  );

  return {
    departDate,
    returnDate,
    nights,
    bestPairing,
    defaultHotelTotalGbp,
    combinedTotalGbp,
    perPersonAvgGbp,
    matchScore: computeDestinationMatchScore(
      combinedTotalGbp,
      nights,
      bestPairing
    ),
  };
}

function generateFlexibleWindows(
  query: SearchQuery,
  referenceIso: string
): Array<{ departDate: string; returnDate: string }> {
  const nightsByLength: Record<SearchQuery["flexibleLength"], number> = {
    weekend: 2,
    long_weekend: 3,
    short_break: 4,
    week: 7,
  };
  const nights = nightsByLength[query.flexibleLength];

  let windowStartIso: string;
  let windowEndIso: string;

  if (query.flexibleMonth === "next_3_months") {
    windowStartIso = addDaysIso(referenceIso, 7);
    windowEndIso = addDaysIso(referenceIso, 92);
  } else {
    const [y, m] = query.flexibleMonth.split("-").map(Number);
    const monthStart = formatIsoDateUtc(Date.UTC(y, m - 1, 1));
    const minStart = addDaysIso(referenceIso, 3);
    windowStartIso =
      parseIsoDateUtc(monthStart) < parseIsoDateUtc(minStart)
        ? minStart
        : monthStart;
    const nextMonthStart = formatIsoDateUtc(Date.UTC(y, m, 1));
    windowEndIso = addDaysIso(nextMonthStart, -1);
  }

  const allowedDepartDows =
    query.dayPreference === "fri_mon"
      ? query.flexibleLength === "short_break"
        ? [4] // Thu-Mon (4n)
        : [5] // Fri-Sun/Mon
      : query.dayPreference === "thu_sun"
        ? [4]
        : query.dayPreference === "midweek"
          ? [1, 2]
          : [4, 5, 1]; // Thu, Fri, Mon

  const windows: Array<{ departDate: string; returnDate: string }> = [];
  let cursor = windowStartIso;

  while (parseIsoDateUtc(cursor) <= parseIsoDateUtc(windowEndIso)) {
    const dow = getDayOfWeekUtc(cursor);
    if (allowedDepartDows.includes(dow)) {
      const returnDate = addDaysIso(cursor, nights);
      windows.push({ departDate: cursor, returnDate });
    }
    cursor = addDaysIso(cursor, 1);
  }

  // Cap to a clean sample across the period so searches stay crisp and snappy
  if (windows.length > 16) {
    const step = Math.ceil(windows.length / 16);
    return windows.filter((_, idx) => idx % step === 0);
  }

  return windows;
}

export function searchMeetupTrips(
  query: SearchQuery,
  referenceIso: string = "2026-12-10"
): SearchResponse {
  // Normalize dates in exact mode
  const safeDepart = query.departDate;
  let safeReturn = query.returnDate;
  if (parseIsoDateUtc(safeReturn) <= parseIsoDateUtc(safeDepart)) {
    safeReturn = addDaysIso(safeDepart, 3);
  }

  const rawMatches: DestinationMatch[] = [];

  for (const dest of DESTINATIONS) {
    if (query.vibe !== "all" && dest.vibe !== query.vibe) {
      continue;
    }

    if (query.dateMode === "exact") {
      const evaluated = evaluateDestinationOnDates(
        dest,
        query,
        safeDepart,
        safeReturn
      );
      if (!evaluated) continue;

      // Also build full pairing alternatives for the drawer
      const perTravelerLegs = query.travelers.map((t) =>
        buildLegsForTraveler(
          t,
          dest,
          safeDepart,
          safeReturn,
          query.directOnly
        )
      );
      const allCombos = cartesianLegs(perTravelerLegs)
        .map((legs, idx) => scorePairing(legs, idx))
        .filter((p) => {
          if (query.sameAirportOnly && !p.sameAirport) return false;
          if (
            query.maxArrivalGapMins > 0 &&
            p.arrivalGapMinutes > query.maxArrivalGapMins
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.pairingScore - a.pairingScore);

      const labeledPairings = labelPairings(allCombos);
      const bestPairing = labeledPairings[0] ?? evaluated.bestPairing;
      const defaultHotel = pickHotelForTier(dest, query.hotelTier);
      const monthIdx = Math.max(0, Math.min(11, getMonthNumber(safeDepart) - 1));

      rawMatches.push({
        destination: dest,
        departDate: evaluated.departDate,
        returnDate: evaluated.returnDate,
        nights: evaluated.nights,
        bestPairing,
        alternativePairings: labeledPairings.slice(0, 4),
        alternativeWindows: [evaluated],
        defaultHotel,
        combinedTotalGbp: evaluated.combinedTotalGbp,
        perPersonAvgGbp: evaluated.perPersonAvgGbp,
        matchScore: evaluated.matchScore,
        monthTempC: dest.monthlyTempC[monthIdx],
        dataSource: "estimates",
      });
    } else {
      const candidateDates = generateFlexibleWindows(query, referenceIso);
      const windowResults: DateWindowCandidate[] = [];

      for (const w of candidateDates) {
        const res = evaluateDestinationOnDates(
          dest,
          query,
          w.departDate,
          w.returnDate
        );
        if (res) windowResults.push(res);
      }

      if (windowResults.length === 0) continue;

      windowResults.sort(
        (a, b) =>
          b.matchScore - a.matchScore ||
          a.combinedTotalGbp - b.combinedTotalGbp
      );
      const bestWindow = windowResults[0];

      // Build pairing alternatives for the winning window
      const perTravelerLegs = query.travelers.map((t) =>
        buildLegsForTraveler(
          t,
          dest,
          bestWindow.departDate,
          bestWindow.returnDate,
          query.directOnly
        )
      );
      const allCombos = cartesianLegs(perTravelerLegs)
        .map((legs, idx) => scorePairing(legs, idx))
        .filter((p) => {
          if (query.sameAirportOnly && !p.sameAirport) return false;
          if (
            query.maxArrivalGapMins > 0 &&
            p.arrivalGapMinutes > query.maxArrivalGapMins
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.pairingScore - a.pairingScore);

      const labeledPairings = labelPairings(allCombos);
      const bestPairing = labeledPairings[0] ?? bestWindow.bestPairing;
      const defaultHotel = pickHotelForTier(dest, query.hotelTier);
      const monthIdx = Math.max(
        0,
        Math.min(11, getMonthNumber(bestWindow.departDate) - 1)
      );

      rawMatches.push({
        destination: dest,
        departDate: bestWindow.departDate,
        returnDate: bestWindow.returnDate,
        nights: bestWindow.nights,
        bestPairing,
        alternativePairings: labeledPairings.slice(0, 4),
        alternativeWindows: windowResults.slice(0, 4),
        defaultHotel,
        combinedTotalGbp: bestWindow.combinedTotalGbp,
        perPersonAvgGbp: bestWindow.perPersonAvgGbp,
        matchScore: bestWindow.matchScore,
        monthTempC: dest.monthlyTempC[monthIdx],
        dataSource: "estimates",
      });
    }
  }

  const totalAvailableCount = rawMatches.length;

  // Apply max combined budget cap if below ceiling (1500 = unlimited)
  const budgetFiltered =
    query.maxBudgetGbp > 0 && query.maxBudgetGbp < 1500
      ? rawMatches.filter((m) => m.combinedTotalGbp <= query.maxBudgetGbp)
      : rawMatches;

  // Sort results
  const sorted = sortDestinationMatches(budgetFiltered, query.sortBy);

  return {
    query: {
      ...query,
      departDate: safeDepart,
      returnDate: safeReturn,
    },
    matches: sorted,
    totalAvailableCount,
    dataSource: "estimates",
    generatedAtIso: `${referenceIso}T12:00:00.000Z`,
  };
}

export function sortDestinationMatches(
  matches: DestinationMatch[],
  sortBy: SearchQuery["sortBy"]
): DestinationMatch[] {
  return [...matches].sort((a, b) => {
    switch (sortBy) {
      case "cheapest":
        return a.combinedTotalGbp - b.combinedTotalGbp;
      case "best_sync":
        return (
          (a.bestPairing.sameAirport === b.bestPairing.sameAirport
            ? 0
            : a.bestPairing.sameAirport
              ? -1
              : 1) ||
          a.bestPairing.arrivalGapMinutes - b.bestPairing.arrivalGapMinutes ||
          a.combinedTotalGbp - b.combinedTotalGbp
        );
      case "shortest_flight": {
        const maxA = Math.max(
          ...a.bestPairing.legs.map((l) => l.durationMins)
        );
        const maxB = Math.max(
          ...b.bestPairing.legs.map((l) => l.durationMins)
        );
        return maxA - maxB || a.combinedTotalGbp - b.combinedTotalGbp;
      }
      case "warmest":
        return (
          b.monthTempC - a.monthTempC || a.combinedTotalGbp - b.combinedTotalGbp
        );
      case "best_match":
      default:
        return (
          b.matchScore - a.matchScore || a.combinedTotalGbp - b.combinedTotalGbp
        );
    }
  });
}
