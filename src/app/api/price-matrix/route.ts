import { after, NextResponse } from "next/server";
import { DESTINATIONS } from "@/data/destinations";
import { saveFareObservations, type FareObservation } from "@/lib/fareHistory";
import {
  checkLiveBudget,
  isBookableMonth,
  isKnownOrigin,
  isRateLimited,
  MAX_TRAVELERS,
} from "@/lib/liveFareGuard";
import {
  getCalendarDateRangeForMonth,
  getHomeBaseCodes,
  resolveTravelerDestAirport,
  type LiveCalendarTravelerResult,
} from "@/lib/priceMatrix";
import {
  getCachedSerpApiCalendar,
  getSerpApiDayStartBalance,
} from "@/lib/providers/cachedSerpApi";
import { serpApiProvider } from "@/lib/providers/serpApiAdapter";
import type { TravelerInput } from "@/lib/types";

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
      slug?: string;
      monthIso?: string;
      nights?: number;
      directOnly?: boolean;
      travelers?: TravelerInput[];
    } | null;

    const todayIso = new Date().toISOString().slice(0, 10);
    if (
      !body ||
      !body.slug ||
      !body.monthIso ||
      !isBookableMonth(body.monthIso, todayIso) ||
      !Array.isArray(body.travelers) ||
      body.travelers.length === 0 ||
      body.travelers.length > MAX_TRAVELERS ||
      !body.travelers.every((t) => isKnownOrigin(t?.airportCode))
    ) {
      return NextResponse.json(
        { error: "Invalid price matrix request payload" },
        { status: 400 }
      );
    }

    const dest = DESTINATIONS.find((d) => d.slug === body.slug);
    if (!dest) {
      return NextResponse.json(
        { error: "Unknown destination slug" },
        { status: 404 }
      );
    }

    const nights = Math.max(
      2,
      Math.min(7, Math.round(Number(body.nights) || 3))
    );
    const directOnly = body.directOnly !== false;
    const { dateRangeStart, dateRangeEnd } = getCalendarDateRangeForMonth(
      body.monthIso,
      todayIso
    );
    const homeCodes = getHomeBaseCodes(dest);

    const uniqueRoutes = new Map<
      string,
      { origin: string; destAirportCode: string }
    >();
    const travelerRouteKey = new Map<string, string>();

    for (const traveler of body.travelers) {
      const origin = traveler.airportCode.toUpperCase();
      if (homeCodes.includes(origin)) continue;

      const destAirportCode = resolveTravelerDestAirport(origin, dest);
      const routeKey = `${origin}::${destAirportCode}`;
      travelerRouteKey.set(traveler.id, routeKey);
      if (!uniqueRoutes.has(routeKey)) {
        uniqueRoutes.set(routeKey, { origin, destAirportCode });
      }
    }

    // Reading the balance is free; refuse before any paid search is made.
    const dayStart = await getSerpApiDayStartBalance(todayIso);
    const preQuota = await serpApiProvider.fetchAccountQuota();
    const refusal = checkLiveBudget(preQuota, dayStart, uniqueRoutes.size);
    if (refusal) {
      return NextResponse.json(
        { error: refusal.error, quota: preQuota },
        { status: refusal.status }
      );
    }

    const fetched = await Promise.all(
      Array.from(uniqueRoutes.entries()).map(async ([routeKey, pair]) => {
        const res = await getCachedSerpApiCalendar(
          pair.origin,
          pair.destAirportCode,
          dateRangeStart,
          dateRangeEnd,
          nights,
          directOnly
        );
        return [routeKey, res] as const;
      })
    );

    let quotaError: string | null = null;
    const seenFares: FareObservation[] = [];
    const byRoute = new Map<string, LiveCalendarTravelerResult>();

    for (const [routeKey, res] of fetched) {
      if (res.status === "live") {
        byRoute.set(routeKey, { status: "live", entries: res.entries });
        const { origin, destAirportCode } = uniqueRoutes.get(routeKey)!;
        for (const entry of res.entries) {
          seenFares.push({
            originCode: origin,
            destAirportCode,
            departDate: entry.outboundDate,
            returnDate: entry.returnDate,
            directOnly,
            priceGbp: entry.priceGbp,
            source: "calendar",
            seenAtIso: res.checkedAtIso,
          });
        }
      } else if (res.status === "quota_exhausted") {
        quotaError = res.reason;
      } else {
        byRoute.set(routeKey, { status: "no_results", entries: [] });
      }
    }

    after(() => saveFareObservations(seenFares));

    const postQuota = await serpApiProvider.fetchAccountQuota();

    if (quotaError && byRoute.size === 0) {
      return NextResponse.json(
        { error: quotaError, quota: postQuota ?? preQuota },
        { status: 429 }
      );
    }

    const calendarsByTraveler: Record<string, LiveCalendarTravelerResult> = {};
    for (const traveler of body.travelers) {
      const routeKey = travelerRouteKey.get(traveler.id);
      if (!routeKey) continue;
      const entry = byRoute.get(routeKey);
      if (entry) {
        calendarsByTraveler[traveler.id] = entry;
      }
    }

    return NextResponse.json({
      slug: dest.slug,
      monthIso: body.monthIso,
      nights,
      directOnly,
      calendarsByTraveler,
      quota: postQuota ?? preQuota,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load weekend calendar prices" },
      { status: 500 }
    );
  }
}
