"use client";

import { BookmarkCheck, Compass } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { Currency, DataSource } from "@/lib/types";
import styles from "./Header.module.css";

interface HeaderProps {
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  savedCount: number;
  onOpenTripBoard: () => void;
  dataSource: DataSource;
}

const THEMES = [
  {
    id: "duo",
    label: "Blue and pink",
    color: "linear-gradient(135deg, #2448e6 50%, #e6317f 50%)",
  },
  { id: "rose", label: "Rose", color: "#e6317f" },
  { id: "sky", label: "Sky", color: "#1b84e0" },
];

const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  return () => {
    themeListeners.delete(cb);
  };
}

export function Header({
  currency,
  onCurrencyChange,
  savedCount,
  onOpenTripBoard,
  dataSource,
}: HeaderProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.getAttribute("data-theme") || "duo",
    () => "duo",
  );

  function pickTheme(id: string) {
    const root = document.documentElement;
    if (id === "duo") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", id);
    try {
      localStorage.setItem("twoway-theme", id);
    } catch {}
    themeListeners.forEach((l) => l());
  }

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <span className={styles.logoMark} aria-hidden="true">
            <Compass size={19} strokeWidth={2.1} />
          </span>
          <div className={styles.brandText}>
            <span className={styles.brandName}>TwoWay</span>
            <span className={styles.brandTag}>Meet-in-the-middle planner</span>
          </div>
        </div>

        <div className={styles.actions}>
          {dataSource === "serpapi_live" && (
            <span className={styles.liveTag}>Live Google Flights</span>
          )}
          {dataSource === "mixed_live" && (
            <span className={styles.liveTag}>Live + Est. Fares</span>
          )}
          {dataSource === "duffel_live" && (
            <span className={styles.liveTag}>Live Duffel Fares</span>
          )}

          <div className={styles.themeGroup} role="group" aria-label="Colour theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`${styles.themeDot} ${
                  theme === t.id ? styles.themeDotActive : ""
                }`}
                style={{ background: t.color }}
                onClick={() => pickTheme(t.id)}
                aria-pressed={theme === t.id}
                aria-label={t.label}
                title={t.label}
              />
            ))}
          </div>

          <div
            className={styles.currencyGroup}
            role="group"
            aria-label="Currency selector"
          >
            <button
              id="currency-gbp-btn"
              type="button"
              className={`${styles.currencyBtn} ${
                currency === "GBP" ? styles.currencyBtnActive : ""
              }`}
              onClick={() => onCurrencyChange("GBP")}
              aria-pressed={currency === "GBP"}
              aria-label="GBP £"
            >
              <span className={styles.currCode}>GBP </span>£
            </button>
            <button
              id="currency-eur-btn"
              type="button"
              className={`${styles.currencyBtn} ${
                currency === "EUR" ? styles.currencyBtnActive : ""
              }`}
              onClick={() => onCurrencyChange("EUR")}
              aria-pressed={currency === "EUR"}
              aria-label="EUR €"
            >
              <span className={styles.currCode}>EUR </span>€
            </button>
          </div>

          <button
            id="open-trip-board-btn"
            type="button"
            className={styles.boardBtn}
            onClick={onOpenTripBoard}
          >
            <BookmarkCheck size={16} />
            <span>Trip Board</span>
            <span className={`${styles.countBadge} mono`}>{savedCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
