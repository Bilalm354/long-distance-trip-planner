"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CalendarRange,
  Check,
  Loader2,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { DestinationCard } from "@/components/DestinationCard";
import { Header } from "@/components/Header";
import { MeetingMapHero } from "@/components/MeetingMapHero";
import { SearchSummary } from "@/components/SearchSummary";
import { ShortlistDrawer } from "@/components/ShortlistDrawer";
import { StartTripVote, TripVote } from "@/components/TripVote";
import { TripDetailDrawer } from "@/components/TripDetailDrawer";
import { WeekendPriceMatrix } from "@/components/WeekendPriceMatrix";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  applyLiveOverridesToMatch,
  applyLiveOverridesToResponse,
  makeLiveLegKey,
} from "@/lib/liveOverlay";
import type { LiveCalendarTravelerResult } from "@/lib/priceMatrix";
import {
  extractRoomIdFromParams,
  findAgreedCity,
  isSameTrip,
} from "@/lib/tripVotes";
import { useRoomVotes } from "@/lib/useRoomVotes";
import { useSavedFares } from "@/lib/useSavedFares";
import { searchMeetupTrips } from "@/lib/searchEngine";
import { DEMO_TRAVELERS, isDemoTrip } from "@/lib/demoTrip";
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
  FlightLegOption,
  FlightPairing,
  HotelOption,
  LiveLegOverride,
  SavedChecklistState,
  SavedTripPlan,
  SearchQuery,
  SearchResponse,
  SerpApiQuotaInfo,
  TravelerInput,
} from "@/lib/types";
import styles from "./PlannerClient.module.css";

interface PlannerClientProps {
  initialQuery: SearchQuery;
  initialResponse: SearchResponse;
  referenceIso: string;
}

interface LiveProviderStatus {
  configured: boolean;
  provider: "serpapi" | "duffel" | "none";
  quota: SerpApiQuotaInfo | null;
}

function makeSavedId(
  slug: string,
  departDate: string,
  returnDate: string
): string {
  return `${slug}::${departDate}::${returnDate}`;
}

