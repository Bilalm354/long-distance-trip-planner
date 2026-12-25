"use client";

import Image from "next/image";
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  Plane,
  Sun,
  Utensils,
  Zap,
} from "lucide-react";
import { LastSeenFare } from "@/components/LastSeenFare";
import { formatMoney } from "@/lib/currency";
import { formatDisplayDate } from "@/lib/searchEngine";
import type { Currency, DestinationMatch, SavedFareMap } from "@/lib/types";
import styles from "./DestinationCard.module.css";

interface DestinationCardProps {
  match: DestinationMatch;
  currency: Currency;
  isSaved: boolean;
  isFlexibleMode: boolean;
  liveProviderConfigured?: boolean;
  isCheckingLive?: boolean;
  onCheckLive?: (match: DestinationMatch) => void;
  onOpenDetail: (match: DestinationMatch) => void;
  onToggleSave: (match: DestinationMatch) => void;
  directOnly: boolean;
  savedFares: SavedFareMap;
  savedFaresNowMs: number;
}

const VIBE_LABELS: Record<string, string> = {
  city_break: "City Break",
  budget_gem: "Budget Gem",
  warm_sun: "Warm Sun",
  foodie: "Foodie",
};

function formatDuration(mins: number): string {
  if (mins === 0) return "Local";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function formatFoodHighlight(
  foodDeals: DestinationMatch["destination"]["foodDeals"],
  currency: Currency
): string {
  if (foodDeals.length === 0) return "";
  const pctDeal = foodDeals.find(
    (d) => d.discountBadge.includes("%") || d.discountBadge.includes("2-for-1")
  );
  if (pctDeal) return ` · ${pctDeal.discountBadge}`;
  const minSpend = Math.min(...foodDeals.map((d) => d.typicalSpendForTwoGbp));
  return ` · from ${formatMoney(minSpend, currency)} for 2`;
}

export function DestinationCard({
  match,
  currency,
  isSaved,
  isFlexibleMode,
  liveProviderConfigured = false,
  isCheckingLive = false,
  onCheckLive,
  onOpenDetail,
  onToggleSave,
  directOnly,
  savedFares,
  savedFaresNowMs,
}: DestinationCardProps) {
  const { destination, bestPairing, defaultHotel } = match;
  const hotelTotal = defaultHotel.nightlyGbp * match.nights;
  const isFullLive =
    match.dataSource === "serpapi_live" || match.dataSource === "duffel_live";
  const isMixedLive = match.dataSource === "mixed_live";
  const flyingLegs = bestPairing.legs.filter((l) => !l.isHomeBaseZeroFlight);
  const hasLowDeal = flyingLegs.some(
    (l) =>
      (l.pricingSource === "serpapi_live" ||
        l.pricingSource === "duffel_live") &&
      l.priceLevel === "low"
  );
  const creditCost = Math.max(1, flyingLegs.length);

  const breakdownParts = bestPairing.legs.map((l) =>
    l.isHomeBaseZeroFlight
      ? `${l.originCode} ${formatMoney(0, currency)}`
      : `${l.originCode} ${formatMoney(l.totalFlightGbp, currency)}`
  );
  breakdownParts.push(`${match.nights}n Hotel ${formatMoney(hotelTotal, currency)}`);

  return (
    <article className={styles.card}>
      <div className={styles.mediaWrap}>
        <Image
          src={destination.image}
          alt={`${destination.city}, ${destination.country}`}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          className={styles.mediaImg}
        />
        <div className={styles.mediaScrim} />

        <div className={styles.mediaTopBar}>
          <span
            className={`${styles.vibeTag} ${
              destination.homeVisitAirportCode ? styles.vibeTagHome : ""
            }`}
          >
            {destination.homeVisitAirportCode
              ? "Stay at Home"
              : VIBE_LABELS[destination.vibe] ?? destination.vibe}
          </span>
          <span className={styles.tempBadge}>
            <Sun size={13} />
            <span className="mono">{match.monthTempC}°C</span>
          </span>
        </div>

        <div className={styles.mediaTitleBlock}>
          <h2 className={styles.cityTitle}>{destination.city}</h2>
          <p className={styles.countrySubtitle}>{destination.country}</p>
        </div>
      </div>

      <div className={styles.body}>
        {/* Price & Dates Header */}
        <div className={styles.priceBlock}>
          <div>
            <div className={styles.totalRow}>
              <span className={`${styles.totalPrice} mono`}>
                {formatMoney(match.combinedTotalGbp, currency)}
              </span>
              {isFullLive ? (
                <span className={styles.livePill}>Live</span>
              ) : isMixedLive ? (
                <span className={styles.mixedPill}>Live + Est.</span>
              ) : (
                <span className={styles.totalSuffix}>combined est.</span>
              )}
              {hasLowDeal && (
                <span className={styles.dealPill}>Low price</span>
              )}
            </div>
            <p className={styles.perPerson}>
              ~{formatMoney(match.perPersonAvgGbp, currency)} each ·{" "}
              <span className="mono">{breakdownParts.join(" + ")}</span>
            </p>
          </div>

          <button
            type="button"
            className={`${styles.saveIconBtn} ${
              isSaved ? styles.saveIconBtnActive : ""
            }`}
            onClick={() => onToggleSave(match)}
            aria-label={
              isSaved
                ? `Remove ${destination.city} from Trip Board`
                : `Save ${destination.city} to Trip Board`
            }
            aria-pressed={isSaved}
          >
            <Bookmark size={17} fill={isSaved ? "currentColor" : "none"} />
          </button>
        </div>

        {/* Date Window */}
        <div
          className={`${styles.dateBanner} ${
            isFlexibleMode ? styles.dateBannerFlex : ""
          }`}
        >
          <Calendar size={14} />
          <span>
            {isFlexibleMode ? "Best window: " : ""}
            <strong>
              {formatDisplayDate(match.departDate)} –{" "}
              {formatDisplayDate(match.returnDate)}
            </strong>{" "}
            ({match.nights} nights)
          </span>
        </div>

        {/* Traveler Flight Legs */}
        <div className={styles.legsList}>
          {bestPairing.legs.map((leg) => {
            const isLegLive =
              leg.pricingSource === "serpapi_live" ||
              leg.pricingSource === "duffel_live";
            const noDirect = leg.liveStatus === "no_direct_found";
            return (
              <div key={leg.travelerId} className={styles.legRow}>
                <span className={styles.legTraveler}>
                  <Plane size={13} className={styles.legIcon} />
                  <strong>{leg.travelerName}</strong>
                </span>
                {leg.isHomeBaseZeroFlight ? (
                  <span className={styles.legRoute}>
                    Already in <span className="mono">{leg.originCode}</span>
                  </span>
                ) : (
                  <div className={styles.legRight}>
                    <span className={styles.legRoute}>
                      <span className="mono">
                        {leg.originCode} → {leg.destAirportCode}
                      </span>{" "}
                      ·{" "}
                      {isLegLive
                        ? formatDuration(leg.durationMins)
                        : `~${formatDuration(leg.durationMins)}`}{" "}
                      · {isLegLive ? "lands" : "est."}{" "}
                      <span className="mono">{leg.arriveLocal}</span>
                    </span>
                    <span
                      className={
                        isLegLive ? styles.legMiniLive : styles.legMiniEst
                      }
                    >
                      {isLegLive ? "Live" : noDirect ? "No direct" : "Est."}
                    </span>
                  </div>
                )}
                <LastSeenFare
                  leg={leg}
                  departDate={match.departDate}
                  returnDate={match.returnDate}
                  directOnly={directOnly}
                  fares={savedFares}
                  nowMs={savedFaresNowMs}
                  currency={currency}
                  className={styles.legLastSeen}
                />
              </div>
            );
          })}
        </div>

        {/* Sync & Food Status Badges */}
        <div className={styles.statusRow}>
          {bestPairing.sameAirport ? (
            <span className={styles.syncGood}>
              <CheckCircle2 size={14} />
              <span>
                {bestPairing.arrivalGapMinutes === 0
                  ? `Same airport (${bestPairing.arrivalAirports[0]})`
                  : `Land ${formatDuration(bestPairing.arrivalGapMinutes)} apart · ${bestPairing.arrivalAirports[0]}`}
              </span>
            </span>
          ) : (
            <span className={styles.syncWarn}>
              <AlertTriangle size={14} />
              <span>
                Split airports ({bestPairing.arrivalAirports.join(" & ")}) ·{" "}
                {formatDuration(bestPairing.arrivalGapMinutes)} gap
              </span>
            </span>
          )}

          <span className={styles.foodPill}>
            <Utensils size={13} />
            <span>
              {destination.foodDeals.length} food deals
              {formatFoodHighlight(destination.foodDeals, currency)}
            </span>
          </span>
        </div>

        {/* Action Footer */}
        <div className={styles.footer}>
          {liveProviderConfigured && onCheckLive && flyingLegs.length > 0 && (
            <button
              id={`check-live-${destination.slug}`}
              type="button"
              className={`btn-secondary ${styles.checkLiveBtn} ${
                isFullLive ? styles.checkLiveBtnDone : ""
              }`}
              disabled={isCheckingLive}
              onClick={() => onCheckLive(match)}
              title={
                isFullLive
                  ? "Live Google Flights fares loaded (cached 12h)"
                  : `Fetch live Google Flights fares for ${destination.city} (${creditCost} SerpApi ${creditCost === 1 ? "credit" : "credits"})`
              }
            >
              {isCheckingLive ? (
                <>
                  <Loader2 size={13} className={styles.spinIcon} />
                  <span>Live...</span>
                </>
              ) : isFullLive ? (
                <>
                  <Check size={13} />
                  <span>Live</span>
                </>
              ) : (
                <>
                  <Zap size={13} />
                  <span>Live ({creditCost}cr)</span>
                </>
              )}
            </button>
          )}

          <button
            id={`plan-btn-${destination.slug}`}
            type="button"
            className={`btn-primary ${styles.planBtn}`}
            onClick={() => onOpenDetail(match)}
          >
            Plan &amp; Book Trip
          </button>
        </div>
      </div>
    </article>
  );
}
