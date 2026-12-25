import type { SearchQuery } from "@/lib/types";

/** One person liking one city. `voter` is their place in the traveller list. */
export interface RoomVote {
  voter: number;
  slug: string;
}

export function isRoomId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z2-9]{10}$/.test(value);
}

export function extractRoomIdFromParams(searchString: string): string | null {
  const id = new URLSearchParams(searchString).get("room");
  return isRoomId(id) ? id : null;
}

export function setVote(
  votes: RoomVote[],
  vote: RoomVote,
  liked: boolean
): RoomVote[] {
  const others = votes.filter(
    (v) => v.voter !== vote.voter || v.slug !== vote.slug
  );
  return liked ? [...others, vote] : others;
}

/** The best-ranked city everyone likes, given cities in ranked order. */
export function findAgreedCity(
  votes: RoomVote[],
  rankedSlugs: string[],
  travelerCount: number
): string | null {
  return (
    rankedSlugs.find((slug) => {
      const voters = votes.filter(
        (v) => v.slug === slug && v.voter < travelerCount
      );
      return voters.length === travelerCount;
    }) ?? null
  );
}

/** Votes only mean something for the people and dates they were cast on. */
export function isSameTrip(a: SearchQuery, b: SearchQuery): boolean {
  const key = (q: SearchQuery) =>
    JSON.stringify([
      q.travelers.map((t) => t.airportCode),
      q.dateMode,
      ...(q.dateMode === "exact"
        ? [q.departDate, q.returnDate]
        : [q.flexibleMonth, q.flexibleLength, q.dayPreference]),
    ]);
  return key(a) === key(b);
}