function makeMatrixCacheKey(
  slug: string,
  monthIso: string,
  nights: number,
  directOnly: boolean
): string {
  return `${slug}::${monthIso}::${nights}::${directOnly ? "1" : "0"}`;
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
  const [liveProviderInfo, setLiveProviderInfo] =
    useState<LiveProviderStatus | null>(null);
  const [liveOverrides, setLiveOverrides] = useState<
    Record<string, LiveLegOverride>
  >({});
  const [checkingSlugs, setCheckingSlugs] = useState<Record<string, boolean>>(
    {}
  );
  const [isBatchChecking, setIsBatchChecking] = useState(false);

  // P2 Monthly Weekend Price Matrix state
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [matrixMonthIso, setMatrixMonthIso] = useState<string>(() =>
    initialQuery.flexibleMonth && initialQuery.flexibleMonth !== "next_3_months"
      ? initialQuery.flexibleMonth
      : initialQuery.departDate.slice(0, 7)
  );
  const [matrixNights, setMatrixNights] = useState<number>(3);
  const [liveCalendarsByKey, setLiveCalendarsByKey] = useState<
    Record<string, Record<string, LiveCalendarTravelerResult>>
  >({});
  const [loadingMatrixKeys, setLoadingMatrixKeys] = useState<
    Record<string, boolean>
  >({});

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
  const [queryBeforeDemo, setQueryBeforeDemo] = useState<SearchQuery | null>(
    null
  );
  // undefined = read from URL ?room=, null = left the vote
  const [roomOverride, setRoomOverride] = useState<string | null | undefined>(
    undefined
  );
  const [isStartingVote, setIsStartingVote] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const query = useMemo(() => {
    if (userQuery) return userQuery;
    if (urlSearch) {
      return decodeSearchQueryFromParams(urlSearch, initialQuery);
    }
    return initialQuery;
  }, [userQuery, urlSearch, initialQuery]);

  const baseResponse = useMemo(() => {
    if (liveResponse && liveResponse.query === query) {
      return liveResponse;
    }
    if (!userQuery && !urlSearch) {
      return initialResponse;
    }
    return searchMeetupTrips(query, referenceIso);
  }, [
    liveResponse,
    query,
    userQuery,
    urlSearch,
    initialResponse,
    referenceIso,
  ]);

  const response = useMemo(
    () =>
      applyLiveOverridesToResponse(
        baseResponse,
        liveOverrides,
        query.sortBy,
        query.directOnly
      ),
    [baseResponse, liveOverrides, query.sortBy, query.directOnly]
  );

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
      return applyLiveOverridesToMatch(
        savedOpenedMatch,
        liveOverrides,
        query.directOnly
      );
    }
    return (
      response.matches.find((m) => m.destination.slug === targetDrawerSlug) ??
      null
    );
  }, [
    drawerSlugOverride,
    targetDrawerSlug,
    savedOpenedMatch,
    response.matches,
    liveOverrides,
    query.directOnly,
  ]);

  const {
    fares: savedFares,
    nowMs: savedFaresNowMs,
    loadMonth: loadSavedFaresMonth,
    addLiveOverrides,
  } = useSavedFares(
    query.travelers.map((t) => t.airportCode),
    query.directOnly
  );

  // Every month whose dates are on screen, including the open trip's windows
  const visibleMonths = useMemo(() => {
    const dates = response.matches.map((m) => m.departDate);
    if (activeMatch) {
      dates.push(
        activeMatch.departDate,
        ...activeMatch.alternativeWindows.map((w) => w.departDate)
      );
    }
    return [...new Set(dates.map((d) => d.slice(0, 7)))].sort().join(",");
  }, [response.matches, activeMatch]);

  useEffect(() => {
    if (!visibleMonths) return;
    for (const month of visibleMonths.split(",")) loadSavedFaresMonth(month);
  }, [visibleMonths, loadSavedFaresMonth]);

  const roomId =
    roomOverride === undefined
      ? extractRoomIdFromParams(urlSearch)
      : roomOverride;
  const room = useRoomVotes(roomId);
  const agreedSlug = roomId
    ? findAgreedCity(
        room.votes,
        response.matches.map((m) => m.destination.slug),
        query.travelers.length
      )
    : null;

  const syncUrl = useCallback(
    (nextQuery: SearchQuery, slug: string | null) => {
      // Votes are about this trip, so changing the trip leaves the room.
      const nextRoom =
        roomId && isSameTrip(query, nextQuery) ? roomId : null;
      if (nextRoom !== roomId) setRoomOverride(nextRoom);
      const encoded = encodeSearchQueryToParams(nextQuery, slug, nextRoom);
      window.history.replaceState(null, "", `?${encoded}`);
    },
    [roomId, query]
  );

  const runSearch = useCallback(
    (nextQuery: SearchQuery) => {
      setUserQuery(nextQuery);
      setLiveResponse(null);
      setSavedOpenedMatch(null);
      if (nextQuery.dateMode === "flexible") {
        if (nextQuery.flexibleMonth !== "next_3_months") {
          setMatrixMonthIso(nextQuery.flexibleMonth);
        }
      } else if (nextQuery.departDate !== query.departDate) {
        setMatrixMonthIso(nextQuery.departDate.slice(0, 7));
      }
      syncUrl(nextQuery, targetDrawerSlug);
    },
    [syncUrl, targetDrawerSlug, query.departDate]
  );

  const isDemo = isDemoTrip(query.travelers);

  function handleToggleDemo() {
    if (isDemo) {
      runSearch(queryBeforeDemo ?? initialQuery);
    } else {
      setQueryBeforeDemo(query);
      runSearch({
        ...initialQuery,
        currency: query.currency,
        travelers: DEMO_TRAVELERS,
      });
    }
  }

  // Discover configured live provider + 0-credit quota on mount
  useEffect(() => {
    let cancelled = false;
    fetch("/api/live-fares")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveProviderStatus | null) => {
        if (!cancelled && data) {
          setLiveProviderInfo(data);
        }
      })
      .catch(() => {
        // Silent fallback if status route unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Optional legacy Duffel API enrichment ONLY when Duffel is active and SerpApi is not
  useEffect(() => {
    if (liveProviderInfo?.provider !== "duffel") return;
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
  }, [liveProviderInfo?.provider, query, referenceIso]);

  const savedById = useMemo(
    () => new Map(savedTrips.map((s) => [s.id, s])),
    [savedTrips]
  );

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }

  function handleCurrencyChange(currency: Currency) {
    runSearch({ ...query, currency });
  }

  async function handleStartVote() {
    setIsStartingVote(true);
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      const payload = (await res.json().catch(() => null)) as {
        id?: string;
        error?: string;
      } | null;
      if (!res.ok || !payload?.id) {
        showToast(payload?.error ?? "Couldn't start a vote right now");
        return;
      }
      setRoomOverride(payload.id);
      const encoded = encodeSearchQueryToParams(query, null, payload.id);
      window.history.replaceState(null, "", `?${encoded}`);
    } catch {
      showToast("Couldn't start a vote. Check your connection.");
    } finally {
      setIsStartingVote(false);
    }
  }

  function handleLeaveVote() {
    setRoomOverride(null);
    const encoded = encodeSearchQueryToParams(query, targetDrawerSlug);
    window.history.replaceState(null, "", `?${encoded}`);
  }

  /** Resolves to true when the link was copied, not handed to a share sheet. */
  async function handleShareVote(): Promise<boolean> {
    const encoded = encodeSearchQueryToParams(query, null, roomId);
    const url = `${window.location.origin}${window.location.pathname}?${encoded}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Where should we meet?", url });
        return false;
      }
      await navigator.clipboard.writeText(url);
      return true;
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        showToast("Couldn't share. Copy the page address instead.");
      }
      return false;
    }
  }

  const serpApiEnabled = liveProviderInfo?.provider === "serpapi";

  async function requestLiveFares(
    targets: Array<{
      slug: string;
      departDate: string;
      returnDate: string;
      directOnly: boolean;
      legs: FlightLegOption[];
    }>,
    batchMode: boolean
  ) {
    if (targets.length === 0) return;
    const slugsToMark = targets.map((t) => t.slug);
    if (batchMode) setIsBatchChecking(true);
    setCheckingSlugs((prev) => {
      const next = { ...prev };
      for (const s of slugsToMark) next[s] = true;
      return next;
    });

    try {
      const res = await fetch("/api/live-fares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targets: targets.map((t) => ({
            slug: t.slug,
            departDate: t.departDate,
            returnDate: t.returnDate,
            directOnly: t.directOnly,
            legs: t.legs.map((l) => ({
              originCode: l.originCode,
              destAirportCode: l.destAirportCode,
              isHomeBaseZeroFlight: l.isHomeBaseZeroFlight,
            })),
          })),
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        overrides?: Record<string, LiveLegOverride>;
        quota?: SerpApiQuotaInfo | null;
        error?: string;
      } | null;

      if (payload?.quota) {
        setLiveProviderInfo((prev) =>
          prev ? { ...prev, quota: payload.quota ?? null } : prev
        );
      }

      if (!res.ok) {
        showToast(
          payload?.error ??
            `Unable to check live Google Flights fares (HTTP ${res.status})`
        );
        return;
      }

      if (payload?.overrides) {
        setLiveOverrides((prev) => ({ ...prev, ...payload.overrides }));
        addLiveOverrides(payload.overrides);
        const liveHits = Object.values(payload.overrides).filter(
          (o) => o.status === "live"
        ).length;
        const noDirectHits = Object.values(payload.overrides).filter(
          (o) => o.status === "no_direct_found"
        ).length;
        if (liveHits > 0) {
          showToast(
            batchMode
              ? `Updated ${targets.length} destinations with live Google Flights fares`
              : `Live Google Flights fares updated`
          );
        } else if (noDirectHits > 0) {
          showToast("No live direct return flights found on Google Flights for those dates");
        } else {
          showToast("Live fare check unavailable — keeping estimates");
        }
      }
    } catch {
      showToast("Network error checking live fares — keeping estimates");
    } finally {
      if (batchMode) setIsBatchChecking(false);
      setCheckingSlugs((prev) => {
        const next = { ...prev };
        for (const s of slugsToMark) delete next[s];
        return next;
      });
    }
  }

  async function handleCheckLiveCard(match: DestinationMatch) {
    await requestLiveFares(
      [
        {
          slug: match.destination.slug,
          departDate: match.departDate,
          returnDate: match.returnDate,
          directOnly: query.directOnly,
          legs: match.bestPairing.legs,
        },
      ],
      false
    );
  }

  async function handleCheckLiveWindowFromDrawer(
    match: DestinationMatch,
    departDate: string,
    returnDate: string,
    legs: FlightLegOption[]
  ) {
    await requestLiveFares(
      [
        {
          slug: match.destination.slug,
          departDate,
          returnDate,
          directOnly: query.directOnly,
          legs,
        },
      ],
      false
    );
  }

  async function handleCheckLiveTop3() {
    const topMatches = response.matches.slice(0, 3);
    if (topMatches.length === 0) return;
    await requestLiveFares(
      topMatches.map((m) => ({
        slug: m.destination.slug,
        departDate: m.departDate,
        returnDate: m.returnDate,
        directOnly: query.directOnly,
        legs: m.bestPairing.legs,
      })),
      true
    );
  }

  const getLiveMatrixForCity = useCallback(
    (slug: string, monthIso: string, nights: number) =>
      liveCalendarsByKey[
        makeMatrixCacheKey(slug, monthIso, nights, query.directOnly)
      ],
    [liveCalendarsByKey, query.directOnly]
  );

  const isMatrixLoadingForCity = useCallback(
    (slug: string, monthIso: string, nights: number) =>
      Boolean(
        loadingMatrixKeys[
          makeMatrixCacheKey(slug, monthIso, nights, query.directOnly)
        ]
      ),
    [loadingMatrixKeys, query.directOnly]
  );

  async function handleLoadLiveCityCalendar(
    slug: string,
    monthIso: string,
    nights: number
  ) {
    const key = makeMatrixCacheKey(slug, monthIso, nights, query.directOnly);
    setLoadingMatrixKeys((prev) => ({ ...prev, [key]: true }));

    try {
      const res = await fetch("/api/price-matrix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          monthIso,
          nights,
          directOnly: query.directOnly,
          travelers: query.travelers,
          referenceIso,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        calendarsByTraveler?: Record<string, LiveCalendarTravelerResult>;
        quota?: SerpApiQuotaInfo | null;
        error?: string;
      } | null;

      if (payload?.quota) {
        setLiveProviderInfo((prev) =>
          prev ? { ...prev, quota: payload.quota ?? null } : prev
        );
      }

      if (!res.ok) {
        showToast(
          payload?.error ??
            `Unable to load live calendar prices (HTTP ${res.status})`
        );
        return;
      }

      if (payload?.calendarsByTraveler) {
        setLiveCalendarsByKey((prev) => ({
          ...prev,
          [key]: payload.calendarsByTraveler!,
        }));
        const anyLive = Object.values(payload.calendarsByTraveler).some(
          (c) => c.status === "live"
        );
        showToast(
          anyLive
            ? `Loaded live monthly Google Flights calendar`
            : `No Google Flights calendar feed for this carrier — showing seasonal estimates`
        );
      }
    } catch {
      showToast("Network error loading live calendar");
    } finally {
      setLoadingMatrixKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function handleSelectMatrixWindow(
    slug: string,
    departDate: string,
    returnDate: string
  ) {
    const nextQuery: SearchQuery = {
      ...query,
      dateMode: "exact",
      departDate,
      returnDate,
      vibe: "all",
      maxBudgetGbp: 1500,
    };
    setUserQuery(nextQuery);
    setLiveResponse(null);
    setSavedOpenedMatch(null);
    setActiveHotelIdOverride(undefined);
    setActivePairingIdOverride(undefined);
    setDrawerSlugOverride(slug);
    syncUrl(nextQuery, slug);
    showToast(`Switched dates to ${departDate} – ${returnDate}`);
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
      const encoded = encodeSearchQueryToParams(query, slug, roomId);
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

  const top3UniqueUncachedCredits = useMemo(() => {
    const keys = new Set<string>();
    for (const m of response.matches.slice(0, 3)) {
      for (const leg of m.bestPairing.legs) {
        if (leg.isHomeBaseZeroFlight) continue;
        const k = makeLiveLegKey(
          leg.originCode,
          leg.destAirportCode,
          m.departDate,
          m.returnDate,
          query.directOnly
        );
        if (!liveOverrides[k]) keys.add(k);
      }
    }
    return keys.size;
  }, [response.matches, liveOverrides, query.directOnly]);

  const multiMatrixCalendarsForCurrent = useMemo(() => {
    const out: Record<string, Record<string, LiveCalendarTravelerResult>> = {};
    const suffix = `::${matrixMonthIso}::${matrixNights}::${query.directOnly ? "1" : "0"}`;
    for (const [k, v] of Object.entries(liveCalendarsByKey)) {
      if (k.endsWith(suffix)) {
        const slug = k.slice(0, k.length - suffix.length);
        out[slug] = v;
      }
    }
    return out;
  }, [liveCalendarsByKey, matrixMonthIso, matrixNights, query.directOnly]);

  const multiMatrixLoadingSlugs = useMemo(() => {
    const out: Record<string, boolean> = {};
    const suffix = `::${matrixMonthIso}::${matrixNights}::${query.directOnly ? "1" : "0"}`;
    for (const [k, v] of Object.entries(loadingMatrixKeys)) {
      if (v && k.endsWith(suffix)) {
        const slug = k.slice(0, k.length - suffix.length);
        out[slug] = true;
      }
    }
    return out;
  }, [loadingMatrixKeys, matrixMonthIso, matrixNights, query.directOnly]);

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
        {/* Meeting Map */}
        <MeetingMapHero
          matches={response.matches}
          currency={query.currency}
          onOpenDetail={handleOpenDetail}
          travelerCount={query.travelers.length}
          isDemo={isDemo}
          onToggleDemo={handleToggleDemo}
          directOnly={query.directOnly}
          savedFares={savedFares}
          savedFaresNowMs={savedFaresNowMs}
          agreedSlug={agreedSlug}
        />

        {/* Search & Filter Studio */}
        <SearchSummary
          query={query}
          referenceIso={referenceIso}
          onChange={runSearch}
        />

        {roomId ? (
          <TripVote
            key={roomId}
            roomId={roomId}
            travelers={query.travelers}
            matches={response.matches}
            agreed={
              response.matches.find((m) => m.destination.slug === agreedSlug) ??
              null
            }
            votes={room.votes}
            status={room.status}
            currency={query.currency}
            directOnly={query.directOnly}
            savedFares={savedFares}
            savedFaresNowMs={savedFaresNowMs}
            onVote={room.vote}
            onShare={handleShareVote}
            onLeave={handleLeaveVote}
            onOpenDetail={handleOpenDetail}
          />
        ) : (
          response.matches.length > 1 && (
            <StartTripVote
              isStarting={isStartingVote}
              onStart={handleStartVote}
            />
          )
        )}

        {/* Results Meta & Live Actions Bar */}
        <div className={styles.resultsBar}>
          <div className={styles.resultsMeta}>
            <p className={styles.resultsCount}>
              <strong className="mono">{response.matches.length}</strong>{" "}
              {response.matches.length === 1 ? "destination" : "destinations"}{" "}
              for <span className={styles.originInline}>{originSummary}</span>
            </p>
            {query.dateMode === "flexible" ? (
              <span className={styles.flexHint}>
                <Sparkles size={14} /> Best weekend per city
              </span>
            ) : (
              <span className={styles.seasonHint}>
                Estimated prices
              </span>
            )}
          </div>

          <div className={styles.resultsActions}>
            <button
              id="toggle-weekend-matrix-btn"
              type="button"
              className={`${styles.matrixToggleBtn} ${
                matrixOpen ? styles.matrixToggleBtnActive : ""
              }`}
              onClick={() => setMatrixOpen((prev) => !prev)}
              aria-expanded={matrixOpen}
            >
              <CalendarRange size={15} />
              <span>{matrixOpen ? "Hide Matrix" : "Weekend Matrix"}</span>
            </button>

            {serpApiEnabled && response.matches.length > 0 && (
              <button
                id="check-live-top3-btn"
                type="button"
                className={styles.liveBatchBtn}
                disabled={isBatchChecking}
                onClick={handleCheckLiveTop3}
                title="Pull live Ryanair, Jet2, easyJet & airBaltic fares from Google Flights for your top 3 ranked destinations (cached 12h)"
              >
                {isBatchChecking ? (
                  <>
                    <Loader2 size={14} className={styles.spinIcon} />
                    <span>Checking Top 3...</span>
                  </>
                ) : top3UniqueUncachedCredits === 0 ? (
                  <>
                    <Check size={14} />
                    <span>Top 3 Live Loaded</span>
                  </>
                ) : (
                  <>
                    <Zap size={14} />
                    <span>
                      Check Live Top 3 ({top3UniqueUncachedCredits} cr)
                    </span>
                  </>
                )}
              </button>
            )}

            {serpApiEnabled && liveProviderInfo?.quota && (
              <span
                id="serpapi-quota-badge"
                className={`${styles.quotaPill} mono`}
                title={`SerpApi free quota: ${liveProviderInfo.quota.left} searches left out of ${liveProviderInfo.quota.limit}/month (cached queries reuse 0 credits for 12h)`}
              >
                {liveProviderInfo.quota.left}/{liveProviderInfo.quota.limit} live
                left
              </span>
            )}
          </div>
        </div>

        {/* P2 Monthly Weekend Price Matrix Panel */}
        {matrixOpen && (
          <WeekendPriceMatrix
            mode="multi"
            query={query}
            referenceIso={referenceIso}
            monthIso={matrixMonthIso}
            nights={matrixNights}
            currency={query.currency}
            onMonthChange={setMatrixMonthIso}
            onNightsChange={setMatrixNights}
            onSelectWindow={handleSelectMatrixWindow}
            liveProviderConfigured={serpApiEnabled}
            liveCalendarsByCity={multiMatrixCalendarsForCurrent}
            loadingCitySlugs={multiMatrixLoadingSlugs}
            onLoadLiveCityCalendar={handleLoadLiveCityCalendar}
            savedFares={savedFares}
            savedFaresNowMs={savedFaresNowMs}
            onMonthShown={loadSavedFaresMonth}
          />
        )}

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
                  liveProviderConfigured={serpApiEnabled}
                  isCheckingLive={Boolean(checkingSlugs[match.destination.slug])}
                  onCheckLive={handleCheckLiveCard}
                  onOpenDetail={handleOpenDetail}
                  onToggleSave={handleToggleSaveCard}
                  directOnly={query.directOnly}
                  savedFares={savedFares}
                  savedFaresNowMs={savedFaresNowMs}
                />
              );
            })}
          </section>
        )}

        {/* Transparent Pricing Disclaimer Footer */}
        <footer className={styles.footer}>
          <p>
            <strong>How pricing works:</strong> Cards start with
            2026/27 seasonal estimates so you can filter dates, stay tiers,
            and baggage without spending API credits. Tap{" "}
            <strong>Live</strong> on any city (or open the{" "}
            <strong>Weekend Matrix</strong>) to pull real-time Ryanair, Jet2,
            easyJet &amp; airBaltic fares from Google Flights (cached for 12
            hours across GBP &amp; EUR). Every live fare is saved as a route,
            dates and price, with nothing about you, so later visits can show
            when it was last seen.
          </p>
        </footer>
      </main>

      <TripDetailDrawer
        match={activeMatch}
        query={query}
        referenceIso={referenceIso}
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
        liveProviderConfigured={serpApiEnabled}
        isCheckingLive={
          activeMatch
            ? Boolean(checkingSlugs[activeMatch.destination.slug])
            : false
        }
        onCheckLiveWindow={handleCheckLiveWindowFromDrawer}
        getLiveMatrixForCity={getLiveMatrixForCity}
        isMatrixLoadingForCity={isMatrixLoadingForCity}
        onLoadLiveMatrix={handleLoadLiveCityCalendar}
        onSelectMatrixWindow={handleSelectMatrixWindow}
        onClose={handleCloseDetail}
        onToggleSave={handleToggleSaveFromDrawer}
        onUpdateChecklist={handleUpdateChecklist}
        onCopyShareLink={handleCopyShareLink}
        savedFares={savedFares}
        savedFaresNowMs={savedFaresNowMs}
        onMonthShown={loadSavedFaresMonth}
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
