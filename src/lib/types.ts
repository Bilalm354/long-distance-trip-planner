export type BaggageTier = "underseat" | "cabin" | "checked";

export type DateMode = "exact" | "flexible";

export type FlexibleLength =
  | "weekend"
  | "long_weekend"
  | "short_break"
  | "week";

export type DayPreference = "any" | "fri_mon" | "thu_sun" | "midweek";

export type Currency = "GBP" | "EUR";

export type DestinationVibe =
  | "all"
  | "city_break"
  | "budget_gem"
  | "warm_sun"
  | "foodie";

export type SortOption =
  | "best_match"
  | "cheapest"
  | "best_sync"
  | "shortest_flight"
  | "warmest";

export type HotelTier = "budget" | "boutique" | "splurge";

export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  timezone: string;
  region: "UK" | "Baltics" | "Europe";
  isOriginPreset: boolean;
}

export interface TravelerInput {
  id: string;
  name: string;
  airportCode: string;
  baggageTier: BaggageTier;
}

export interface SearchQuery {
  travelers: TravelerInput[];
  dateMode: DateMode;
  departDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  flexibleMonth: string; // "next_3_months" | "YYYY-MM"
  flexibleLength: FlexibleLength;
  dayPreference: DayPreference;
  vibe: DestinationVibe;
  hotelTier: HotelTier;
  maxBudgetGbp: number; // >= 1500 treated as no upper cap
  maxArrivalGapMins: number; // 0 = any
  sameAirportOnly: boolean;
  includeVisitFirstHome: boolean;
  includeVisitSecondHome: boolean;
  directOnly: boolean;
  sortBy: SortOption;
  currency: Currency;
}

export interface RouteScheduleSlot {
  airline: string;
  flightCodePrefix: string;
  typicalFlightCode?: string;
  departLocal: string; // HH:MM
  arriveLocal: string; // HH:MM
  durationMins: number;
  operatingDays: number[]; // 0 (Sun) - 6 (Sat)
  fareMultiplier?: number;
}

export interface RouteTemplate {
  originCode: string;
  destAirportCode: string;
  destCitySlug: string;
  seasonalMonths: number[]; // 1..12
  baseReturnFareGbp: number;
  slots: RouteScheduleSlot[];
  bagFeesGbp: {
    cabin: number;
    checked: number;
  };
  isDirect: boolean;
  isEstimatedHubFallback?: boolean;
}

export interface HotelOption {
  id: string;
  tier: HotelTier;
  tierLabel: string;
  name: string;
  neighborhood: string;
  nightlyGbp: number;
  rating: number;
  reviewCount: number;
  highlights: string[];
  distanceFromCenter: string;
}

export interface FoodDeal {
  id: string;
  provider: "TheFork" | "NeoTaste" | "First Table" | "Local Deal";
  title: string;
  venueName: string;
  neighborhood: string;
  discountBadge: string;
  typicalSpendForTwoGbp: number;
  description: string;
  dealWindow: string;
  mapQuery: string;
}

export interface Destination {
  slug: string;
  city: string;
  country: string;
  primaryAirportCode: string;
  airportCodes: string[];
  vibe: Exclude<DestinationVibe, "all">;
  tagline: string;
  image: string;
  coords: {
    lat: number;
    lng: number;
  };
  monthlyTempC: number[]; // 12 items, Jan=0..Dec=11
  schengen: boolean;
  entryNote: string;
  meetingTip?: string;
  homeVisitAirportCode?: string;
  homeBaseAirportCodes?: string[];
  hotels: HotelOption[];
  foodDeals: FoodDeal[];
}

export interface FlightLegOption {
  travelerId: string;
  travelerName: string;
  originCode: string;
  destAirportCode: string;
  airline: string;
  flightCode: string;
  departLocal: string;
  arriveLocal: string;
  durationMins: number;
  baseReturnGbp: number;
  baggageFeeGbp: number;
  totalFlightGbp: number;
  isDirect: boolean;
  isHomeBaseZeroFlight?: boolean;
  isEstimatedHubFallback?: boolean;
}

export interface FlightPairing {
  id: string;
  label: string;
  legs: FlightLegOption[];
  arrivalGapMinutes: number;
  sameAirport: boolean;
  arrivalAirports: string[];
  combinedFlightCostGbp: number;
  durationFairnessMins: number;
  pairingScore: number;
}

export interface DateWindowCandidate {
  departDate: string;
  returnDate: string;
  nights: number;
  bestPairing: FlightPairing;
  defaultHotelTotalGbp: number;
  combinedTotalGbp: number;
  perPersonAvgGbp: number;
  matchScore: number;
}

export interface DestinationMatch {
  destination: Destination;
  departDate: string;
  returnDate: string;
  nights: number;
  bestPairing: FlightPairing;
  alternativePairings: FlightPairing[];
  alternativeWindows: DateWindowCandidate[];
  defaultHotel: HotelOption;
  combinedTotalGbp: number;
  perPersonAvgGbp: number;
  matchScore: number;
  monthTempC: number;
  dataSource: "estimates" | "duffel_live";
}

export interface SearchResponse {
  query: SearchQuery;
  matches: DestinationMatch[];
  totalAvailableCount: number;
  dataSource: "estimates" | "duffel_live";
  generatedAtIso: string;
}

export interface ActualTripCosts {
  flightByTraveler: Record<string, string>;
  hotel: string;
  hotelPaidByTravelerId: string;
}

export interface SavedChecklistState {
  flightBookedByTraveler: Record<
    string,
    {
      booked: boolean;
      reference: string;
    }
  >;
  hotelBooked: boolean;
  hotelNote: string;
  foodDealBooked: boolean;
  notes: string;
  actualCosts?: ActualTripCosts;
}

export interface SavedTripPlan {
  id: string;
  slug: string;
  city: string;
  country: string;
  departDate: string;
  returnDate: string;
  nights: number;
  travelersSnapshot: TravelerInput[];
  selectedPairingId: string;
  selectedHotelId: string;
  combinedTotalGbp: number;
  arrivalGapMinutes: number;
  sameAirport: boolean;
  savedAtIso: string;
  checklist: SavedChecklistState;
}
