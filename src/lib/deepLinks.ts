import type { Currency } from "@/lib/types";

const JET2_ORIGIN_SLUGS: Record<string, string> = {
  EMA: "east-midlands",
  BHX: "birmingham",
  MAN: "manchester",
  STN: "london-stansted",
  LTN: "london-luton",
  LGW: "london-gatwick",
  BRS: "bristol",
  LBA: "leeds-bradford",
  EDI: "edinburgh",
  GLA: "glasgow",
  NCL: "newcastle",
  BFS: "belfast",
  LPL: "liverpool",
};

const JET2_DEST_SLUGS: Record<string, string> = {
  PRG: "prague",
  KRK: "krakow",
  BUD: "budapest",
  BER: "berlin",
  VIE: "vienna",
  FCO: "rome",
  VCE: "venice",
  BCN: "barcelona",
  AGP: "malaga",
  ALC: "alicante",
  MLA: "malta",
  TFS: "tenerife",
  LCA: "larnaca",
  PFO: "paphos",
  PMI: "majorca",
  DBV: "dubrovnik",
};

function cleanLocationName(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
}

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
  currency: Currency = "GBP",
  directOnly: boolean = false
): string {
  const o = origin.toUpperCase();
  const d = dest.toUpperCase();
  const q = `Round trip flights from ${o} to ${d} on ${departDate} returning ${returnDate}${
    directOnly ? " nonstop" : ""
  }`;
  const params = new URLSearchParams({
    q,
    curr: currency,
    hl: "en",
    gl: currency === "GBP" ? "uk" : "lv",
  });
  return `https://www.google.com/travel/flights?${params.toString()}`;
}

export function buildSkyscannerUrl(
  origin: string,
  dest: string,
  departDate: string,
  returnDate: string,
  directOnly: boolean = true,
  currency: Currency = "GBP"
): string {
  const out = toSkyscannerDate(departDate);
  const back = toSkyscannerDate(returnDate);
  const params = new URLSearchParams({
    adults: "1",
    cabinclass: "economy",
    currency,
    market: currency === "GBP" ? "UK" : "LV",
  });
  if (directOnly) {
    params.set("preferdirects", "true");
  }
  return `https://www.skyscanner.net/transport/flights/${origin.toLowerCase()}/${dest.toLowerCase()}/${out}/${back}/?${params.toString()}`;
}

export interface AirlineDirectUrlOptions {
  isDirect?: boolean;
  isEstimatedHubFallback?: boolean;
}

export function buildAirlineDirectUrl(
  airline: string,
  origin: string,
  dest: string,
  departDate: string,
  returnDate: string,
  options?: AirlineDirectUrlOptions
): { label: string; url: string } | null {
  const lower = airline.toLowerCase();
  if (
    lower.includes("local base") ||
    lower.includes("1-stop") ||
    lower.includes("estimated") ||
    lower.includes("multiple") ||
    options?.isDirect === false ||
    options?.isEstimatedHubFallback
  ) {
    return null;
  }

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
      opentab: "FLT",
      origin: o,
      destin: d,
      tripType: "roundtrip",
      origin_type: "A",
      destin_type: "A",
      numadt: "1",
      numchd: "0",
      numinf: "0",
    });
    return {
      label: "Check dates on airBaltic",
      url: `https://www.airbaltic.com/en/index?${params.toString()}`,
    };
  }

  if (lower.includes("jet2")) {
    const originSlug = JET2_ORIGIN_SLUGS[o];
    const destSlug = JET2_DEST_SLUGS[d];
    const url =
      originSlug && destSlug
        ? `https://www.jet2.com/en/cheap-flights/${originSlug}/${destSlug}`
        : "https://www.jet2.com/en/cheap-flights";
    return {
      label: "Check dates on Jet2",
      url,
    };
  }

  if (lower.includes("easyjet")) {
    const params = new URLSearchParams({
      dep: o,
      dest: d,
      dd: departDate,
      rd: returnDate,
      apax: "1",
      cpax: "0",
      ipax: "0",
      lang: "en",
    });
    return {
      label: "Book on easyJet",
      url: `https://www.easyjet.com/deeplink?${params.toString()}`,
    };
  }

  if (lower.includes("wizz")) {
    return {
      label: "Book on Wizz Air",
      url: `https://www.wizzair.com/en-gb/booking/select-flight/${o}/${d}/${departDate}/${returnDate}/1/0/0/null`,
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
  const cleanCity = cleanLocationName(city);
  const params = new URLSearchParams({
    ss: `${cleanCity}, ${country}`,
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
  const cleanCity = cleanLocationName(city);
  const params = new URLSearchParams({
    checkin: checkIn,
    checkout: checkOut,
    adults: String(Math.max(1, adults)),
  });
  return `https://www.google.com/travel/hotels/${encodeURIComponent(cleanCity)}?${params.toString()}`;
}

export function buildTheForkUrl(city: string): string {
  const cleanCity = cleanLocationName(city);
  const params = new URLSearchParams({
    cityName: cleanCity,
  });
  return `https://www.thefork.com/search?${params.toString()}`;
}

export function buildGoogleMapsFoodUrl(placeName: string, city: string): string {
  const cleanCity = cleanLocationName(city);
  const params = new URLSearchParams({
    api: "1",
    query: `${placeName}, ${cleanCity}`,
  });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}
