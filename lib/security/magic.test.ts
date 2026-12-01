import { describe, expect, it } from "vitest";
import { sniffDocument } from "./magic";

describe("sniffDocument", () => {
  it("detects PDF magic bytes", () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    expect(sniffDocument(pdf)).toEqual({ ok: true, kind: "pdf" });
  });

  it("detects ZIP/OOXML", () => {
    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    expect(sniffDocument(zip)).toEqual({ ok: true, kind: "zip" });
  });

  it("rejects unknown", () => {
    expect(sniffDocument(new Uint8Array([0x00, 0x01, 0x02]))).toEqual({
      ok: false,
      kind: "unknown",
    });
  });
});
