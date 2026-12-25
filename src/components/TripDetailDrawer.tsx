"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Plane,
  ShieldCheck,
  Star,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { LastSeenFare } from "@/components/LastSeenFare";
import { RouteArcPreview } from "@/components/RouteArcPreview";
import { WeekendPriceMatrix } from "@/components/WeekendPriceMatrix";
import { formatMoney, getCurrencySymbol } from "@/lib/currency";
import {
  buildAirlineDirectUrl,
  buildBookingHotelUrl,
  buildGoogleFlightsUrl,
  buildGoogleHotelsUrl,
  buildGoogleMapsFoodUrl,
  buildSkyscannerUrl,
  buildTheForkUrl,
} from "@/lib/deepLinks";
import type { LiveCalendarTravelerResult } from "@/lib/priceMatrix";
import { formatDisplayDate } from "@/lib/searchEngine";
import { buildWhatsAppSummary } from "@/lib/shareState";
import { calculateCoupleSplit } from "@/lib/splitCalculator";
import type {
  ActualTripCosts,
  Currency,
  DestinationMatch,
  FlightLegOption,
  FlightPairing,
  HotelOption,
  SavedChecklistState,
  SavedFareMap,
  SavedTripPlan,
  SearchQuery,
} from "@/lib/types";
import styles from "./TripDetailDrawer.module.css";

interface TripDetailDrawerProps {
  match: DestinationMatch | null;
  query: SearchQuery;
  referenceIso: string;
  currency: Currency;
  emptyChecklist: SavedChecklistState;
  getSavedTrip: (
    slug: string,
    departDate: string,
    returnDate: string
  ) => SavedTripPlan | undefined;
  initialHotelId?: string;
  initialPairingId?: string;
  liveProviderConfigured: boolean;
  isCheckingLive: boolean;
  onCheckLiveWindow: (
    match: DestinationMatch,
    departDate: string,
    returnDate: string,
    legs: FlightLegOption[]
  ) => Promise<void>;
  getLiveMatrixForCity: (
    slug: string,
    monthIso: string,
    nights: number
  ) => Record<string, LiveCalendarTravelerResult> | undefined;
  isMatrixLoadingForCity: (
    slug: string,
    monthIso: string,
    nights: number
  ) => boolean;
  onLoadLiveMatrix: (
    slug: string,
    monthIso: string,
    nights: number
  ) => Promise<void>;
  onSelectMatrixWindow: (
    slug: string,
    departDate: string,
    returnDate: string
  ) => void;
  onClose: () => void;
  onToggleSave: (
    match: DestinationMatch,
    selectedPairing: FlightPairing,
    selectedHotel: HotelOption,
    checklist: SavedChecklistState
  ) => void;
  onUpdateChecklist: (
    match: DestinationMatch,
    selectedPairing: FlightPairing,
    selectedHotel: HotelOption,
    checklist: SavedChecklistState
  ) => void;
  onCopyShareLink: (slug: string) => Promise<void>;
  savedFares: SavedFareMap;
  savedFaresNowMs: number;
  onMonthShown: (monthIso: string) => void;
}

type DrawerTab = "flights" | "hotel" | "food" | "checklist";

