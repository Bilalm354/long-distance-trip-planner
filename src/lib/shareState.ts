import { formatMoney } from "@/lib/currency";
import {
  buildBookingHotelUrl,
  buildSkyscannerUrl,
} from "@/lib/deepLinks";
import { formatDisplayDate } from "@/lib/searchEngine";
import type {
  BaggageTier,
  Currency,
  DateMode,
  DayPreference,
  DestinationMatch,
  DestinationVibe,
  FlexibleLength,
  FlightPairing,
  HotelOption,
  HotelTier,
  SearchQuery,
  SortOption,
  TravelerInput,
} from "@/lib/types";

export function encodeSearchQueryToParams(
  query: SearchQuery,
  selectedDestSlug?: string | null,
  roomId?: string | null
): string {
  const params = new URLSearchParams();
  const travelerStr = query.travelers
    .map(
      (t) =>
        `${encodeURIComponent(t.name.trim() || "Traveler")}:${t.airportCode.toUpperCase()}:${t.baggageTier}`
    )
    .join(",");

  params.set("t", travelerStr);
  params.set("mode", query.dateMode);
  params.set("dep", query.departDate);
  params.set("ret", query.returnDate);
  params.set("fm", query.flexibleMonth);
  params.set("len", query.flexibleLength);
  params.set("day", query.dayPreference);
  params.set("vibe", query.vibe);
  params.set("tier", query.hotelTier);
  params.set("cap", String(query.maxBudgetGbp));
  params.set("gap", String(query.maxArrivalGapMins));
  if (query.sameAirportOnly) params.set("same", "1");
  if (!query.includeVisitFirstHome) params.set("h1", "0");
  if (!query.includeVisitSecondHome) params.set("h2", "0");
  if (!query.directOnly) params.set("conn", "1");
  params.set("sort", query.sortBy);
  params.set("curr", query.currency);
  if (selectedDestSlug) params.set("dest", selectedDestSlug);
  if (roomId) params.set("room", roomId);

  return params.toString();
}

