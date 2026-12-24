import { describe, expect, it } from "vitest";
import {
  checkLiveBudget,
  DAILY_LIVE_BUDGET,
  isBookableMonth,
  isBookableWindow,
  isKnownDestinationAirport,
  isKnownOrigin,
  isRateLimited,
  RATE_LIMIT_PER_WINDOW,
} from "@/lib/liveFareGuard";

const TODAY = "2027-01-10";
const quota = (left: number) => ({ left, limit: 250, used: 250 - left });

describe("live fare guard", () => {
  it("only accepts airports the planner knows", () => {
    expect(isKnownOrigin("ema")).toBe(true);
    expect(isKnownOrigin("ZZZ")).toBe(false);
    expect(isKnownOrigin({ toUpperCase: 1 })).toBe(false);
    expect(isKnownDestinationAirport("PRG")).toBe(true);
    expect(isKnownDestinationAirport("JFK")).toBe(false);
  });

  it("rejects impossible, past, reversed, distant and overlong trips", () => {
    expect(isBookableWindow("2027-01-29", "2027-02-01", TODAY)).toBe(true);
    expect(isBookableWindow("2027-02-30", "2027-03-03", TODAY)).toBe(false);
    expect(isBookableWindow("2027-01-09", "2027-01-12", TODAY)).toBe(false);
    expect(isBookableWindow("2027-02-01", "2027-01-29", TODAY)).toBe(false);
    expect(isBookableWindow("2028-06-01", "2028-06-04", TODAY)).toBe(false);
    expect(isBookableWindow("2027-02-01", "2027-06-01", TODAY)).toBe(false);
  });

  it("only accepts months airlines are selling", () => {
    expect(isBookableMonth("2027-01", TODAY)).toBe(true);
    expect(isBookableMonth("2026-12", TODAY)).toBe(false);
    expect(isBookableMonth("2027-13", TODAY)).toBe(false);
    expect(isBookableMonth("2028-06", TODAY)).toBe(false);
  });

  it("caps what the whole site can spend in a day", () => {
    expect(checkLiveBudget(quota(200), 200, 4)).toBeNull();
    expect(checkLiveBudget(quota(200 - DAILY_LIVE_BUDGET + 4), 200, 4)).toBeNull();
    expect(
      checkLiveBudget(quota(200 - DAILY_LIVE_BUDGET + 3), 200, 4)?.status
    ).toBe(429);
  });

  it("refuses when the month is spent or the balance is unknown", () => {
    expect(checkLiveBudget(quota(1), 1, 2)?.status).toBe(429);
    expect(checkLiveBudget(null, 200, 1)?.status).toBe(503);
  });

  it("allows spending after the monthly allowance resets mid-day", () => {
    expect(checkLiveBudget(quota(250), 3, 4)).toBeNull();
  });

  it("limits each visitor separately and recovers after a minute", () => {
    const from = (ip: string) =>
      new Request("https://x.test", { headers: { "x-forwarded-for": ip } });
    for (let i = 0; i < RATE_LIMIT_PER_WINDOW; i++) {
      expect(isRateLimited(from("1.1.1.1"), 1000)).toBe(false);
    }
    expect(isRateLimited(from("1.1.1.1"), 1000)).toBe(true);
    expect(isRateLimited(from("2.2.2.2"), 1000)).toBe(false);
    expect(isRateLimited(from("1.1.1.1"), 61000)).toBe(false);
  });
});
