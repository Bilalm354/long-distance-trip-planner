import { after, connection, NextResponse } from "next/server";
import type { FareCheck } from "@/lib/fareHistory";
import { saveFareChecks } from "@/lib/fareHistoryDb";
import {
  checkLiveBudget,
  isBookableWindow,
  isKnownDestinationAirport,
  isKnownOrigin,
  isRateLimited,
  MAX_TRAVELERS,
} from "@/lib/liveFareGuard";
import { makeLiveLegKey } from "@/lib/liveOverlay";
import {
  getCachedSerpApiOffer,
  getCachedSerpApiQuota,
  getSerpApiDayStartBalance,
} from "@/lib/providers/cachedSerpApi";
import { duffelProvider } from "@/lib/providers/duffelAdapter";
import { serpApiProvider } from "@/lib/providers/serpApiAdapter";
import type { LiveLegOverride } from "@/lib/types";

interface LiveFareLegInput {
  originCode: string;
  destAirportCode: string;
  isHomeBaseZeroFlight?: boolean;
}

interface LiveFareTargetInput {
  slug: string;
  departDate: string;
  returnDate: string;
  directOnly: boolean;
  legs: LiveFareLegInput[];
}

export async function GET() {
  await connection();

  const serpConfigured = serpApiProvider.isConfigured();
  const duffelConfigured = duffelProvider.isConfigured();
  const provider = serpConfigured
    ? "serpapi"
    : duffelConfigured
      ? "duffel"
      : "none";

  const quota = serpConfigured ? await getCachedSerpApiQuota() : null;

  return NextResponse.json({
    configured: serpConfigured || duffelConfigured,
    provider,
    quota,
  });
}

export async function POST(request: Request) {
  try {
    if (isRateLimited(request)) {
      return NextResponse.json(
        { error: "Too many live checks at once. Try again in a minute." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    if (!serpApiProvider.isConfigured()) {
      return NextResponse.json(
        {
          error:
            "SERPAPI_API_KEY is not configured on the server yet.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      targets?: LiveFareTargetInput[];
    } | null;

    if (!body || !Array.isArray(body.targets) || body.targets.length === 0) {
      return NextResponse.json(
        { error: "Invalid live-fares request payload" },
        { status: 400 }
      );
    }

    // Hard cap per request to protect SerpApi monthly search credits
    const cappedTargets = body.targets.slice(0, 3);

    const todayIso = new Date().toISOString().slice(0, 10);
    const uniqueRequests = new Map<
      string,
      {
        originCode: string;
        destAirportCode: string;
        departDate: string;
        returnDate: string;
        directOnly: boolean;
      }
    >();

    for (const target of cappedTargets) {
      if (
        !target ||
        !isBookableWindow(target.departDate, target.returnDate, todayIso) ||
        !Array.isArray(target.legs)
      ) {
        continue;
      }
      const directOnly = target.directOnly !== false;
      for (const leg of target.legs.slice(0, MAX_TRAVELERS)) {
        if (
          !leg ||
          leg.isHomeBaseZeroFlight ||
          !isKnownOrigin(leg.originCode) ||
          !isKnownDestinationAirport(leg.destAirportCode)
        ) {
          continue;
        }
        const key = makeLiveLegKey(
          leg.originCode,
          leg.destAirportCode,
          target.departDate,
          target.returnDate,
          directOnly
        );
        if (!uniqueRequests.has(key)) {
          uniqueRequests.set(key, {
            originCode: leg.originCode.toUpperCase(),
            destAirportCode: leg.destAirportCode.toUpperCase(),
            departDate: target.departDate,
            returnDate: target.returnDate,
            directOnly,
          });
        }
      }
    }

    const entries = Array.from(uniqueRequests.entries());
    if (entries.length === 0) {
      return NextResponse.json(
        { error: "Live fares aren't available for those airports or dates." },
        { status: 400 }
      );
    }

    // Reading the balance is free; refuse before any paid search is made.
    const dayStart = await getSerpApiDayStartBalance(todayIso);
    const preQuota = await serpApiProvider.fetchAccountQuota();
    const refusal = checkLiveBudget(preQuota, dayStart, entries.length);
    if (refusal) {
      return NextResponse.json(
        { error: refusal.error, quota: preQuota },
        { status: refusal.status }
      );
    }

    const results = await Promise.all(
      entries.map(async ([key, req]) => {
        const result = await getCachedSerpApiOffer(
          req.originCode,
          req.destAirportCode,
          req.departDate,
          req.returnDate,
          req.directOnly
        );
        return [key, result] as const;
      })
    );

    const overrides: Record<string, LiveLegOverride> = {};
    let quotaError: string | null = null;

    for (const [key, res] of results) {
      if (res.status === "live") {
        overrides[key] = {
          status: "live",
          airline: res.offer.airline,
          flightCode: res.offer.flightCode,
          departLocal: res.offer.departLocal,
          arriveLocal: res.offer.arriveLocal,
          durationMins: res.offer.durationMins,
          stops: res.offer.stops,
          baseReturnGbp: res.offer.totalPriceGbp,
          priceLevel: res.offer.priceLevel,
          typicalPriceRangeGbp: res.offer.typicalPriceRangeGbp,
          checkedAtIso: res.checkedAtIso,
        };
      } else if (res.status === "no_direct_found") {
        overrides[key] = {
          status: "no_direct_found",
          checkedAtIso: res.checkedAtIso,
        };
      } else if (res.status === "quota_exhausted") {
        quotaError = res.reason;
      } else {
        overrides[key] = {
          status: "unavailable",
          checkedAtIso: res.checkedAtIso,
          reason: res.reason,
        };
      }
    }

    const checks = results.flatMap(([key, res]): FareCheck[] => {
      if (res.status !== "live" && res.status !== "no_direct_found") return [];
      const { originCode, destAirportCode, ...trip } = uniqueRequests.get(key)!;
      const base = {
        ...trip,
        origin: originCode,
        destination: destAirportCode,
        checkedAtIso: res.checkedAtIso,
      };
      if (res.status === "no_direct_found") return [{ ...base, priceGbp: null }];
      const { offer } = res;
      return [
        {
          ...base,
          priceGbp: offer.totalPriceGbp,
          airline: offer.airline,
          flightCode: offer.flightCode,
          departLocal: offer.departLocal,
          arriveLocal: offer.arriveLocal,
          durationMins: offer.durationMins,
          stops: offer.stops,
        },
      ];
    });
    after(() => saveFareChecks(checks));

    const postQuota = await serpApiProvider.fetchAccountQuota();

    if (quotaError && Object.keys(overrides).length === 0) {
      return NextResponse.json(
        { error: quotaError, quota: postQuota ?? preQuota },
        { status: 429 }
      );
    }

    return NextResponse.json({
      overrides,
      quota: postQuota ?? preQuota,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to check live flight fares" },
      { status: 500 }
    );
  }
}
