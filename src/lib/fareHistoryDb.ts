import { neon } from "@neondatabase/serverless";
import { recordFareChecks, type FareCheck, type RunQuery } from "@/lib/fareHistory";

/** null when no database is connected; the app then shows estimates only. */
export function getFareHistoryQuery(): RunQuery | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const sql = neon(url);
  return (text, params) => sql.query(text, params);
}

/** History is a bonus: failing to save it must never fail a live lookup. */
export async function saveFareChecks(checks: FareCheck[]): Promise<void> {
  const runQuery = getFareHistoryQuery();
  if (!runQuery) return;
  try {
    await recordFareChecks(runQuery, checks);
  } catch (error) {
    console.error("Could not save fare history", error);
  }
}
