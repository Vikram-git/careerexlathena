import { afterEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimitForTests } from "./rate-limit";

describe("rateLimit", () => {
  afterEach(() => resetRateLimitForTests());

  it("allows up to the limit then blocks", () => {
    const now = 1_000_000;
    expect(
      rateLimit({ key: "t", limit: 2, windowMs: 1000, now }).ok,
    ).toBe(true);
    expect(
      rateLimit({ key: "t", limit: 2, windowMs: 1000, now }).ok,
    ).toBe(true);
    const blocked = rateLimit({ key: "t", limit: 2, windowMs: 1000, now });
    expect(blocked.ok).toBe(false);
  });

  it("resets after the window", () => {
    const now = 1_000_000;
    rateLimit({ key: "r", limit: 1, windowMs: 500, now });
    expect(
      rateLimit({ key: "r", limit: 1, windowMs: 500, now }).ok,
    ).toBe(false);
    expect(
      rateLimit({ key: "r", limit: 1, windowMs: 500, now: now + 501 }).ok,
    ).toBe(true);
  });
});
