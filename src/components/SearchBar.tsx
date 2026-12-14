"use client";

import { Calendar, Plus, SlidersHorizontal, Trash2, Users } from "lucide-react";
import { AirportSelect } from "@/components/AirportSelect";
import { formatMoney } from "@/lib/currency";
import {
  addDaysIso,
  diffNightsIso,
  getDayOfWeekUtc,
  getFlexibleMonthOptions,
  parseIsoDateUtc,
} from "@/lib/searchEngine";
import type {
  BaggageTier,
  DateMode,
  DayPreference,
  DestinationVibe,
  FlexibleLength,
  HotelTier,
  SearchQuery,
  SortOption,
  TravelerInput,
} from "@/lib/types";
import styles from "./SearchBar.module.css";

interface SearchBarProps {
  query: SearchQuery;
  referenceIso: string;
  onChange: (next: SearchQuery) => void;
}

const VIBE_OPTIONS: Array<{ value: DestinationVibe; label: string }> = [
  { value: "all", label: "All Vibes" },
  { value: "budget_gem", label: "Budget Gems" },
  { value: "city_break", label: "City Breaks" },
  { value: "foodie", label: "Foodie" },
  { value: "warm_sun", label: "Warm Sun" },
];

const NEARBY_HUBS: Record<string, string[]> = {
  EMA: ["BHX", "MAN", "STN"],
  BHX: ["EMA", "MAN", "STN"],
  MAN: ["EMA", "BHX", "LBA"],
  STN: ["LTN", "LGW", "LHR"],
  LTN: ["STN", "LGW", "LHR"],
  LGW: ["STN", "LTN", "LHR"],
  LHR: ["LGW", "STN", "LTN"],
  RIX: ["VNO", "TLL"],
  VNO: ["RIX", "TLL"],
  TLL: ["RIX", "VNO"],
};

