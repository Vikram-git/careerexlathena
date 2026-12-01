import { describe, expect, it } from "vitest";
import { getChromeMode, isEmbedded } from "./chrome-mode";

describe("chrome-mode", () => {
  it("defaults to standalone", () => {
    expect(getChromeMode({})).toBe("standalone");
    expect(isEmbedded({})).toBe(false);
  });

  it("accepts embedded", () => {
    expect(getChromeMode({ CHROME_MODE: "embedded" })).toBe("embedded");
    expect(isEmbedded({ CHROME_MODE: "embedded" })).toBe(true);
  });

  it("treats unknown values as standalone", () => {
    expect(getChromeMode({ CHROME_MODE: "iframe" })).toBe("standalone");
  });
});
