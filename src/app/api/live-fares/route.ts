import { connection, NextResponse } from "next/server";
import { makeLiveLegKey } from "@/lib/liveOverlay";
import {
  getCachedSerpApiOffer,
  getCachedSerpApiQuota,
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

    // 0-credit quota check before firing paid searches
    const preQuota = await serpApiProvider.fetchAccountQuota();
    if (preQuota) {
      if (preQuota.left <= 0) {
        return NextResponse.json(
          {
            error:
              "SerpApi monthly credit limit reached (0 left). Showing verified estimates.",
            quota: preQuota,
          },
          { status: 429 }
        );
      }
      if (cappedTargets.length > 1 && preQuota.left <= 5) {
        return NextResponse.json(
          {
            error:
              "Low monthly credits remaining (5 or fewer left) — click Check Live on an individual city instead of batch Top 3.",
            quota: preQuota,
          },
          { status: 429 }
        );
      }
    }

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
        !target.departDate ||
        !target.returnDate ||
        !Array.isArray(target.legs)
      ) {
        continue;
      }
      const directOnly = target.directOnly !== false;
      for (const leg of target.legs) {
        if (
          !leg ||
          leg.isHomeBaseZeroFlight ||
          !leg.originCode ||
          !leg.destAirportCode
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
