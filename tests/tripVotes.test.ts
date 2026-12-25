import { describe, expect, it } from "vitest";
import { buildDefaultSearchQuery } from "@/lib/defaultQuery";
import { isRoomVote } from "@/lib/tripRooms";
import { encodeSearchQueryToParams } from "@/lib/shareState";
import {
  extractRoomIdFromParams,
  findAgreedCity,
  isSameTrip,
  setVote,
} from "@/lib/tripVotes";

const ranked = ["prague", "alicante", "vienna"];

describe("trip votes", () => {
  it("agrees only when every traveller likes the same city", () => {
    let votes = setVote([], { voter: 0, slug: "vienna" }, true);
    votes = setVote(votes, { voter: 1, slug: "prague" }, true);
    expect(findAgreedCity(votes, ranked, 2)).toBeNull();
    votes = setVote(votes, { voter: 1, slug: "vienna" }, true);
    expect(findAgreedCity(votes, ranked, 2)).toBe("vienna");
    expect(findAgreedCity(votes, ranked, 3)).toBeNull();
  });

  it("picks the best-ranked city when they agree on several", () => {
    const votes = ["vienna", "alicante"].flatMap((slug) => [
      { voter: 0, slug },
      { voter: 1, slug },
    ]);
    expect(findAgreedCity(votes, ranked, 2)).toBe("alicante");
  });

  it("counts a repeated like once and takes likes back", () => {
    const like = { voter: 0, slug: "prague" };
    const votes = setVote(setVote([], like, true), like, true);
    expect(votes).toEqual([like]);
    expect(setVote(votes, like, false)).toEqual([]);
  });

  it("carries the room in the link", () => {
    const query = buildDefaultSearchQuery("2026-12-25");
    const link = encodeSearchQueryToParams(query, null, "abcdefgh23");
    expect(extractRoomIdFromParams(`?${link}`)).toBe("abcdefgh23");
    expect(extractRoomIdFromParams("?room=../../x")).toBeNull();
    expect(extractRoomIdFromParams("")).toBeNull();
  });

  it("stays in the room for display changes, not for a different trip", () => {
    const query = buildDefaultSearchQuery("2026-12-25");
    expect(isSameTrip(query, { ...query, currency: "EUR", vibe: "foodie" })).toBe(true);
    expect(isSameTrip(query, { ...query, returnDate: "2027-02-09" })).toBe(false);
    expect(
      isSameTrip(query, { ...query, travelers: [...query.travelers].reverse() })
    ).toBe(false);
  });

  it.each([
    [{ voter: 0, slug: "prague" }, true],
    [{ voter: 4, slug: "prague" }, false],
    [{ voter: 0.5, slug: "prague" }, false],
    [{ voter: 0, slug: "atlantis" }, false],
    [null, false],
  ])("checks the vote %j", (vote, ok) => {
    expect(isRoomVote(vote)).toBe(ok);
  });
});