export function extractDestSlugFromParams(searchString: string): string | null {
  try {
    const clean = searchString.startsWith("?")
      ? searchString.slice(1)
      : searchString;
    if (!clean) return null;
    const params = new URLSearchParams(clean);
    const dest = params.get("dest");
    return dest ? dest.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

export function decodeSearchQueryFromParams(
  searchString: string,
  fallback: SearchQuery
): SearchQuery {
  try {
    const clean = searchString.startsWith("?")
      ? searchString.slice(1)
      : searchString;
    if (!clean) return fallback;
    const params = new URLSearchParams(clean);

    const rawTravelers = params.get("t");
    let travelers: TravelerInput[] = fallback.travelers;
    if (rawTravelers) {
      const parsed = rawTravelers
        .split(",")
        .map((chunk, idx) => {
          const [rawName, rawCode, rawBag] = chunk.split(":");
          const baggageTier: BaggageTier =
            rawBag === "cabin" || rawBag === "checked" ? rawBag : "underseat";
          return {
            id: `t-${idx + 1}`,
            name: decodeURIComponent(rawName || `Traveler ${idx + 1}`),
            airportCode: (rawCode || "EMA").toUpperCase().slice(0, 3),
            baggageTier,
          };
        })
        .filter((t) => t.airportCode.length === 3);

      if (parsed.length >= 2 && parsed.length <= 4) {
        travelers = parsed;
      }
    }

    const mode = (params.get("mode") as DateMode) || fallback.dateMode;
    const dep = params.get("dep") || fallback.departDate;
    const ret = params.get("ret") || fallback.returnDate;
    const fm = params.get("fm") || fallback.flexibleMonth;
    const len =
      (params.get("len") as FlexibleLength) || fallback.flexibleLength;
    const day =
      (params.get("day") as DayPreference) || fallback.dayPreference;
    const vibe =
      (params.get("vibe") as DestinationVibe) || fallback.vibe;
    const rawTier = params.get("tier") as HotelTier | null;
    const hotelTier: HotelTier =
      rawTier === "budget" || rawTier === "boutique" || rawTier === "splurge"
        ? rawTier
        : fallback.hotelTier;
    const cap = Number(params.get("cap") || fallback.maxBudgetGbp);
    const gap = Number(params.get("gap") || fallback.maxArrivalGapMins);
    const sortBy = (params.get("sort") as SortOption) || fallback.sortBy;
    const currency =
      (params.get("curr") as Currency) || fallback.currency;

    return {
      travelers,
      dateMode: mode === "flexible" ? "flexible" : "exact",
      departDate: /^\d{4}-\d{2}-\d{2}$/.test(dep) ? dep : fallback.departDate,
      returnDate: /^\d{4}-\d{2}-\d{2}$/.test(ret) ? ret : fallback.returnDate,
      flexibleMonth: fm,
      flexibleLength: ["weekend", "long_weekend", "short_break", "week"].includes(
        len
      )
        ? len
        : fallback.flexibleLength,
      dayPreference: ["any", "fri_mon", "thu_sun", "midweek"].includes(day)
        ? day
        : fallback.dayPreference,
      vibe: ["all", "city_break", "budget_gem", "warm_sun", "foodie"].includes(
        vibe
      )
        ? vibe
        : fallback.vibe,
      hotelTier,
      maxBudgetGbp: Number.isFinite(cap) ? cap : fallback.maxBudgetGbp,
      maxArrivalGapMins: Number.isFinite(gap) ? gap : fallback.maxArrivalGapMins,
      sameAirportOnly: params.get("same") === "1",
      includeVisitFirstHome: params.has("h1")
        ? params.get("h1") === "1"
        : fallback.includeVisitFirstHome,
      includeVisitSecondHome: params.has("h2")
        ? params.get("h2") === "1"
        : params.has("home")
          ? params.get("home") === "1"
          : fallback.includeVisitSecondHome,
      directOnly: params.get("conn") !== "1",
      sortBy,
      currency: currency === "EUR" ? "EUR" : "GBP",
    };
  } catch {
    return fallback;
  }
}

export function buildWhatsAppSummary(
  match: DestinationMatch,
  pairing: FlightPairing,
  hotel: HotelOption,
  currency: Currency,
  shareUrl?: string
): string {
  const hotelTotal = hotel.nightlyGbp * match.nights;
  const combinedTotal = pairing.combinedFlightCostGbp + hotelTotal;
  const topDeal = match.destination.foodDeals[0];
  const isLive =
    match.dataSource === "serpapi_live" || match.dataSource === "duffel_live";

  const lines: string[] = [
    `Trip idea: ${match.destination.city}, ${match.destination.country}`,
    `Dates: ${formatDisplayDate(match.departDate)} – ${formatDisplayDate(match.returnDate)} (${match.nights} nights)`,
    `${isLive ? "Live combined total" : "Estimated combined total"}: ${formatMoney(combinedTotal, currency)} (${formatMoney(Math.round(combinedTotal / Math.max(1, pairing.legs.length)), currency)} each)`,
    "",
    "Flights:",
  ];

  for (const leg of pairing.legs) {
    if (leg.isHomeBaseZeroFlight) {
      lines.push(
        `- ${leg.travelerName}: Already in ${leg.originCode} (${formatMoney(0, currency)} flight)`
      );
    } else {
      const link = buildSkyscannerUrl(
        leg.originCode,
        leg.destAirportCode,
        match.departDate,
        match.returnDate,
        leg.isDirect,
        currency
      );
      const legIsLive =
        leg.pricingSource === "serpapi_live" ||
        leg.pricingSource === "duffel_live";
      lines.push(
        `- ${leg.travelerName}: ${leg.originCode} → ${leg.destAirportCode} (${leg.airline}${leg.flightCode ? ` ${leg.flightCode}` : ""}, ${legIsLive ? "lands" : "est. lands"} ${leg.arriveLocal}) ${legIsLive ? "live" : "est."} ${formatMoney(leg.totalFlightGbp, currency)} | ${link}`
      );
    }
  }

  lines.push(
    pairing.sameAirport
      ? `Arrival sync: Land ${pairing.arrivalGapMinutes} min apart at ${pairing.arrivalAirports[0]}`
      : `Arrival note: Split airports (${pairing.arrivalAirports.join(" & ")}), ${pairing.arrivalGapMinutes} min apart`
  );

  lines.push("");
  lines.push(
    `Stay (${hotel.tierLabel}): ${hotel.name} in ${hotel.neighborhood} (~${formatMoney(hotelTotal, currency)} total)`
  );
  lines.push(
    `Hotel search: ${buildBookingHotelUrl(match.destination.city, match.destination.country, match.departDate, match.returnDate, pairing.legs.length)}`
  );

  if (topDeal) {
    lines.push("");
    lines.push(
      `Food deal pick: ${topDeal.venueName} (${topDeal.discountBadge} via ${topDeal.provider})`
    );
  }

  if (shareUrl) {
    lines.push("");
    lines.push(`Open full planner: ${shareUrl}`);
  }

  return lines.join("\n");
}
