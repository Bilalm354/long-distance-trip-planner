import { makeLiveLegKey } from "@/lib/liveOverlay";
import type { LiveLegOverride, SavedFare, SavedFareMap } from "@/lib/types";

/** One saved fare as the API returns it. */
export interface SavedFareRow extends SavedFare {
  originCode: string;
  destAirportCode: string;
  departDate: string;
  returnDate: string;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export function formatSeenAgo(seenAtIso: string, nowMs: number): string {
  const ageMs = Math.max(0, nowMs - Date.parse(seenAtIso));
  if (ageMs < HOUR_MS) return "just now";
  const [count, unit] =
    ageMs < DAY_MS
      ? [Math.floor(ageMs / HOUR_MS), "hour"]
      : [Math.floor(ageMs / DAY_MS), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

/** Compact version for heatmap cells, for example "2d ago". */
export function formatSeenAgoShort(seenAtIso: string, nowMs: number): string {
  return formatSeenAgo(seenAtIso, nowMs)
    .replace(/ hours? /, "h ")
    .replace(/ days? /, "d ");
}

function keepNewer(
  map: SavedFareMap,
  key: string,
  fare: SavedFare
): void {
  const existing = map[key];
  if (!existing || Date.parse(fare.seenAtIso) >= Date.parse(existing.seenAtIso)) {
    map[key] = fare;
  }
}

export function mergeSavedFareRows(
  prev: SavedFareMap,
  rows: SavedFareRow[],
  directOnly: boolean
): SavedFareMap {
  if (rows.length === 0) return prev;
  const next = { ...prev };
  for (const row of rows) {
    keepNewer(
      next,
      makeLiveLegKey(
        row.originCode,
        row.destAirportCode,
        row.departDate,
        row.returnDate,
        directOnly
      ),
      { priceGbp: row.priceGbp, seenAtIso: row.seenAtIso }
    );
  }
  return next;
}

/** Fares just checked in this browser count as saved without a refetch. */
export function mergeLiveOverrides(
  prev: SavedFareMap,
  overrides: Record<string, LiveLegOverride>
): SavedFareMap {
  const next = { ...prev };
  for (const [key, o] of Object.entries(overrides)) {
    if (o.status === "live" && typeof o.baseReturnGbp === "number") {
      keepNewer(next, key, {
        priceGbp: o.baseReturnGbp,
        seenAtIso: o.checkedAtIso,
      });
    }
  }
  return next;
}
