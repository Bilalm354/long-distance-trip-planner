import { NextResponse } from "next/server";
import { DESTINATIONS } from "@/data/destinations";
import {
  getCalendarDateRangeForMonth,
  getHomeBaseCodes,
  resolveTravelerDestAirport,
  type LiveCalendarTravelerResult,
} from "@/lib/priceMatrix";
import { getCachedSerpApiCalendar } from "@/lib/providers/cachedSerpApi";
import { serpApiProvider } from "@/lib/providers/serpApiAdapter";
import type { TravelerInput } from "@/lib/types";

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
      slug?: string;
      monthIso?: string;
      nights?: number;
      directOnly?: boolean;
      travelers?: TravelerInput[];
      referenceIso?: string;
    } | null;

    if (
      !body ||
      !body.slug ||
      !body.monthIso ||
      !/^\d{4}-\d{2}$/.test(body.monthIso) ||
      !Array.isArray(body.travelers) ||
      body.travelers.length === 0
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
    const referenceIso =
      body.referenceIso && /^\d{4}-\d{2}-\d{2}$/.test(body.referenceIso)
        ? body.referenceIso
        : new Date().toISOString().slice(0, 10);

    const preQuota = await serpApiProvider.fetchAccountQuota();
    if (preQuota && preQuota.left <= 0) {
      return NextResponse.json(
        {
          error:
            "SerpApi monthly credit limit reached (0 left). Showing verified seasonal estimates.",
          quota: preQuota,
        },
        { status: 429 }
      );
    }

    const { dateRangeStart, dateRangeEnd } = getCalendarDateRangeForMonth(
      body.monthIso,
      referenceIso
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
    const byRoute = new Map<string, LiveCalendarTravelerResult>();

    for (const [routeKey, res] of fetched) {
      if (res.status === "live") {
        byRoute.set(routeKey, { status: "live", entries: res.entries });
      } else if (res.status === "quota_exhausted") {
        quotaError = res.reason;
      } else {
        byRoute.set(routeKey, { status: "no_results", entries: [] });
      }
    }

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
