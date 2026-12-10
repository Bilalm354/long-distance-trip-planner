import { NextResponse } from "next/server";
import { duffelProvider } from "@/lib/providers/duffelAdapter";
import { searchMeetupTrips } from "@/lib/searchEngine";
import type { SearchQuery } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query?: SearchQuery;
      referenceIso?: string;
    };

    if (!body?.query || !Array.isArray(body.query.travelers)) {
      return NextResponse.json(
        { error: "Invalid search query payload" },
        { status: 400 }
      );
    }

    const referenceIso =
      body.referenceIso || new Date().toISOString().slice(0, 10);
    const result = searchMeetupTrips(body.query, referenceIso);

    if (
      duffelProvider.isConfigured() &&
      body.query.dateMode === "exact" &&
      result.matches.length > 0
    ) {
      const topMatches = result.matches.slice(0, 3);
      let anyLive = false;

      await Promise.allSettled(
        topMatches.map(async (match) => {
          const liveLegs = await Promise.all(
            match.bestPairing.legs.map(async (leg) => {
              if (leg.isHomeBaseZeroFlight) return null;
              return duffelProvider.fetchBestRoundTripOffer({
                origin: leg.originCode,
                destination: leg.destAirportCode,
                departDate: match.departDate,
                returnDate: match.returnDate,
                currency: body.query!.currency,
              });
            })
          );

          if (liveLegs.every((l, i) => l !== null || match.bestPairing.legs[i].isHomeBaseZeroFlight)) {
            anyLive = true;
            match.dataSource = "duffel_live";
            match.bestPairing.legs.forEach((leg, i) => {
              const live = liveLegs[i];
              if (live) {
                leg.airline = live.airline;
                leg.baseReturnGbp = live.totalPriceGbp;
                leg.totalFlightGbp = live.totalPriceGbp + leg.baggageFeeGbp;
                leg.departLocal = live.departLocal;
                leg.arriveLocal = live.arriveLocal;
                leg.durationMins = live.durationMins;
              }
            });
            match.bestPairing.combinedFlightCostGbp =
              match.bestPairing.legs.reduce(
                (sum, l) => sum + l.totalFlightGbp,
                0
              );
            const hotelTotal = match.defaultHotel.nightlyGbp * match.nights;
            match.combinedTotalGbp =
              match.bestPairing.combinedFlightCostGbp + hotelTotal;
            match.perPersonAvgGbp = Math.round(
              match.combinedTotalGbp / Math.max(1, match.bestPairing.legs.length)
            );
          }
        })
      );

      if (anyLive) {
        result.dataSource = "duffel_live";
      }
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Unable to process search request" },
      { status: 500 }
    );
  }
}
