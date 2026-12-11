import { getUpcomingDefaultDates } from "@/lib/searchEngine";
import type { SearchQuery } from "@/lib/types";

export function buildDefaultSearchQuery(referenceIso: string): SearchQuery {
  const { departDate, returnDate } = getUpcomingDefaultDates(referenceIso);
  return {
    travelers: [
      {
        id: "t-1",
        name: "Bilal",
        airportCode: "EMA",
        baggageTier: "underseat",
      },
      {
        id: "t-2",
        name: "Anoushka",
        airportCode: "RIX",
        baggageTier: "underseat",
      },
    ],
    dateMode: "exact",
    departDate,
    returnDate,
    flexibleMonth: "next_3_months",
    flexibleLength: "long_weekend",
    dayPreference: "fri_mon",
    vibe: "all",
    hotelTier: "budget",
    maxBudgetGbp: 1500,
    maxArrivalGapMins: 0,
    sameAirportOnly: false,
    includeVisitFirstHome: true,
    includeVisitSecondHome: true,
    directOnly: true,
    sortBy: "best_match",
    currency: "GBP",
  };
}
