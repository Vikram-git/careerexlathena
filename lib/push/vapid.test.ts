import { describe, expect, it } from "vitest";
import { getVapidConfig } from "./vapid";

describe("getVapidConfig", () => {
  it("returns null when keys missing", () => {
    expect(getVapidConfig({} as unknown as NodeJS.ProcessEnv)).toBeNull();
  });

  it("reads public/private/subject", () => {
    const cfg = getVapidConfig({
      VAPID_PUBLIC_KEY: "pub",
      VAPID_PRIVATE_KEY: "priv",
      VAPID_SUBJECT: "mailto:x@example.com",
    } as unknown as NodeJS.ProcessEnv);
    expect(cfg).toEqual({
      publicKey: "pub",
      privateKey: "priv",
      subject: "mailto:x@example.com",
    });
  });
});
