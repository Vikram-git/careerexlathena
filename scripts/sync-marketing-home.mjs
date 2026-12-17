/**
 * Pull the live exlathena.com homepage assets and rewrite them for this app.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const ORIGIN = "https://www.exlathena.com";

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.text();
}

async function fetchBin(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function rewriteLinks(html) {
  return html
    .replaceAll('href="contact.html"', 'href="/contact"')
    .replaceAll('href="index.html"', 'href="/"')
    .replaceAll('href="platform.html"', `href="${ORIGIN}/platform"`)
    .replaceAll('href="integrations.html"', `href="${ORIGIN}/integrations"`)
    .replaceAll('href="industries.html"', `href="${ORIGIN}/industries"`)
    .replaceAll(
      'href="industries.html#',
      `href="${ORIGIN}/industries#`,
    )
    .replaceAll('href="about.html"', `href="${ORIGIN}/about"`)
    .replaceAll('href="brochure.html"', `href="${ORIGIN}/brochure"`)
    .replaceAll('href="supply-chain-ai.html"', `href="${ORIGIN}/supply-chain-ai"`)
    .replaceAll(
      'href="resources/index.html',
      `href="${ORIGIN}/resources`,
    )
    .replaceAll('href="solutions/', `href="${ORIGIN}/solutions/`)
    .replaceAll(".html#", "#")
    .replaceAll('.html"', '"')
    .replaceAll('src="assets/', 'src="/exlathena/assets/')
    .replaceAll(
      'href="/cdn-cgi/l/email-protection',
      'href="mailto:info@exlathena.com"',
    )
    .replace(
      /<a href="mailto:info@exlathena.com"[^>]*>[\s\S]*?<\/a>/,
      '<a href="mailto:info@exlathena.com">info@exlathena.com</a>',
    );
}

function prefixCss(css) {
  const out = [];
  let i = 0;
  const n = css.length;

  const skipWs = () => {
    while (i < n && /\s/.test(css[i])) i += 1;
  };

  const readUntil = (ch) => {
    let s = "";
    while (i < n && css[i] !== ch) {
      s += css[i];
      i += 1;
    }
    return s;
  };

  const prefixSelectors = (sel) =>
    sel
      .split(",")
      .map((part) => {
        const s = part.trim();
        if (!s) return s;
        if (s.startsWith("@")) return s;
        if (s === ":root" || s === "html" || s === "body") return ".exa-home";
        if (s.startsWith(":root")) return s.replace(":root", ".exa-home");
        if (s.startsWith("html")) return s.replace(/^html/, ".exa-home");
        if (s.startsWith("body")) return s.replace(/^body/, ".exa-home");
        if (s === "*") return ".exa-home *";
        if (s.startsWith("*")) return `.exa-home ${s}`;
        return `.exa-home ${s}`;
      })
      .join(", ");

  const parseBlock = (stopAtBrace) => {
    while (i < n) {
      skipWs();
      if (i >= n) break;
      if (css.startsWith("/*", i)) {
        const end = css.indexOf("*/", i + 2);
        out.push(css.slice(i, end + 2));
        i = end + 2;
        continue;
      }
      if (stopAtBrace && css[i] === "}") {
        out.push("}");
        i += 1;
        return;
      }
      if (css[i] === "@") {
        const start = i;
        while (i < n && css[i] !== "{" && css[i] !== ";") i += 1;
        const prelude = css.slice(start, i);
        if (css[i] === ";") {
          out.push(`${prelude};`);
          i += 1;
          continue;
        }
        out.push(prelude);
        out.push("{");
        i += 1;
        if (
          prelude.startsWith("@media") ||
          prelude.startsWith("@supports") ||
          prelude.startsWith("@layer")
        ) {
          parseBlock(true);
        } else {
          // keyframes / font-face: copy raw until matching close
          let depth = 1;
          const bodyStart = i;
          while (i < n && depth > 0) {
            if (css[i] === "{") depth += 1;
            else if (css[i] === "}") depth -= 1;
            i += 1;
          }
          out.push(css.slice(bodyStart, i));
        }
        continue;
      }
      const selStart = i;
      while (i < n && css[i] !== "{") i += 1;
      const selectors = css.slice(selStart, i).trim();
      out.push(prefixSelectors(selectors));
      out.push("{");
      i += 1;
      let depth = 1;
      const bodyStart = i;
      while (i < n && depth > 0) {
        if (css.startsWith("/*", i)) {
          const end = css.indexOf("*/", i + 2);
          i = end + 2;
          continue;
        }
        if (css[i] === "{") depth += 1;
        else if (css[i] === "}") depth -= 1;
        i += 1;
      }
      out.push(css.slice(bodyStart, i));
    }
  };

  parseBlock(false);
  return `/* Scoped live exlathena.com homepage styles */\n${out.join("")}\n`;
}

async function main() {
  const html = await fetchText(`${ORIGIN}/`);
  const css = await fetchText(`${ORIGIN}/css/styles.css`);
  const brain = await fetchText(`${ORIGIN}/js/brain3d.js`);
  const mainJs = await fetchText(`${ORIGIN}/js/main.js`);

  const mainMatch = html.match(/<main>[\s\S]*?<\/main>/);
  const footerMatch = html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/);
  if (!mainMatch || !footerMatch) throw new Error("Could not extract main/footer");

  await mkdir(path.join(ROOT, "public/exlathena/css"), { recursive: true });
  await mkdir(path.join(ROOT, "public/exlathena/js"), { recursive: true });
  await mkdir(path.join(ROOT, "public/exlathena/assets/industries"), {
    recursive: true,
  });
  await mkdir(path.join(ROOT, "content"), { recursive: true });

  const images = [
    "industries/ship-port.jpg",
    "industries/fleet-trucks.jpg",
    "industries/physical-ai.jpg",
    "industries/pdm-asset.jpg",
    "exlathena-logo.png",
    "exlathena-logo-dark.png",
  ];
  for (const rel of images) {
    const buf = await fetchBin(`${ORIGIN}/assets/${rel}`);
    await writeFile(path.join(ROOT, "public/exlathena/assets", rel), buf);
  }

  const mainHtml = rewriteLinks(mainMatch[0]);
  const footerHtml = rewriteLinks(footerMatch[0]);
  await writeFile(
    path.join(ROOT, "content/home-main.ts"),
    `export const HOME_MAIN_HTML = ${JSON.stringify(mainHtml)};\n`,
  );
  await writeFile(
    path.join(ROOT, "content/home-footer.ts"),
    `export const HOME_FOOTER_HTML = ${JSON.stringify(footerHtml)};\n`,
  );
  await writeFile(
    path.join(ROOT, "public/exlathena/css/home.css"),
    prefixCss(css),
  );
  await writeFile(path.join(ROOT, "public/exlathena/js/brain3d.js"), brain);
  await writeFile(path.join(ROOT, "public/exlathena/js/main.js"), mainJs);
  console.log("Synced marketing homepage assets");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
