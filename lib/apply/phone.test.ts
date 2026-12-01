import { describe, expect, it } from "vitest";
import { toE164 } from "./phone";

describe("toE164", () => {
  it("formats US numbers", () => {
    const result = toE164("US", "4155552671");
    expect(result).toEqual({ e164: "+14155552671" });
  });

  it("rejects invalid", () => {
    const result = toE164("US", "12");
    expect(result).toHaveProperty("error");
  });
});
