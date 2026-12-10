import type { Currency } from "@/lib/types";

export interface LiveOfferQuery {
  origin: string;
  destination: string;
  departDate: string;
  returnDate: string;
  currency: Currency;
}

export interface LiveOfferResult {
  airline: string;
  totalPriceGbp: number;
  departLocal: string;
  arriveLocal: string;
  durationMins: number;
  stops: number;
  source: "duffel_live";
}

export interface LiveFlightProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchBestRoundTripOffer(
    query: LiveOfferQuery
  ): Promise<LiveOfferResult | null>;
}
