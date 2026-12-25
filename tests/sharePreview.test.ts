import { describe, expect, it } from "vitest";
import { DEMO_TRIP_HREF } from "@/lib/demoTrip";
import { getSharePreview } from "@/lib/sharePreview";

const TODAY = "2026-12-25";
const DEMO = DEMO_TRIP_HREF.slice(1);

describe("share preview", () => {
  it("describes the city named in the link", () => {
    const preview = getSharePreview(`${DEMO}&dest=alicante`, TODAY)!;
    expect(preview.title).toMatch(/^Meet in Alicante for about £\d+$/);
    expect(preview.description).toContain("for 3 people, flights and hotel");
    // The image link must describe the same trip.
    const search = preview.imagePath.replace("/api/og", "");
    expect(getSharePreview(search, TODAY)?.title).toBe(preview.title);
  });

  it("reads well when they meet at someone's home", () => {
    const preview = getSharePreview("?dest=east-midlands", TODAY)!;
    expect(preview.title).toMatch(/^Meet in East Midlands for about £\d+$/);
    expect(preview.description).toContain("flights only");
  });

  it("uses the currency in the link", () => {
    expect(getSharePreview(`${DEMO}&curr=EUR`, TODAY)?.title).toContain("€");
  });

  it("falls back to the best city when the link names none it knows", () => {
    const best = getSharePreview(DEMO, TODAY)?.title;
    expect(getSharePreview(`${DEMO}&dest=atlantis`, TODAY)?.title).toBe(best);
  });

  it.each([
    "?t=A:ZZZ:underseat,B:RIX:underseat",
    "?dest=prague&dep=2020-01-01&ret=2020-01-04",
    "?dest=prague&mode=flexible&fm=2020-01",
  ])("has no trip to describe for %s", (search) => {
    expect(getSharePreview(search, TODAY)).toBeNull();
  });

  it("shortens very long names", () => {
    const search = `?t=${"x".repeat(500)}:EMA:underseat,B:RIX:underseat`;
    expect(getSharePreview(search, TODAY)!.imagePath.length).toBeLessThan(400);
  });
});
