import { describe, expect, it } from "vitest";
import { hashToken, mintTrackingToken, verifyTrackingToken } from "./tokens";

describe("tracking tokens", () => {
  it("mints and verifies", () => {
    const { token, tokenHash } = mintTrackingToken("test-secret-123456");
    expect(verifyTrackingToken(token, tokenHash, "test-secret-123456")).toBe(
      true,
    );
    expect(verifyTrackingToken("nope", tokenHash, "test-secret-123456")).toBe(
      false,
    );
  });

  it("hashes stably", () => {
    expect(hashToken("abc", "sec")).toBe(hashToken("abc", "sec"));
  });
});
