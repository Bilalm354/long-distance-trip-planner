import { makeLiveLegKey } from "@/lib/liveOverlay";
import type { LiveLegOverride } from "@/lib/types";

/** Older prices say little about today's fare, so estimates take over again. */
const MAX_AGE_DAYS = 30;

export type RunQuery = (
  text: string,
  params: unknown[]
) => Promise<Record<string, unknown>[]>;

export interface FareCheck {
  origin: string;
  destination: string;
  departDate: string;
  returnDate: string;
  directOnly: boolean;
  /** null when Google Flights had no direct flight for sale. */
  priceGbp: number | null;
  airline?: string;
  flightCode?: string;
  departLocal?: string;
  arriveLocal?: string;
  durationMins?: number;
  stops?: number;
  checkedAtIso: string;
}

export interface TripDates {
  departDate: string;
  returnDate: string;
}

// Cached lookups carry their original time, so repeats land on the unique key.
const RECORD_SQL = `
insert into fare_checks (
  origin, destination, depart_date, return_date, direct_only, price_gbp,
  airline, flight_code, depart_local, arrive_local, duration_mins, stops, checked_at
)
select
  "origin", "destination", "departDate", "returnDate", "directOnly", "priceGbp",
  "airline", "flightCode", "departLocal", "arriveLocal", "durationMins", "stops", "checkedAtIso"
from jsonb_to_recordset($1::jsonb) as t(
  "origin" text, "destination" text, "departDate" date, "returnDate" date,
  "directOnly" boolean, "priceGbp" integer, "airline" text, "flightCode" text,
  "departLocal" text, "arriveLocal" text, "durationMins" integer, "stops" integer,
  "checkedAtIso" timestamptz
)
on conflict do nothing`;

const LAST_SEEN_SQL = `
select distinct on (origin, destination, depart_date, return_date, direct_only)
  origin, destination, direct_only, price_gbp, airline, flight_code,
  depart_local, arrive_local, duration_mins, stops,
  to_char(depart_date, 'YYYY-MM-DD') as depart_date,
  to_char(return_date, 'YYYY-MM-DD') as return_date,
  floor(extract(epoch from checked_at) * 1000)::text as checked_ms,
  min(price_gbp) over trip as low_gbp,
  max(price_gbp) over trip as high_gbp,
  (count(price_gbp) over trip)::int as price_count
from fare_checks
where origin = any($1::text[])
  and (depart_date, return_date) in (
    select "departDate", "returnDate"
    from jsonb_to_recordset($2::jsonb) as t("departDate" date, "returnDate" date)
  )
  and checked_at > $3::timestamptz
window trip as (partition by origin, destination, depart_date, return_date, direct_only)
order by origin, destination, depart_date, return_date, direct_only, checked_at desc`;

export async function recordFareChecks(
  runQuery: RunQuery,
  checks: FareCheck[]
): Promise<void> {
  if (checks.length === 0) return;
  await runQuery(RECORD_SQL, [
    JSON.stringify(
      checks.map((c) => ({
        ...c,
        priceGbp: c.priceGbp === null ? null : Math.round(c.priceGbp),
      }))
    ),
  ]);
}

export function formatAge(checkedMs: number, nowMs: number): string {
  const hours = Math.floor((nowMs - checkedMs) / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Latest known fare per route and trip, in the shape the live overlay uses. */
export async function readLastSeenFares(
  runQuery: RunQuery,
  origins: string[],
  trips: TripDates[],
  nowMs: number
): Promise<Record<string, LiveLegOverride>> {
  if (origins.length === 0 || trips.length === 0) return {};
  const rows = await runQuery(LAST_SEEN_SQL, [
    origins,
    JSON.stringify(trips),
    new Date(nowMs - MAX_AGE_DAYS * 86_400_000).toISOString(),
  ]);

  const overrides: Record<string, LiveLegOverride> = {};
  for (const row of rows) {
    const checkedMs = Number(row.checked_ms);
    const key = makeLiveLegKey(
      String(row.origin),
      String(row.destination),
      String(row.depart_date),
      String(row.return_date),
      Boolean(row.direct_only)
    );
    const checkedAtIso = new Date(checkedMs).toISOString();
    if (row.price_gbp === null) {
      overrides[key] = { status: "no_direct_found", checkedAtIso };
      continue;
    }
    overrides[key] = {
      status: "live",
      baseReturnGbp: Number(row.price_gbp),
      airline: (row.airline as string | null) ?? undefined,
      flightCode: (row.flight_code as string | null) ?? undefined,
      departLocal: (row.depart_local as string | null) ?? undefined,
      arriveLocal: (row.arrive_local as string | null) ?? undefined,
      durationMins: (row.duration_mins as number | null) ?? undefined,
      stops: (row.stops as number | null) ?? undefined,
      checkedAtIso,
      lastSeen: {
        age: formatAge(checkedMs, nowMs),
        lowGbp: Number(row.low_gbp),
        highGbp: Number(row.high_gbp),
        checks: Number(row.price_count),
        hasTimes: row.arrive_local !== null,
      },
    };
  }
  return overrides;
}
