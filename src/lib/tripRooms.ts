import { randomInt } from "node:crypto";
import { DESTINATIONS } from "@/data/destinations";
import { getPool } from "@/lib/db";
import { MAX_TRAVELERS } from "@/lib/liveFareGuard";
import type { RoomVote } from "@/lib/tripVotes";

/** Keeps the free database small whatever anyone sends. */
export const DAILY_ROOM_LIMIT = 200;
const ROOM_DAYS = 90;

// No 0, 1: they are easily mistaken for letters when a link is read aloud.
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz23456789";
const KNOWN_SLUGS = new Set(DESTINATIONS.map((d) => d.slug));

export function isRoomVote(value: unknown): value is RoomVote {
  const vote = value as Partial<RoomVote> | null;
  return (
    typeof vote === "object" &&
    vote !== null &&
    Number.isInteger(vote.voter) &&
    vote.voter! >= 0 &&
    vote.voter! < MAX_TRAVELERS &&
    typeof vote.slug === "string" &&
    KNOWN_SLUGS.has(vote.slug)
  );
}

/** Returns the new room's id, or null when today's rooms are used up. */
export async function createRoom(): Promise<string | null> {
  const pool = getPool();
  await pool.query(
    "delete from trip_rooms where created_at < now() - make_interval(days => $1)",
    [ROOM_DAYS]
  );
  const id = Array.from(
    { length: 10 },
    () => ID_ALPHABET[randomInt(ID_ALPHABET.length)]
  ).join("");
  const { rowCount } = await pool.query(
    `insert into trip_rooms (id)
     select $1
     where (select count(*) from trip_rooms
            where created_at > now() - interval '1 day') < $2`,
    [id, DAILY_ROOM_LIMIT]
  );
  return rowCount ? id : null;
}

/** Everyone's likes, or null if the room doesn't exist (any more). */
export async function getRoomVotes(id: string): Promise<RoomVote[] | null> {
  const { rows } = await getPool().query<{
    voter: number | null;
    slug: string | null;
  }>(
    `select v.voter, v.city_slug as slug
     from trip_rooms r left join room_votes v on v.room_id = r.id
     where r.id = $1
     order by v.voter, v.city_slug`,
    [id]
  );
  if (rows.length === 0) return null;
  return rows.filter((r): r is RoomVote => r.voter !== null && r.slug !== null);
}

export async function saveRoomVote(
  id: string,
  vote: RoomVote,
  liked: boolean
): Promise<void> {
  if (liked) {
    await getPool().query(
      `insert into room_votes (room_id, voter, city_slug)
       select id, $2, $3 from trip_rooms where id = $1
       on conflict do nothing`,
      [id, vote.voter, vote.slug]
    );
  } else {
    await getPool().query(
      "delete from room_votes where room_id = $1 and voter = $2 and city_slug = $3",
      [id, vote.voter, vote.slug]
    );
  }
}
