import { describe, expect, it } from "vitest";
import { validateUploadMeta, hasAllowedExtension } from "./uploads";

describe("upload meta validation", () => {
  it("requires allowed extensions", () => {
    expect(hasAllowedExtension("resume.PDF")).toBe(true);
    expect(hasAllowedExtension("evil.exe")).toBe(false);
    expect(
      validateUploadMeta({
        fileName: "cv.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }).ok,
    ).toBe(true);
    expect(
      validateUploadMeta({ fileName: "note.txt", mimeType: "text/plain" }).ok,
    ).toBe(false);
  });
});
