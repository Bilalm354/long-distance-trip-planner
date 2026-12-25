import type { TravelerInput } from "@/lib/types";

/** Three friends whose trip has several good answers all year round. */
export const DEMO_TRAVELERS: TravelerInput[] = [
  { id: "t-1", name: "Maya", airportCode: "MAN", baggageTier: "underseat" },
  { id: "t-2", name: "Leo", airportCode: "DUB", baggageTier: "underseat" },
  { id: "t-3", name: "Anna", airportCode: "RIX", baggageTier: "underseat" },
];

const encodeTravelers = (travelers: TravelerInput[]) =>
  travelers.map((t) => `${t.name}:${t.airportCode}:${t.baggageTier}`).join(",");

export const DEMO_TRIP_HREF = `/?t=${encodeTravelers(DEMO_TRAVELERS)}`;

export function isDemoTrip(travelers: TravelerInput[]): boolean {
  return encodeTravelers(travelers) === encodeTravelers(DEMO_TRAVELERS);
}
