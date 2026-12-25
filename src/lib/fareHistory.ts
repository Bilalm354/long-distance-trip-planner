import { Pool } from "pg";
import type { SavedFareRow } from "@/lib/savedFares";
import { addDaysIso } from "@/lib/searchEngine";

export interface FareObservation {
  originCode: string;
  destAirportCode: string;
  departDate: string;
  returnDate: string;
  directOnly: boolean;
  priceGbp: number;
  source: "flight" | "calendar";
  seenAtIso: string;
}

let pool: Pool | null = null;

export function isFareHistoryConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 8_000,
      query_timeout: 8_000,
    });
    // An idle connection dropped by the server must not crash the process.
    pool.on("error", () => {});
  }
  return pool;
}

function logFailure(action: string, err: unknown): void {
  console.error(
    `Fare history ${action} failed:`,
    err instanceof Error ? err.message : "unknown error"
  );
}

/** Saves live fares. Never throws: history must not break a live check. */
export async function saveFareObservations(
  fares: FareObservation[]
): Promise<void> {
  if (!isFareHistoryConfigured() || fares.length === 0) return;
  try {
    await getPool().query(
      `insert into fare_observations
         (origin_code, dest_code, depart_date, return_date, direct_only, price_gbp, source, seen_at)
       select * from unnest(
         $1::text[], $2::text[], $3::date[], $4::date[],
         $5::boolean[], $6::integer[], $7::text[], $8::timestamptz[])
       on conflict do nothing`,
      [
        fares.map((f) => f.originCode),
        fares.map((f) => f.destAirportCode),
        fares.map((f) => f.departDate),
        fares.map((f) => f.returnDate),
        fares.map((f) => f.directOnly),
        fares.map((f) => f.priceGbp),
        fares.map((f) => f.source),
        fares.map((f) => f.seenAtIso),
      ]
    );
  } catch (err) {
    logFailure("save", err);
  }
}

/** Newest saved fare per route and dates, or null if the database is down. */
export async function getLatestSavedFares(
  originCodes: string[],
  monthIso: string,
  directOnly: boolean
): Promise<SavedFareRow[] | null> {
  if (!isFareHistoryConfigured()) return [];
  const monthStart = `${monthIso}-01`;
  const nextMonthStart = `${addDaysIso(monthStart, 31).slice(0, 7)}-01`;
  try {
    const { rows } = await getPool().query<{
      origin: string;
      dest: string;
      depart: string;
      ret: string;
      price: number;
      seen: Date;
    }>(
      `select distinct on (origin_code, dest_code, depart_date, return_date)
         origin_code as origin, dest_code as dest,
         depart_date::text as depart, return_date::text as ret,
         price_gbp as price, seen_at as seen
       from fare_observations
       where origin_code = any($1::char(3)[])
         and depart_date >= $2::date and depart_date < $3::date
         and direct_only = $4
       order by origin_code, dest_code, depart_date, return_date, seen_at desc`,
      [originCodes, monthStart, nextMonthStart, directOnly]
    );
    return rows.map((r) => ({
      originCode: r.origin,
      destAirportCode: r.dest,
      departDate: r.depart,
      returnDate: r.ret,
      priceGbp: r.price,
      seenAtIso: r.seen.toISOString(),
    }));
  } catch (err) {
    logFailure("read", err);
    return null;
  }
}
