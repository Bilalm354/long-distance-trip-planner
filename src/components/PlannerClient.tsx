"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { DestinationCard } from "@/components/DestinationCard";
import { Header } from "@/components/Header";
import { SearchBar } from "@/components/SearchBar";
import { ShortlistDrawer } from "@/components/ShortlistDrawer";
import { TripDetailDrawer } from "@/components/TripDetailDrawer";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { searchMeetupTrips } from "@/lib/searchEngine";
import {
  decodeSearchQueryFromParams,
  encodeSearchQueryToParams,
  extractDestSlugFromParams,
} from "@/lib/shareState";
import {
  getTripBoardServerSnapshot,
  getTripBoardSnapshot,
  subscribeTripBoard,
  writeTripBoard,
} from "@/lib/tripBoardStore";
import type {
  Currency,
  DestinationMatch,
  FlightPairing,
  HotelOption,
  SavedChecklistState,
  SavedTripPlan,
  SearchQuery,
  SearchResponse,
  TravelerInput,
} from "@/lib/types";
import styles from "./PlannerClient.module.css";

interface PlannerClientProps {
  initialQuery: SearchQuery;
  initialResponse: SearchResponse;
  referenceIso: string;
}

function makeSavedId(
  slug: string,
  departDate: string,
  returnDate: string
): string {
  return `${slug}::${departDate}::${returnDate}`;
}

function createEmptyChecklist(travelers: TravelerInput[]): SavedChecklistState {
  const flightBookedByTraveler: SavedChecklistState["flightBookedByTraveler"] =
    {};
  for (const t of travelers) {
    flightBookedByTraveler[t.id] = { booked: false, reference: "" };
  }
  return {
    flightBookedByTraveler,
    hotelBooked: false,
    hotelNote: "",
    foodDealBooked: false,
    notes: "",
    actualCosts: {
      flightByTraveler: {},
      hotel: "",
      hotelPaidByTravelerId: travelers[0]?.id ?? "t-1",
    },
  };
}

