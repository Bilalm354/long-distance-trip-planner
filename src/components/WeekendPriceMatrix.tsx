"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Zap,
} from "lucide-react";
import { formatMoney } from "@/lib/currency";
import {
  buildCityWeekendMatrix,
  buildMultiCityWeekendMatrix,
  type LiveCalendarTravelerResult,
} from "@/lib/priceMatrix";
import { formatSeenAgo, formatSeenAgoShort } from "@/lib/savedFares";
import {
  formatDisplayDate,
  getFlexibleMonthOptions,
} from "@/lib/searchEngine";
import type {
  Currency,
  Destination,
  SavedFareMap,
  SearchQuery,
  WeekendMatrixCell,
} from "@/lib/types";
import styles from "./WeekendPriceMatrix.module.css";

interface WeekendPriceMatrixProps {
  mode: "multi" | "single";
  query: SearchQuery;
  referenceIso: string;
  monthIso: string;
  nights: number;
  currency: Currency;
  onMonthChange: (nextMonthIso: string) => void;
  onNightsChange: (nextNights: number) => void;
  onSelectWindow: (
    slug: string,
    departDate: string,
    returnDate: string
  ) => void;
  liveProviderConfigured: boolean;
  liveCalendarsByCity: Record<
    string,
    Record<string, LiveCalendarTravelerResult>
  >;
  loadingCitySlugs: Record<string, boolean>;
  onLoadLiveCityCalendar: (
    slug: string,
    monthIso: string,
    nights: number
  ) => Promise<void>;
  singleDestination?: Destination;
  savedFares: SavedFareMap;
  savedFaresNowMs: number;
  onMonthShown: (monthIso: string) => void;
}

type PatternFilter = "all" | "fri_mon" | "thu_sun";

function formatShortWeekendHeader(iso: string): string {
  // Display compact day + month like "15 Jan"
  const parts = formatDisplayDate(iso).split(" ");
  return parts.length >= 3 ? `${parts[1]} ${parts[2]}` : iso;
}

function isPartEstimate(cell: WeekendMatrixCell): boolean {
  return cell.dataSource === "mixed_live" || cell.dataSource === "mixed_saved";
}

function hasEstimate(cell: WeekendMatrixCell): boolean {
  return cell.dataSource === "estimates" || isPartEstimate(cell);
}

function sourceLabel(cell: WeekendMatrixCell, nowMs: number): string {
  if (isPartEstimate(cell)) return "Part est.";
  if (cell.dataSource === "saved" && cell.seenAtIso) {
    return formatSeenAgoShort(cell.seenAtIso, nowMs);
  }
  const label = cell.dataSource === "serpapi_live" ? "Live" : "Est.";
  return cell.isCheapest ? `Best ${label}` : label;
}

