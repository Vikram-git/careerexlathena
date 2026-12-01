import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("brand tokens fidelity", () => {
  it("keeps EXL primary orange #FB4E0B and Yantramanav", () => {
    const tokens = JSON.parse(
      readFileSync(
        path.join(process.cwd(), "design/design-tokens.json"),
        "utf8",
      ),
    ) as { brand?: { orange?: { expected?: string } } };
    const css = readFileSync(
      path.join(process.cwd(), "styles/tokens.css"),
      "utf8",
    );
    expect(tokens.brand?.orange?.expected?.toUpperCase()).toBe("#FB4E0B");
    expect(css).toMatch(/--exl-primary:\s*#FB4E0B/i);
    expect(css).toMatch(/--exl-primary-hover:\s*#EC5217/i);
    expect(css).toMatch(/Yantramanav/);
  });
});
