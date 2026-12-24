import { describe, expect, it } from "vitest";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { buildMeetingMapLayout, VIEW_H, VIEW_W } from "@/lib/meetingMap";
import { searchMeetupTrips } from "@/lib/searchEngine";

const TODAY = "2027-04-10";

describe("meeting map", () => {
  it("keeps every home and meeting city inside the frame", () => {
    const query = {
      ...buildDefaultSearchQuery(TODAY),
      directOnly: false,
    };
    const { matches } = searchMeetupTrips(query, TODAY);
    expect(matches.length).toBeGreaterThan(5);
    for (const match of matches) {
      const { meeting, routes } = buildMeetingMapLayout(match);
      for (const p of [meeting, ...routes.map((r) => r.origin)]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(VIEW_W);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(VIEW_H);
      }
    }
  });

  it("draws no flight for the person who is already home", () => {
    const { matches } = searchMeetupTrips(buildDefaultSearchQuery(TODAY), TODAY);
    const home = matches.find((m) => m.destination.slug === "riga")!;
    const { routes } = buildMeetingMapLayout(home);
    expect(routes.map((r) => [r.originCode, r.isHome])).toEqual([
      ["EMA", false],
      ["RIX", true],
    ]);
  });
});
