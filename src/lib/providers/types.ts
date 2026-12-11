import type { Currency, LiveCalendarEntry, PriceLevel } from "@/lib/types";

export interface LiveOfferQuery {
  origin: string;
  destination: string;
  departDate: string;
  returnDate: string;
  currency: Currency;
  directOnly?: boolean;
}

export interface LiveOfferResult {
  airline: string;
  flightCode?: string;
  totalPriceGbp: number;
  departLocal: string;
  arriveLocal: string;
  durationMins: number;
  stops: number;
  priceLevel?: PriceLevel;
  typicalPriceRangeGbp?: [number, number];
  fetchedAtIso?: string;
  source: "duffel_live" | "serpapi_live";
}

export type LiveOfferLookupResult =
  | { status: "live"; offer: LiveOfferResult; checkedAtIso: string }
  | { status: "no_direct_found"; checkedAtIso: string }
  | { status: "quota_exhausted"; checkedAtIso: string; reason: string }
  | { status: "unavailable"; checkedAtIso: string; reason: string };

export interface LiveCalendarQuery {
  origin: string;
  destination: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  roundTripDays: number;
  directOnly: boolean;
}

export type LiveCalendarLookupResult =
  | { status: "live"; entries: LiveCalendarEntry[]; checkedAtIso: string }
  | { status: "no_results"; entries: []; checkedAtIso: string }
  | { status: "quota_exhausted"; entries: []; checkedAtIso: string; reason: string }
  | { status: "unavailable"; entries: []; checkedAtIso: string; reason: string };

export interface LiveFlightProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchBestRoundTripOffer(
    query: LiveOfferQuery
  ): Promise<LiveOfferResult | null>;
}
