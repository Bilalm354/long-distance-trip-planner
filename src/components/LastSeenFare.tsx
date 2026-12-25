import { formatMoney } from "@/lib/currency";
import { makeLiveLegKey } from "@/lib/liveOverlay";
import { formatSeenAgo } from "@/lib/savedFares";
import type { Currency, FlightLegOption, SavedFareMap } from "@/lib/types";

interface LastSeenFareProps {
  leg: FlightLegOption;
  departDate: string;
  returnDate: string;
  directOnly: boolean;
  fares: SavedFareMap;
  nowMs: number;
  currency: Currency;
  className: string;
}

/** "Last seen £49, 2 days ago" for a leg that is not showing a live fare. */
export function LastSeenFare({
  leg,
  departDate,
  returnDate,
  directOnly,
  fares,
  nowMs,
  currency,
  className,
}: LastSeenFareProps) {
  if (
    leg.isHomeBaseZeroFlight ||
    leg.pricingSource === "serpapi_live" ||
    leg.pricingSource === "duffel_live"
  ) {
    return null;
  }
  const saved =
    fares[
      makeLiveLegKey(
        leg.originCode,
        leg.destAirportCode,
        departDate,
        returnDate,
        directOnly
      )
    ];
  if (!saved) return null;

  // Include the bag so it compares like for like with the leg's own price.
  return (
    <span className={className}>
      Last seen{" "}
      <strong className="mono">
        {formatMoney(saved.priceGbp + leg.baggageFeeGbp, currency)}
      </strong>
      {leg.baggageFeeGbp > 0 ? " incl. bag" : ""},{" "}
      {formatSeenAgo(saved.seenAtIso, nowMs)}
    </span>
  );
}
