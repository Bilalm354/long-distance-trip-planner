import { NextResponse } from "next/server";
import { isRateLimited } from "@/lib/liveFareGuard";
import { createRoom } from "@/lib/tripRooms";

/** Starts a vote. The trip itself stays in the link, never in the database. */
export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many tries at once. Try again in a minute." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Voting isn't set up on this site." },
      { status: 503 }
    );
  }
  try {
    const id = await createRoom();
    return id
      ? NextResponse.json({ id }, { status: 201 })
      : NextResponse.json(
          { error: "No more votes can be started today. Try again tomorrow." },
          { status: 429 }
        );
  } catch (err) {
    console.error(
      "Starting a vote failed:",
      err instanceof Error ? err.message : "unknown error"
    );
    return NextResponse.json(
      { error: "Couldn't start a vote right now. Try again soon." },
      { status: 503 }
    );
  }
}
