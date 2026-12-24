import { getAirportByCode } from "@/data/airports";
import { DESTINATIONS } from "@/data/destinations";
import { addDaysIso, diffNightsIso } from "@/lib/searchEngine";
import type { SerpApiQuotaInfo } from "@/lib/types";

/** Most SerpApi searches the whole site may spend in one UTC day. */
export const DAILY_LIVE_BUDGET = 25;
export const MAX_TRAVELERS = 4;

const MAX_DAYS_AHEAD = 330;
const MAX_NIGHTS = 30;

const DESTINATION_AIRPORTS = new Set(
  DESTINATIONS.flatMap((d) => [d.primaryAirportCode, ...d.airportCodes])
);

export function isKnownOrigin(code: unknown): code is string {
  return typeof code === "string" && Boolean(getAirportByCode(code));
}

export function isKnownDestinationAirport(code: unknown): code is string {
  return typeof code === "string" && DESTINATION_AIRPORTS.has(code.toUpperCase());
}

function isRealIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/** True when airlines could plausibly be selling this trip today. */
export function isBookableWindow(
  departDate: unknown,
  returnDate: unknown,
  todayIso: string
): boolean {
  if (!isRealIsoDate(departDate) || !isRealIsoDate(returnDate)) return false;
  if (departDate < todayIso) return false;
  if (departDate > addDaysIso(todayIso, MAX_DAYS_AHEAD)) return false;
  const nights = diffNightsIso(departDate, returnDate);
  return returnDate > departDate && nights <= MAX_NIGHTS;
}

export function isBookableMonth(monthIso: unknown, todayIso: string): boolean {
  if (
    typeof monthIso !== "string" ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(monthIso)
  ) {
    return false;
  }
  return (
    monthIso >= todayIso.slice(0, 7) &&
    monthIso <= addDaysIso(todayIso, MAX_DAYS_AHEAD).slice(0, 7)
  );
}

export interface GuardRefusal {
  status: 429 | 503;
  error: string;
}

/**
 * Decide whether a request may spend up to `cost` searches.
 * Fails closed: if the balance is unknown, nothing is spent.
 */
export function checkLiveBudget(
  quota: SerpApiQuotaInfo | null,
  leftAtDayStart: number | null,
  cost: number
): GuardRefusal | null {
  if (!quota) {
    return {
      status: 503,
      error: "Live fares are unavailable right now. Showing estimates.",
    };
  }
  if (quota.left < cost) {
    return {
      status: 429,
      error: "This month's live fare checks are used up. Showing estimates.",
    };
  }
  const spentToday = Math.max(0, (leftAtDayStart ?? quota.left) - quota.left);
  if (spentToday + cost > DAILY_LIVE_BUDGET) {
    return {
      status: 429,
      error:
        "Today's live fare checks are used up. Showing estimates until tomorrow.",
    };
  }
  return null;
}

const RATE_WINDOW_MS = 60_000;
export const RATE_LIMIT_PER_WINDOW = 10;
const recentByClient = new Map<string, number[]>();

/**
 * Best-effort limit per visitor. It lives in one server instance's memory, so
 * the daily budget above remains the real ceiling.
 */
export function isRateLimited(
  request: Request,
  nowMs: number = Date.now()
): boolean {
  const client =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  for (const [key, times] of recentByClient) {
    if (nowMs - times[times.length - 1] >= RATE_WINDOW_MS) {
      recentByClient.delete(key);
    }
  }
  const recent = (recentByClient.get(client) ?? []).filter(
    (t) => nowMs - t < RATE_WINDOW_MS
  );
  if (recent.length >= RATE_LIMIT_PER_WINDOW) return true;
  recentByClient.set(client, [...recent, nowMs]);
  return false;
}
