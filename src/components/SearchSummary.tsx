"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { SearchBar } from "@/components/SearchBar";
import {
  formatDisplayDate,
  getFlexibleMonthOptions,
} from "@/lib/searchEngine";
import type { SearchQuery } from "@/lib/types";
import styles from "./SearchSummary.module.css";

interface SearchSummaryProps {
  query: SearchQuery;
  referenceIso: string;
  onChange: (next: SearchQuery) => void;
}

/** One line describing the trip; the full form opens underneath it. */
export function SearchSummary({
  query,
  referenceIso,
  onChange,
}: SearchSummaryProps) {
  const [open, setOpen] = useState(false);

  const when =
    query.dateMode === "exact"
      ? `${formatDisplayDate(query.departDate)} to ${formatDisplayDate(query.returnDate)}`
      : (getFlexibleMonthOptions(referenceIso).find(
          (o) => o.value === query.flexibleMonth
        )?.label ?? "Flexible dates");

  return (
    <div className={styles.wrap}>
      <button
        id="edit-search-btn"
        type="button"
        className={styles.bar}
        aria-expanded={open}
        aria-controls="search-panel"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.text}>
          <span className={styles.who}>
            {query.travelers
              .map((t) => `${t.name || "Traveller"} (${t.airportCode})`)
              .join(" + ")}
          </span>
          <span className={styles.when}>{when}</span>
        </span>
        <span className={styles.edit}>
          <SlidersHorizontal size={15} aria-hidden="true" />
          {open ? "Done" : "Change trip"}
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={open ? styles.chevronOpen : undefined}
          />
        </span>
      </button>

      <div id="search-panel" hidden={!open}>
        <SearchBar
          query={query}
          referenceIso={referenceIso}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
