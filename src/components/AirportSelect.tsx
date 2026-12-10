"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, MapPin, Search } from "lucide-react";
import { ORIGIN_AIRPORTS, getAirportByCode } from "@/data/airports";
import styles from "./AirportSelect.module.css";

interface AirportSelectProps {
  value: string;
  onChange: (code: string) => void;
  label: string;
  id?: string;
}

export function AirportSelect({ value, onChange, label, id }: AirportSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fallbackId = useId();
  const controlId = id ?? fallbackId;

  const selected = getAirportByCode(value);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(id);
    }
  }, [open]);

  function closePopover() {
    setOpen(false);
    setQuery("");
  }

  const filtered = ORIGIN_AIRPORTS.filter((a) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.code.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.wrapper} ref={containerRef}>
      <button
        id={controlId}
        type="button"
        className={styles.trigger}
        onClick={() => {
          if (open) closePopover();
          else setOpen(true);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
      >
        <span className={`${styles.codePill} mono`}>{value}</span>
        <span className={styles.cityText}>
          {selected ? `${selected.city}` : value}
        </span>
        <ChevronDown size={15} className={styles.chevron} />
      </button>

      {open && (
        <div className={styles.popover} role="dialog" aria-label={`Choose ${label}`}>
          <div className={styles.searchWrap}>
            <Search size={14} className={styles.searchIcon} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code or city (EMA, RIX, London...)"
              className={styles.searchInput}
              aria-label="Filter airports"
            />
          </div>
          <ul className={styles.list} role="listbox">
            {filtered.length === 0 ? (
              <li className={styles.empty}>No matching origin airport</li>
            ) : (
              filtered.map((airport) => {
                const isSelected = airport.code === value;
                return (
                  <li key={airport.code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`${styles.option} ${
                        isSelected ? styles.optionActive : ""
                      }`}
                      onClick={() => {
                        onChange(airport.code);
                        closePopover();
                      }}
                    >
                      <span className={`${styles.optionCode} mono`}>
                        {airport.code}
                      </span>
                      <span className={styles.optionMeta}>
                        <span className={styles.optionCity}>
                          <MapPin size={12} /> {airport.city}
                        </span>
                        <span className={styles.optionName}>
                          {airport.name} · {airport.country}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
