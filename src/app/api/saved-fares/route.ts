import { NextResponse } from "next/server";
import { getLatestSavedFares } from "@/lib/fareHistory";
import {
  isBookableMonth,
  isKnownOrigin,
  MAX_TRAVELERS,
} from "@/lib/liveFareGuard";

/** Reads saved fares only. This route can never spend a SerpApi search. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const origins = [
    ...new Set((params.get("origins") ?? "").toUpperCase().split(",")),
  ];
  const monthIso = params.get("month") ?? "";
  const todayIso = new Date().toISOString().slice(0, 10);

  if (
    origins.length > MAX_TRAVELERS ||
    !origins.every(isKnownOrigin) ||
    !isBookableMonth(monthIso, todayIso)
  ) {
    return NextResponse.json(
      { error: "Invalid saved fares request" },
      { status: 400 }
    );
  }

  const fares = await getLatestSavedFares(
    origins,
    monthIso,
    params.get("direct") !== "0"
  );
  if (!fares) {
    return NextResponse.json(
      { error: "Saved fares are unavailable right now" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { fares },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=300",
      },
    }
  );
}
