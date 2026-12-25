import { NextResponse } from "next/server";
import { getRoomVotes, isRoomVote, saveRoomVote } from "@/lib/tripRooms";
import { isRoomId } from "@/lib/tripVotes";

const noStore = { "Cache-Control": "no-store" };

async function respondWithVotes(id: string) {
  const votes = isRoomId(id) ? await getRoomVotes(id) : null;
  return votes
    ? NextResponse.json({ votes }, { headers: noStore })
    : NextResponse.json(
        { error: "This vote has ended or never existed." },
        { status: 404, headers: noStore }
      );
}

function unavailable(err?: unknown) {
  if (err) {
    console.error(
      "Trip room failed:",
      err instanceof Error ? err.message : "unknown error"
    );
  }
  return NextResponse.json(
    { error: "Votes are unavailable right now." },
    { status: 503, headers: noStore }
  );
}

export async function GET(_request: Request, ctx: RouteContext<"/api/rooms/[id]">) {
  const { id } = await ctx.params;
  if (!process.env.DATABASE_URL) return unavailable();
  try {
    return await respondWithVotes(id);
  } catch (err) {
    return unavailable(err);
  }
}

export async function PUT(request: Request, ctx: RouteContext<"/api/rooms/[id]">) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as {
    liked?: unknown;
  } | null;
  if (!isRoomId(id) || !isRoomVote(body) || typeof body.liked !== "boolean") {
    return NextResponse.json({ error: "Invalid vote" }, { status: 400 });
  }
  if (!process.env.DATABASE_URL) return unavailable();
  try {
    await saveRoomVote(id, { voter: body.voter, slug: body.slug }, body.liked);
    return await respondWithVotes(id);
  } catch (err) {
    return unavailable(err);
  }
}