function subscribeUrlSearch(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function getUrlSearchSnapshot(): string {
  return typeof window !== "undefined" ? window.location.search : "";
}

function getUrlSearchServerSnapshot(): string {
  return "";
}

export function PlannerClient({
  initialQuery,
  initialResponse,
  referenceIso,
}: PlannerClientProps) {
  const urlSearch = useSyncExternalStore(
    subscribeUrlSearch,
    getUrlSearchSnapshot,
    getUrlSearchServerSnapshot
  );

  const savedTrips = useSyncExternalStore(
    subscribeTripBoard,
    getTripBoardSnapshot,
    getTripBoardServerSnapshot
  );

  const [userQuery, setUserQuery] = useState<SearchQuery | null>(null);
  const [liveResponse, setLiveResponse] = useState<SearchResponse | null>(null);

  // undefined = read from URL ?dest=, null = explicitly closed, string = open slug
  const [drawerSlugOverride, setDrawerSlugOverride] = useState<
    string | null | undefined
  >(undefined);
  const [savedOpenedMatch, setSavedOpenedMatch] =
    useState<DestinationMatch | null>(null);
  const [activeHotelIdOverride, setActiveHotelIdOverride] = useState<
    string | undefined
  >(undefined);
  const [activePairingIdOverride, setActivePairingIdOverride] = useState<
    string | undefined
  >(undefined);
  const [boardOpen, setBoardOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const query = useMemo(() => {
    if (userQuery) return userQuery;
    if (urlSearch) {
      return decodeSearchQueryFromParams(urlSearch, initialQuery);
    }
    return initialQuery;
  }, [userQuery, urlSearch, initialQuery]);

  const response = useMemo(() => {
    if (liveResponse && liveResponse.query === query) {
      return liveResponse;
    }
    if (!userQuery && !urlSearch) {
      return initialResponse;
    }
    return searchMeetupTrips(query, referenceIso);
  }, [liveResponse, query, userQuery, urlSearch, initialResponse, referenceIso]);

  const urlDestSlug = useMemo(
    () => extractDestSlugFromParams(urlSearch),
    [urlSearch]
  );

  const targetDrawerSlug =
    drawerSlugOverride === undefined ? urlDestSlug : drawerSlugOverride;

  const activeMatch = useMemo(() => {
    if (drawerSlugOverride === null || !targetDrawerSlug) return null;
    if (
      savedOpenedMatch &&
      savedOpenedMatch.destination.slug === targetDrawerSlug
    ) {
      return savedOpenedMatch;
    }
    return (
      response.matches.find((m) => m.destination.slug === targetDrawerSlug) ??
      null
    );
  }, [drawerSlugOverride, targetDrawerSlug, savedOpenedMatch, response.matches]);

  const syncUrl = useCallback(
    (nextQuery: SearchQuery, slug: string | null) => {
      if (typeof window !== "undefined") {
        const encoded = encodeSearchQueryToParams(nextQuery, slug);
        window.history.replaceState(null, "", `?${encoded}`);
      }
    },
    []
  );

  const runSearch = useCallback(
    (nextQuery: SearchQuery) => {
      setUserQuery(nextQuery);
      setLiveResponse(null);
      setSavedOpenedMatch(null);
      syncUrl(nextQuery, targetDrawerSlug);
    },
    [syncUrl, targetDrawerSlug]
  );

  // Optional live Duffel API enrichment when token is configured server-side
  useEffect(() => {
    if (query.dateMode !== "exact") return;
    const controller = new AbortController();

    fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, referenceIso }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SearchResponse | null) => {
        if (data && data.dataSource === "duffel_live") {
          setLiveResponse({ ...data, query });
        }
      })
      .catch(() => {
        // Silent fallback to instant local estimates
      });

    return () => controller.abort();
  }, [query, referenceIso]);

  const savedById = useMemo(
    () => new Map(savedTrips.map((s) => [s.id, s])),
    [savedTrips]
  );

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  }

  function handleCurrencyChange(currency: Currency) {
    runSearch({ ...query, currency });
  }

  function handleToggleSaveCard(match: DestinationMatch) {
    const id = makeSavedId(
      match.destination.slug,
      match.departDate,
      match.returnDate
    );
    if (savedById.has(id)) {
      writeTripBoard(savedTrips.filter((item) => item.id !== id));
      showToast(`Removed ${match.destination.city} from Trip Board`);
    } else {
      const newPlan: SavedTripPlan = {
        id,
        slug: match.destination.slug,
        city: match.destination.city,
        country: match.destination.country,
        departDate: match.departDate,
        returnDate: match.returnDate,
        nights: match.nights,
        travelersSnapshot: query.travelers,
        selectedPairingId: match.bestPairing.id,
        selectedHotelId: match.defaultHotel.id,
        combinedTotalGbp: match.combinedTotalGbp,
        arrivalGapMinutes: match.bestPairing.arrivalGapMinutes,
        sameAirport: match.bestPairing.sameAirport,
        savedAtIso: new Date().toISOString(),
        checklist: createEmptyChecklist(query.travelers),
      };
      writeTripBoard([newPlan, ...savedTrips]);
      showToast(`Saved ${match.destination.city} to Trip Board`);
    }
  }

  function handleToggleSaveFromDrawer(
    match: DestinationMatch,
    selectedPairing: FlightPairing,
    selectedHotel: HotelOption,
    checklist: SavedChecklistState
  ) {
    const id = makeSavedId(
      match.destination.slug,
      match.departDate,
      match.returnDate
    );
    const total =
      selectedPairing.combinedFlightCostGbp +
      selectedHotel.nightlyGbp * match.nights;

    if (savedById.has(id)) {
      writeTripBoard(savedTrips.filter((item) => item.id !== id));
      showToast(`Removed ${match.destination.city} from Trip Board`);
    } else {
      const newPlan: SavedTripPlan = {
        id,
        slug: match.destination.slug,
        city: match.destination.city,
        country: match.destination.country,
        departDate: match.departDate,
        returnDate: match.returnDate,
        nights: match.nights,
        travelersSnapshot: query.travelers,
        selectedPairingId: selectedPairing.id,
        selectedHotelId: selectedHotel.id,
        combinedTotalGbp: total,
        arrivalGapMinutes: selectedPairing.arrivalGapMinutes,
        sameAirport: selectedPairing.sameAirport,
        savedAtIso: new Date().toISOString(),
        checklist,
      };
      writeTripBoard([newPlan, ...savedTrips]);
      showToast(`Saved ${match.destination.city} to Trip Board`);
    }
  }

  function handleUpdateChecklist(
    match: DestinationMatch,
    selectedPairing: FlightPairing,
    selectedHotel: HotelOption,
    checklist: SavedChecklistState
  ) {
    const id = makeSavedId(
      match.destination.slug,
      match.departDate,
      match.returnDate
    );
    const total =
      selectedPairing.combinedFlightCostGbp +
      selectedHotel.nightlyGbp * match.nights;

    const exists = savedTrips.some((item) => item.id === id);
    if (!exists) {
      const autoSaved: SavedTripPlan = {
        id,
        slug: match.destination.slug,
        city: match.destination.city,
        country: match.destination.country,
        departDate: match.departDate,
        returnDate: match.returnDate,
        nights: match.nights,
        travelersSnapshot: query.travelers,
        selectedPairingId: selectedPairing.id,
        selectedHotelId: selectedHotel.id,
        combinedTotalGbp: total,
        arrivalGapMinutes: selectedPairing.arrivalGapMinutes,
        sameAirport: selectedPairing.sameAirport,
        savedAtIso: new Date().toISOString(),
        checklist,
      };
      writeTripBoard([autoSaved, ...savedTrips]);
      return;
    }

    writeTripBoard(
      savedTrips.map((item) =>
        item.id === id
          ? {
              ...item,
              selectedPairingId: selectedPairing.id,
              selectedHotelId: selectedHotel.id,
              combinedTotalGbp: total,
              checklist,
            }
          : item
      )
    );
  }

  function handleOpenDetail(match: DestinationMatch) {
    setActiveHotelIdOverride(undefined);
    setActivePairingIdOverride(undefined);
    setSavedOpenedMatch(null);
    setDrawerSlugOverride(match.destination.slug);
    syncUrl(query, match.destination.slug);
  }

  function handleCloseDetail() {
    setDrawerSlugOverride(null);
    setSavedOpenedMatch(null);
    syncUrl(query, null);
  }

  function handleOpenSavedTrip(saved: SavedTripPlan) {
    const exactMatch = response.matches.find(
      (m) =>
        m.destination.slug === saved.slug &&
        m.departDate === saved.departDate &&
        m.returnDate === saved.returnDate
    );
    if (exactMatch) {
      setActiveHotelIdOverride(saved.selectedHotelId);
      setActivePairingIdOverride(saved.selectedPairingId);
      setSavedOpenedMatch(null);
      setDrawerSlugOverride(saved.slug);
      setBoardOpen(false);
      syncUrl(query, saved.slug);
      return;
    }

    const recomputed = searchMeetupTrips(
      {
        ...query,
        travelers: saved.travelersSnapshot,
        dateMode: "exact",
        departDate: saved.departDate,
        returnDate: saved.returnDate,
        vibe: "all",
        maxBudgetGbp: 1500,
        maxArrivalGapMins: 0,
        sameAirportOnly: false,
        includeVisitFirstHome: true,
        includeVisitSecondHome: true,
        directOnly: false,
      },
      referenceIso
    );
    const found = recomputed.matches.find(
      (m) => m.destination.slug === saved.slug
    );
    if (found) {
      setActiveHotelIdOverride(saved.selectedHotelId);
      setActivePairingIdOverride(saved.selectedPairingId);
      setSavedOpenedMatch(found);
      setDrawerSlugOverride(found.destination.slug);
      setBoardOpen(false);
      syncUrl(query, found.destination.slug);
    }
  }

  async function handleCopyShareLink(slug: string) {
    try {
      const encoded = encodeSearchQueryToParams(query, slug);
      const url = `${window.location.origin}${window.location.pathname}?${encoded}`;
      window.history.replaceState(null, "", `?${encoded}`);
      await navigator.clipboard.writeText(url);
    } catch {
      // Ignore if clipboard blocked
    }
  }

  function resetAllFilters() {
    setDrawerSlugOverride(null);
    setSavedOpenedMatch(null);
    const fresh = buildDefaultSearchQuery(referenceIso);
    setUserQuery(fresh);
    setLiveResponse(null);
    syncUrl(fresh, null);
  }

  const originSummary = query.travelers
    .map((t) => `${t.name || "Traveler"} (${t.airportCode})`)
    .join(" + ");

  const activeSavedEntry = activeMatch
    ? savedById.get(
        makeSavedId(
          activeMatch.destination.slug,
          activeMatch.departDate,
          activeMatch.returnDate
        )
      )
    : undefined;

  return (
    <div className={styles.page}>
      <Header
        currency={query.currency}
        onCurrencyChange={handleCurrencyChange}
        savedCount={savedTrips.length}
        onOpenTripBoard={() => setBoardOpen(true)}
        dataSource={response.dataSource}
      />

      <main className={`container ${styles.main}`}>
        {/* Editorial Intro */}
        <section className={styles.heroIntro}>
          <h1 className={styles.headline}>
            Plan one trip from two airports.
          </h1>
          <p className={styles.subheadline}>
            Enter everyone&apos;s home airport once, search exact or flexible
            dates, and rank destinations by{" "}
            <strong>combined flights + shared hotel</strong>, synced arrival
            times, and local food deals.
          </p>
        </section>

        {/* Search & Filter Studio */}
        <SearchBar
          query={query}
          referenceIso={referenceIso}
          onChange={runSearch}
        />

        {/* Results Meta Bar */}
        <div className={styles.resultsBar}>
          <p className={styles.resultsCount}>
            <strong className="mono">{response.matches.length}</strong>{" "}
            {response.matches.length === 1 ? "destination" : "destinations"} for{" "}
            <span className={styles.originInline}>{originSummary}</span>
          </p>
          {query.dateMode === "flexible" ? (
            <span className={styles.flexHint}>
              <Sparkles size={14} /> Showing cheapest &amp; best-synced window per
              city
            </span>
          ) : (
            <span className={styles.seasonHint}>
              Verified seasonal routes · Try Flexible Dates for more windows
            </span>
          )}
        </div>

        {/* Destination Results Grid */}
        {response.matches.length === 0 ? (
          <div className={styles.emptyBox}>
            <h2>No destinations match all active filters</h2>
            <p>
              Try widening your combined budget slider, allowing split city
              airports (e.g. Rome CIA &amp; FCO), or toggling off strict arrival
              limits.
            </p>
            <button
              id="reset-filters-btn"
              type="button"
              className="btn-primary"
              onClick={resetAllFilters}
            >
              <RotateCcw size={15} />
              <span>Reset to EMA + RIX defaults</span>
            </button>
          </div>
        ) : (
          <section
            className={styles.grid}
            aria-label="Ranked meetup destinations"
          >
            {response.matches.map((match) => {
              const savedId = makeSavedId(
                match.destination.slug,
                match.departDate,
                match.returnDate
              );
              return (
                <DestinationCard
                  key={match.destination.slug}
                  match={match}
                  currency={query.currency}
                  isSaved={savedById.has(savedId)}
                  isFlexibleMode={query.dateMode === "flexible"}
                  onOpenDetail={handleOpenDetail}
                  onToggleSave={handleToggleSaveCard}
                />
              );
            })}
          </section>
        )}

        {/* Transparent MVP Disclaimer Footer */}
        <footer className={styles.footer}>
          <p>
            <strong>How pricing works:</strong> Cards show verified 2026/27
            UK/Baltic seasonal direct routes and modeled fare estimates
            (including baggage selections) so you can compare combined trip costs
            instantly without logins. Tap{" "}
            <strong>Plan &amp; Book Trip</strong> on any city to check live seats
            and fares directly on Ryanair, airBaltic, Jet2, Google Flights,
            Skyscanner, Booking.com, Google Hotels, and TheFork.
          </p>
        </footer>
      </main>

      <TripDetailDrawer
        match={activeMatch}
        currency={query.currency}
        emptyChecklist={createEmptyChecklist(query.travelers)}
        getSavedTrip={(slug, departDate, returnDate) =>
          savedById.get(makeSavedId(slug, departDate, returnDate))
        }
        initialHotelId={
          activeHotelIdOverride ?? activeSavedEntry?.selectedHotelId
        }
        initialPairingId={
          activePairingIdOverride ?? activeSavedEntry?.selectedPairingId
        }
        onClose={handleCloseDetail}
        onToggleSave={handleToggleSaveFromDrawer}
        onUpdateChecklist={handleUpdateChecklist}
        onCopyShareLink={handleCopyShareLink}
      />

      <ShortlistDrawer
        open={boardOpen}
        savedTrips={savedTrips}
        currency={query.currency}
        onClose={() => setBoardOpen(false)}
        onOpenSavedTrip={handleOpenSavedTrip}
        onRemoveSavedTrip={(id) =>
          writeTripBoard(savedTrips.filter((item) => item.id !== id))
        }
      />

      {toastMessage && (
        <div className={styles.toast} role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
