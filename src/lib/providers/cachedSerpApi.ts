import { cacheLife, cacheTag } from "next/cache";
import type { SerpApiQuotaInfo } from "@/lib/types";
import { serpApiProvider } from "./serpApiAdapter";
import type {
  LiveCalendarLookupResult,
  LiveOfferLookupResult,
} from "./types";

const inFlightOffers = new Map<string, Promise<LiveOfferLookupResult>>();
const inFlightCalendars = new Map<string, Promise<LiveCalendarLookupResult>>();

async function fetchCachedOfferRemote(
  origin: string,
  destination: string,
  departDate: string,
  returnDate: string,
  directOnly: boolean
): Promise<LiveOfferLookupResult> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 21600, expire: 43200 });
  cacheTag(
    "serpapi-fares",
    `serpapi-fare-${origin}-${destination}-${departDate}-${returnDate}`
  );

  if (!process.env.SERPAPI_API_KEY) {
    throw new Error("SERPAPI_NOT_CONFIGURED");
  }

  const res = await serpApiProvider.lookupRoundTripOffer({
    origin,
    destination,
    departDate,
    returnDate,
    currency: "GBP",
    directOnly,
  });

  if (res.status === "unavailable" || res.status === "quota_exhausted") {
    throw new Error("SERPAPI_TRANSIENT_FAILURE");
  }

  return res;
}

async function fetchCachedCalendarRemote(
  origin: string,
  destination: string,
  dateRangeStart: string,
  dateRangeEnd: string,
  roundTripDays: number,
  directOnly: boolean
): Promise<LiveCalendarLookupResult> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 21600, expire: 43200 });
  cacheTag(
    "serpapi-calendars",
    `serpapi-cal-${origin}-${destination}-${dateRangeStart}-${roundTripDays}`
  );

  if (!process.env.SERPAPI_API_KEY) {
    throw new Error("SERPAPI_NOT_CONFIGURED");
  }

  const res = await serpApiProvider.lookupRouteCalendar({
    origin,
    destination,
    dateRangeStart,
    dateRangeEnd,
    roundTripDays,
    directOnly,
  });

  if (res.status === "unavailable" || res.status === "quota_exhausted") {
    throw new Error("SERPAPI_TRANSIENT_FAILURE");
  }

  return res;
}

async function fetchCachedQuotaRemote(): Promise<SerpApiQuotaInfo | null> {
  "use cache: remote";
  cacheLife({ stale: 60, revalidate: 180, expire: 300 });
  cacheTag("serpapi-quota");

  if (!process.env.SERPAPI_API_KEY) {
    return null;
  }

  return serpApiProvider.fetchAccountQuota();
}

/**
 * Balance the first time anyone asks on a given UTC day. Comparing it with the
 * current balance gives a site-wide daily spend without needing a database.
 */
async function fetchDayStartBalanceRemote(dayIso: string): Promise<number> {
  "use cache: remote";
  cacheLife({ stale: 3600, revalidate: 172800, expire: 259200 });
  cacheTag(`serpapi-day-start-${dayIso}`);

  const quota = await serpApiProvider.fetchAccountQuota();
  if (!quota) throw new Error("SERPAPI_QUOTA_UNAVAILABLE");
  return quota.left;
}

export async function getSerpApiDayStartBalance(
  dayIso: string
): Promise<number | null> {
  try {
    return await fetchDayStartBalanceRemote(dayIso);
  } catch {
    return null;
  }
}

export async function getCachedSerpApiOffer(
  origin: string,
  destination: string,
  departDate: string,
  returnDate: string,
  directOnly: boolean
): Promise<LiveOfferLookupResult> {
  const normOrigin = origin.toUpperCase();
  const normDest = destination.toUpperCase();
  const flightKey = `${normOrigin}::${normDest}::${departDate}::${returnDate}::${directOnly ? "1" : "0"}`;

  const existing = inFlightOffers.get(flightKey);
  if (existing) return existing;

  const task = (async (): Promise<LiveOfferLookupResult> => {
    try {
      return await fetchCachedOfferRemote(
        normOrigin,
        normDest,
        departDate,
        returnDate,
        directOnly
      );
    } catch {
      return {
        status: "unavailable",
        checkedAtIso: new Date().toISOString(),
        reason: "Live fare lookup temporarily unavailable",
      };
    } finally {
      inFlightOffers.delete(flightKey);
    }
  })();

  inFlightOffers.set(flightKey, task);
  return task;
}

export async function getCachedSerpApiCalendar(
  origin: string,
  destination: string,
  dateRangeStart: string,
  dateRangeEnd: string,
  roundTripDays: number,
  directOnly: boolean
): Promise<LiveCalendarLookupResult> {
  const normOrigin = origin.toUpperCase();
  const normDest = destination.toUpperCase();
  const calKey = `${normOrigin}::${normDest}::${dateRangeStart}::${dateRangeEnd}::${roundTripDays}::${directOnly ? "1" : "0"}`;

  const existing = inFlightCalendars.get(calKey);
  if (existing) return existing;

  const task = (async (): Promise<LiveCalendarLookupResult> => {
    try {
      return await fetchCachedCalendarRemote(
        normOrigin,
        normDest,
        dateRangeStart,
        dateRangeEnd,
        roundTripDays,
        directOnly
      );
    } catch {
      return {
        status: "unavailable",
        entries: [],
        checkedAtIso: new Date().toISOString(),
        reason: "Live calendar lookup temporarily unavailable",
      };
    } finally {
      inFlightCalendars.delete(calKey);
    }
  })();

  inFlightCalendars.set(calKey, task);
  return task;
}

export async function getCachedSerpApiQuota(): Promise<SerpApiQuotaInfo | null> {
  try {
    return await fetchCachedQuotaRemote();
  } catch {
    return null;
  }
}