export function WeekendPriceMatrix({
  mode,
  query,
  referenceIso,
  monthIso,
  nights,
  currency,
  onMonthChange,
  onNightsChange,
  onSelectWindow,
  liveProviderConfigured,
  liveCalendarsByCity,
  loadingCitySlugs,
  onLoadLiveCityCalendar,
  singleDestination,
  savedFares,
  savedFaresNowMs,
  onMonthShown,
}: WeekendPriceMatrixProps) {
  const [patternFilter, setPatternFilter] = useState<PatternFilter>("all");

  const monthOptions = useMemo(
    () =>
      getFlexibleMonthOptions(referenceIso).filter(
        (m) => m.value !== "next_3_months"
      ),
    [referenceIso]
  );

  const currentMonthIdx = Math.max(
    0,
    monthOptions.findIndex((m) => m.value === monthIso)
  );
  const activeMonthValue =
    monthOptions[currentMonthIdx]?.value ?? monthOptions[0]?.value ?? monthIso;

  useEffect(() => {
    onMonthShown(activeMonthValue);
  }, [onMonthShown, activeMonthValue]);

  const multiData = useMemo(() => {
    if (mode !== "multi") return null;
    return buildMultiCityWeekendMatrix(
      query,
      activeMonthValue,
      nights,
      referenceIso,
      liveCalendarsByCity,
      savedFares
    );
  }, [
    mode,
    query,
    activeMonthValue,
    nights,
    referenceIso,
    liveCalendarsByCity,
    savedFares,
  ]);

  const singleData = useMemo(() => {
    if (mode !== "single" || !singleDestination) return null;
    return buildCityWeekendMatrix(
      singleDestination,
      query,
      activeMonthValue,
      nights,
      referenceIso,
      liveCalendarsByCity[singleDestination.slug],
      undefined,
      savedFares
    );
  }, [
    mode,
    singleDestination,
    query,
    activeMonthValue,
    nights,
    referenceIso,
    liveCalendarsByCity,
    savedFares,
  ]);

  function filterCellByPattern(cell: WeekendMatrixCell): boolean {
    if (patternFilter === "all") return true;
    return cell.pattern === patternFilter;
  }

  const controlsSection = (
    <div className={styles.controlsBar}>
      <div className={styles.controlsGroup}>
        <div className={styles.monthStepper}>
          <button
            type="button"
            className={styles.stepBtn}
            aria-label="Previous month"
            disabled={currentMonthIdx <= 0}
            onClick={() => {
              const prev = monthOptions[currentMonthIdx - 1];
              if (prev) onMonthChange(prev.value);
            }}
          >
            <ChevronLeft size={15} />
          </button>
          <select
            aria-label="Matrix month"
            className={styles.monthSelect}
            value={activeMonthValue}
            onChange={(e) => onMonthChange(e.target.value)}
          >
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.stepBtn}
            aria-label="Next month"
            disabled={currentMonthIdx >= monthOptions.length - 1}
            onClick={() => {
              const next = monthOptions[currentMonthIdx + 1];
              if (next) onMonthChange(next.value);
            }}
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className={styles.pillSwitch} role="group" aria-label="Trip length">
          {[2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              className={`${styles.pillBtn} ${
                nights === n ? styles.pillBtnActive : ""
              }`}
              onClick={() => onNightsChange(n)}
            >
              {n}n
            </button>
          ))}
        </div>

        <div
          className={styles.pillSwitch}
          role="group"
          aria-label="Departure day pattern"
        >
          {(
            [
              { value: "all", label: "All" },
              { value: "fri_mon", label: "Fri" },
              { value: "thu_sun", label: "Thu" },
            ] as Array<{ value: PatternFilter; label: string }>
          ).map((p) => (
            <button
              key={p.value}
              type="button"
              className={`${styles.pillBtn} ${
                patternFilter === p.value ? styles.pillBtnActive : ""
              }`}
              onClick={() => setPatternFilter(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.legendRow}>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchLow}`} />
          Cheapest
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchMid}`} />
          Typical
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchHigh}`} />
          Pricier
        </span>
        <span className={styles.legendItem}>
          <span className={styles.liveDot} />
          Live Google Flights
        </span>
        <span className={styles.legendItem}>
          <span className={styles.savedDot} />
          Last seen fare
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchEstimate}`} />
          Dashed = estimate
        </span>
      </div>
    </div>
  );

  if (mode === "single" && singleData && singleDestination) {
    const visibleCells = singleData.cells.filter(filterCellByPattern);
    const isLoading = Boolean(loadingCitySlugs[singleDestination.slug]);
    const hasLoadedCal = Boolean(liveCalendarsByCity[singleDestination.slug]);

    return (
      <div className={styles.singleWrapper}>
        <div className={styles.headerRow}>
          <div className={styles.titleBlock}>
            <h3 className={styles.title}>
              <CalendarRange size={16} />
              <span>Monthly Weekend Price Matrix</span>
            </h3>
            <p className={styles.subtitle}>
              Combined flights + {nights}n {query.hotelTier} stay for every{" "}
              Thu &amp; Fri weekend. Click any tile to jump to those dates.
            </p>
          </div>

          {liveProviderConfigured && (
            <button
              id={`load-matrix-live-${singleDestination.slug}`}
              type="button"
              className={`${styles.loadLiveBtn} ${
                singleData.dataSource === "serpapi_live"
                  ? styles.loadLiveBtnDone
                  : ""
              }`}
              disabled={isLoading}
              onClick={() =>
                onLoadLiveCityCalendar(
                  singleDestination.slug,
                  activeMonthValue,
                  nights
                )
              }
            >
              {isLoading ? (
                <>
                  <Loader2 size={13} className={styles.spinIcon} />
                  <span>Loading calendar...</span>
                </>
              ) : singleData.dataSource === "serpapi_live" ? (
                <>
                  <Check size={13} />
                  <span>Live Calendar Loaded</span>
                </>
              ) : (
                <>
                  <Zap size={13} />
                  <span>
                    {hasLoadedCal
                      ? "Reload Live Calendar"
                      : `Load Live Calendar (${singleData.liveCreditCost} cr)`}
                  </span>
                </>
              )}
            </button>
          )}
        </div>

        {controlsSection}

        {singleData.liveNote && (
          <p className={styles.liveNoteBanner}>{singleData.liveNote}</p>
        )}

        {visibleCells.length === 0 ? (
          <p className={styles.emptyMsg}>
            No remaining Thu/Fri departures match in this month. Try the next
            month.
          </p>
        ) : (
          <div className={styles.singleGrid}>
            {visibleCells.map((cell) => {
              const heatClass =
                cell.heatTier === "low"
                  ? styles.cellLow
                  : cell.heatTier === "high"
                    ? styles.cellHigh
                    : styles.cellMid;

              if (!cell.available || cell.combinedTotalGbp === null) {
                return (
                  <div
                    key={`${cell.departDate}-${cell.returnDate}`}
                    className={`${styles.singleTile} ${styles.singleTileDisabled}`}
                  >
                    <div className={styles.singleTileTop}>
                      <span>
                        {formatShortWeekendHeader(cell.departDate)} –{" "}
                        {formatShortWeekendHeader(cell.returnDate)}
                      </span>
                      <span className={styles.singleTilePattern}>
                        {cell.pattern === "fri_mon" ? "Fri" : "Thu"}
                      </span>
                    </div>
                    <span className={styles.singleTileBreakdown}>
                      {cell.noLiveDirect
                        ? "No live direct on Google Flights"
                        : "Route unavailable on these days"}
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={`${cell.departDate}-${cell.returnDate}`}
                  type="button"
                  className={`${styles.singleTile} ${heatClass} ${
                    cell.isCheapest ? styles.cellCheapest : ""
                  } ${hasEstimate(cell) ? styles.cellEstimate : ""}`}
                  onClick={() =>
                    onSelectWindow(
                      singleDestination.slug,
                      cell.departDate,
                      cell.returnDate
                    )
                  }
                >
                  <div className={styles.singleTileTop}>
                    <span>
                      {formatShortWeekendHeader(cell.departDate)} –{" "}
                      {formatShortWeekendHeader(cell.returnDate)}
                    </span>
                    <span className={styles.singleTilePattern}>
                      {cell.pattern === "fri_mon" ? "Fri" : "Thu"}
                    </span>
                  </div>

                  <div className={styles.singleTilePriceRow}>
                    <span className={`${styles.singleTilePrice} mono`}>
                      {hasEstimate(cell) ? "~" : ""}
                      {formatMoney(cell.combinedTotalGbp, currency)}
                    </span>
                    <span className={styles.singleTileSource}>
                      {cell.dataSource === "serpapi_live" && (
                        <>
                          <span className={styles.liveDot} /> Live
                        </>
                      )}
                      {cell.dataSource === "saved" && (
                        <>
                          <span className={styles.savedDot} />{" "}
                          {sourceLabel(cell, savedFaresNowMs)}
                        </>
                      )}
                      {isPartEstimate(cell) && (
                        <>
                          <span className={styles.mixedDot} /> Part est.
                        </>
                      )}
                      {cell.dataSource === "estimates" &&
                        sourceLabel(cell, savedFaresNowMs)}
                    </span>
                  </div>

                  <span className={styles.singleTileBreakdown}>
                    {cell.perTravelerFares
                      .map((f) =>
                        f.isHomeBaseZeroFlight
                          ? `${f.originCode} £0`
                          : `${f.originCode} ${f.source === "estimates" ? "~" : ""}${formatMoney(f.priceGbp, currency)}`
                      )
                      .join(" · ")}
                    {cell.hotelTotalGbp > 0
                      ? ` + ${formatMoney(cell.hotelTotalGbp, currency)} stay`
                      : " · £0 home stay"}
                  </span>
                  {cell.seenAtIso && (
                    <span className={styles.singleTileBreakdown}>
                      Fare last seen{" "}
                      {formatSeenAgo(cell.seenAtIso, savedFaresNowMs)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Multi-city overview heatmap
  const visibleWindows = (multiData?.windows ?? []).filter((w) =>
    patternFilter === "all" ? true : w.pattern === patternFilter
  );

  return (
    <section
      id="weekend-price-matrix-panel"
      className={styles.matrixCard}
      aria-label="Monthly weekend price heatmap"
    >
      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          <h2 className={styles.title}>
            <CalendarRange size={18} />
            <span>Monthly Weekend Price Matrix</span>
          </h2>
          <p className={styles.subtitle}>
            Combined flights + {nights}n {query.hotelTier} hotel across every
            Thu &amp; Fri weekend. Real fares seen before are used where we have
            them; the rest are estimates (marked ~). Tap{" "}
            <strong>Live</strong> on a city to pull an entire month of Google
            Flights fares in 1–2 credits.
          </p>
        </div>
      </div>

      {controlsSection}

      {!multiData || multiData.rows.length === 0 || visibleWindows.length === 0 ? (
        <p className={styles.emptyMsg}>
          No weekend combinations available for this month &amp; filter selection.
          Try advancing to next month or adjusting Stay-at-Home/Direct filters.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.thSticky}>Destination</th>
                {visibleWindows.map((w) => (
                  <th
                    key={`${w.departDate}-${w.returnDate}`}
                    className={styles.thDate}
                  >
                    {formatShortWeekendHeader(w.departDate)}
                    <span className={styles.thSub}>
                      {w.pattern === "fri_mon" ? "Fri" : "Thu"} →{" "}
                      {formatShortWeekendHeader(w.returnDate)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {multiData.rows.map((row) => {
                const isLoading = Boolean(loadingCitySlugs[row.slug]);
                const rowCells = row.cells.filter(filterCellByPattern);
                return (
                  <tr key={row.slug}>
                    <td className={styles.tdSticky}>
                      <div className={styles.cityCellInner}>
                        <div className={styles.cityMeta}>
                          <span className={styles.cityNameRow}>
                            {row.city}
                            {row.isHomeVisit && (
                              <span className={styles.homeMiniBadge}>Home</span>
                            )}
                          </span>
                          <span className={styles.thSub}>
                            {row.cheapestTotalGbp !== null
                              ? `from ${
                                  row.cells.some(
                                    (c) => c.isCheapest && !hasEstimate(c)
                                  )
                                    ? ""
                                    : "~"
                                }${formatMoney(row.cheapestTotalGbp, currency)}`
                              : "No direct matches"}
                          </span>
                        </div>

                        {liveProviderConfigured && (
                          <button
                            id={`matrix-row-live-${row.slug}`}
                            type="button"
                            className={`${styles.rowLiveBtn} ${
                              row.dataSource === "serpapi_live"
                                ? styles.rowLiveBtnActive
                                : ""
                            }`}
                            disabled={isLoading}
                            onClick={() =>
                              onLoadLiveCityCalendar(
                                row.slug,
                                activeMonthValue,
                                nights
                              )
                            }
                            title={
                              row.liveNote ??
                              `Fetch entire month Google Flights calendar for ${row.city} (${row.liveCreditCost} SerpApi credits)`
                            }
                          >
                            {isLoading ? (
                              <Loader2 size={12} className={styles.spinIcon} />
                            ) : row.dataSource === "serpapi_live" ? (
                              <>
                                <Check size={11} />
                                <span>Live</span>
                              </>
                            ) : (
                              <>
                                <Zap size={11} />
                                <span>Live ({row.liveCreditCost}cr)</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>

                    {rowCells.map((cell) => {
                      if (!cell.available || cell.combinedTotalGbp === null) {
                        return (
                          <td
                            key={`${row.slug}-${cell.departDate}-${cell.returnDate}`}
                            className={styles.tdCell}
                          >
                            <div
                              className={styles.cellUnavailable}
                              title={
                                cell.noLiveDirect
                                  ? "No live direct return flight on Google Flights"
                                  : "Not scheduled on these weekdays"
                              }
                            >
                              {cell.noLiveDirect ? "No direct" : "—"}
                            </div>
                          </td>
                        );
                      }

                      const heatClass =
                        cell.heatTier === "low"
                          ? styles.cellLow
                          : cell.heatTier === "high"
                            ? styles.cellHigh
                            : styles.cellMid;

                      return (
                        <td
                          key={`${row.slug}-${cell.departDate}-${cell.returnDate}`}
                          className={styles.tdCell}
                        >
                          <button
                            type="button"
                            className={`${styles.matrixBtn} ${heatClass} ${
                              cell.isCheapest ? styles.cellCheapest : ""
                            } ${hasEstimate(cell) ? styles.cellEstimate : ""}`}
                            onClick={() =>
                              onSelectWindow(
                                row.slug,
                                cell.departDate,
                                cell.returnDate
                              )
                            }
                            title={`Open ${row.city} for ${formatDisplayDate(cell.departDate)} – ${formatDisplayDate(cell.returnDate)}`}
                          >
                            <span className={`${styles.cellPriceRow} mono`}>
                              {hasEstimate(cell) ? "~" : ""}
                              {formatMoney(cell.combinedTotalGbp, currency)}
                              {cell.dataSource === "serpapi_live" && (
                                <span
                                  className={styles.liveDot}
                                  aria-label="Live fare"
                                />
                              )}
                              {cell.dataSource === "saved" && (
                                <span
                                  className={styles.savedDot}
                                  aria-label="Last seen fare"
                                />
                              )}
                              {isPartEstimate(cell) && (
                                <span
                                  className={styles.mixedDot}
                                  aria-label="Real and estimated fares mixed"
                                />
                              )}
                            </span>
                            <span className={styles.cellSub}>
                              {sourceLabel(cell, savedFaresNowMs)}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
