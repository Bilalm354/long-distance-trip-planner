import type {
  LiveFlightProvider,
  LiveOfferQuery,
  LiveOfferResult,
} from "./types";

interface DuffelOffer {
  total_amount: string;
  total_currency: string;
  slices?: Array<{
    duration?: string;
    segments?: Array<{
      departing_at?: string;
      arriving_at?: string;
      marketing_carrier?: {
        name?: string;
      };
    }>;
  }>;
}

function parseIsoDurationMins(isoDuration?: string): number {
  if (!isoDuration) return 150;
  const hMatch = /(\d+)H/.exec(isoDuration);
  const mMatch = /(\d+)M/.exec(isoDuration);
  const hours = hMatch ? Number(hMatch[1]) : 0;
  const mins = mMatch ? Number(mMatch[1]) : 0;
  return hours * 60 + mins || 150;
}

export class DuffelFlightProvider implements LiveFlightProvider {
  readonly name = "Duffel";

  isConfigured(): boolean {
    return Boolean(process.env.DUFFEL_ACCESS_TOKEN);
  }

  async fetchBestRoundTripOffer(
    query: LiveOfferQuery
  ): Promise<LiveOfferResult | null> {
    const token = process.env.DUFFEL_ACCESS_TOKEN;
    if (!token) return null;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(
        "https://api.duffel.com/air/offer_requests?return_offers=true",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Duffel-Version": "v2",
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            data: {
              slices: [
                {
                  origin: query.origin,
                  destination: query.destination,
                  departure_date: query.departDate,
                },
                {
                  origin: query.destination,
                  destination: query.origin,
                  departure_date: query.returnDate,
                },
              ],
              passengers: [{ type: "adult" }],
              cabin_class: "economy",
            },
          }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      if (!response.ok) return null;

      const json = (await response.json()) as {
        data?: { offers?: DuffelOffer[] };
      };
      const offers = json.data?.offers;
      if (!offers || offers.length === 0) return null;

      const sorted = [...offers].sort(
        (a, b) => Number(a.total_amount) - Number(b.total_amount)
      );
      const best = sorted[0];
      const firstSlice = best.slices?.[0];
      const segments = firstSlice?.segments ?? [];
      const firstSeg = segments[0];
      const lastSeg = segments[segments.length - 1];

      const departLocal = firstSeg?.departing_at?.slice(11, 16) ?? "08:00";
      const arriveLocal = lastSeg?.arriving_at?.slice(11, 16) ?? "12:00";

      const rawAmount = Number(best.total_amount);
      const totalPriceGbp =
        best.total_currency === "EUR"
          ? Math.round(rawAmount / 1.18)
          : Math.round(rawAmount);

      return {
        airline: firstSeg?.marketing_carrier?.name ?? "Duffel Live Fare",
        totalPriceGbp,
        departLocal,
        arriveLocal,
        durationMins: parseIsoDurationMins(firstSlice?.duration),
        stops: Math.max(0, segments.length - 1),
        source: "duffel_live",
      };
    } catch {
      return null;
    }
  }
}

export const duffelProvider = new DuffelFlightProvider();
