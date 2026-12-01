import { describe, expect, it } from "vitest";
import { kindFilename, sanitizeFilename } from "./filenames";

describe("sanitizeFilename", () => {
  it("strips paths and control characters", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFilename("my resume (final).pdf")).toBe(
      "my resume (final).pdf",
    );
    expect(kindFilename("resume", "Doc.pdf")).toBe("resume-Doc.pdf");
  });
});
