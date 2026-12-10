import type { SavedTripPlan } from "@/lib/types";

const STORAGE_KEY = "twoway_saved_trips_v1";
const EMPTY_TRIPS: SavedTripPlan[] = [];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: SavedTripPlan[] = EMPTY_TRIPS;

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeTripBoard(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) notify();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

export function getTripBoardSnapshot(): SavedTripPlan[] {
  if (typeof window === "undefined") return EMPTY_TRIPS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_TRIPS;
      return EMPTY_TRIPS;
    }
    const parsed = JSON.parse(raw);
    cachedParsed = Array.isArray(parsed) ? (parsed as SavedTripPlan[]) : EMPTY_TRIPS;
    return cachedParsed;
  } catch {
    return EMPTY_TRIPS;
  }
}

export function getTripBoardServerSnapshot(): SavedTripPlan[] {
  return EMPTY_TRIPS;
}

export function writeTripBoard(trips: SavedTripPlan[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(trips);
    cachedRaw = raw;
    cachedParsed = trips;
    window.localStorage.setItem(STORAGE_KEY, raw);
    notify();
  } catch {
    // Ignore storage quota errors
  }
}