function hhmmToMins(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatDuration(mins: number): string {
  if (mins === 0) return "Local";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

export function TripDetailDrawer(props: TripDetailDrawerProps) {
  if (!props.match) return null;
  const drawerKey = `${props.match.destination.slug}-${props.match.departDate}-${props.match.returnDate}`;
  return (
    <TripDetailDrawerInner
      key={drawerKey}
      {...props}
      match={props.match}
    />
  );
}

function TripDetailDrawerInner({
  match,
  query,
  referenceIso,
  currency,
  emptyChecklist,
  getSavedTrip,
  initialHotelId,
  initialPairingId,
  liveProviderConfigured,
  isCheckingLive,
  onCheckLiveWindow,
  getLiveMatrixForCity,
  isMatrixLoadingForCity,
  onLoadLiveMatrix,
  onSelectMatrixWindow,
  onClose,
  onToggleSave,
  onUpdateChecklist,
  onCopyShareLink,
  savedFares,
  savedFaresNowMs,
  onMonthShown,
}: Omit<TripDetailDrawerProps, "match"> & { match: DestinationMatch }) {
  const [activeTab, setActiveTab] = useState<DrawerTab>("flights");
  const [selectedWindowIdx, setSelectedWindowIdx] = useState(0);
  const [selectedPairingId, setSelectedPairingId] = useState<string>(
    () => initialPairingId || match.bestPairing.id
  );
  const [selectedHotelId, setSelectedHotelId] = useState<string>(
    () => initialHotelId || match.defaultHotel.id
  );
  const [drawerMatrixMonth, setDrawerMatrixMonth] = useState<string>(() =>
    match.departDate.slice(0, 7)
  );
  const [drawerMatrixNights, setDrawerMatrixNights] = useState<number>(() =>
    match.nights >= 2 && match.nights <= 4 ? match.nights : 3
  );
  const [draftChecklists, setDraftChecklists] = useState<
    Record<string, SavedChecklistState>
  >({});
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { destination } = match;
  const activeWindow =
    match.alternativeWindows[selectedWindowIdx] ?? match.alternativeWindows[0];

  const activeDepartDate = activeWindow?.departDate ?? match.departDate;
  const activeReturnDate = activeWindow?.returnDate ?? match.returnDate;
  const activeNights = activeWindow?.nights ?? match.nights;

  const activeWindowKey = `${activeDepartDate}::${activeReturnDate}`;
  const savedForActiveWindow = getSavedTrip(
    destination.slug,
    activeDepartDate,
    activeReturnDate
  );
  const activeIsSaved = Boolean(savedForActiveWindow);
  const checklist =
    savedForActiveWindow?.checklist ??
    draftChecklists[activeWindowKey] ??
    emptyChecklist;

  const availablePairings =
    selectedWindowIdx === 0 && match.alternativePairings.length > 0
      ? match.alternativePairings
      : activeWindow
        ? [activeWindow.bestPairing]
        : [match.bestPairing];

  const activePairing =
    availablePairings.find((p) => p.id === selectedPairingId) ??
    availablePairings[0];

  const activeHotel =
    destination.hotels.find((h) => h.id === selectedHotelId) ??
    match.defaultHotel;

  const hotelTotalGbp = activeHotel.nightlyGbp * activeNights;
  const combinedTotalGbp = activePairing.combinedFlightCostGbp + hotelTotalGbp;
  const perPersonAvgGbp = Math.round(
    combinedTotalGbp / Math.max(1, activePairing.legs.length)
  );

  // Compute timeline positioning across flying legs
  const flyingLegs = activePairing.legs.filter((l) => !l.isHomeBaseZeroFlight);
  const arrivalMinutes = flyingLegs.map((l) => hhmmToMins(l.arriveLocal));
  const minArrival = arrivalMinutes.length ? Math.min(...arrivalMinutes) : 720;
  const maxArrival = arrivalMinutes.length ? Math.max(...arrivalMinutes) : 720;
  const span = Math.max(60, maxArrival - minArrival + 40);

  function handleChecklistPatch(nextChecklist: SavedChecklistState) {
    setDraftChecklists((prev) => ({
      ...prev,
      [activeWindowKey]: nextChecklist,
    }));
    onUpdateChecklist(
      {
        ...match,
        departDate: activeDepartDate,
        returnDate: activeReturnDate,
        nights: activeNights,
      },
      activePairing,
      activeHotel,
      nextChecklist
    );
  }

  async function handleCopyWhatsApp() {
    const shareUrl =
      typeof window !== "undefined" ? window.location.href : undefined;
    const text = buildWhatsAppSummary(
      {
        ...match!,
        departDate: activeDepartDate,
        returnDate: activeReturnDate,
        nights: activeNights,
      },
      activePairing,
      activeHotel,
      currency,
      shareUrl
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2400);
    } catch {
      // Fallback ignored if clipboard restricted
    }
  }

  async function handleCopyLink() {
    await onCopyShareLink(destination.slug);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2400);
  }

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
        aria-label={`${destination.city} trip planning workbench`}
      >
        {/* Top Hero Header */}
        <div className={styles.heroWrap}>
          <Image
            src={destination.image}
            alt={`${destination.city}, ${destination.country}`}
            fill
            sizes="(max-width: 640px) 100vw, 640px"
            className={styles.heroImg}
          />
          <div className={styles.heroScrim} />

          <button
            id="close-detail-drawer-btn"
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close trip workbench"
          >
            <X size={18} />
          </button>

          <div className={styles.heroContent}>
            <div className={styles.heroMeta}>
              <span className={styles.heroDates}>
                <Calendar size={13} />
                {formatDisplayDate(activeDepartDate)} –{" "}
                {formatDisplayDate(activeReturnDate)} · {activeNights} nights
              </span>
              <span className={styles.heroTemp}>
                Avg <span className="mono">{match.monthTempC}°C</span>
              </span>
            </div>
            <h2 className={styles.heroTitle}>
              {destination.city}, {destination.country}
            </h2>
            <p className={styles.heroTagline}>{destination.tagline}</p>
          </div>
        </div>

        {/* Share / Save Action Strip */}
        <div className={styles.actionStrip}>
          <button
            id="copy-whatsapp-btn"
            type="button"
            className="btn-secondary"
            onClick={handleCopyWhatsApp}
          >
            {copiedWhatsApp ? <Check size={15} /> : <MessageSquare size={15} />}
            <span>
              {copiedWhatsApp ? "Copied for WhatsApp!" : "Copy WhatsApp Plan"}
            </span>
          </button>

          <button
            id="copy-share-link-btn"
            type="button"
            className="btn-secondary"
            onClick={handleCopyLink}
          >
            {copiedLink ? <Check size={15} /> : <Link2 size={15} />}
            <span>{copiedLink ? "Link Copied!" : "Copy Link"}</span>
          </button>

          <button
            id="drawer-save-trip-btn"
            type="button"
            className={`${styles.saveActionBtn} ${
              activeIsSaved ? styles.saveActionBtnActive : ""
            }`}
            onClick={() =>
              onToggleSave(
                {
                  ...match,
                  departDate: activeDepartDate,
                  returnDate: activeReturnDate,
                  nights: activeNights,
                },
                activePairing,
                activeHotel,
                checklist
              )
            }
          >
            <Bookmark size={15} fill={activeIsSaved ? "currentColor" : "none"} />
            <span>{activeIsSaved ? "Saved" : "Save Trip"}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className={styles.tabBar} role="tablist">
          <button
            id="tab-flights"
            type="button"
            role="tab"
            aria-selected={activeTab === "flights"}
            className={`${styles.tabBtn} ${
              activeTab === "flights" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setActiveTab("flights")}
          >
            <Plane size={15} />
            <span>Flights &amp; Sync</span>
          </button>
          <button
            id="tab-hotel"
            type="button"
            role="tab"
            aria-selected={activeTab === "hotel"}
            className={`${styles.tabBtn} ${
              activeTab === "hotel" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setActiveTab("hotel")}
          >
            <BedDouble size={15} />
            <span>Hotel</span>
          </button>
          <button
            id="tab-food"
            type="button"
            role="tab"
            aria-selected={activeTab === "food"}
            className={`${styles.tabBtn} ${
              activeTab === "food" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setActiveTab("food")}
          >
            <Utensils size={15} />
            <span>Food Deals ({destination.foodDeals.length})</span>
          </button>
          <button
            id="tab-checklist"
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            className={`${styles.tabBtn} ${
              activeTab === "checklist" ? styles.tabBtnActive : ""
            }`}
            onClick={() => setActiveTab("checklist")}
          >
            <ClipboardCheck size={15} />
            <span>Checklist</span>
          </button>
        </div>

        {/* Scrollable Tab Body */}
        <div className={styles.scrollBody}>
          {activeTab === "flights" && (
            <div className={styles.tabPanel}>
              <RouteArcPreview
                legs={activePairing.legs}
                destination={destination}
              />

              {/* Entry / Passport info */}
              <div className={styles.entryNote}>
                <ShieldCheck size={16} className={styles.entryIcon} />
                <div>
                  <p className={styles.entryText}>{destination.entryNote}</p>
                  {destination.meetingTip && !activePairing.sameAirport && (
                    <p className={styles.meetingTipText}>
                      {destination.meetingTip}
                    </p>
                  )}
                </div>
              </div>

              {/* Flexible Windows Selector */}
              {match.alternativeWindows.length > 1 && (
                <div className={styles.block}>
                  <h3 className={styles.blockTitle}>
                    Best Flexible Date Windows
                  </h3>
                  <div className={styles.windowGrid}>
                    {match.alternativeWindows.map((win, idx) => (
                      <button
                        key={`${win.departDate}-${win.returnDate}`}
                        type="button"
                        className={`${styles.windowCard} ${
                          selectedWindowIdx === idx
                            ? styles.windowCardActive
                            : ""
                        }`}
                        onClick={() => {
                          setSelectedWindowIdx(idx);
                          const savedWin = getSavedTrip(
                            destination.slug,
                            win.departDate,
                            win.returnDate
                          );
                          setSelectedPairingId(
                            savedWin?.selectedPairingId ?? win.bestPairing.id
                          );
                          if (savedWin?.selectedHotelId) {
                            setSelectedHotelId(savedWin.selectedHotelId);
                          }
                        }}
                      >
                        <span className={styles.windowDates}>
                          {formatDisplayDate(win.departDate)} –{" "}
                          {formatDisplayDate(win.returnDate)}
                        </span>
                        <span className={`${styles.windowPrice} mono`}>
                          {formatMoney(win.combinedTotalGbp, currency)} total
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Flight Pairing Selector */}
              {availablePairings.length > 1 && (
                <div className={styles.block}>
                  <h3 className={styles.blockTitle}>Flight Timing Pairings</h3>
                  <div className={styles.pairingOptions}>
                    {availablePairings.map((pairing) => (
                      <button
                        key={pairing.id}
                        type="button"
                        className={`${styles.pairingChip} ${
                          activePairing.id === pairing.id
                            ? styles.pairingChipActive
                            : ""
                        }`}
                        onClick={() => {
                          setSelectedPairingId(pairing.id);
                          if (activeIsSaved) {
                            onUpdateChecklist(
                              {
                                ...match,
                                departDate: activeDepartDate,
                                returnDate: activeReturnDate,
                                nights: activeNights,
                              },
                              pairing,
                              activeHotel,
                              checklist
                            );
                          }
                        }}
                      >
                        <span className={styles.pairingLabel}>
                          {pairing.label}
                        </span>
                        <span className={`${styles.pairingMeta} mono`}>
                          {formatMoney(pairing.combinedFlightCostGbp, currency)}{" "}
                          ·{" "}
                          {pairing.sameAirport
                            ? `${pairing.arrivalGapMinutes}m gap`
                            : `Split (${pairing.arrivalAirports.join("/")})`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Arrival Sync Timeline */}
              <div className={styles.block}>
                <div className={styles.syncHeader}>
                  <h3 className={styles.blockTitle}>Arrival Synchronization</h3>
                  {activePairing.sameAirport ? (
                    <span className={styles.syncBadgeGood}>
                      <CheckCircle2 size={14} />
                      {activePairing.arrivalGapMinutes === 0
                        ? `Arrive together at ${activePairing.arrivalAirports[0]}`
                        : `Land ${activePairing.arrivalGapMinutes} min apart at ${activePairing.arrivalAirports[0]}`}
                    </span>
                  ) : (
                    <span className={styles.syncBadgeWarn}>
                      <AlertTriangle size={14} />
                      Split airports ({activePairing.arrivalAirports.join(" & ")})
                    </span>
                  )}
                </div>

                {flyingLegs.length >= 2 && (
                  <div className={styles.timelineCard}>
                    {flyingLegs.map((leg, i) => {
                      const arrM = hhmmToMins(leg.arriveLocal);
                      const leftPct = Math.min(
                        84,
                        Math.max(4, ((arrM - minArrival) / span) * 78 + 4)
                      );
                      return (
                        <div key={leg.travelerId} className={styles.timelineRow}>
                          <div className={styles.timelineName}>
                            <strong>{leg.travelerName}</strong>
                            <span className="mono">
                              {leg.originCode} → {leg.destAirportCode}
                            </span>
                          </div>
                          <div className={styles.timelineTrack}>
                            <div
                              className={styles.timelineBar}
                              style={{
                                width: `${leftPct}%`,
                                backgroundColor:
                                  `var(--arc-${"abcd"[i % 4]})`,
                              }}
                            />
                            <span
                              className={`${styles.timelineDot} mono`}
                              style={{
                                left: `${leftPct}%`,
                                borderColor: `var(--arc-${"abcd"[i % 4]})`,
                              }}
                            >
                              {leg.arriveLocal}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Per-Traveler Booking Cards */}
              {(() => {
                const liveFlyingCount = flyingLegs.filter(
                  (l) =>
                    l.pricingSource === "serpapi_live" ||
                    l.pricingSource === "duffel_live"
                ).length;
                const noDirectCount = flyingLegs.filter(
                  (l) => l.liveStatus === "no_direct_found"
                ).length;
                const allFlyingLive =
                  flyingLegs.length > 0 && liveFlyingCount === flyingLegs.length;
                const drawerCal = getLiveMatrixForCity(
                  destination.slug,
                  drawerMatrixMonth,
                  drawerMatrixNights
                );
                const drawerCalLoading = isMatrixLoadingForCity(
                  destination.slug,
                  drawerMatrixMonth,
                  drawerMatrixNights
                );
                const liveMatrixProp: Record<
                  string,
                  Record<string, LiveCalendarTravelerResult>
                > = drawerCal ? { [destination.slug]: drawerCal } : {};

                return (
                  <>
                    <div className={styles.block}>
                      <div className={styles.legBlockHeader}>
                        <h3 className={styles.blockTitle}>
                          Verify Live Fares &amp; Book Each Leg
                        </h3>
                        {liveProviderConfigured && flyingLegs.length > 0 && (
                          <button
                            id="drawer-check-live-btn"
                            type="button"
                            className={`btn-secondary ${styles.drawerLiveBtn}`}
                            disabled={isCheckingLive}
                            onClick={() =>
                              onCheckLiveWindow(
                                match,
                                activeDepartDate,
                                activeReturnDate,
                                activePairing.legs
                              )
                            }
                          >
                            {isCheckingLive ? (
                              <>
                                <Loader2 size={13} className={styles.spinIcon} />
                                <span>Checking Google Flights...</span>
                              </>
                            ) : allFlyingLive ? (
                              <>
                                <Check size={13} />
                                <span>Live Fares Loaded</span>
                              </>
                            ) : (
                              <>
                                <Zap size={13} />
                                <span>
                                  Check Live Fares ({flyingLegs.length}{" "}
                                  {flyingLegs.length === 1 ? "credit" : "credits"})
                                </span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {allFlyingLive ? (
                        <div className={styles.liveBanner}>
                          <CheckCircle2 size={15} />
                          <span>
                            <strong>Live Google Flights fares:</strong> Prices
                            and flight times reflect cached real-time Google
                            Flights data (incl. any baggage selected). Airline
                            extras like seat selection or card fees apply at
                            checkout.
                          </span>
                        </div>
                      ) : liveFlyingCount > 0 || noDirectCount > 0 ? (
                        <div className={styles.estimateBanner}>
                          <AlertTriangle size={15} />
                          <span>
                            <strong>Mixed live &amp; estimated fares:</strong>{" "}
                            One leg returned a live fare or had no live direct
                            result on Google Flights — check the per-leg badges
                            below before booking.
                          </span>
                        </div>
                      ) : (
                        <div className={styles.estimateBanner}>
                          <AlertTriangle size={15} />
                          <span>
                            <strong>Seasonal estimate:</strong> Fares and
                            typical times are modelled from 2026/27
                            route schedules and vary daily. Tap{" "}
                            {liveProviderConfigured
                              ? "Check Live Fares above or a"
                              : "a"}{" "}
                            booking link below to verify live seats.
                          </span>
                        </div>
                      )}

                      <div className={styles.legCards}>
                        {activePairing.legs.map((leg: FlightLegOption) => {
                          const isLegLive =
                            leg.pricingSource === "serpapi_live" ||
                            leg.pricingSource === "duffel_live";
                          const noDirect =
                            leg.liveStatus === "no_direct_found";

                          return (
                            <div
                              key={leg.travelerId}
                              className={styles.legDetailCard}
                            >
                              <div className={styles.legDetailTop}>
                                <div>
                                  <div className={styles.legWho}>
                                    <strong>{leg.travelerName}</strong>
                                    <span className={styles.airlineBadge}>
                                      {leg.airline}
                                      {leg.flightCode ? (
                                        <>
                                          {" "}
                                          ·{" "}
                                          <span className="mono">
                                            {leg.flightCode}
                                          </span>
                                        </>
                                      ) : !leg.isHomeBaseZeroFlight ? (
                                        isLegLive
                                          ? " · Google Flights"
                                          : " · Est. schedule"
                                      ) : null}
                                    </span>
                                  </div>
                                  <div className={styles.legSchedule}>
                                    {leg.isHomeBaseZeroFlight ? (
                                      <span>
                                        Already based in{" "}
                                        <strong className="mono">
                                          {leg.originCode}
                                        </strong>{" "}
                                        — no flight needed
                                      </span>
                                    ) : (
                                      <span>
                                        <strong className="mono">
                                          {leg.originCode}
                                        </strong>{" "}
                                        {isLegLive
                                          ? leg.departLocal
                                          : `~${leg.departLocal}`}{" "}
                                        →{" "}
                                        <strong className="mono">
                                          {leg.destAirportCode}
                                        </strong>{" "}
                                        {isLegLive
                                          ? leg.arriveLocal
                                          : `~${leg.arriveLocal}`}{" "}
                                        (
                                        {isLegLive
                                          ? formatDuration(leg.durationMins)
                                          : `~${formatDuration(leg.durationMins)}`}
                                        )
                                      </span>
                                    )}
                                  </div>

                                  {isLegLive && leg.priceLevel && (
                                    <div className={styles.dealInsightRow}>
                                      <span
                                        className={
                                          leg.priceLevel === "low"
                                            ? styles.dealInsightLow
                                            : leg.priceLevel === "high"
                                              ? styles.dealInsightHigh
                                              : styles.dealInsightTypical
                                        }
                                      >
                                        {leg.priceLevel === "low"
                                          ? "Low price on Google Flights"
                                          : leg.priceLevel === "high"
                                            ? "Higher than typical on Google Flights"
                                            : "Typical price on Google Flights"}
                                        {leg.typicalPriceRangeGbp
                                          ? ` (typical ${formatMoney(leg.typicalPriceRangeGbp[0], currency)}–${formatMoney(leg.typicalPriceRangeGbp[1], currency)})`
                                          : ""}
                                      </span>
                                    </div>
                                  )}

                                  <LastSeenFare
                                    leg={leg}
                                    departDate={activeDepartDate}
                                    returnDate={activeReturnDate}
                                    directOnly={query.directOnly}
                                    fares={savedFares}
                                    nowMs={savedFaresNowMs}
                                    currency={currency}
                                    className={styles.lastSeen}
                                  />

                                  {noDirect && (
                                    <p className={styles.noDirectHint}>
                                      Google Flights found no live direct
                                      return flights on these dates — try Nearby
                                      Airports, pick another weekend below, or
                                      uncheck Direct flights only.
                                    </p>
                                  )}
                                </div>

                                <div className={styles.legPriceCol}>
                                  <div className={styles.legPriceRow}>
                                    {!leg.isHomeBaseZeroFlight && (
                                      <span
                                        className={
                                          isLegLive
                                            ? styles.liveTag
                                            : styles.estTag
                                        }
                                      >
                                        {isLegLive
                                          ? "Live"
                                          : noDirect
                                            ? "No live direct"
                                            : "Est."}
                                      </span>
                                    )}
                                    <span className={`${styles.legPrice} mono`}>
                                      {formatMoney(
                                        leg.totalFlightGbp,
                                        currency
                                      )}
                                    </span>
                                  </div>
                                  {leg.baggageFeeGbp > 0 && (
                                    <span className={styles.bagNote}>
                                      incl.{" "}
                                      {formatMoney(leg.baggageFeeGbp, currency)}{" "}
                                      bag
                                    </span>
                                  )}
                                </div>
                              </div>

                              {!leg.isHomeBaseZeroFlight &&
                                (() => {
                                  const directLink = buildAirlineDirectUrl(
                                    leg.airline,
                                    leg.originCode,
                                    leg.destAirportCode,
                                    activeDepartDate,
                                    activeReturnDate,
                                    {
                                      isDirect: leg.isDirect,
                                      isEstimatedHubFallback:
                                        leg.isEstimatedHubFallback,
                                    }
                                  );
                                  return (
                                    <div className={styles.legLinksRow}>
                                      {directLink && (
                                        <a
                                          href={directLink.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="btn-primary"
                                        >
                                          <span>{directLink.label}</span>
                                          <ExternalLink size={13} />
                                        </a>
                                      )}
                                      <a
                                        href={buildGoogleFlightsUrl(
                                          leg.originCode,
                                          leg.destAirportCode,
                                          activeDepartDate,
                                          activeReturnDate,
                                          currency,
                                          leg.isDirect
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={
                                          directLink
                                            ? "btn-secondary"
                                            : "btn-primary"
                                        }
                                      >
                                        <span>Google Flights</span>
                                        <ExternalLink size={13} />
                                      </a>
                                      <a
                                        href={buildSkyscannerUrl(
                                          leg.originCode,
                                          leg.destAirportCode,
                                          activeDepartDate,
                                          activeReturnDate,
                                          leg.isDirect,
                                          currency
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn-secondary"
                                      >
                                        <span>Skyscanner</span>
                                        <ExternalLink size={13} />
                                      </a>
                                    </div>
                                  );
                                })()}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className={styles.block}>
                      <WeekendPriceMatrix
                        mode="single"
                        singleDestination={destination}
                        query={query}
                        referenceIso={referenceIso}
                        monthIso={drawerMatrixMonth}
                        nights={drawerMatrixNights}
                        currency={currency}
                        onMonthChange={setDrawerMatrixMonth}
                        onNightsChange={setDrawerMatrixNights}
                        onSelectWindow={(slug, dep, ret) =>
                          onSelectMatrixWindow(slug, dep, ret)
                        }
                        liveProviderConfigured={liveProviderConfigured}
                        liveCalendarsByCity={liveMatrixProp}
                        loadingCitySlugs={
                          drawerCalLoading ? { [destination.slug]: true } : {}
                        }
                        onLoadLiveCityCalendar={onLoadLiveMatrix}
                        savedFares={savedFares}
                        savedFaresNowMs={savedFaresNowMs}
                        onMonthShown={onMonthShown}
                      />
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {activeTab === "hotel" && (
            <div className={styles.tabPanel}>
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>
                  Choose Your Shared Stay ({activeNights}{" "}
                  {activeNights === 1 ? "night" : "nights"})
                </h3>
                <p className={styles.blockSub}>
                  Selecting a stay tier recalculates your combined total below.
                  Compare live rooms on Booking.com or Google Hotels.
                </p>

                <div className={styles.hotelList}>
                  {destination.hotels.map((hotel) => {
                    const isPicked = hotel.id === activeHotel.id;
                    const stayCost = hotel.nightlyGbp * activeNights;
                    return (
                      <button
                        key={hotel.id}
                        type="button"
                        className={`${styles.hotelCard} ${
                          isPicked ? styles.hotelCardActive : ""
                        }`}
                        onClick={() => {
                          setSelectedHotelId(hotel.id);
                          if (activeIsSaved) {
                            onUpdateChecklist(
                              {
                                ...match,
                                departDate: activeDepartDate,
                                returnDate: activeReturnDate,
                                nights: activeNights,
                              },
                              activePairing,
                              hotel,
                              checklist
                            );
                          }
                        }}
                      >
                        <div className={styles.hotelTop}>
                          <div>
                            <span className={styles.hotelTier}>
                              {hotel.tierLabel}
                            </span>
                            <h4 className={styles.hotelName}>{hotel.name}</h4>
                            <p className={styles.hotelArea}>
                              <MapPin size={12} /> {hotel.neighborhood} ·{" "}
                              {hotel.distanceFromCenter}
                            </p>
                          </div>

                          <div className={styles.hotelPriceBlock}>
                            <span className={`${styles.hotelTotal} mono`}>
                              {formatMoney(stayCost, currency)}
                            </span>
                            <span className={`${styles.hotelNightly} mono`}>
                              {formatMoney(hotel.nightlyGbp, currency)}/night
                            </span>
                          </div>
                        </div>

                        <div className={styles.hotelMetaRow}>
                          <span className={styles.hotelRating}>
                            <Star size={12} fill="currentColor" />{" "}
                            <span className="mono">{hotel.rating.toFixed(1)}</span>{" "}
                            ({hotel.reviewCount.toLocaleString("en-GB")})
                          </span>
                          <div className={styles.hotelTags}>
                            {hotel.highlights.map((tag) => (
                              <span key={tag} className={styles.hotelTag}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.hotelActions}>
                <a
                  href={buildBookingHotelUrl(
                    destination.city,
                    destination.country,
                    activeDepartDate,
                    activeReturnDate,
                    activePairing.legs.length
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  <span>Search Hotels on Booking.com</span>
                  <ExternalLink size={14} />
                </a>
                <a
                  href={buildGoogleHotelsUrl(
                    destination.city,
                    activeDepartDate,
                    activeReturnDate,
                    activePairing.legs.length
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <span>Google Hotels</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
          )}

          {activeTab === "food" && (
            <div className={styles.tabPanel}>
              <div className={styles.foodTopBanner}>
                <div>
                  <h3 className={styles.blockTitle}>
                    Food Deals &amp; Budget Dining near {activeHotel.neighborhood}
                  </h3>
                  <p className={styles.blockSub}>
                    Curated restaurant discounts (TheFork, NeoTaste, First Table)
                    and local value staples so your trip stays affordable once you land.
                  </p>
                </div>
                <a
                  href={buildTheForkUrl(destination.city)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <span>Browse TheFork ({destination.city})</span>
                  <ExternalLink size={14} />
                </a>
              </div>

              <div className={styles.foodList}>
                {destination.foodDeals.map((deal) => (
                  <div key={deal.id} className={styles.foodCard}>
                    <div className={styles.foodHeader}>
                      <span className={styles.providerBadge}>
                        {deal.provider}
                      </span>
                      <span className={styles.discountBadge}>
                        {deal.discountBadge}
                      </span>
                    </div>

                    <h4 className={styles.foodTitle}>{deal.title}</h4>
                    <p className={styles.foodVenue}>
                      <strong>{deal.venueName}</strong> · {deal.neighborhood}
                    </p>
                    <p className={styles.foodDesc}>{deal.description}</p>

                    <div className={styles.foodFooter}>
                      <div className={styles.foodStats}>
                        <span>Best window: {deal.dealWindow}</span>
                        <span className="mono">
                          Est. {formatMoney(deal.typicalSpendForTwoGbp, currency)} for 2
                        </span>
                      </div>
                      <a
                        href={buildGoogleMapsFoodUrl(
                          deal.mapQuery,
                          destination.city
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost"
                      >
                        <MapPin size={14} />
                        <span>Open in Maps</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "checklist" && (
            <div className={styles.tabPanel}>
              <div className={styles.block}>
                <h3 className={styles.blockTitle}>
                  Single-Planner Booking Checklist
                </h3>
                <p className={styles.blockSub}>
                  Keep track of who has booked which leg, flight references, and
                  stay confirmations. Saved automatically in your browser.
                </p>

                <div className={styles.checklistItems}>
                  {activePairing.legs.map((leg) => {
                    const current = checklist.flightBookedByTraveler[
                      leg.travelerId
                    ] ?? { booked: false, reference: "" };

                    return (
                      <div key={leg.travelerId} className={styles.checkCard}>
                        <label className={styles.checkRow}>
                          <input
                            type="checkbox"
                            checked={current.booked}
                            onChange={(e) =>
                              handleChecklistPatch({
                                ...checklist,
                                flightBookedByTraveler: {
                                  ...checklist.flightBookedByTraveler,
                                  [leg.travelerId]: {
                                    ...current,
                                    booked: e.target.checked,
                                  },
                                },
                              })
                            }
                          />
                          <span>
                            <strong>{leg.travelerName}</strong>{" "}
                            {leg.isHomeBaseZeroFlight
                              ? `(${leg.originCode} home base confirmed)`
                              : `flight booked (${leg.originCode} → ${leg.destAirportCode})`}
                          </span>
                        </label>
                        {!leg.isHomeBaseZeroFlight && (
                          <input
                            type="text"
                            value={current.reference}
                            onChange={(e) =>
                              handleChecklistPatch({
                                ...checklist,
                                flightBookedByTraveler: {
                                  ...checklist.flightBookedByTraveler,
                                  [leg.travelerId]: {
                                    ...current,
                                    reference: e.target.value,
                                  },
                                },
                              })
                            }
                            placeholder="PNR / flight note (e.g. FR1664 · X8K2)"
                            className={styles.checkInput}
                          />
                        )}
                      </div>
                    );
                  })}

                  <div className={styles.checkCard}>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={checklist.hotelBooked}
                        onChange={(e) =>
                          handleChecklistPatch({
                            ...checklist,
                            hotelBooked: e.target.checked,
                          })
                        }
                      />
                      <span>
                        <strong>Shared hotel booked</strong> ({activeHotel.name})
                      </span>
                    </label>
                    <input
                      type="text"
                      value={checklist.hotelNote}
                      onChange={(e) =>
                        handleChecklistPatch({
                          ...checklist,
                          hotelNote: e.target.value,
                        })
                      }
                      placeholder="Confirmation number or check-in note"
                      className={styles.checkInput}
                    />
                  </div>

                  <div className={styles.checkCard}>
                    <label className={styles.checkRow}>
                      <input
                        type="checkbox"
                        checked={checklist.foodDealBooked}
                        onChange={(e) =>
                          handleChecklistPatch({
                            ...checklist,
                            foodDealBooked: e.target.checked,
                          })
                        }
                      />
                      <span>
                        <strong>First-night food deal / table reserved</strong>
                      </span>
                    </label>
                  </div>

                  <div className={styles.notesWrap}>
                    <label htmlFor="trip-notes-area" className={styles.blockTitle}>
                      Shared Trip Notes
                    </label>
                    <textarea
                      id="trip-notes-area"
                      rows={4}
                      value={checklist.notes}
                      onChange={(e) =>
                        handleChecklistPatch({
                          ...checklist,
                          notes: e.target.value,
                        })
                      }
                      placeholder="Airport train times, luggage reminder, places to see together..."
                      className={styles.notesArea}
                    />
                  </div>

                  {/* Actual Prices & 50/50 Split Calculator */}
                  {(() => {
                    const symbol = getCurrencySymbol(currency);
                    const actualCosts: ActualTripCosts = checklist.actualCosts ?? {
                      flightByTraveler: {},
                      hotel: "",
                      hotelPaidByTravelerId:
                        activePairing.legs[0]?.travelerId ?? "t-1",
                    };
                    const splitSummary = calculateCoupleSplit(
                      activePairing.legs.map((l) => ({
                        id: l.travelerId,
                        name: l.travelerName,
                      })),
                      actualCosts
                    );

                    function patchCosts(nextCosts: ActualTripCosts) {
                      handleChecklistPatch({
                        ...checklist,
                        actualCosts: nextCosts,
                      });
                    }

                    return (
                      <div className={styles.splitCard}>
                        <div>
                          <h4 className={styles.blockTitle}>
                            Actual Prices &amp; 50/50 Split
                          </h4>
                          <p className={styles.blockSub}>
                            Enter the real amounts paid to calculate who owes
                            whom so both pay equally.
                          </p>
                        </div>

                        <div className={styles.splitGrid}>
                          {activePairing.legs
                            .filter((l) => !l.isHomeBaseZeroFlight)
                            .map((leg) => (
                              <div
                                key={leg.travelerId}
                                className={styles.splitField}
                              >
                                <label
                                  htmlFor={`actual-flight-${leg.travelerId}`}
                                  className={styles.splitLabel}
                                >
                                  {leg.travelerName} flight ({leg.originCode})
                                </label>
                                <div className={styles.splitInputWrap}>
                                  <span className={styles.splitPrefix}>
                                    {symbol}
                                  </span>
                                  <input
                                    id={`actual-flight-${leg.travelerId}`}
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={
                                      actualCosts.flightByTraveler[
                                        leg.travelerId
                                      ] ?? ""
                                    }
                                    onChange={(e) =>
                                      patchCosts({
                                        ...actualCosts,
                                        flightByTraveler: {
                                          ...actualCosts.flightByTraveler,
                                          [leg.travelerId]: e.target.value,
                                        },
                                      })
                                    }
                                    placeholder={String(leg.totalFlightGbp)}
                                    className={styles.splitInput}
                                  />
                                </div>
                              </div>
                            ))}

                          <div className={styles.splitField}>
                            <label
                              htmlFor="actual-hotel-cost"
                              className={styles.splitLabel}
                            >
                              Shared hotel total
                            </label>
                            <div className={styles.splitInputWrap}>
                              <span className={styles.splitPrefix}>
                                {symbol}
                              </span>
                              <input
                                id="actual-hotel-cost"
                                type="number"
                                min={0}
                                step={1}
                                value={actualCosts.hotel}
                                onChange={(e) =>
                                  patchCosts({
                                    ...actualCosts,
                                    hotel: e.target.value,
                                  })
                                }
                                placeholder={String(hotelTotalGbp)}
                                className={styles.splitInput}
                              />
                            </div>
                          </div>

                          <div className={styles.splitField}>
                            <label
                              htmlFor="actual-hotel-payer"
                              className={styles.splitLabel}
                            >
                              Hotel paid by
                            </label>
                            <select
                              id="actual-hotel-payer"
                              value={actualCosts.hotelPaidByTravelerId}
                              onChange={(e) =>
                                patchCosts({
                                  ...actualCosts,
                                  hotelPaidByTravelerId: e.target.value,
                                })
                              }
                              className={styles.splitSelect}
                            >
                              {activePairing.legs.map((leg) => (
                                <option
                                  key={leg.travelerId}
                                  value={leg.travelerId}
                                >
                                  {leg.travelerName}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {splitSummary.totalSpent > 0 && (
                          <div
                            id="split-summary-box"
                            className={styles.splitResult}
                          >
                            <div className={styles.splitStatsRow}>
                              <span>
                                Combined real spend:{" "}
                                <strong className="mono">
                                  {symbol}
                                  {splitSummary.totalSpent.toLocaleString(
                                    "en-GB"
                                  )}
                                </strong>
                              </span>
                              <span>
                                50/50 share:{" "}
                                <strong className="mono">
                                  {symbol}
                                  {splitSummary.equalShare.toLocaleString(
                                    "en-GB"
                                  )}
                                </strong>{" "}
                                each
                              </span>
                            </div>
                            {splitSummary.transfers.length === 0 ? (
                              <span className={styles.splitTransfer}>
                                All square — both paid the same!
                              </span>
                            ) : (
                              splitSummary.transfers.map((tr, idx) => (
                                <span
                                  key={`${tr.fromName}-${tr.toName}-${idx}`}
                                  className={styles.splitTransfer}
                                >
                                  {tr.fromName} sends {tr.toName} {symbol}
                                  {tr.amount.toLocaleString("en-GB")} to split
                                  50/50
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Cost Summary Footer */}
        <footer className={styles.stickyFooter}>
          <div className={styles.footerSummary}>
            <div className={styles.footerTotalRow}>
              <span className={`${styles.footerPrice} mono`}>
                {formatMoney(combinedTotalGbp, currency)}
              </span>
              <span className={styles.footerLabel}>
                {flyingLegs.length > 0 &&
                flyingLegs.every(
                  (l) =>
                    l.pricingSource === "serpapi_live" ||
                    l.pricingSource === "duffel_live"
                )
                  ? "live total"
                  : flyingLegs.some(
                        (l) =>
                          l.pricingSource === "serpapi_live" ||
                          l.pricingSource === "duffel_live"
                      )
                    ? "mixed live total"
                    : "est. total"}{" "}
                (~{formatMoney(perPersonAvgGbp, currency)} each)
              </span>
            </div>
            <p className={styles.footerBreakdown}>
              Flights {formatMoney(activePairing.combinedFlightCostGbp, currency)}{" "}
              + {activeNights}n {activeHotel.tierLabel}{" "}
              {formatMoney(hotelTotalGbp, currency)}
            </p>
          </div>

          <button
            type="button"
            className={`btn-primary ${styles.footerSaveBtn}`}
            onClick={() =>
              onToggleSave(
                {
                  ...match,
                  departDate: activeDepartDate,
                  returnDate: activeReturnDate,
                  nights: activeNights,
                },
                activePairing,
                activeHotel,
                checklist
              )
            }
          >
            <Bookmark size={15} fill={activeIsSaved ? "currentColor" : "none"} />
            <span>{activeIsSaved ? "Saved in Board" : "Save to Board"}</span>
          </button>
        </footer>
      </aside>
    </div>
  );
}
