import { NextResponse } from "next/server";
import { getDemoFareLegs } from "@/lib/demoFareCheck";
import { saveFareObservations, type FareObservation } from "@/lib/fareHistory";
import { checkLiveBudget } from "@/lib/liveFareGuard";
import {
  getCachedSerpApiOffer,
  getSerpApiDayStartBalance,
} from "@/lib/providers/cachedSerpApi";
import { serpApiProvider } from "@/lib/providers/serpApiAdapter";

/**
 * Weekly: saves real fares for the demo trip's top city (one search a person).
 * Vercel calls it on the schedule in vercel.json, with CRON_SECRET.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!serpApiProvider.isConfigured()) {
    return NextResponse.json(
      { error: "SERPAPI_API_KEY is not configured" },
      { status: 503 }
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const legs = getDemoFareLegs(todayIso);
  const dayStart = await getSerpApiDayStartBalance(todayIso);
  const quota = await serpApiProvider.fetchAccountQuota();
  const refusal = checkLiveBudget(quota, dayStart, legs.length);
  if (refusal) {
    return NextResponse.json(
      { error: refusal.error },
      { status: refusal.status }
    );
  }

  const results = await Promise.all(
    legs.map(async (leg) => ({
      leg,
      result: await getCachedSerpApiOffer(
        leg.originCode,
        leg.destAirportCode,
        leg.departDate,
        leg.returnDate,
        leg.directOnly
      ),
    }))
  );
  const fares: FareObservation[] = results.flatMap(({ leg, result }) =>
    result.status === "live"
      ? [
          {
            ...leg,
            priceGbp: result.offer.totalPriceGbp,
            source: "flight" as const,
            seenAtIso: result.checkedAtIso,
          },
        ]
      : []
  );
  await saveFareObservations(fares);

  return NextResponse.json({
    checked: results.map(({ leg, result }) => ({
      route: `${leg.originCode}-${leg.destAirportCode}`,
      departDate: leg.departDate,
      status: result.status,
    })),
  });
}
