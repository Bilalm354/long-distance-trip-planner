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
  returnDate: string,
  directOnly: boolean = true
): string {
  const out = toSkyscannerDate(departDate);
  const back = toSkyscannerDate(returnDate);
  const params = new URLSearchParams({
    adults: "1",
    cabinclass: "economy",
  });
  if (directOnly) {
    params.set("preferdirects", "true");
  }
  return `https://www.skyscanner.net/transport/flights/${origin.toLowerCase()}/${dest.toLowerCase()}/${out}/${back}/?${params.toString()}`;
}

export function buildAirlineDirectUrl(
  airline: string,
  origin: string,
  dest: string,
  departDate: string,
  returnDate: string
): { label: string; url: string } | null {
  const lower = airline.toLowerCase();
  if (lower.includes("local base")) return null;

  const o = origin.toUpperCase();
  const d = dest.toUpperCase();

  if (lower.includes("ryanair")) {
    const params = new URLSearchParams({
      adults: "1",
      teens: "0",
      children: "0",
      infants: "0",
      dateOut: departDate,
      dateIn: returnDate,
      isConnectedFlight: "false",
      isReturn: "true",
      discount: "0",
      promoCode: "",
      originIata: o,
      destinationIata: d,
    });
    return {
      label: "Book on Ryanair",
      url: `https://www.ryanair.com/gb/en/trip/flights/select?${params.toString()}`,
    };
  }

  if (lower.includes("airbaltic")) {
    const params = new URLSearchParams({
      origin: o,
      destination: d,
      departureDate: departDate,
      returnDate: returnDate,
      adults: "1",
    });
    return {
      label: "Book on airBaltic",
      url: `https://www.airbaltic.com/en/flights?${params.toString()}`,
    };
  }

  if (lower.includes("jet2")) {
    return {
      label: "Book on Jet2",
      url: `https://www.jet2.com/en/cheap-flights/${o.toLowerCase()}/${d.toLowerCase()}`,
    };
  }

  if (lower.includes("easyjet")) {
    return {
      label: "Book on easyJet",
      url: "https://www.easyjet.com/en/cheap-flights",
    };
  }

  if (lower.includes("aer lingus")) {
    return {
      label: "Book on Aer Lingus",
      url: "https://www.aerlingus.com/html/en-GB/home.html",
    };
  }

  return null;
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
