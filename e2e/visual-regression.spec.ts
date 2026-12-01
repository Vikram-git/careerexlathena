import { expect, test, type Page } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

/**
 * Brand + layout checks at 4 widths.
 * Optional pixel compare to design/ref (legacy EXL Service extract) when
 * VISUAL_COMPARE_REF=1 — ExlAthena content intentionally diverges.
 */
const VIEWPORTS = [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "tablet-1024", width: 1024, height: 800 },
  { name: "tablet-768", width: 768, height: 900 },
  { name: "mobile-390", width: 390, height: 844 },
] as const;

const MAX_DIFF = Number(process.env.VISUAL_MAX_DIFF ?? "0.35");
const COMPARE_REF = process.env.VISUAL_COMPARE_REF === "1";
const OUT_DIR = path.join(process.cwd(), "e2e", "visual-output");

function diffPng(
  actualBuf: Buffer,
  refBuf: Buffer,
): { ratio: number; diffBuf: Buffer } {
  const actual = PNG.sync.read(actualBuf);
  const ref = PNG.sync.read(refBuf);
  const width = Math.min(actual.width, ref.width);
  const height = Math.min(actual.height, ref.height);
  const a = new PNG({ width, height });
  const b = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ai = (y * actual.width + x) * 4;
      const bi = (y * ref.width + x) * 4;
      const oi = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        a.data[oi + c] = actual.data[ai + c]!;
        b.data[oi + c] = ref.data[bi + c]!;
      }
    }
  }
  const diff = new PNG({ width, height });
  const mismatched = pixelmatch(a.data, b.data, diff.data, width, height, {
    threshold: 0.15,
    includeAA: false,
  });
  return {
    ratio: mismatched / (width * height),
    diffBuf: PNG.sync.write(diff),
  };
}

async function assertBrandTokens(page: Page) {
  const styles = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    return {
      primary: root.getPropertyValue("--exl-primary").trim().toUpperCase(),
      hover: root.getPropertyValue("--exl-primary-hover").trim().toUpperCase(),
      font: body.fontFamily,
    };
  });
  expect(styles.primary).toBe("#FB4E0B");
  expect(styles.hover).toBe("#EC5217");
  expect(styles.font.toLowerCase()).toContain("yantramanav");
}

for (const vp of VIEWPORTS) {
  test(`visual + brand @ ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/careers", { waitUntil: "networkidle" });
    await page.emulateMedia({ reducedMotion: "reduce" });

    await assertBrandTokens(page);
    await expect(
      page.getByRole("heading", { name: "Build the supply chain brain" }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: "ExlAthena" }).first()).toBeVisible();

    const hero = page.locator("section").first();
    const shot = await hero.screenshot({ type: "png" });
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(path.join(OUT_DIR, `${vp.name}__actual.png`), shot);

    if (!COMPARE_REF) return;

    const refPath = path.join(
      process.cwd(),
      "design",
      "ref",
      `${vp.name}__hero.png`,
    );
    expect(existsSync(refPath), `missing reference ${refPath}`).toBe(true);
    const { ratio, diffBuf } = diffPng(Buffer.from(shot), readFileSync(refPath));
    writeFileSync(path.join(OUT_DIR, `${vp.name}__diff.png`), diffBuf);
    expect(ratio).toBeLessThanOrEqual(MAX_DIFF);
  });
}
