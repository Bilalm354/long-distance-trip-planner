"use client";

import { useCallback, useRef, useState } from "react";
import {
  mergeLiveOverrides,
  mergeSavedFareRows,
  type SavedFareRow,
} from "@/lib/savedFares";
import type { LiveLegOverride, SavedFareMap } from "@/lib/types";

interface SavedFareState {
  fares: SavedFareMap;
  /** When the fares were last updated, for "2 days ago" labels. */
  nowMs: number;
}

/** Saved fares for these origins, loaded a month at a time on request. */
export function useSavedFares(originCodes: string[], directOnly: boolean) {
  const [state, setState] = useState<SavedFareState>({ fares: {}, nowMs: 0 });
  const requested = useRef(new Set<string>());
  const originsParam = [...new Set(originCodes.map((c) => c.toUpperCase()))]
    .sort()
    .join(",");

  const loadMonth = useCallback(
    async (monthIso: string) => {
      const url = `/api/saved-fares?origins=${originsParam}&month=${monthIso}&direct=${directOnly ? "1" : "0"}`;
      if (requested.current.has(url)) return;
      requested.current.add(url);
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { fares } = (await res.json()) as { fares: SavedFareRow[] };
        setState((prev) => ({
          fares: mergeSavedFareRows(prev.fares, fares, directOnly),
          nowMs: Date.now(),
        }));
      } catch {
        // Estimates stay on screen; a later view of this month tries again.
        requested.current.delete(url);
      }
    },
    [originsParam, directOnly]
  );

  const addLiveOverrides = useCallback(
    (overrides: Record<string, LiveLegOverride>) =>
      setState((prev) => ({
        fares: mergeLiveOverrides(prev.fares, overrides),
        nowMs: Date.now(),
      })),
    []
  );

  return { ...state, loadMonth, addLiveOverrides };
}
