import type {
  LiveCalendarEntry,
  PriceLevel,
  SerpApiQuotaInfo,
} from "@/lib/types";
import type {
  LiveCalendarLookupResult,
  LiveCalendarQuery,
  LiveFlightProvider,
  LiveOfferLookupResult,
  LiveOfferQuery,
  LiveOfferResult,
} from "./types";

interface SerpApiFlightSegment {
  departure_airport?: {
    name?: string;
    id?: string;
    time?: string;
  };
  arrival_airport?: {
    name?: string;
    id?: string;
    time?: string;
  };
  duration?: number;
  airline?: string;
  flight_number?: string;
}

interface SerpApiItinerary {
  flights?: SerpApiFlightSegment[];
  total_duration?: number;
  price?: number;
  type?: string;
}

interface SerpApiFlightsPayload {
  best_flights?: SerpApiItinerary[];
  other_flights?: SerpApiItinerary[];
  price_insights?: {
    lowest_price?: number;
    price_level?: string;
    typical_price_range?: [number, number];
  };
  error?: string;
}

interface SerpApiCalendarPayload {
  prices?: Array<{
    outbound_date?: string;
    return_date?: string;
    price?: number;
    low_price?: boolean;
  }>;
  error?: string;
}

interface SerpApiAccountPayload {
  plan_name?: string;
  searches_per_month?: number;
  this_month_usage?: number;
  plan_searches_left?: number;
}

function extractTimeHhmm(rawTime?: string, fallback = "09:00"): string {
  if (!rawTime) return fallback;
  const match = /\b(\d{2}:\d{2})\b/.exec(rawTime);
  return match ? match[1] : fallback;
}

function normalizeFlightCode(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/\s+/g, "").toUpperCase();
}

function normalizePriceLevel(raw?: string): PriceLevel | undefined {
  if (raw === "low" || raw === "typical" || raw === "high") {
    return raw;
  }
  return undefined;
}

function normalizeTypicalRange(
  raw?: unknown
): [number, number] | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;
  const low = Number(raw[0]);
  const high = Number(raw[1]);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return undefined;
  return [Math.round(low), Math.round(high)];
}

