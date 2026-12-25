"use client";

import { ArrowRight, Plane } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { EUROPE_BORDERS, EUROPE_LAND } from "@/data/europeMap";
import { formatMoney } from "@/lib/currency";
import {
  buildMeetingMapLayout,
  VIEW_H,
  VIEW_W,
  type Point,
} from "@/lib/meetingMap";
import { formatSeenAgo, getSavedTripTotal } from "@/lib/savedFares";
import { formatDisplayDate } from "@/lib/searchEngine";
import type { Currency, DestinationMatch, SavedFareMap } from "@/lib/types";
import styles from "./MeetingMapHero.module.css";

interface MeetingMapHeroProps {
  matches: DestinationMatch[];
  currency: Currency;
  onOpenDetail: (match: DestinationMatch) => void;
  travelerCount: number;
  isDemo: boolean;
  onToggleDemo: () => void;
  directOnly: boolean;
  savedFares: SavedFareMap;
  savedFaresNowMs: number;
  /** The city everyone voted for: the map flies there. */
  agreedSlug: string | null;
}

const HOMES: Record<number, string> = { 2: "Two", 3: "Three", 4: "Four" };

const MAX_CITIES = 5;

function placeLabel(point: Point): CSSProperties {
  return {
    left: `${(point.x / VIEW_W) * 100}%`,
    top: `${(point.y / VIEW_H) * 100}%`,
  };
}

function describeArrival(match: DestinationMatch): string {
  const { arrivalGapMinutes, sameAirport, legs } = match.bestPairing;
  if (legs.some((l) => l.isHomeBaseZeroFlight)) return "One of you is already home";
  if (!sameAirport) return "You land at different airports";
  if (arrivalGapMinutes === 0) return "You land together";
  if (arrivalGapMinutes < 90) return `You land ${arrivalGapMinutes} min apart`;
  return `You land about ${Math.round(arrivalGapMinutes / 60)}h apart`;
}

