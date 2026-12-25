import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlannerClient } from "@/components/PlannerClient";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { searchMeetupTrips } from "@/lib/searchEngine";
import { getSharePreview } from "@/lib/sharePreview";
import { isRoomId } from "@/lib/tripVotes";

/** A shared trip link previews its own city, price and map in chat apps. */
export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  if (!params.has("t") && !params.has("dest")) return {};

  await connection(); // Today's date must come from the request, not the build.
  const todayIso = new Date().toISOString().slice(0, 10);
  const preview = getSharePreview(params.toString(), todayIso);
  if (!preview) return {};
  const title = isRoomId(params.get("room"))
    ? "Vote on where we should meet"
    : preview.title;
  return {
    openGraph: {
      title,
      description: preview.description,
      type: "website",
      siteName: "TwoWay",
      images: [
        {
          url: preview.imagePath,
          width: 1200,
          height: 630,
          alt: preview.title,
        },
      ],
    },
  };
}

/** Tells Next.js the per-link metadata is meant to wait for the request. */
async function RequestMarker() {
  await connection();
  return null;
}

async function getInitialPlannerState() {
  "use cache";
  cacheLife("hours");

  const referenceIso = new Date().toISOString().slice(0, 10);
  const initialQuery = buildDefaultSearchQuery(referenceIso);
  const initialResponse = searchMeetupTrips(initialQuery, referenceIso);

  return {
    referenceIso,
    initialQuery,
    initialResponse,
  };
}

export default async function HomePage() {
  const { referenceIso, initialQuery, initialResponse } =
    await getInitialPlannerState();

  return (
    <>
      <PlannerClient
        initialQuery={initialQuery}
        initialResponse={initialResponse}
        referenceIso={referenceIso}
      />
      <Suspense fallback={null}>
        <RequestMarker />
      </Suspense>
    </>
  );
}
