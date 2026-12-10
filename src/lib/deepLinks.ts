import type { Currency } from "@/lib/types";

function toSkyscannerDate(isoDate: string): string {
  // YYYY-MM-DD -> YYMMDD
  const clean = isoDate.replaceAll("-", "");
  if (clean.length !== 8) return clean;
  return clean.slice(2);
}

export function buildGoogleFlightsUrl(
  origin: string,
  dest: string,
  departDate: string,
  returnDate: string,
  currency: Currency = "GBP"
): string {
  const q = `Flights to ${dest} from ${origin} on ${departDate} through ${returnDate}`;
  const params = new URLSearchParams({
    q,
    curr: currency,
  });
  return `https://www.google.com/travel/flights?${params.toString()}`;
}

export function buildSkyscannerUrl(
  origin: string,
  dest: string,
  departDate: string,
  returnDate: string
): string {
  const out = toSkyscannerDate(departDate);
  const back = toSkyscannerDate(returnDate);
  return `https://www.skyscanner.net/transport/flights/${origin.toLowerCase()}/${dest.toLowerCase()}/${out}/${back}/?adults=1&cabinclass=economy`;
}

export function buildBookingHotelUrl(
  city: string,
  country: string,
  checkIn: string,
  checkOut: string,
  adults: number = 2
): string {
  const params = new URLSearchParams({
    ss: `${city}, ${country}`,
    checkin: checkIn,
    checkout: checkOut,
    group_adults: String(Math.max(1, adults)),
    no_rooms: "1",
  });
  return `https://www.booking.com/searchresults.html?${params.toString()}`;
}

export function buildGoogleHotelsUrl(
  city: string,
  checkIn: string,
  checkOut: string,
  adults: number = 2
): string {
  const params = new URLSearchParams({
    checkin: checkIn,
    checkout: checkOut,
    adults: String(Math.max(1, adults)),
  });
  return `https://www.google.com/travel/hotels/${encodeURIComponent(city)}?${params.toString()}`;
}

export function buildTheForkUrl(city: string): string {
  const params = new URLSearchParams({
    cityName: city,
  });
  return `https://www.thefork.com/search?${params.toString()}`;
}

export function buildGoogleMapsFoodUrl(placeName: string, city: string): string {
  const params = new URLSearchParams({
    api: "1",
    query: `${placeName}, ${city}`,
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}
