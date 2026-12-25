import { formatMoney } from "@/lib/currency";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import {
  isBookableMonth,
  isBookableWindow,
  isKnownOrigin,
} from "@/lib/liveFareGuard";
import { formatDisplayDate, searchMeetupTrips } from "@/lib/searchEngine";
import {
  decodeSearchQueryFromParams,
  encodeSearchQueryToParams,
  extractDestSlugFromParams,
} from "@/lib/shareState";
import type { DestinationMatch, SearchQuery } from "@/lib/types";

const MAX_NAME_LENGTH = 14;

export interface SharePreview {
  match: DestinationMatch;
  query: SearchQuery;
  city: string;
  /** What the price covers. Staying at someone's home needs no hotel. */
  covers: string;
  title: string;
  description: string;
  imagePath: string;
}

/**
 * What a shared link should show in a chat app. Links are typed by anyone, so
 * unknown airports and past dates return null and get the general preview.
 */
export function getSharePreview(
  searchString: string,
  todayIso: string
): SharePreview | null {
  const decoded = decodeSearchQueryFromParams(
    searchString,
    buildDefaultSearchQuery(todayIso)
  );
  const datesAreValid =
    decoded.dateMode === "exact"
      ? isBookableWindow(decoded.departDate, decoded.returnDate, todayIso)
      : decoded.flexibleMonth === "next_3_months" ||
        isBookableMonth(decoded.flexibleMonth, todayIso);
  if (
    !datesAreValid ||
    !decoded.travelers.every((t) => isKnownOrigin(t.airportCode))
  ) {
    return null;
  }

  const query: SearchQuery = {
    ...decoded,
    travelers: decoded.travelers.map((t) => ({
      ...t,
      name: t.name.slice(0, MAX_NAME_LENGTH),
    })),
  };
  const { matches } = searchMeetupTrips(query, todayIso);
  const slug = extractDestSlugFromParams(searchString);
  const match =
    matches.find((m) => m.destination.slug === slug) ??
    matches.find((m) => !m.destination.homeVisitAirportCode) ??
    matches[0];
  if (!match) return null;

  // "East Midlands (Your Home)" only makes sense to the person who lives there.
  const city = match.destination.city.replace(/ \(.*\)$/, "");
  const covers =
    match.defaultHotel.nightlyGbp > 0 ? "flights and hotel" : "flights only";
  const price = formatMoney(match.combinedTotalGbp, query.currency);
  const dates = `${formatDisplayDate(match.departDate)} to ${formatDisplayDate(match.returnDate)}`;
  return {
    match,
    query,
    city,
    covers,
    title: `Meet in ${city} for about ${price}`,
    description: `${dates}. Estimated for ${query.travelers.length} people, ${covers}.`,
    imagePath: `/api/og?${encodeSearchQueryToParams(query, match.destination.slug)}`,
  };
}
