"use client";

import { Check, Heart, Link2, Loader2, PartyPopper, Users } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/currency";
import type { RoomVote } from "@/lib/tripVotes";
import type { RoomStatus } from "@/lib/useRoomVotes";
import { getSavedTripTotal } from "@/lib/savedFares";
import type {
  Currency,
  DestinationMatch,
  SavedFareMap,
  TravelerInput,
} from "@/lib/types";
import styles from "./TripVote.module.css";

const MAX_CITIES = 6;
const voterKey = (roomId: string) => `twoway_voter_${roomId}`;

function readVoter(roomId: string, travelerCount: number): number | null {
  try {
    const saved = window.localStorage.getItem(voterKey(roomId));
    const voter = saved === null ? NaN : Number(saved);
    return Number.isInteger(voter) && voter >= 0 && voter < travelerCount
      ? voter
      : null;
  } catch {
    return null;
  }
}

function joinNames(names: string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function StartTripVote({
  isStarting,
  onStart,
}: {
  isStarting: boolean;
  onStart: () => void;
}) {
  return (
    <section className={styles.start} aria-label="Vote together">
      <p>
        <strong>Can&apos;t agree on a city?</strong> Send one link and everyone
        picks the ones they like.
      </p>
      <button
        id="start-vote-btn"
        type="button"
        className="btn-primary"
        disabled={isStarting}
        onClick={onStart}
      >
        {isStarting ? (
          <Loader2 size={16} className={styles.spin} aria-hidden="true" />
        ) : (
          <Users size={16} aria-hidden="true" />
        )}
        <span>Vote together</span>
      </button>
    </section>
  );
}

interface TripVoteProps {
  roomId: string;
  travelers: TravelerInput[];
  matches: DestinationMatch[];
  agreed: DestinationMatch | null;
  votes: RoomVote[];
  status: RoomStatus;
  currency: Currency;
  directOnly: boolean;
  savedFares: SavedFareMap;
  savedFaresNowMs: number;
  onVote: (vote: RoomVote, liked: boolean) => void;
  onShare: () => Promise<boolean>;
  onLeave: () => void;
  onOpenDetail: (match: DestinationMatch) => void;
}

/** Mount with key={roomId}: who you are is remembered per room. */
export function TripVote({
  roomId,
  travelers,
  matches,
  agreed,
  votes,
  status,
  currency,
  directOnly,
  savedFares,
  savedFaresNowMs,
  onVote,
  onShare,
  onLeave,
  onOpenDetail,
}: TripVoteProps) {
  const [voter, setVoter] = useState(() => readVoter(roomId, travelers.length));
  const [copied, setCopied] = useState(false);

  if (status === "missing") {
    return (
      <section className={styles.start} aria-label="Trip vote">
        <p>
          <strong>This vote has ended.</strong> Votes are kept for 90 days. You
          can start a new one for the same trip.
        </p>
        <button type="button" className="btn-secondary" onClick={onLeave}>
          OK
        </button>
      </section>
    );
  }

  const nameOf = (i: number) => travelers[i].name.trim() || `Traveller ${i + 1}`;
  const cities = matches.filter(
    (m, i) =>
      i < MAX_CITIES || votes.some((v) => v.slug === m.destination.slug)
  );
  const waitingFor = travelers
    .map((_, i) => i)
    .filter((i) => i !== voter && !votes.some((v) => v.voter === i));

  function pickVoter(i: number) {
    setVoter(i);
    try {
      window.localStorage.setItem(voterKey(roomId), String(i));
    } catch {
      // Without storage they are asked again next time.
    }
  }

  async function share() {
    if (await onShare()) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <section className={styles.room} aria-labelledby="trip-vote-title">
      <div className={styles.top}>
        <div>
          <h2 id="trip-vote-title">Where should we meet?</h2>
          <p className={styles.state} role="status">
            {status === "offline"
              ? "Can't reach the vote right now. Trying again."
              : status === "loading"
                ? "Loading votes"
                : agreed
                  ? `You all like ${agreed.destination.city}`
                  : waitingFor.length > 0
                    ? `Waiting for ${joinNames(waitingFor.map(nameOf))}`
                    : "No city has everyone's vote yet"}
          </p>
        </div>
        <button
          id="share-vote-btn"
          type="button"
          className="btn-secondary"
          onClick={share}
        >
          {copied ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Link2 size={16} aria-hidden="true" />
          )}
          <span>{copied ? "Link copied" : "Send the link"}</span>
        </button>
      </div>

      <div className={styles.who} role="group" aria-label="Who are you?">
        <span>{voter === null ? "Who are you?" : "Voting as"}</span>
        {travelers.map((t, i) => (
          <button
            key={t.id}
            type="button"
            className={`${styles.person} ${styles[`tone${i % 4}`]}`}
            aria-pressed={voter === i}
            onClick={() => pickVoter(i)}
          >
            {nameOf(i)}
          </button>
        ))}
      </div>

      {agreed && (
        <div className={styles.agreed}>
          <PartyPopper size={22} aria-hidden="true" />
          <p>
            <strong>{agreed.destination.city} it is.</strong> Everyone voted for
            it.
          </p>
          <button
            type="button"
            className={styles.agreedBtn}
            onClick={() => onOpenDetail(agreed)}
          >
            Plan {agreed.destination.city}
          </button>
        </div>
      )}

      <ul className={styles.cities}>
        {cities.map((match) => {
          const { slug, city } = match.destination;
          const fans = travelers
            .map((_, i) => i)
            .filter((i) => votes.some((v) => v.voter === i && v.slug === slug));
          const isLive =
            match.dataSource === "serpapi_live" ||
            match.dataSource === "duffel_live";
          const seen = isLive
            ? null
            : getSavedTripTotal(match, savedFares, directOnly, savedFaresNowMs);
          const liked = voter !== null && fans.includes(voter);
          return (
            <li key={slug}>
              <span className={styles.city}>
                <strong>{city}</strong>
                <span>
                  {formatMoney(
                    seen?.totalGbp ?? match.combinedTotalGbp,
                    currency
                  )}{" "}
                  {seen || isLive ? "with real fares" : "estimated"}
                </span>
              </span>
              <span className={styles.fans}>
                {fans.map((i) => (
                  <span
                    key={i}
                    className={`${styles.fan} ${styles[`tone${i % 4}`]}`}
                    title={nameOf(i)}
                  >
                    <span aria-hidden="true">
                      {nameOf(i).charAt(0).toUpperCase()}
                    </span>
                    <span className={styles.srOnly}>{nameOf(i)} likes it</span>
                  </span>
                ))}
              </span>
              <button
                type="button"
                className={styles.like}
                aria-label={`Vote for ${city}`}
                aria-pressed={liked}
                disabled={voter === null}
                onClick={() =>
                  voter !== null && onVote({ voter, slug }, !liked)
                }
              >
                <Heart
                  size={20}
                  fill={liked ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>

      <p className={styles.small}>
        Anyone with the link can vote. We store the votes, not your names.{" "}
        <button type="button" onClick={onLeave}>
          Leave the vote
        </button>
      </p>
    </section>
  );
}
