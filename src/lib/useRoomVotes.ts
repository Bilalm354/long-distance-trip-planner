"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { setVote, type RoomVote } from "@/lib/tripVotes";

const POLL_MS = 4_000;
/** A forgotten open tab must not keep the free database awake. */
const IDLE_MS = 10 * 60_000;

export type RoomStatus = "loading" | "ready" | "missing" | "offline";

interface RoomState {
  roomId: string | null;
  votes: RoomVote[];
  status: RoomStatus;
}

/** Everyone's votes, refreshed every few seconds while the page is in view. */
export function useRoomVotes(roomId: string | null) {
  const [state, setState] = useState<RoomState>({
    roomId,
    votes: [],
    status: "loading",
  });
  // Bumped by each vote, so an answer that left before it is thrown away.
  const version = useRef(0);
  const lastActive = useRef(0);

  const send = useCallback(async (id: string, init?: RequestInit) => {
    const sentAt = version.current;
    let next: Partial<RoomState>;
    try {
      const res = await fetch(`/api/rooms/${id}`, init);
      if (res.ok) {
        const { votes } = (await res.json()) as { votes: RoomVote[] };
        next = { votes, status: "ready" };
      } else {
        next = { status: res.status === 404 ? "missing" : "offline" };
      }
    } catch {
      next = { status: "offline" };
    }
    if (sentAt !== version.current) return;
    setState((prev) => ({
      votes: prev.roomId === id ? prev.votes : [],
      status: "ready",
      ...next,
      roomId: id,
    }));
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const markActive = () => {
      lastActive.current = Date.now();
    };
    const refresh = () => {
      if (document.visibilityState === "visible") void send(roomId);
    };
    const wake = () => {
      markActive();
      refresh();
    };
    wake();
    const timer = setInterval(() => {
      if (Date.now() - lastActive.current < IDLE_MS) refresh();
    }, POLL_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pointerdown", markActive);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pointerdown", markActive);
    };
  }, [roomId, send]);

  const vote = useCallback(
    (next: RoomVote, liked: boolean) => {
      if (!roomId) return;
      version.current += 1;
      setState((prev) => ({ ...prev, votes: setVote(prev.votes, next, liked) }));
      void send(roomId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...next, liked }),
      });
    },
    [roomId, send]
  );

  const isCurrent = state.roomId === roomId;
  return {
    votes: isCurrent ? state.votes : [],
    status: isCurrent ? state.status : ("loading" as const),
    vote,
  };
}
