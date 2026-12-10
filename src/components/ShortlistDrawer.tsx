"use client";

import { useEffect } from "react";
import {
  ArrowRight,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Trash2,
  X,
} from "lucide-react";
import { formatMoney } from "@/lib/currency";
import { formatDisplayDate } from "@/lib/searchEngine";
import type { Currency, SavedTripPlan } from "@/lib/types";
import styles from "./ShortlistDrawer.module.css";

interface ShortlistDrawerProps {
  open: boolean;
  savedTrips: SavedTripPlan[];
  currency: Currency;
  onClose: () => void;
  onOpenSavedTrip: (saved: SavedTripPlan) => void;
  onRemoveSavedTrip: (id: string) => void;
}

function getChecklistProgress(trip: SavedTripPlan): {
  done: number;
  total: number;
} {
  const flightCount = trip.travelersSnapshot.length;
  const flightsDone = trip.travelersSnapshot.filter(
    (t) => trip.checklist.flightBookedByTraveler[t.id]?.booked
  ).length;
  const hotelDone = trip.checklist.hotelBooked ? 1 : 0;
  const foodDone = trip.checklist.foodDealBooked ? 1 : 0;
  return {
    done: flightsDone + hotelDone + foodDone,
    total: flightCount + 2,
  };
}

export function ShortlistDrawer({
  open,
  savedTrips,
  currency,
  onClose,
  onOpenSavedTrip,
  onRemoveSavedTrip,
}: ShortlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-label="Saved Trip Board"
      >
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <BookmarkCheck size={20} className={styles.headerIcon} />
            <div>
              <h2>Saved Trip Board</h2>
              <p>Compare your shortlisted meetups &amp; booking status</p>
            </div>
          </div>
          <button
            id="close-board-drawer-btn"
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close Trip Board"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>
          {savedTrips.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No trips shortlisted yet</p>
              <p className={styles.emptyCopy}>
                Tap the bookmark icon on any destination card (or inside its
                workbench) to compare options side-by-side and track your
                booking checklist.
              </p>
            </div>
          ) : (
            <div className={styles.list}>
              {savedTrips.length >= 2 && (() => {
                const cheapest = [...savedTrips].sort(
                  (a, b) => a.combinedTotalGbp - b.combinedTotalGbp
                )[0];
                const bestSync = [...savedTrips].sort(
                  (a, b) =>
                    (a.sameAirport === b.sameAirport
                      ? 0
                      : a.sameAirport
                        ? -1
                        : 1) || a.arrivalGapMinutes - b.arrivalGapMinutes
                )[0];
                return (
                  <div className={styles.compareBanner}>
                    <div className={styles.compareItem}>
                      <span className={styles.compareLabel}>Cheapest saved</span>
                      <strong>
                        {cheapest.city}{" "}
                        <span className="mono">
                          ({formatMoney(cheapest.combinedTotalGbp, currency)})
                        </span>
                      </strong>
                    </div>
                    <div className={styles.compareItem}>
                      <span className={styles.compareLabel}>
                        Tightest arrival sync
                      </span>
                      <strong>
                        {bestSync.city}{" "}
                        <span className="mono">
                          (
                          {bestSync.sameAirport
                            ? `${bestSync.arrivalGapMinutes}m gap`
                            : "Split airports"}
                          )
                        </span>
                      </strong>
                    </div>
                  </div>
                );
              })()}
              {savedTrips.map((trip) => {
                const progress = getChecklistProgress(trip);
                const perPerson = Math.round(
                  trip.combinedTotalGbp /
                    Math.max(1, trip.travelersSnapshot.length)
                );
                return (
                  <div key={trip.id} className={styles.card}>
                    <div className={styles.cardTop}>
                      <div>
                        <h3 className={styles.city}>
                          {trip.city}, {trip.country}
                        </h3>
                        <p className={styles.dates}>
                          <Calendar size={13} />
                          {formatDisplayDate(trip.departDate)} –{" "}
                          {formatDisplayDate(trip.returnDate)} ({trip.nights}n)
                        </p>
                      </div>
                      <div className={styles.priceCol}>
                        <span className={`${styles.price} mono`}>
                          {formatMoney(trip.combinedTotalGbp, currency)}
                        </span>
                        <span className={styles.perPerson}>
                          ~{formatMoney(perPerson, currency)} each
                        </span>
                      </div>
                    </div>

                    <div className={styles.metaStrip}>
                      <span className={styles.origins}>
                        {trip.travelersSnapshot
                          .map((t) => `${t.name} (${t.airportCode})`)
                          .join(" + ")}
                      </span>
                      <span className={styles.syncText}>
                        {trip.sameAirport
                          ? `${trip.arrivalGapMinutes}m gap`
                          : "Split airports"}
                      </span>
                    </div>

                    <div className={styles.progressRow}>
                      <span className={styles.progressLabel}>
                        <CheckCircle2 size={13} />
                        Checklist: {progress.done}/{progress.total} ready
                      </span>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{
                            width: `${Math.round(
                              (progress.done / progress.total) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => onOpenSavedTrip(trip)}
                      >
                        <span>Open Workbench</span>
                        <ArrowRight size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => onRemoveSavedTrip(trip.id)}
                        aria-label={`Remove ${trip.city} from Trip Board`}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