export function MeetingMapHero({
  matches,
  currency,
  onOpenDetail,
  travelerCount,
  isDemo,
  onToggleDemo,
  directOnly,
  savedFares,
  savedFaresNowMs,
  agreedSlug,
}: MeetingMapHeroProps) {
  const [picked, setPicked] = useState<{
    slug: string;
    agreedSlug: string | null;
  } | null>(null);
  // A new agreement takes over from whatever was picked before it.
  const shownSlug =
    picked && picked.agreedSlug === agreedSlug ? picked.slug : agreedSlug;

  // Meeting somewhere new is the point; staying at home is the fallback.
  const away = matches.filter((m) => !m.destination.homeVisitAirportCode);
  const cities = (away.length > 0 ? away : matches).slice(0, MAX_CITIES);
  const agreed = matches.find((m) => m.destination.slug === agreedSlug);
  if (agreed && !cities.includes(agreed)) cities.push(agreed);
  const match =
    cities.find((m) => m.destination.slug === shownSlug) ?? cities[0];
  const layout = match ? buildMeetingMapLayout(match) : null;
  const isLive = (m: DestinationMatch) =>
    m.dataSource === "serpapi_live" || m.dataSource === "duffel_live";
  const seenTotal = (m: DestinationMatch) =>
    isLive(m)
      ? null
      : getSavedTripTotal(m, savedFares, directOnly, savedFaresNowMs);
  const seen = match ? seenTotal(match) : null;

  return (
    <section className={styles.hero} aria-label="Where to meet">
      <div className={styles.copy}>
        <h1 className={styles.headline}>
          {HOMES[travelerCount] ?? "Two"} homes.
          <br />
          One place to meet.
        </h1>
        <p className={styles.lede}>
          See which city is cheapest for {travelerCount > 2 ? "all" : "both"} of
          you, flights and hotel included.
        </p>
        <div className={styles.copyLinks}>
          <button
            id="demo-trip-btn"
            type="button"
            className={styles.demoBtn}
            onClick={onToggleDemo}
          >
            {isDemo ? "Exit demo" : "Try a demo trip"}
          </button>
          <Link href="/how-it-works" className={styles.howLink}>
            How it works
          </Link>
        </div>
      </div>

      <div className={styles.map}>
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className={styles.canvas}
          role="img"
          aria-label={
            match
              ? `Map of flights to ${match.destination.city} from ${match.bestPairing.legs
                  .map((l) => l.originCode)
                  .join(" and ")}`
              : "Map of Europe"
          }
        >
          <g
            className={styles.camera}
            style={{
              transform: layout
                ? `translate(${layout.camera.x}px, ${layout.camera.y}px) scale(${layout.camera.scale})`
                : "translate(-190px, -130px) scale(0.62)",
            }}
          >
            <path d={EUROPE_LAND} className={styles.landShadow} />
            <path d={EUROPE_LAND} className={styles.land} />
            <path d={EUROPE_BORDERS} className={styles.borders} />
          </g>

          {match && layout && (
            <g key={match.destination.slug}>
              {layout.routes.map(
                (route, i) =>
                  !route.isHome && (
                    <g key={route.travelerId} className={styles[`tone${i % 4}`]}>
                      <path d={route.path} pathLength={1} className={styles.route} />
                      <circle
                        cx={route.origin.x}
                        cy={route.origin.y}
                        r="7"
                        className={styles.home}
                      />
                      <g
                        className={styles.plane}
                        style={{ offsetPath: `path("${route.path}")` }}
                      >
                        <circle r="15" className={styles.planeDisc} />
                        <path
                          className={styles.planeShape}
                          d="M10 0c0-1.3-1.500-1.900-2.800-1.900H3.200L-1.500-9h-2.400L-1.600-1.900h-4.200L-7.900-4.600h-1.900L-8.500 0l-1.300 4.600h1.900l2.100-2.700h4.200L-3.900 9h2.400L3.200 1.900h4C8.500 1.900 10 1.300 10 0z"
                        />
                      </g>
                    </g>
                  )
              )}
              <circle
                cx={layout.meeting.x}
                cy={layout.meeting.y}
                r="12"
                className={styles.pulse}
              />
              <circle
                cx={layout.meeting.x}
                cy={layout.meeting.y}
                r="11"
                className={styles.meeting}
              />
            </g>
          )}
        </svg>

        {match && layout && (
          <div key={match.destination.slug} aria-hidden="true">
            {layout.routes.map(
              (route, i) =>
                !route.isHome && (
                  <span
                    key={route.travelerId}
                    className={`${styles.label} ${styles[`tone${i % 4}`]} ${
                      route.labelAbove ? styles.labelAbove : ""
                    }`}
                    style={placeLabel(route.origin)}
                  >
                    <strong>{route.travelerName || route.originCode}</strong>
                    <span className="mono">
                      {route.originCode}{" "}
                      {formatMoney(
                        seen?.legFaresGbp[i] ?? route.fareGbp,
                        currency
                      )}
                    </span>
                  </span>
                )
            )}
            <span
              className={`${styles.label} ${styles.cityLabel}`}
              style={placeLabel(layout.meeting)}
            >
              {match.destination.city}
            </span>
          </div>
        )}
      </div>

      {match && (
        <div className={styles.result}>
          <div className={styles.cities} role="group" aria-label="Compare cities">
            {cities.map((m) => (
              <button
                key={m.destination.slug}
                type="button"
                className={styles.city}
                aria-pressed={m === match}
                onClick={() => 
                  setPicked({ slug: m.destination.slug, agreedSlug })
                }
              >
                {m.destination.city}
                <span className="mono">
                  {formatMoney(
                    seenTotal(m)?.totalGbp ?? m.combinedTotalGbp,
                    currency
                  )}
                </span>
              </button>
            ))}
          </div>

          <div className={styles.ticket} aria-live="polite">
            <div>
              <p className={styles.ticketDates}>
                {formatDisplayDate(match.departDate)} to{" "}
                {formatDisplayDate(match.returnDate)}
              </p>
              <p className={styles.ticketPrice}>
                {formatMoney(seen?.totalGbp ?? match.combinedTotalGbp, currency)}
                <span>
                  {seen
                    ? "real fares + est. hotel"
                    : isLive(match)
                      ? "live flights + est. hotel"
                      : "estimated, for everyone"}
                </span>
              </p>
              {seen && (
                <p className={styles.ticketNote}>
                  Fares seen {formatSeenAgo(seen.seenAtIso, savedFaresNowMs)}.
                  Our estimate was{" "}
                  {formatMoney(match.combinedTotalGbp, currency)}
                </p>
              )}
              <p className={styles.ticketNote}>{describeArrival(match)}</p>
            </div>
            <button
              id="hero-plan-btn"
              type="button"
              className={`btn-primary ${styles.planBtn}`}
              onClick={() => onOpenDetail(match)}
            >
              <Plane size={16} aria-hidden="true" />
              <span>Plan {match.destination.city}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
