/**
 * Generates styles/tokens.css from design/design-tokens.json.
 * Never invent values — only emit extracted EXL tokens + verified computed styles.
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TOKENS_PATH = path.join(ROOT, "design", "design-tokens.json");
const OUT_PATH = path.join(ROOT, "styles", "tokens.css");
const META_PATH = path.join(ROOT, "styles", "tokens.meta.json");

type DesignTokens = {
  meta: { referenceUrl: string; extractedAt: string };
  brand: { orange: { expected: string; verified: boolean } };
  fonts: {
    fontFaces: Array<{
      fontFamily: string;
      fontWeight: string;
      fontStyle: string;
      fontDisplay?: string;
      src: string;
      unicodeRange?: string;
    }>;
    typography: Array<{
      selector: string;
      fontFamily: string;
      fontSize: string;
      fontWeight: string;
      fontStyle: string;
      lineHeight: string;
      letterSpacing: string;
      textTransform: string;
      color: string;
    }>;
    downloaded: Array<{ localPath: string; family?: string }>;
  };
  colors: {
    customProperties: Record<string, string>;
    samples: Array<{
      label: string;
      color: string;
      backgroundColor: string;
      borderColor: string;
      borderRadius: string;
      boxShadow: string;
    }>;
  };
  layout: {
    primaryViewport: {
      header: {
        position: string | null;
        zIndex: string | null;
        height: string | null;
      };
      container: {
        maxWidth: string | null;
        padding: string | null;
      };
    };
    mediaQueries: string[];
  };
  motion: {
    slick: Array<{
      options?: {
        autoplay?: boolean;
        autoplaySpeed?: number;
        speed?: number;
        fade?: boolean;
        dots?: boolean;
        arrows?: boolean;
        cssEase?: string;
        slidesToShow?: number;
      };
    }>;
  };
};

function rgbToHex(rgb: string): string {
  const m = rgb.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i,
  );
  if (!m) return rgb;
  const hex = [m[1], m[2], m[3]]
    .map((x) => Number(x).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  if (a === 0) return "transparent";
  if (a < 1) return `#${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
  return `#${hex}`;
}

function cssEscapeIdent(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "-");
}

async function main() {
  const raw = await fs.readFile(TOKENS_PATH, "utf8");
  const tokens = JSON.parse(raw) as DesignTokens;

  const exlVars = Object.entries(tokens.colors.customProperties).filter(
    ([k]) =>
      k.startsWith("--exl-") ||
      k === "--primary-orange" ||
      k === "--exl-primary",
  );

  // Verified extras from Phase 0 notes (computed, not invented)
  const computedExtras: Record<string, string> = {
    "--exl-primary-hover": "#EC5217", // region toggle hover rgb(236, 82, 23)
    "--exl-nav-muted": "#6A7282", // rgb(106, 114, 130)
    "--exl-label-muted": "#6D727B", // section label h2 sample
    "--exl-soft-border": "#D5D7D9",
    "--exl-header-height": tokens.layout.primaryViewport.header.height ?? "80px",
    "--exl-header-z": tokens.layout.primaryViewport.header.zIndex ?? "999",
    "--exl-container-max":
      tokens.layout.primaryViewport.container.maxWidth ?? "1440px",
    "--exl-container-pad": "40px",
    "--exl-font-sans": '"Yantramanav", sans-serif',
    "--exl-transition-btn":
      "color 0.15s ease-in-out, background-color 0.15s ease-in-out, border-color 0.15s ease-in-out, box-shadow 0.15s ease-in-out",
    "--exl-slick-ease": "cubic-bezier(0.87, 0.03, 0.41, 0.9)",
    "--exl-slick-speed": "800ms",
    "--exl-slick-autoplay": "10000ms",
    "--exl-radius-input": "6px",
  };

  const typoMap: Record<string, (typeof tokens.fonts.typography)[number]> = {};
  for (const t of tokens.fonts.typography) {
    typoMap[t.selector] = t;
  }

  const lines: string[] = [];
  lines.push(`/*`);
  lines.push(` * AUTO-GENERATED from design/design-tokens.json`);
  lines.push(` * Source: ${tokens.meta.referenceUrl}`);
  lines.push(` * Extracted: ${tokens.meta.extractedAt}`);
  lines.push(` * Do not edit by hand — run: pnpm tokens:generate`);
  lines.push(` * Brand orange verified: ${tokens.brand.orange.verified} (${tokens.brand.orange.expected})`);
  lines.push(` */`);
  lines.push(``);

  // @font-face — only families we self-host
  const yantraWeights = [
    { weight: "100", file: "Yantramanav-100.woff2" },
    { weight: "300", file: "Yantramanav-300.woff2" },
    { weight: "400", file: "Yantramanav-400.woff2" },
    { weight: "500", file: "Yantramanav-500.woff2" },
    { weight: "700", file: "Yantramanav-700.woff2" },
    { weight: "900", file: "Yantramanav-900.woff2" },
  ];
  for (const y of yantraWeights) {
    lines.push(`@font-face {`);
    lines.push(`  font-family: "Yantramanav";`);
    lines.push(`  font-style: normal;`);
    lines.push(`  font-weight: ${y.weight};`);
    lines.push(`  font-display: swap;`);
    lines.push(`  src: url("/fonts/${y.file}") format("woff2");`);
    lines.push(`}`);
    lines.push(``);
  }

  lines.push(`@font-face {`);
  lines.push(`  font-family: "fontello";`);
  lines.push(`  font-style: normal;`);
  lines.push(`  font-weight: normal;`);
  lines.push(`  font-display: block;`);
  lines.push(`  src: url("/fonts/fontello-normal.woff2") format("woff2");`);
  lines.push(`}`);
  lines.push(``);

  lines.push(`:root {`);
  for (const [k, v] of exlVars) {
    lines.push(`  ${k}: ${v};`);
  }
  for (const [k, v] of Object.entries(computedExtras)) {
    lines.push(`  ${k}: ${v};`);
  }

  // Typography tokens as CSS variables (section-usable)
  for (const [sel, t] of Object.entries(typoMap)) {
    const id = cssEscapeIdent(sel);
    lines.push(`  --exl-type-${id}-family: ${t.fontFamily.includes("Yantramanav") ? "var(--exl-font-sans)" : t.fontFamily};`);
    lines.push(`  --exl-type-${id}-size: ${t.fontSize};`);
    lines.push(`  --exl-type-${id}-weight: ${t.fontWeight};`);
    lines.push(`  --exl-type-${id}-line: ${t.lineHeight};`);
    lines.push(`  --exl-type-${id}-tracking: ${t.letterSpacing};`);
    lines.push(`  --exl-type-${id}-transform: ${t.textTransform};`);
    lines.push(`  --exl-type-${id}-color: ${rgbToHex(t.color)};`);
  }

  // Surface samples
  for (const s of tokens.colors.samples) {
    const id = cssEscapeIdent(s.label);
    lines.push(`  --exl-surface-${id}-color: ${rgbToHex(s.color)};`);
    lines.push(`  --exl-surface-${id}-bg: ${rgbToHex(s.backgroundColor)};`);
    lines.push(`  --exl-surface-${id}-border: ${rgbToHex(s.borderColor)};`);
    lines.push(`  --exl-surface-${id}-radius: ${s.borderRadius};`);
  }

  lines.push(`}`);
  lines.push(``);

  lines.push(`/* Reduced-motion: consumers must gate animations with this media query */`);
  lines.push(`@media (prefers-reduced-motion: reduce) {`);
  lines.push(`  :root {`);
  lines.push(`    --exl-slick-speed: 0.01ms;`);
  lines.push(`    --exl-transition-btn: none;`);
  lines.push(`  }`);
  lines.push(`}`);
  lines.push(``);

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, lines.join("\n"), "utf8");

  const meta = {
    generatedAt: new Date().toISOString(),
    source: path.relative(ROOT, TOKENS_PATH),
    referenceUrl: tokens.meta.referenceUrl,
    brandOrange: tokens.brand.orange.expected,
    brandOrangeVerified: tokens.brand.orange.verified,
    slick: tokens.motion.slick[0]?.options
      ? {
          autoplay: tokens.motion.slick[0].options.autoplay,
          autoplaySpeed: tokens.motion.slick[0].options.autoplaySpeed,
          speed: tokens.motion.slick[0].options.speed,
          fade: tokens.motion.slick[0].options.fade,
          dots: tokens.motion.slick[0].options.dots,
          arrows: tokens.motion.slick[0].options.arrows,
          cssEase: tokens.motion.slick[0].options.cssEase,
          slidesToShow: tokens.motion.slick[0].options.slidesToShow,
        }
      : null,
    libraries: ["slick", "aos", "gsap", "bootstrap5", "jquery"],
  };
  await fs.writeFile(META_PATH, JSON.stringify(meta, null, 2), "utf8");

  console.log(`Wrote ${path.relative(ROOT, OUT_PATH)}`);
  console.log(`Wrote ${path.relative(ROOT, META_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
