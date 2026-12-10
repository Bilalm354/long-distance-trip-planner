import { cacheLife } from "next/cache";
import { PlannerClient } from "@/components/PlannerClient";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { searchMeetupTrips } from "@/lib/searchEngine";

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
    <PlannerClient
      initialQuery={initialQuery}
      initialResponse={initialResponse}
      referenceIso={referenceIso}
    />
  );
}
