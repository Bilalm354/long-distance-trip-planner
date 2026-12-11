"use client";

import Image from "next/image";
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  CheckCircle2,
  Plane,
  Sun,
  Utensils,
} from "lucide-react";
import { formatMoney } from "@/lib/currency";
import { formatDisplayDate } from "@/lib/searchEngine";
import type { Currency, DestinationMatch } from "@/lib/types";
import styles from "./DestinationCard.module.css";

interface DestinationCardProps {
  match: DestinationMatch;
  currency: Currency;
  isSaved: boolean;
  isFlexibleMode: boolean;
  onOpenDetail: (match: DestinationMatch) => void;
  onToggleSave: (match: DestinationMatch) => void;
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
  onOpenDetail,
  onToggleSave,
}: DestinationCardProps) {
  const { destination, bestPairing, defaultHotel } = match;
  const hotelTotal = defaultHotel.nightlyGbp * match.nights;
  const isEstimate = match.dataSource === "estimates";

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
              <span className={styles.totalSuffix}>
                {isEstimate ? "combined est." : "live combined"}
              </span>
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
          {bestPairing.legs.map((leg) => (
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
                <span className={styles.legRoute}>
                  <span className="mono">
                    {leg.originCode} → {leg.destAirportCode}
                  </span>{" "}
                  · {isEstimate ? `~${formatDuration(leg.durationMins)}` : formatDuration(leg.durationMins)}{" "}
                  · {isEstimate ? "est." : "lands"}{" "}
                  <span className="mono">{leg.arriveLocal}</span>
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Sync & Food Status Badges */}
        <div className={styles.statusRow}>
          {bestPairing.sameAirport ? (
            <span className={styles.syncGood}>
              <CheckCircle2 size={14} />
              <span>
                {bestPairing.arrivalGapMinutes === 0
                  ? `Same airport (${bestPairing.arrivalAirports[0]})`
                  : `Land ${bestPairing.arrivalGapMinutes}m apart · ${bestPairing.arrivalAirports[0]}`}
              </span>
            </span>
          ) : (
            <span className={styles.syncWarn}>
              <AlertTriangle size={14} />
              <span>
                Split airports ({bestPairing.arrivalAirports.join(" & ")}) ·{" "}
                {bestPairing.arrivalGapMinutes}m gap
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
