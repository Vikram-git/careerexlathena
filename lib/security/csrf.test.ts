import { describe, expect, it } from "vitest";
import {
  mintCsrfToken,
  verifyCsrfToken,
  assertCsrf,
  csrfCookieName,
  csrfHeaderName,
} from "./csrf";

describe("csrf", () => {
  it("mints and verifies tokens", () => {
    const token = mintCsrfToken();
    expect(verifyCsrfToken(token)).toBe(true);
    expect(verifyCsrfToken("nope")).toBe(false);
    expect(verifyCsrfToken(`${token}x`)).toBe(false);
  });

  it("accepts matching cookie + header from allowlisted origin", () => {
    const token = mintCsrfToken();
    const req = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie: `${csrfCookieName()}=${encodeURIComponent(token)}`,
        [csrfHeaderName()]: token,
      },
    });
    expect(assertCsrf(req).ok).toBe(true);
  });

  it("rejects mismatched header", () => {
    const token = mintCsrfToken();
    const req = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        cookie: `${csrfCookieName()}=${encodeURIComponent(token)}`,
        [csrfHeaderName()]: "bad",
      },
    });
    expect(assertCsrf(req).ok).toBe(false);
  });
});