export function parseSerpApiFlightsResponse(
  rawJson: unknown,
  directOnly: boolean,
  checkedAtIso: string = new Date().toISOString()
): LiveOfferLookupResult {
  if (!rawJson || typeof rawJson !== "object") {
    return {
      status: "unavailable",
      checkedAtIso,
      reason: "Invalid response payload from SerpApi",
    };
  }

  const data = rawJson as SerpApiFlightsPayload;

  if (data.error) {
    if (/run out of searches|quota|limit/i.test(data.error)) {
      return {
        status: "quota_exhausted",
        checkedAtIso,
        reason: data.error,
      };
    }
    if (/hasn't returned any results|no results/i.test(data.error)) {
      return {
        status: "no_direct_found",
        checkedAtIso,
      };
    }
    return {
      status: "unavailable",
      checkedAtIso,
      reason: data.error,
    };
  }

  // Ryanair and several ULCCs are often returned solely in `other_flights`
  const merged = [
    ...(Array.isArray(data.best_flights) ? data.best_flights : []),
    ...(Array.isArray(data.other_flights) ? data.other_flights : []),
  ];

  const candidates = merged.filter((itinerary) => {
    if (!itinerary || !Array.isArray(itinerary.flights) || itinerary.flights.length === 0) {
      return false;
    }
    if (typeof itinerary.price !== "number" || !Number.isFinite(itinerary.price) || itinerary.price <= 0) {
      return false;
    }
    if (directOnly && itinerary.flights.length !== 1) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    return {
      status: "no_direct_found",
      checkedAtIso,
    };
  }

  candidates.sort(
    (a, b) =>
      (a.price ?? Infinity) - (b.price ?? Infinity) ||
      (a.total_duration ?? 9999) - (b.total_duration ?? 9999)
  );

  const best = candidates[0];
  const segments = best.flights!;
  const firstSeg = segments[0];
  const lastSeg = segments[segments.length - 1];

  const departLocal = extractTimeHhmm(firstSeg.departure_airport?.time, "08:00");
  const arriveLocal = extractTimeHhmm(lastSeg.arrival_airport?.time, "12:00");
  const flightCode = normalizeFlightCode(firstSeg.flight_number);
  const airline = firstSeg.airline?.trim() || "Google Flights";
  const durationMins =
    typeof best.total_duration === "number" && best.total_duration > 0
      ? Math.round(best.total_duration)
      : typeof firstSeg.duration === "number" && firstSeg.duration > 0
        ? Math.round(firstSeg.duration)
        : 150;

  return {
    status: "live",
    checkedAtIso,
    offer: {
      airline,
      flightCode: flightCode || undefined,
      totalPriceGbp: Math.round(best.price!),
      departLocal,
      arriveLocal,
      durationMins,
      stops: Math.max(0, segments.length - 1),
      priceLevel: normalizePriceLevel(data.price_insights?.price_level),
      typicalPriceRangeGbp: normalizeTypicalRange(
        data.price_insights?.typical_price_range
      ),
      fetchedAtIso: checkedAtIso,
      source: "serpapi_live",
    },
  };
}

export function parseSerpApiCalendarResponse(
  rawJson: unknown,
  checkedAtIso: string = new Date().toISOString()
): LiveCalendarLookupResult {
  if (!rawJson || typeof rawJson !== "object") {
    return {
      status: "unavailable",
      entries: [],
      checkedAtIso,
      reason: "Invalid calendar response payload from SerpApi",
    };
  }

  const data = rawJson as SerpApiCalendarPayload;

  if (data.error) {
    if (/run out of searches|quota|limit/i.test(data.error)) {
      return {
        status: "quota_exhausted",
        entries: [],
        checkedAtIso,
        reason: data.error,
      };
    }
    if (/hasn't returned any results|no results/i.test(data.error)) {
      return {
        status: "no_results",
        entries: [],
        checkedAtIso,
      };
    }
    return {
      status: "unavailable",
      entries: [],
      checkedAtIso,
      reason: data.error,
    };
  }

  const entries: LiveCalendarEntry[] = [];
  for (const item of data.prices ?? []) {
    if (
      item &&
      typeof item.outbound_date === "string" &&
      typeof item.return_date === "string" &&
      typeof item.price === "number" &&
      Number.isFinite(item.price) &&
      item.price > 0
    ) {
      entries.push({
        outboundDate: item.outbound_date,
        returnDate: item.return_date,
        priceGbp: Math.round(item.price),
        lowPrice: Boolean(item.low_price),
      });
    }
  }

  if (entries.length === 0) {
    return {
      status: "no_results",
      entries: [],
      checkedAtIso,
    };
  }

  return {
    status: "live",
    entries,
    checkedAtIso,
  };
}

export class SerpApiFlightProvider implements LiveFlightProvider {
  readonly name = "SerpApi Google Flights";

  isConfigured(): boolean {
    return Boolean(process.env.SERPAPI_API_KEY);
  }

  async lookupRoundTripOffer(
    query: LiveOfferQuery
  ): Promise<LiveOfferLookupResult> {
    const apiKey = process.env.SERPAPI_API_KEY;
    const checkedAtIso = new Date().toISOString();

    if (!apiKey) {
      return {
        status: "unavailable",
        checkedAtIso,
        reason: "SERPAPI_API_KEY is not configured",
      };
    }

    const directOnly = query.directOnly !== false;
    const params = new URLSearchParams({
      engine: "google_flights",
      departure_id: query.origin.toUpperCase(),
      arrival_id: query.destination.toUpperCase(),
      outbound_date: query.departDate,
      return_date: query.returnDate,
      type: "1",
      stops: directOnly ? "1" : "0",
      currency: "GBP",
      gl: "uk",
      hl: "en",
      api_key: apiKey,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `https://serpapi.com/search.json?${params.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      const json = (await response.json().catch(() => null)) as unknown;
      if (!response.ok) {
        const msg =
          json && typeof json === "object" && "error" in json
            ? String((json as { error?: unknown }).error)
            : `HTTP ${response.status}`;
        if (response.status === 429 || /quota|limit|searches/i.test(msg)) {
          return {
            status: "quota_exhausted",
            checkedAtIso,
            reason: msg,
          };
        }
        return {
          status: "unavailable",
          checkedAtIso,
          reason: msg,
        };
      }

      return parseSerpApiFlightsResponse(json, directOnly, checkedAtIso);
    } catch (err) {
      clearTimeout(timeout);
      return {
        status: "unavailable",
        checkedAtIso,
        reason: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  async fetchBestRoundTripOffer(
    query: LiveOfferQuery
  ): Promise<LiveOfferResult | null> {
    const res = await this.lookupRoundTripOffer(query);
    return res.status === "live" ? res.offer : null;
  }

  async lookupRouteCalendar(
    query: LiveCalendarQuery
  ): Promise<LiveCalendarLookupResult> {
    const apiKey = process.env.SERPAPI_API_KEY;
    const checkedAtIso = new Date().toISOString();

    if (!apiKey) {
      return {
        status: "unavailable",
        entries: [],
        checkedAtIso,
        reason: "SERPAPI_API_KEY is not configured",
      };
    }

    const params = new URLSearchParams({
      engine: "google_flights_calendar",
      departure_id: query.origin.toUpperCase(),
      arrival_id: query.destination.toUpperCase(),
      date_range_start: query.dateRangeStart,
      date_range_end: query.dateRangeEnd,
      round_trip_days: String(query.roundTripDays),
      stops: query.directOnly ? "1" : "0",
      currency: "GBP",
      gl: "uk",
      hl: "en",
      api_key: apiKey,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(
        `https://serpapi.com/search.json?${params.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      const json = (await response.json().catch(() => null)) as unknown;
      if (!response.ok) {
        const msg =
          json && typeof json === "object" && "error" in json
            ? String((json as { error?: unknown }).error)
            : `HTTP ${response.status}`;
        if (response.status === 429 || /quota|limit|searches/i.test(msg)) {
          return {
            status: "quota_exhausted",
            entries: [],
            checkedAtIso,
            reason: msg,
          };
        }
        return {
          status: "unavailable",
          entries: [],
          checkedAtIso,
          reason: msg,
        };
      }

      return parseSerpApiCalendarResponse(json, checkedAtIso);
    } catch (err) {
      clearTimeout(timeout);
      return {
        status: "unavailable",
        entries: [],
        checkedAtIso,
        reason: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  async fetchAccountQuota(): Promise<SerpApiQuotaInfo | null> {
    const apiKey = process.env.SERPAPI_API_KEY;
    if (!apiKey) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(
        `https://serpapi.com/account.json?api_key=${encodeURIComponent(apiKey)}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);
      if (!response.ok) return null;

      const json = (await response.json()) as SerpApiAccountPayload;
      if (typeof json.plan_searches_left !== "number") return null;

      return {
        left: json.plan_searches_left,
        limit: json.searches_per_month ?? 250,
        used: json.this_month_usage ?? 0,
        planName: json.plan_name,
      };
    } catch {
      clearTimeout(timeout);
      return null;
    }
  }
}

export const serpApiProvider = new SerpApiFlightProvider();