export function SearchBar({ query, referenceIso, onChange }: SearchBarProps) {
  const monthOptions = getFlexibleMonthOptions(referenceIso);
  const nights = diffNightsIso(query.departDate, query.returnDate);

  const firstName = query.travelers[0]?.name.trim() || "You";
  const firstAirport = query.travelers[0]?.airportCode.toUpperCase() || "EMA";
  const secondName = query.travelers[1]?.name.trim() || "Partner";
  const secondAirport = query.travelers[1]?.airportCode.toUpperCase() || "RIX";
  const possessive = (name: string) =>
    name.toLowerCase() === "you" ? "your place" : `${name}'s`;

  function updateTraveler(idx: number, patch: Partial<TravelerInput>) {
    const updated = query.travelers.map((t, i) =>
      i === idx ? { ...t, ...patch } : t
    );
    onChange({ ...query, travelers: updated });
  }

  function addTraveler() {
    if (query.travelers.length >= 4) return;
    const idx = query.travelers.length + 1;
    const defaults = ["STN", "MAN", "BHX", "VNO"];
    const next: TravelerInput = {
      id: `t-${Date.now()}`,
      name: `Friend ${idx - 1}`,
      airportCode: defaults[idx % defaults.length],
      baggageTier: "underseat",
    };
    onChange({ ...query, travelers: [...query.travelers, next] });
  }

  function removeTraveler(idx: number) {
    if (query.travelers.length <= 2) return;
    onChange({
      ...query,
      travelers: query.travelers.filter((_, i) => i !== idx),
    });
  }

  function setDateMode(mode: DateMode) {
    onChange({ ...query, dateMode: mode });
  }

  function handleDepartDateChange(newDepart: string) {
    if (!newDepart) return;
    let nextReturn = query.returnDate;
    if (parseIsoDateUtc(nextReturn) <= parseIsoDateUtc(newDepart)) {
      nextReturn = addDaysIso(newDepart, 3);
    }
    onChange({ ...query, departDate: newDepart, returnDate: nextReturn });
  }

  function handleReturnDateChange(newReturn: string) {
    if (!newReturn) return;
    if (parseIsoDateUtc(newReturn) <= parseIsoDateUtc(query.departDate)) {
      onChange({
        ...query,
        returnDate: addDaysIso(query.departDate, 1),
      });
      return;
    }
    onChange({ ...query, returnDate: newReturn });
  }

  function applyWeekendPreset(weeksAhead: number) {
    const base = addDaysIso(referenceIso, weeksAhead * 7);
    const dow = getDayOfWeekUtc(base);
    const daysToFri = (5 - dow + 7) % 7;
    const departDate = addDaysIso(base, daysToFri);
    const returnDate = addDaysIso(departDate, 3);
    onChange({
      ...query,
      dateMode: "exact",
      departDate,
      returnDate,
    });
  }

  return (
    <section className={styles.panel} aria-label="Trip search and filters">
      {/* Row 1: Travelers */}
      <div className={styles.sectionHeader}>
        <div className={styles.sectionLabel}>
          <Users size={15} />
          <span>Who&apos;s flying &amp; from where</span>
        </div>
        {query.travelers.length < 4 && (
          <button
            id="add-traveler-btn"
            type="button"
            className={styles.addTravelerBtn}
            onClick={addTraveler}
          >
            <Plus size={14} />
            <span>Add friend</span>
          </button>
        )}
      </div>

      <div className={styles.travelersGrid}>
        {query.travelers.map((t, idx) => {
          const nearbyCodes = NEARBY_HUBS[t.airportCode.toUpperCase()] ?? [];
          return (
            <div key={t.id} className={styles.travelerCard}>
              <div className={styles.travelerTop}>
                <input
                  id={`traveler-name-${idx}`}
                  type="text"
                  value={t.name}
                  onChange={(e) => updateTraveler(idx, { name: e.target.value })}
                  className={styles.nameInput}
                  aria-label={`Traveler ${idx + 1} name`}
                  placeholder={`Traveler ${idx + 1}`}
                />
                {query.travelers.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeTraveler(idx)}
                    className={styles.removeBtn}
                    aria-label={`Remove ${t.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>

              <div className={styles.travelerControls}>
                <div className={styles.airportCol}>
                  <span className={styles.microLabel}>Departure</span>
                  <AirportSelect
                    id={`traveler-airport-${idx}`}
                    value={t.airportCode}
                    onChange={(code) =>
                      updateTraveler(idx, { airportCode: code })
                    }
                    label={`${t.name} departure airport`}
                  />
                </div>

                <div className={styles.bagCol}>
                  <label
                    htmlFor={`traveler-bag-${idx}`}
                    className={styles.microLabel}
                  >
                    Bag tier
                  </label>
                  <select
                    id={`traveler-bag-${idx}`}
                    value={t.baggageTier}
                    onChange={(e) =>
                      updateTraveler(idx, {
                        baggageTier: e.target.value as BaggageTier,
                      })
                    }
                    className={styles.selectInput}
                  >
                    <option value="underseat">Under-seat (free)</option>
                    <option value="cabin">Overhead cabin</option>
                    <option value="checked">20kg checked</option>
                  </select>
                </div>
              </div>

              {nearbyCodes.length > 0 && (
                <div className={styles.nearbyRow}>
                  <span className={styles.nearbyLabel}>Try nearby:</span>
                  {nearbyCodes.map((code) => (
                    <button
                      key={code}
                      id={`nearby-${idx}-${code}`}
                      type="button"
                      className={`${styles.nearbyChip} mono`}
                      onClick={() => updateTraveler(idx, { airportCode: code })}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Row 2: Dates Mode (Exact vs Flexible) */}
      <div className={styles.datesRow}>
        <div className={styles.datesHeader}>
          <div className={styles.sectionLabel}>
            <Calendar size={15} />
            <span>When do you want to meet?</span>
          </div>

          <div
            className={styles.modeSwitch}
            role="tablist"
            aria-label="Date search mode"
          >
            <button
              id="mode-exact-btn"
              type="button"
              role="tab"
              aria-selected={query.dateMode === "exact"}
              className={`${styles.modeBtn} ${
                query.dateMode === "exact" ? styles.modeBtnActive : ""
              }`}
              onClick={() => setDateMode("exact")}
            >
              Exact Dates
            </button>
            <button
              id="mode-flexible-btn"
              type="button"
              role="tab"
              aria-selected={query.dateMode === "flexible"}
              className={`${styles.modeBtn} ${
                query.dateMode === "flexible" ? styles.modeBtnActive : ""
              }`}
              onClick={() => setDateMode("flexible")}
            >
              Flexible Dates
            </button>
          </div>
        </div>

        {query.dateMode === "exact" ? (
          <div className={styles.exactControls}>
            <div className={styles.dateField}>
              <label htmlFor="depart-date-input" className={styles.microLabel}>
                Depart
              </label>
              <input
                id="depart-date-input"
                type="date"
                value={query.departDate}
                min={referenceIso}
                onChange={(e) => handleDepartDateChange(e.target.value)}
                className={styles.dateInput}
              />
            </div>

            <div className={styles.dateField}>
              <label htmlFor="return-date-input" className={styles.microLabel}>
                Return
              </label>
              <input
                id="return-date-input"
                type="date"
                value={query.returnDate}
                min={addDaysIso(query.departDate, 1)}
                onChange={(e) => handleReturnDateChange(e.target.value)}
                className={styles.dateInput}
              />
            </div>

            <div className={styles.nightsPill}>
              <span className="mono">{nights}</span>{" "}
              {nights === 1 ? "night" : "nights"}
            </div>

            <div className={styles.presetGroup}>
              <span className={styles.microLabel}>Quick weekends:</span>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => applyWeekendPreset(1)}
              >
                Next Fri–Mon
              </button>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => applyWeekendPreset(4)}
              >
                In 4 weeks
              </button>
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => applyWeekendPreset(8)}
              >
                In 8 weeks
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.flexibleControls}>
            <div className={styles.flexField}>
              <label htmlFor="flex-month-select" className={styles.microLabel}>
                Travel window
              </label>
              <select
                id="flex-month-select"
                value={query.flexibleMonth}
                onChange={(e) =>
                  onChange({ ...query, flexibleMonth: e.target.value })
                }
                className={styles.selectInput}
              >
                {monthOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.flexField}>
              <label htmlFor="flex-length-select" className={styles.microLabel}>
                Trip length
              </label>
              <select
                id="flex-length-select"
                value={query.flexibleLength}
                onChange={(e) =>
                  onChange({
                    ...query,
                    flexibleLength: e.target.value as FlexibleLength,
                  })
                }
                className={styles.selectInput}
              >
                <option value="weekend">2 nights (Quick weekend)</option>
                <option value="long_weekend">3 nights (Long weekend)</option>
                <option value="short_break">4 nights (Short break)</option>
                <option value="week">7 nights (Full week)</option>
              </select>
            </div>

            <div className={styles.flexDaysWrap}>
              <span className={styles.microLabel}>Preferred days</span>
              <div className={styles.dayPills}>
                {(
                  [
                    { value: "fri_mon", label: "Fri–Mon" },
                    { value: "thu_sun", label: "Thu–Sun" },
                    { value: "midweek", label: "Midweek" },
                    { value: "any", label: "Any days" },
                  ] as Array<{ value: DayPreference; label: string }>
                ).map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    className={`${styles.dayPill} ${
                      query.dayPreference === d.value ? styles.dayPillActive : ""
                    }`}
                    onClick={() =>
                      onChange({ ...query, dayPreference: d.value })
                    }
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Smart Filters & Sort */}
      <div className={styles.filtersRow}>
        <div className={styles.vibeGroup} role="group" aria-label="Destination vibe">
          {VIBE_OPTIONS.map((v) => (
            <button
              key={v.value}
              id={`vibe-${v.value}-btn`}
              type="button"
              className={`${styles.vibeChip} ${
                query.vibe === v.value ? styles.vibeChipActive : ""
              }`}
              onClick={() => onChange({ ...query, vibe: v.value })}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className={styles.filterControls}>
          <div className={styles.tierControl}>
            <span className={styles.microLabel}>Stay tier</span>
            <div
              className={styles.tierSwitch}
              role="group"
              aria-label="Default hotel stay tier"
            >
              {(
                [
                  { value: "budget", label: "Budget" },
                  { value: "boutique", label: "Boutique" },
                  { value: "splurge", label: "Splurge" },
                ] as Array<{ value: HotelTier; label: string }>
              ).map((tier) => (
                <button
                  key={tier.value}
                  id={`stay-tier-${tier.value}-btn`}
                  type="button"
                  className={`${styles.tierBtn} ${
                    query.hotelTier === tier.value ? styles.tierBtnActive : ""
                  }`}
                  onClick={() => onChange({ ...query, hotelTier: tier.value })}
                  aria-pressed={query.hotelTier === tier.value}
                >
                  {tier.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.budgetControl}>
            <label htmlFor="budget-cap-range" className={styles.microLabel}>
              Max total:{" "}
              <strong className="mono">
                {query.maxBudgetGbp >= 1500
                  ? "Any"
                  : formatMoney(query.maxBudgetGbp, query.currency)}
              </strong>
            </label>
            <input
              id="budget-cap-range"
              type="range"
              min={200}
              max={1500}
              step={25}
              value={query.maxBudgetGbp}
              onChange={(e) =>
                onChange({ ...query, maxBudgetGbp: Number(e.target.value) })
              }
              className={styles.rangeInput}
            />
          </div>

          <div className={styles.compactField}>
            <label htmlFor="arrival-gap-select" className={styles.microLabel}>
              Arrival sync
            </label>
            <select
              id="arrival-gap-select"
              value={query.maxArrivalGapMins}
              onChange={(e) =>
                onChange({
                  ...query,
                  maxArrivalGapMins: Number(e.target.value),
                })
              }
              className={styles.selectInput}
            >
              <option value={0}>Any arrival gap</option>
              <option value={60}>Within 1 hour</option>
              <option value={120}>Within 2 hours</option>
              <option value={180}>Within 3 hours</option>
            </select>
          </div>

          <div className={styles.compactField}>
            <label htmlFor="sort-by-select" className={styles.microLabel}>
              <SlidersHorizontal size={11} /> Sort by
            </label>
            <select
              id="sort-by-select"
              value={query.sortBy}
              onChange={(e) =>
                onChange({ ...query, sortBy: e.target.value as SortOption })
              }
              className={styles.selectInput}
            >
              <option value="best_match">Best Overall Match</option>
              <option value="cheapest">Cheapest Combined</option>
              <option value="best_sync">Tightest Arrival Sync</option>
              <option value="shortest_flight">Shortest Max Flight</option>
              <option value="warmest">Warmest Weather</option>
            </select>
          </div>
        </div>
      </div>

      <div className={styles.togglesBar}>
        <label className={styles.toggleLabel}>
          <input
            id="visit-first-home-toggle"
            type="checkbox"
            checked={query.includeVisitFirstHome}
            onChange={(e) =>
              onChange({ ...query, includeVisitFirstHome: e.target.checked })
            }
          />
          <span>
            Stay at {possessive(firstName)} ({firstAirport})
          </span>
        </label>

        <label className={styles.toggleLabel}>
          <input
            id="visit-second-home-toggle"
            type="checkbox"
            checked={query.includeVisitSecondHome}
            onChange={(e) =>
              onChange({ ...query, includeVisitSecondHome: e.target.checked })
            }
          />
          <span>
            Stay at {possessive(secondName)} ({secondAirport})
          </span>
        </label>

        <label className={styles.toggleLabel}>
          <input
            id="direct-only-toggle"
            type="checkbox"
            checked={query.directOnly}
            onChange={(e) =>
              onChange({ ...query, directOnly: e.target.checked })
            }
          />
          <span>Direct flights only</span>
        </label>

        <label className={styles.toggleLabel}>
          <input
            id="same-airport-toggle"
            type="checkbox"
            checked={query.sameAirportOnly}
            onChange={(e) =>
              onChange({ ...query, sameAirportOnly: e.target.checked })
            }
          />
          <span>Land at exact same airport only</span>
        </label>
      </div>
    </section>
  );
}
