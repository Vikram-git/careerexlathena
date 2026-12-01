import { afterEach, describe, expect, it, vi } from "vitest";
import { safeLog } from "./log";

describe("safeLog", () => {
  afterEach(() => vi.restoreAllMocks());

  it("redacts sensitive keys and email-like values", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    safeLog("error", "test_event", {
      email: "ada@example.com",
      applicationId: "EXL-1",
      note: "ok",
    });
    expect(spy).toHaveBeenCalled();
    const payload = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(payload.email).toBe("[redacted]");
    expect(payload.applicationId).toBe("EXL-1");
    expect(payload.note).toBe("ok");
  });
});
