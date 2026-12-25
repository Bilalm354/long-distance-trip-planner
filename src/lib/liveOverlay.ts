import {
  computeDestinationMatchScore,
  hhmmToMins,
  sortDestinationMatches,
} from "@/lib/searchEngine";
import type {
  DataSource,
  DateWindowCandidate,
  DestinationMatch,
  FlightLegOption,
  FlightPairing,
  LiveLegOverride,
  SearchResponse,
  SortOption,
} from "@/lib/types";

export function makeLiveLegKey(
  originCode: string,
  destAirportCode: string,
  departDate: string,
  returnDate: string,
  directOnly: boolean
): string {
  return `${originCode.toUpperCase()}::${destAirportCode.toUpperCase()}::${departDate}::${returnDate}::${directOnly ? "1" : "0"}`;
}

function applyOverrideToLeg(
  leg: FlightLegOption,
  departDate: string,
  returnDate: string,
  overrides: Record<string, LiveLegOverride>,
  directOnly: boolean
): FlightLegOption {
  if (leg.isHomeBaseZeroFlight) {
    return leg;
  }

  const key = makeLiveLegKey(
    leg.originCode,
    leg.destAirportCode,
    departDate,
    returnDate,
    directOnly
  );
  const override = overrides[key];
  if (!override) {
    return leg;
  }

  if (
    override.status === "live" &&
    typeof override.baseReturnGbp === "number"
  ) {
    return {
      ...leg,
      airline: override.airline ?? leg.airline,
      flightCode:
        override.flightCode !== undefined ? override.flightCode : leg.flightCode,
      departLocal: override.departLocal ?? leg.departLocal,
      arriveLocal: override.arriveLocal ?? leg.arriveLocal,
      durationMins: override.durationMins ?? leg.durationMins,
      isDirect:
        override.stops !== undefined ? override.stops === 0 : leg.isDirect,
      isEstimatedHubFallback: false,
      baseReturnGbp: override.baseReturnGbp,
      totalFlightGbp: override.baseReturnGbp + leg.baggageFeeGbp,
      pricingSource: override.lastSeen ? "last_seen" : "serpapi_live",
      liveStatus: override.lastSeen ? undefined : "live",
      lastSeen: override.lastSeen,
      priceLevel: override.priceLevel,
      typicalPriceRangeGbp: override.typicalPriceRangeGbp,
      liveCheckedAtIso: override.checkedAtIso,
    };
  }

  if (override.status === "no_direct_found") {
    return {
      ...leg,
      pricingSource: leg.pricingSource ?? "estimates",
      liveStatus: "no_direct_found",
      liveCheckedAtIso: override.checkedAtIso,
    };
  }

  return {
    ...leg,
    pricingSource: leg.pricingSource ?? "estimates",
    liveStatus: "unavailable",
    liveCheckedAtIso: override.checkedAtIso,
  };
}

function recomputePairing(
  pairing: FlightPairing,
  departDate: string,
  returnDate: string,
  overrides: Record<string, LiveLegOverride>,
  directOnly: boolean
): FlightPairing {
  const legs = pairing.legs.map((leg) =>
    applyOverrideToLeg(leg, departDate, returnDate, overrides, directOnly)
  );
  const flyingLegs = legs.filter((l) => !l.isHomeBaseZeroFlight);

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

  return {
    ...pairing,
    legs,
    arrivalGapMinutes,
    durationFairnessMins,
    combinedFlightCostGbp,
  };
}

function resolveMatchDataSource(
  baseSource: DataSource,
  legs: FlightLegOption[]
): DataSource {
  const flyingLegs = legs.filter((l) => !l.isHomeBaseZeroFlight);
  if (flyingLegs.length === 0) return baseSource;

  const serpCount = flyingLegs.filter(
    (l) => l.pricingSource === "serpapi_live"
  ).length;
  const duffelCount = flyingLegs.filter(
    (l) => l.pricingSource === "duffel_live"
  ).length;

  if (serpCount === flyingLegs.length) return "serpapi_live";
  if (duffelCount === flyingLegs.length) return "duffel_live";
  if (serpCount + duffelCount > 0) return "mixed_live";
  return baseSource;
}

export function applyLiveOverridesToMatch(
  match: DestinationMatch,
  overrides: Record<string, LiveLegOverride>,
  directOnly: boolean
): DestinationMatch {
  const bestPairing = recomputePairing(
    match.bestPairing,
    match.departDate,
    match.returnDate,
    overrides,
    directOnly
  );

  const alternativePairings = match.alternativePairings.map((p) =>
    recomputePairing(p, match.departDate, match.returnDate, overrides, directOnly)
  );

  const alternativeWindows: DateWindowCandidate[] =
    match.alternativeWindows.map((win) => {
      const updatedWinPairing = recomputePairing(
        win.bestPairing,
        win.departDate,
        win.returnDate,
        overrides,
        directOnly
      );
      const combinedTotalGbp =
        updatedWinPairing.combinedFlightCostGbp + win.defaultHotelTotalGbp;
      const perPersonAvgGbp = Math.round(
        combinedTotalGbp / Math.max(1, updatedWinPairing.legs.length)
      );
      return {
        ...win,
        bestPairing: updatedWinPairing,
        combinedTotalGbp,
        perPersonAvgGbp,
        matchScore: computeDestinationMatchScore(
          combinedTotalGbp,
          win.nights,
          updatedWinPairing
        ),
      };
    });

  const hotelTotalGbp = match.defaultHotel.nightlyGbp * match.nights;
  const combinedTotalGbp = bestPairing.combinedFlightCostGbp + hotelTotalGbp;
  const perPersonAvgGbp = Math.round(
    combinedTotalGbp / Math.max(1, bestPairing.legs.length)
  );
  const dataSource = resolveMatchDataSource(
    match.dataSource,
    bestPairing.legs
  );

  return {
    ...match,
    bestPairing,
    alternativePairings,
    alternativeWindows,
    combinedTotalGbp,
    perPersonAvgGbp,
    matchScore: computeDestinationMatchScore(
      combinedTotalGbp,
      match.nights,
      bestPairing
    ),
    dataSource,
  };
}

export function applyLiveOverridesToResponse(
  response: SearchResponse,
  overrides: Record<string, LiveLegOverride>,
  sortBy: SortOption,
  directOnly: boolean
): SearchResponse {
  if (Object.keys(overrides).length === 0) {
    return response;
  }

  const updatedMatches = sortDestinationMatches(
    response.matches.map((match) =>
      applyLiveOverridesToMatch(match, overrides, directOnly)
    ),
    sortBy
  );

  const allSources = new Set(updatedMatches.map((m) => m.dataSource));
  let dataSource: DataSource = response.dataSource;
  if (
    allSources.has("serpapi_live") &&
    allSources.size === 1
  ) {
    dataSource = "serpapi_live";
  } else if (
    allSources.has("serpapi_live") ||
    allSources.has("mixed_live")
  ) {
    dataSource = "mixed_live";
  } else if (allSources.has("duffel_live")) {
    dataSource = allSources.size === 1 ? "duffel_live" : "mixed_live";
  }

  return {
    ...response,
    matches: updatedMatches,
    dataSource,
  };
}
