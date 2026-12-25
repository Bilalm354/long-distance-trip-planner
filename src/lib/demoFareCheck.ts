import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { DEMO_TRAVELERS } from "@/lib/demoTrip";
import { searchMeetupTrips } from "@/lib/searchEngine";

/** The flights shown first when someone opens the demo trip on this day. */
export function getDemoFareLegs(todayIso: string) {
  const query = {
    ...buildDefaultSearchQuery(todayIso),
    travelers: DEMO_TRAVELERS,
  };
  const top = searchMeetupTrips(query, todayIso).matches.find(
    (m) => !m.destination.homeVisitAirportCode
  );
  if (!top) return [];
  return top.bestPairing.legs
    .filter((leg) => !leg.isHomeBaseZeroFlight)
    .map((leg) => ({
      originCode: leg.originCode,
      destAirportCode: leg.destAirportCode,
      departDate: top.departDate,
      returnDate: top.returnDate,
      directOnly: query.directOnly,
    }));
}
