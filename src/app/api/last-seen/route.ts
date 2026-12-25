import { NextResponse, type NextRequest } from "next/server";
import { readLastSeenFares } from "@/lib/fareHistory";
import { getFareHistoryQuery } from "@/lib/fareHistoryDb";
import {
  isBookableWindow,
  isKnownOrigin,
  MAX_TRAVELERS,
} from "@/lib/liveFareGuard";

const MAX_TRIPS = 25;

/** GET /api/last-seen?origins=EMA,RIX&trips=2027-01-29_2027-02-01 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const nowMs = Date.now();
  const todayIso = new Date(nowMs).toISOString().slice(0, 10);

  const origins = (params.get("origins") ?? "").toUpperCase().split(",");
  const trips = (params.get("trips") ?? "").split(",").map((pair) => {
    const [departDate, returnDate] = pair.split("_");
    return { departDate, returnDate };
  });
  if (
    origins.length > MAX_TRAVELERS ||
    trips.length > MAX_TRIPS ||
    !origins.every(isKnownOrigin) ||
    !trips.every((t) => isBookableWindow(t.departDate, t.returnDate, todayIso))
  ) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const runQuery = getFareHistoryQuery();
  if (!runQuery) return NextResponse.json({ overrides: {} });

  try {
    const overrides = await readLastSeenFares(runQuery, origins, trips, nowMs);
    return NextResponse.json(
      { overrides },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("Could not read fare history", error);
    return NextResponse.json({ overrides: {} });
  }
}
