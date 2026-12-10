"use client";

import { BookmarkCheck, Compass } from "lucide-react";
import type { Currency } from "@/lib/types";
import styles from "./Header.module.css";

interface HeaderProps {
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  savedCount: number;
  onOpenTripBoard: () => void;
  dataSource: "estimates" | "duffel_live";
}

export function Header({
  currency,
  onCurrencyChange,
  savedCount,
  onOpenTripBoard,
  dataSource,
}: HeaderProps) {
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
          {dataSource === "duffel_live" && (
            <span className={styles.liveTag}>Live Duffel Fares</span>
          )}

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
            >
              GBP £
            </button>
            <button
              id="currency-eur-btn"
              type="button"
              className={`${styles.currencyBtn} ${
                currency === "EUR" ? styles.currencyBtnActive : ""
              }`}
              onClick={() => onCurrencyChange("EUR")}
              aria-pressed={currency === "EUR"}
            >
              EUR €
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
