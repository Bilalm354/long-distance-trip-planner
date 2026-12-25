import { describe, expect, it } from "vitest";
import { analyticsUrl } from "../src/lib/analyticsUrl";

describe("analyticsUrl", () => {
  it("drops the query and hash", () => {
    expect(analyticsUrl("https://x.test/a?secret=1#b")).toBe("https://x.test/a");
  });
});
