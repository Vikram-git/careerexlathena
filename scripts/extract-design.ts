/**
 * Phase 0 — Extract design system from EXL Careers reference page.
 * Loads REFERENCE_URL at multiple viewports and writes:
 *   design/design-tokens.json
 *   design/DESIGN-NOTES.md
 *   design/ref/*.png
 *   public/fonts/* (if self-hosted woff2)
 *   public/brand/* (logo assets)
 */
import { chromium, type Page } from "playwright";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const REFERENCE_URL =
  process.env.REFERENCE_URL ?? "https://www.exlservice.com/careers";

const VIEWPORTS = [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "tablet-1024", width: 1024, height: 768 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
] as const;

const OUT = {
  design: path.join(ROOT, "design"),
  ref: path.join(ROOT, "design", "ref"),
  fonts: path.join(ROOT, "public", "fonts"),
  brand: path.join(ROOT, "public", "brand"),
  tokens: path.join(ROOT, "design", "design-tokens.json"),
  notes: path.join(ROOT, "design", "DESIGN-NOTES.md"),
};

type ComputedTextStyle = {
  selector: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  lineHeight: string;
  letterSpacing: string;
  textTransform: string;
  color: string;
  textDecoration: string;
};

type ColorSample = {
  selector: string;
  label: string;
  color: string;
  backgroundColor: string;
  borderColor: string;
  borderWidth: string;
  borderRadius: string;
  boxShadow: string;
};

type ButtonState = {
  state: "default" | "hover" | "focus" | "active";
  color: string;
  backgroundColor: string;
  borderColor: string;
  boxShadow: string;
  outline: string;
  transform: string;
  transition: string;
};

async function ensureDirs() {
  for (const d of [OUT.design, OUT.ref, OUT.fonts, OUT.brand]) {
    await fs.mkdir(d, { recursive: true });
  }
}

async function downloadFile(
  url: string,
  destDir: string,
  preferredName?: string,
): Promise<{ localPath: string; url: string; bytes: number } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const urlPath = new URL(url).pathname;
    const ext = path.extname(urlPath) || ".bin";
    const sanitized =
      path.basename(urlPath).replace(/[^a-zA-Z0-9._-]/g, "_") ||
      `asset-${createHash("sha1").update(url).digest("hex").slice(0, 10)}${ext}`;
    const base = preferredName ?? sanitized;
    const localPath = path.join(destDir, base);
    await fs.writeFile(localPath, buf);
    return { localPath: path.relative(ROOT, localPath), url, bytes: buf.length };
  } catch {
    return null;
  }
}

/**
 * Playwright serializes fn via toString(); tsx/esbuild may inject __name calls.
 * Bake a shim into the evaluated source (init scripts won't see the utility world).
 */
async function evalInPage<T>(page: Page, fn: () => T | Promise<T>): Promise<T> {
  const expression = `
    (async () => {
      var __name = function (t) { return t; };
      var __fn = ${fn.toString()};
      return await __fn();
    })()
  `;
  return page.evaluate(expression) as Promise<T>;
}

async function evalInPageWithArg<A, T>(
  page: Page,
  fn: (arg: A) => T | Promise<T>,
  arg: A,
): Promise<T> {
  const expression = `
    (async (arg) => {
      var __name = function (t) { return t; };
      var __fn = ${fn.toString()};
      return await __fn(arg);
    })
  `;
  return page.evaluate(expression, arg) as Promise<T>;
}

async function extractPageData(page: Page) {
  return evalInPage(page, async () => {
    // Wait for fonts
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }

    const getCss = (el: Element | null) => {
      if (!el) return null;
      return window.getComputedStyle(el);
    };

    const pick = (cs: CSSStyleDeclaration | null) => {
      if (!cs) return null;
      return {
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textTransform: cs.textTransform,
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        borderTopColor: cs.borderTopColor,
        borderWidth: cs.borderWidth,
        borderRadius: cs.borderRadius,
        boxShadow: cs.boxShadow,
        textDecoration: cs.textDecoration,
        padding: cs.padding,
        margin: cs.margin,
        maxWidth: cs.maxWidth,
        width: cs.width,
        height: cs.height,
        display: cs.display,
        position: cs.position,
        zIndex: cs.zIndex,
        transition: cs.transition,
        transform: cs.transform,
        opacity: cs.opacity,
        gap: cs.gap,
        outline: cs.outline,
        outlineColor: cs.outlineColor,
        outlineWidth: cs.outlineWidth,
        outlineOffset: cs.outlineOffset,
      };
    };

    const first = (sel: string) => document.querySelector(sel);

    // --- @font-face from stylesheets ---
    const fontFaces: Array<Record<string, string>> = [];
    const transitions: string[] = [];
    const animations: string[] = [];
    const keyframes: Array<{ name: string; cssText: string }> = [];
    const customProperties: Record<string, string> = {};
    const mediaQueries = new Set<string>();
    const stylesheetErrors: string[] = [];

    const collectFromSheet = (sheet: CSSStyleSheet) => {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch (e) {
        stylesheetErrors.push(
          `Blocked: ${sheet.href ?? "(inline)"} — ${(e as Error).message}`,
        );
        return;
      }
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSFontFaceRule) {
          const s = rule.style;
          fontFaces.push({
            fontFamily: s.getPropertyValue("font-family").replace(/['"]/g, ""),
            fontWeight: s.getPropertyValue("font-weight") || "normal",
            fontStyle: s.getPropertyValue("font-style") || "normal",
            fontDisplay: s.getPropertyValue("font-display") || "",
            src: s.getPropertyValue("src"),
            unicodeRange: s.getPropertyValue("unicode-range") || "",
            href: sheet.href ?? "",
          });
        } else if (rule instanceof CSSKeyframesRule) {
          keyframes.push({ name: rule.name, cssText: rule.cssText.slice(0, 2000) });
        } else if (rule instanceof CSSMediaRule) {
          mediaQueries.add(rule.conditionText);
          for (const inner of Array.from(rule.cssRules)) {
            if (inner instanceof CSSStyleRule) {
              const t = inner.style.transition;
              const a = inner.style.animation;
              if (t) transitions.push(`${inner.selectorText} { transition: ${t} }`);
              if (a) animations.push(`${inner.selectorText} { animation: ${a} }`);
            }
          }
        } else if (rule instanceof CSSStyleRule) {
          const t = rule.style.transition;
          const a = rule.style.animation;
          if (t) transitions.push(`${rule.selectorText} { transition: ${t} }`);
          if (a) animations.push(`${rule.selectorText} { animation: ${a} }`);
          // :root custom properties
          if (
            rule.selectorText === ":root" ||
            rule.selectorText === "html" ||
            rule.selectorText === "body"
          ) {
            for (let i = 0; i < rule.style.length; i++) {
              const prop = rule.style.item(i);
              if (prop.startsWith("--")) {
                customProperties[prop] = rule.style.getPropertyValue(prop).trim();
              }
            }
          }
        }
      }
    };

    for (const sheet of Array.from(document.styleSheets)) {
      collectFromSheet(sheet);
    }

    // Computed :root vars via getComputedStyle
    const rootCs = getComputedStyle(document.documentElement);
    for (let i = 0; i < rootCs.length; i++) {
      const prop = rootCs.item(i);
      if (prop.startsWith("--") && !(prop in customProperties)) {
        customProperties[prop] = rootCs.getPropertyValue(prop).trim();
      }
    }

    // Typography samples
    const typographySelectors: Array<{ sel: string; label: string }> = [
      { sel: "h1", label: "h1" },
      { sel: "h2", label: "h2" },
      { sel: "h3", label: "h3" },
      { sel: "h4", label: "h4" },
      { sel: "h5", label: "h5" },
      { sel: "h6", label: "h6" },
      { sel: "p", label: "p" },
      { sel: "a", label: "a" },
      { sel: "button", label: "button" },
      { sel: "label", label: "label" },
      { sel: "input", label: "input" },
      { sel: "select", label: "select" },
      { sel: "textarea", label: "textarea" },
      { sel: "nav", label: "nav" },
      { sel: "nav a", label: "nav-link" },
      { sel: ".btn, .button, a.btn, button.btn", label: "btn-class" },
      { sel: ".card, [class*='card']", label: "card" },
      { sel: "header", label: "header" },
      { sel: "footer", label: "footer" },
      { sel: ".hero, [class*='hero'], .banner, [class*='banner']", label: "hero" },
      {
        sel: "main h1, .page-title, [class*='page-title'], [class*='hero'] h1, [class*='banner'] h1",
        label: "hero-heading",
      },
      { sel: "main h2, section h2", label: "section-heading" },
      { sel: ".slick-slide, .carousel-item", label: "carousel-item" },
    ];

    const typography: ComputedTextStyle[] = [];
    for (const { sel, label } of typographySelectors) {
      const el = first(sel);
      const cs = getCss(el);
      if (!cs) continue;
      typography.push({
        selector: label,
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textTransform: cs.textTransform,
        color: cs.color,
        textDecoration: cs.textDecoration,
      });
    }

    // Color / surface samples
    const colorTargets: Array<{ sel: string; label: string }> = [
      { sel: "header", label: "header" },
      { sel: "header nav, .navbar, .site-header", label: "nav" },
      { sel: "body", label: "body" },
      { sel: "main", label: "main" },
      { sel: "footer", label: "footer" },
      { sel: ".hero, [class*='hero'], .banner, [class*='banner']", label: "hero" },
      { sel: ".btn, .button, a.btn, button.btn", label: "button-primary-candidate" },
      { sel: "a", label: "link" },
      { sel: ".card, [class*='card']", label: "card" },
      { sel: "input, .form-control", label: "input" },
      { sel: "select, .form-select", label: "select" },
      {
        sel: "[class*='notice'], [class*='alert'], .alert",
        label: "notice-alert",
      },
    ];

    const colors: ColorSample[] = [];
    for (const { sel, label } of colorTargets) {
      const el = first(sel);
      const cs = getCss(el);
      if (!cs) continue;
      colors.push({
        selector: label,
        label,
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        borderColor: cs.borderColor,
        borderWidth: cs.borderWidth,
        borderRadius: cs.borderRadius,
        boxShadow: cs.boxShadow,
      });
    }

    // Layout
    const container =
      first(".container, .container-xl, .container-lg, .container-fluid") ??
      first("main > div") ??
      first("main");
    const containerCs = getCss(container);
    const bodyCs = getCss(document.body);
    const headerEl = first("header, .site-header, .navbar, #header");
    const headerCs = getCss(headerEl);

    const layout = {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      body: pick(bodyCs),
      container: {
        selector: container
          ? container.className || container.tagName
          : null,
        ...pick(containerCs),
        offsetWidth: container instanceof HTMLElement ? container.offsetWidth : null,
      },
      header: {
        sticky:
          headerCs?.position === "sticky" ||
          headerCs?.position === "fixed" ||
          !!(
            headerEl &&
            getComputedStyle(headerEl).position.match(/sticky|fixed/)
          ),
        position: headerCs?.position ?? null,
        zIndex: headerCs?.zIndex ?? null,
        height: headerCs?.height ?? null,
        backgroundColor: headerCs?.backgroundColor ?? null,
        boxShadow: headerCs?.boxShadow ?? null,
      },
      sectionPaddings: Array.from(
        document.querySelectorAll("main section, main > div > section, .region, [class*='section']"),
      )
        .slice(0, 12)
        .map((el) => {
          const cs = getCss(el)!;
          return {
            className: (el as HTMLElement).className?.toString?.().slice(0, 120) ?? "",
            padding: cs.padding,
            paddingTop: cs.paddingTop,
            paddingBottom: cs.paddingBottom,
            margin: cs.margin,
            backgroundColor: cs.backgroundColor,
          };
        }),
    };

    // Brand orange scan
    const brandOrangeCandidates: Array<{ where: string; value: string }> = [];
    const ORANGE_RE = /#fb4e0b|rgb\(\s*251\s*,\s*78\s*,\s*11\s*\)|rgba\(\s*251\s*,\s*78\s*,\s*11/i;
    const scanEl = (el: Element, where: string) => {
      const cs = getCss(el);
      if (!cs) return;
      for (const [k, v] of [
        ["color", cs.color],
        ["backgroundColor", cs.backgroundColor],
        ["borderColor", cs.borderColor],
        ["outlineColor", cs.outlineColor],
      ] as const) {
        if (ORANGE_RE.test(v) || v.toLowerCase().includes("251, 78, 11")) {
          brandOrangeCandidates.push({ where: `${where}.${k}`, value: v });
        }
      }
    };
    document.querySelectorAll("a, button, .btn, [class*='btn'], [style*='FB4E'], [style*='fb4e']").forEach((el, i) => {
      if (i < 40) scanEl(el, el.tagName + "." + ((el as HTMLElement).className || "").toString().slice(0, 40));
    });
    // Also scan all CSS custom props
    for (const [k, v] of Object.entries(customProperties)) {
      if (ORANGE_RE.test(v) || /251,\s*78,\s*11/.test(v) || /fb4e0b/i.test(v)) {
        brandOrangeCandidates.push({ where: `var(${k})`, value: v });
      }
    }

    // Logo candidates
    const logos = Array.from(
      document.querySelectorAll(
        'header img, .navbar img, .logo img, a[class*="logo"] img, img[alt*="EXL" i], img[src*="logo" i], header svg, .navbar-brand img, .navbar-brand svg',
      ),
    ).map((el) => {
      if (el instanceof HTMLImageElement) {
        return {
          type: "img" as const,
          src: el.currentSrc || el.src,
          srcset: el.srcset,
          alt: el.alt,
          width: el.naturalWidth || el.width,
          height: el.naturalHeight || el.height,
          className: el.className,
        };
      }
      return {
        type: "svg" as const,
        outerHTML: el.outerHTML.slice(0, 4000),
        className: (el as SVGElement).getAttribute("class") ?? "",
      };
    });

    // Favicon / apple-touch
    const icons = Array.from(
      document.querySelectorAll('link[rel*="icon"], link[rel="apple-touch-icon"]'),
    ).map((l) => ({
      rel: (l as HTMLLinkElement).rel,
      href: (l as HTMLLinkElement).href,
      type: (l as HTMLLinkElement).type,
      sizes: (l as HTMLLinkElement).sizes?.toString?.() ?? "",
    }));

    // Scripts & motion libraries
    const scripts = Array.from(document.scripts)
      .map((s) => s.src)
      .filter(Boolean);
    const globals = {
      jQuery: typeof (window as unknown as { jQuery?: unknown }).jQuery !== "undefined",
      $: typeof (window as unknown as { $?: unknown }).$ !== "undefined",
      AOS: typeof (window as unknown as { AOS?: unknown }).AOS !== "undefined",
      WOW: typeof (window as unknown as { WOW?: unknown }).WOW !== "undefined",
      gsap: typeof (window as unknown as { gsap?: unknown }).gsap !== "undefined",
      ScrollTrigger: typeof (window as unknown as { ScrollTrigger?: unknown }).ScrollTrigger !== "undefined",
      Lenis: typeof (window as unknown as { Lenis?: unknown }).Lenis !== "undefined",
      bootstrap: typeof (window as unknown as { bootstrap?: unknown }).bootstrap !== "undefined",
      Drupal: typeof (window as unknown as { Drupal?: unknown }).Drupal !== "undefined",
      Slick:
        typeof (window as unknown as { jQuery?: { fn?: { slick?: unknown } } }).jQuery?.fn
          ?.slick !== "undefined",
    };

    // Slick configs
    const slickConfigs: unknown[] = [];
    try {
      type JQ = {
        (sel: string | Element): {
          length: number;
          slick: (m: string) => unknown;
          each: (fn: (i: number, el: Element) => void) => void;
          hasClass: (c: string) => boolean;
        };
        fn?: { slick?: unknown };
      };
      const $ = (window as unknown as { jQuery?: JQ }).jQuery;
      if ($ && $.fn?.slick) {
        $(".slick-initialized, .slick-slider, [class*='slick']").each((_i, el) => {
          try {
            const jq = $(el);
            if (jq.hasClass("slick-initialized")) {
              slickConfigs.push({
                className: (el as HTMLElement).className,
                getSlick: jq.slick("getSlick"),
                options: (jq.slick("getSlick") as { options?: unknown })?.options ?? null,
              });
            }
          } catch {
            /* skip */
          }
        });
      }
    } catch {
      /* no slick */
    }

    // Hero video
    const videos = Array.from(document.querySelectorAll("video")).map((v) => ({
      src: v.currentSrc || v.src,
      sources: Array.from(v.querySelectorAll("source")).map((s) => ({
        src: s.src,
        type: s.type,
      })),
      autoplay: v.autoplay,
      muted: v.muted,
      loop: v.loop,
      playsInline: v.playsInline,
      poster: v.poster,
      className: v.className,
      paused: v.paused,
      readyState: v.readyState,
    }));

    // Background images on hero-like elements
    const bgImages: Array<{ sel: string; backgroundImage: string }> = [];
    document
      .querySelectorAll(
        ".hero, [class*='hero'], .banner, [class*='banner'], [style*='background'], .parallax, [class*='bg-']",
      )
      .forEach((el, i) => {
        if (i > 20) return;
        const cs = getCss(el)!;
        if (cs.backgroundImage && cs.backgroundImage !== "none") {
          bgImages.push({
            sel: (el as HTMLElement).className?.toString?.().slice(0, 80) ?? el.tagName,
            backgroundImage: cs.backgroundImage,
          });
        }
      });

    // Section outline / structure for content mirroring
    const sections = Array.from(
      document.querySelectorAll("main section, main > div, [role='main'] section"),
    )
      .slice(0, 30)
      .map((el, idx) => {
        const heading = el.querySelector("h1, h2, h3");
        return {
          index: idx,
          tag: el.tagName,
          id: el.id,
          className: (el as HTMLElement).className?.toString?.().slice(0, 160) ?? "",
          heading: heading?.textContent?.trim().slice(0, 120) ?? null,
          textPreview: (el as HTMLElement).innerText?.trim().slice(0, 200) ?? "",
        };
      });

    // Document fonts
    const loadedFonts = Array.from(document.fonts).map((f) => ({
      family: f.family,
      style: f.style,
      weight: f.weight,
      status: f.status,
      unicodeRange: (f as FontFace).unicodeRange,
    }));

    // prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // Bootstrap detection via CSS / meta
    const generator = (
      document.querySelector('meta[name="Generator"]') as HTMLMetaElement | null
    )?.content;
    const bootstrapCss = scripts.concat(
      Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(
        (l) => (l as HTMLLinkElement).href,
      ),
    );

    // Link stylesheets list
    const stylesheets = Array.from(
      document.querySelectorAll('link[rel="stylesheet"]'),
    ).map((l) => (l as HTMLLinkElement).href);

    // Extract hex/rgb colors appearing frequently in buttons that look primary
    const buttonLike = Array.from(
      document.querySelectorAll(
        "a.btn, button.btn, .btn, [class*='btn-primary'], a[class*='cta'], button[class*='cta']",
      ),
    ).slice(0, 15);

    const buttonsDetailed = buttonLike.map((el) => {
      const cs = getCss(el)!;
      return {
        text: (el as HTMLElement).innerText?.trim().slice(0, 60),
        className: (el as HTMLElement).className?.toString?.().slice(0, 100),
        ...pick(cs),
      };
    });

    // All unique font families from computed styles of body tree sample
    const fontFamilySet = new Set<string>();
    document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,a,button,nav,label,input,span,li").forEach((el) => {
      fontFamilySet.add(getCss(el)!.fontFamily);
    });

    return {
      url: location.href,
      title: document.title,
      generator,
      typography,
      colors,
      layout,
      fontFaces,
      loadedFonts,
      customProperties,
      mediaQueries: Array.from(mediaQueries).sort(),
      transitions: [...new Set(transitions)].slice(0, 200),
      animations: [...new Set(animations)].slice(0, 100),
      keyframes: keyframes.slice(0, 50),
      stylesheetErrors,
      stylesheets,
      scripts,
      globals,
      slickConfigs: slickConfigs.map((c) => {
        // Serialize options only (getSlick is huge / circular)
        const cfg = c as { className: string; options: unknown };
        return { className: cfg.className, options: cfg.options };
      }),
      videos,
      bgImages,
      logos,
      icons,
      sections,
      brandOrangeCandidates,
      buttonsDetailed,
      fontFamiliesUsed: Array.from(fontFamilySet),
      prefersReducedMotion,
      bootstrapHints: bootstrapCss.filter(
        (u) => /bootstrap|slick|aos|gsap|wow|lenis|drupal/i.test(u),
      ),
      htmlClasses: document.documentElement.className,
      bodyClasses: document.body.className,
    };
  });
}

async function captureButtonStates(page: Page) {
  const results: Array<{ selector: string; text: string; states: ButtonState[] }> =
    [];

  const handles = await page.$$(
    "a.btn, button.btn, .btn, a[class*='btn-'], button[class*='btn-']",
  );

  for (const handle of handles.slice(0, 8)) {
    const meta = await handle.evaluate((el) => ({
      text: (el as HTMLElement).innerText?.trim().slice(0, 60) ?? "",
      className: (el as HTMLElement).className?.toString?.().slice(0, 100) ?? "",
      visible: !!(el as HTMLElement).offsetParent,
    }));
    if (!meta.visible && !meta.text) continue;

    const readState = async (
      state: ButtonState["state"],
    ): Promise<ButtonState> => {
      return handle.evaluate((el, st) => {
        const cs = getComputedStyle(el);
        return {
          state: st as ButtonState["state"],
          color: cs.color,
          backgroundColor: cs.backgroundColor,
          borderColor: cs.borderColor,
          boxShadow: cs.boxShadow,
          outline: cs.outline,
          transform: cs.transform,
          transition: cs.transition,
        };
      }, state);
    };

    const states: ButtonState[] = [];
    // default
    await handle.evaluate((el) => {
      (el as HTMLElement).blur();
    });
    await page.waitForTimeout(50);
    states.push(await readState("default"));

    // hover
    try {
      await handle.hover({ force: true, timeout: 2000 });
      await page.waitForTimeout(120);
      states.push(await readState("hover"));
    } catch {
      states.push({ ...states[0], state: "hover" });
    }

    // focus
    try {
      await handle.focus();
      await page.waitForTimeout(80);
      states.push(await readState("focus"));
    } catch {
      states.push({ ...states[0], state: "focus" });
    }

    // active (mousedown)
    try {
      await handle.evaluate((el) => {
        el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });
      await page.waitForTimeout(50);
      states.push(await readState("active"));
      await handle.evaluate((el) => {
        el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      });
    } catch {
      states.push({ ...states[0], state: "active" });
    }

    results.push({
      selector: meta.className,
      text: meta.text,
      states,
    });

    // reset hover
    await page.mouse.move(0, 0);
  }

  return results;
}

async function captureStickyHeader(page: Page) {
  const before = await evalInPage(page, () => {
    const h =
      document.querySelector("header, .site-header, .navbar, #header") ??
      document.querySelector("[data-once*='header']");
    if (!h) return null;
    const cs = getComputedStyle(h);
    return {
      position: cs.position,
      height: (h as HTMLElement).offsetHeight,
      boxShadow: cs.boxShadow,
      backgroundColor: cs.backgroundColor,
      className: (h as HTMLElement).className?.toString?.().slice(0, 160),
      scrollY: window.scrollY,
    };
  });

  await evalInPage(page, () => {
    window.scrollTo(0, 600);
  });
  await page.waitForTimeout(400);

  const after = await evalInPage(page, () => {
    const h =
      document.querySelector("header, .site-header, .navbar, #header") ??
      document.querySelector("[data-once*='header']");
    if (!h) return null;
    const cs = getComputedStyle(h);
    return {
      position: cs.position,
      height: (h as HTMLElement).offsetHeight,
      boxShadow: cs.boxShadow,
      backgroundColor: cs.backgroundColor,
      className: (h as HTMLElement).className?.toString?.().slice(0, 160),
      scrollY: window.scrollY,
    };
  });

  await evalInPage(page, () => {
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(200);

  return { beforeScroll: before, afterScroll: after };
}

async function extractCrossOriginStylesheets(page: Page, stylesheets: string[]) {
  // Fetch CSS text via page context (cookies/cors) or node fetch for @font-face
  const fontFaceExtra: Array<Record<string, string>> = [];
  const rootVarsExtra: Record<string, string> = {};
  const mqExtra: string[] = [];
  const transitionExtra: string[] = [];
  const animationExtra: string[] = [];
  const keyframeExtra: Array<{ name: string; cssText: string }> = [];
  const fetchErrors: string[] = [];

  for (const href of stylesheets.slice(0, 40)) {
    try {
      const cssText = await evalInPageWithArg(
        page,
        async (url: string) => {
          try {
            const res = await fetch(url, { credentials: "include" });
            if (!res.ok) return null;
            return await res.text();
          } catch {
            return null;
          }
        },
        href,
      );

      let text = cssText;
      if (!text) {
        try {
          const res = await fetch(href);
          if (res.ok) text = await res.text();
        } catch {
          /* ignore */
        }
      }
      if (!text) {
        fetchErrors.push(`Could not fetch CSS: ${href}`);
        continue;
      }

      // @font-face
      const ffRe =
        /@font-face\s*\{([^}]+)\}/gi;
      let m: RegExpExecArray | null;
      while ((m = ffRe.exec(text))) {
        const block = m[1];
        const get = (prop: string) => {
          const r = new RegExp(`${prop}\\s*:\\s*([^;]+);`, "i").exec(block);
          return r?.[1]?.trim().replace(/['"]/g, "") ?? "";
        };
        const srcMatch = /src\s*:\s*([^;]+);/i.exec(block);
        fontFaceExtra.push({
          fontFamily: get("font-family"),
          fontWeight: get("font-weight") || "normal",
          fontStyle: get("font-style") || "normal",
          fontDisplay: get("font-display"),
          src: srcMatch?.[1]?.trim() ?? "",
          unicodeRange: get("unicode-range"),
          href,
        });
      }

      // :root vars
      const rootRe = /:root\s*\{([^}]+)\}/gi;
      while ((m = rootRe.exec(text))) {
        const block = m[1];
        const varRe = /(--[\w-]+)\s*:\s*([^;]+);/g;
        let vm: RegExpExecArray | null;
        while ((vm = varRe.exec(block))) {
          rootVarsExtra[vm[1]] = vm[2].trim();
        }
      }

      // media queries
      const mqRe = /@media\s+([^{]+)\{/gi;
      while ((m = mqRe.exec(text))) {
        mqExtra.push(m[1].trim());
      }

      // keyframes
      const kfRe = /@keyframes\s+([\w-]+)\s*\{/gi;
      while ((m = kfRe.exec(text))) {
        keyframeExtra.push({ name: m[1], cssText: `@keyframes ${m[1]} (from ${href})` });
      }

      // transitions (sample)
      const trRe = /([^{}]+)\{[^}]*transition\s*:[^;]+;[^}]*\}/gi;
      let count = 0;
      while ((m = trRe.exec(text)) && count < 30) {
        const sel = m[1].trim().slice(0, 120);
        const tr = /transition\s*:\s*([^;]+);/i.exec(m[0]);
        if (tr) {
          transitionExtra.push(`${sel} { transition: ${tr[1].trim()} }`);
          count++;
        }
      }

      const anRe = /([^{}]+)\{[^}]*animation\s*:[^;]+;[^}]*\}/gi;
      count = 0;
      while ((m = anRe.exec(text)) && count < 20) {
        const sel = m[1].trim().slice(0, 120);
        const an = /animation\s*:\s*([^;]+);/i.exec(m[0]);
        if (an) {
          animationExtra.push(`${sel} { animation: ${an[1].trim()} }`);
          count++;
        }
      }
    } catch (e) {
      fetchErrors.push(`${href}: ${(e as Error).message}`);
    }
  }

  return {
    fontFaceExtra,
    rootVarsExtra,
    mqExtra: [...new Set(mqExtra)].sort(),
    transitionExtra: [...new Set(transitionExtra)].slice(0, 150),
    animationExtra: [...new Set(animationExtra)].slice(0, 80),
    keyframeExtra,
    fetchErrors,
  };
}

function rgbToHex(rgb: string): string | null {
  const m = rgb.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i,
  );
  if (!m) {
    if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(rgb.trim())) {
      return rgb.trim().toUpperCase();
    }
    return null;
  }
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  const hex =
    "#" +
    [r, g, b]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  if (a < 1) return `${hex} @ ${a}`;
  return hex;
}

function collectUniqueColors(obj: unknown, bag: Map<string, Set<string>>, path = "") {
  if (typeof obj === "string") {
    const hex = rgbToHex(obj);
    if (hex || /#([0-9a-f]{3,8})\b/i.test(obj) || /rgb/i.test(obj)) {
      const key = hex ?? obj;
      if (!bag.has(key)) bag.set(key, new Set());
      bag.get(key)!.add(path);
    }
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => collectUniqueColors(v, bag, `${path}[${i}]`));
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if (
        /color|background|border|shadow|fill|stroke/i.test(k) ||
        typeof v === "object"
      ) {
        collectUniqueColors(v, bag, path ? `${path}.${k}` : k);
      }
    }
  }
}

async function screenshotSections(page: Page, viewportName: string) {
  const fullPath = path.join(OUT.ref, `${viewportName}__full.png`);
  await page.screenshot({ path: fullPath, fullPage: true });

  // Named sections by heading text heuristics
  const sectionMap = await evalInPage(page, () => {
    const findByText = (re: RegExp) => {
      const nodes = Array.from(
        document.querySelectorAll("h1,h2,h3,h4,.field--name-title,section"),
      );
      for (const n of nodes) {
        if (re.test(n.textContent ?? "")) {
          const section =
            n.closest("section") ||
            n.closest("[class*='paragraph']") ||
            n.closest(".block") ||
            n.parentElement;
          if (section) {
            const r = section.getBoundingClientRect();
            return {
              top: r.top + window.scrollY,
              left: r.left + window.scrollX,
              width: Math.max(r.width, 100),
              height: Math.max(r.height, 80),
            };
          }
        }
      }
      return null;
    };

    return {
      hero: (() => {
        const h =
          document.querySelector(".hero, [class*='hero'], .banner, [class*='banner']") ||
          document.querySelector("main h1")?.closest("section, div");
        if (!h) return null;
        const r = h.getBoundingClientRect();
        return {
          top: r.top + window.scrollY,
          left: r.left + window.scrollX,
          width: Math.max(r.width, 100),
          height: Math.max(r.height, 80),
        };
      })(),
      header: (() => {
        const h = document.querySelector("header, .navbar, .site-header");
        if (!h) return null;
        const r = h.getBoundingClientRect();
        return {
          top: Math.max(0, r.top + window.scrollY),
          left: r.left + window.scrollX,
          width: Math.max(r.width, 100),
          height: Math.max(r.height, 40),
        };
      })(),
      footer: (() => {
        const h = document.querySelector("footer");
        if (!h) return null;
        const r = h.getBoundingClientRect();
        return {
          top: r.top + window.scrollY,
          left: r.left + window.scrollX,
          width: Math.max(r.width, 100),
          height: Math.max(r.height, 40),
        };
      })(),
      overview: findByText(/overview|about|career/i),
      opportunities: findByText(/open opportunit|opportunit|explore job|regions?/i),
      notices: findByText(/fraud|impersonat|artificial intelligence|AI disclosure|notice/i),
      beWhoYouAre: findByText(/be who you are/i),
      whyExl: findByText(/why exl/i),
      testimonials: findByText(/testimonial|what our|hear from|associate/i),
      equalOpportunity: findByText(/equal opportunit|EOE|diversity/i),
    };
  });

  for (const [name, box] of Object.entries(sectionMap)) {
    if (!box) continue;
    try {
      await page.screenshot({
        path: path.join(OUT.ref, `${viewportName}__${name}.png`),
        clip: {
          x: Math.max(0, box.left),
          y: Math.max(0, box.top),
          width: Math.min(box.width, page.viewportSize()!.width),
          height: Math.min(box.height, 2400),
        },
      });
    } catch {
      /* clip may be out of bounds on some layouts */
    }
  }

  return { fullPath: path.relative(ROOT, fullPath), sections: Object.keys(sectionMap).filter((k) => sectionMap[k as keyof typeof sectionMap]) };
}

function buildNotes(payload: {
  referenceUrl: string;
  extractedAt: string;
  viewports: typeof VIEWPORTS;
  primary: Awaited<ReturnType<typeof extractPageData>>;
  buttonStates: Awaited<ReturnType<typeof captureButtonStates>>;
  stickyHeader: Awaited<ReturnType<typeof captureStickyHeader>>;
  cssExtra: Awaited<ReturnType<typeof extractCrossOriginStylesheets>>;
  logoDownloads: Array<{ localPath: string; url: string; bytes: number }>;
  fontDownloads: Array<{ localPath: string; url: string; bytes: number; family?: string }>;
  unextracted: string[];
  brandOrangeVerified: { found: boolean; values: string[] };
  screenshotIndex: Record<string, { full: string; sections: string[] }>;
}): string {
  const p = payload.primary;
  const libs = Object.entries(p.globals)
    .filter(([, v]) => v)
    .map(([k]) => k);

  const lines: string[] = [];
  lines.push(`# EXL Careers Design Notes`);
  lines.push(``);
  lines.push(`> Auto-generated by \`scripts/extract-design.ts\`. Do not invent tokens — only values in \`design-tokens.json\` are authoritative.`);
  lines.push(``);
  lines.push(`- **Reference URL:** ${payload.referenceUrl}`);
  lines.push(`- **Extracted at:** ${payload.extractedAt}`);
  lines.push(`- **Page title:** ${p.title}`);
  lines.push(`- **Generator:** ${p.generator ?? "(not declared)"}`);
  lines.push(`- **Viewports:** ${payload.viewports.map((v) => `${v.name} (${v.width}×${v.height})`).join(", ")}`);
  lines.push(``);

  lines.push(`## Brand orange (#FB4E0B)`);
  if (payload.brandOrangeVerified.found) {
    lines.push(`- **Verified:** yes`);
    for (const v of payload.brandOrangeVerified.values.slice(0, 20)) {
      lines.push(`  - ${v}`);
    }
  } else {
    lines.push(`- **Verified:** NOT found as computed color in sampled elements`);
    lines.push(`- Candidates scanned: buttons, links, CSS variables`);
    lines.push(`- **Action needed:** confirm accent from design/ref screenshots / brand guidelines`);
  }
  lines.push(``);

  lines.push(`## Fonts`);
  lines.push(`### @font-face rules (${p.fontFaces.length + payload.cssExtra.fontFaceExtra.length} found)`);
  const allFf = [...p.fontFaces, ...payload.cssExtra.fontFaceExtra];
  const families = [...new Set(allFf.map((f) => f.fontFamily).filter(Boolean))];
  lines.push(`- Families: ${families.join(", ") || "(none extracted — see unextracted)"}`);
  for (const f of allFf.slice(0, 40)) {
    lines.push(`- \`${f.fontFamily}\` weight=${f.fontWeight} style=${f.fontStyle} display=${f.fontDisplay || "—"}`);
    lines.push(`  - src: ${f.src.slice(0, 200)}`);
    if (f.unicodeRange) lines.push(`  - unicode-range: ${f.unicodeRange}`);
  }
  lines.push(``);
  lines.push(`### Computed families in use`);
  for (const fam of p.fontFamiliesUsed) {
    lines.push(`- ${fam}`);
  }
  lines.push(``);
  lines.push(`### Downloaded fonts`);
  if (payload.fontDownloads.length === 0) {
    lines.push(`- None downloaded (CDN/Google/Adobe or blocked). Reuse provider URLs from tokens.`);
  } else {
    for (const f of payload.fontDownloads) {
      lines.push(`- ${f.localPath} (${f.bytes} bytes) ← ${f.url}`);
    }
  }
  lines.push(``);

  lines.push(`## Motion / libraries detected`);
  lines.push(`- Globals present: ${libs.join(", ") || "none"}`);
  lines.push(`- Bootstrap/Slick/etc. stylesheet/script hints:`);
  for (const h of p.bootstrapHints) lines.push(`  - ${h}`);
  lines.push(`- Slick carousels found: ${p.slickConfigs.length}`);
  for (const s of p.slickConfigs) {
    lines.push(`  - \`${s.className}\``);
    lines.push(`    \`\`\`json`);
    lines.push(`    ${JSON.stringify(s.options, null, 2)?.split("\n").join("\n    ")}`);
    lines.push(`    \`\`\``);
  }
  lines.push(`- Hero videos: ${p.videos.length}`);
  for (const v of p.videos) {
    lines.push(`  - autoplay=${v.autoplay} muted=${v.muted} loop=${v.loop} playsInline=${v.playsInline} src=${v.src || v.sources.map((s) => s.src).join(", ")}`);
  }
  lines.push(`- Sticky header: before=${JSON.stringify(payload.stickyHeader.beforeScroll)} afterScroll=${JSON.stringify(payload.stickyHeader.afterScroll)}`);
  lines.push(`- Transition rules sampled: ${p.transitions.length + payload.cssExtra.transitionExtra.length}`);
  lines.push(`- Animation rules sampled: ${p.animations.length + payload.cssExtra.animationExtra.length}`);
  lines.push(`- Keyframes: ${[...p.keyframes, ...payload.cssExtra.keyframeExtra].map((k) => k.name).join(", ") || "none"}`);
  lines.push(`- Scroll-reveal tech: ${["AOS", "WOW", "gsap", "ScrollTrigger", "Lenis"].filter((k) => (p.globals as Record<string, boolean>)[k]).join(", ") || "none detected via globals"}`);
  lines.push(``);

  lines.push(`## Layout`);
  lines.push(`- Container offsetWidth @ primary viewport: ${p.layout.container.offsetWidth}`);
  lines.push(`- Container maxWidth: ${p.layout.container.maxWidth}`);
  lines.push(`- Header position/z-index: ${p.layout.header.position} / ${p.layout.header.zIndex}`);
  lines.push(`- Media queries (unique): ${[...p.mediaQueries, ...payload.cssExtra.mqExtra].length}`);
  lines.push(``);

  lines.push(`## Logo`);
  for (const l of payload.logoDownloads) {
    lines.push(`- Saved: \`${l.localPath}\` (${l.bytes} bytes) from ${l.url}`);
  }
  if (payload.logoDownloads.length === 0) {
    lines.push(`- No raster logo downloaded; see tokens.logos / SVG markup in tokens.`);
  }
  lines.push(``);

  lines.push(`## Section structure (DOM order)`);
  for (const s of p.sections) {
    lines.push(`- [${s.index}] ${s.heading ?? "(no heading)"} — \`.${s.className.slice(0, 80)}\``);
  }
  lines.push(``);

  lines.push(`## Screenshots`);
  for (const [vp, info] of Object.entries(payload.screenshotIndex)) {
    lines.push(`- **${vp}**: \`${info.full}\` sections: ${info.sections.join(", ")}`);
  }
  lines.push(``);

  lines.push(`## Values that could NOT be fully extracted`);
  if (payload.unextracted.length === 0) {
    lines.push(`- (none reported)`);
  } else {
    for (const u of payload.unextracted) lines.push(`- ${u}`);
  }
  lines.push(``);

  lines.push(`## Fidelity rules for implementers`);
  lines.push(`1. Every color/font/motion value MUST come from \`design/design-tokens.json\`.`);
  lines.push(`2. Never approximate — if missing, add to unextracted and ask.`);
  lines.push(`3. Use the same libraries when detected (Slick, Bootstrap 5, etc.) with the same config.`);
  lines.push(`4. Logo assets in \`public/brand/\` must be used as-is (no recolor/stretch/crop).`);
  lines.push(`5. Class prefix for our module: \`exlc-\`.`);
  lines.push(``);

  return lines.join("\n");
}

async function main() {
  console.log(`Phase 0 extract → ${REFERENCE_URL}`);
  await ensureDirs();

  const browser = await chromium.launch({ headless: true });
  const unextracted: string[] = [];

  // Primary extraction at 1440
  const primaryVp = VIEWPORTS[0];
  const context = await browser.newContext({
    viewport: { width: primaryVp.width, height: primaryVp.height },
    deviceScaleFactor: 2,
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();

  console.log(`Loading ${REFERENCE_URL} @ ${primaryVp.width}…`);
  try {
    await page.goto(REFERENCE_URL, { waitUntil: "networkidle", timeout: 120_000 });
  } catch (e) {
    unextracted.push(`networkidle wait failed: ${(e as Error).message}; retrying domcontentloaded`);
    await page.goto(REFERENCE_URL, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.waitForTimeout(5000);
  }

  // Dismiss cookie banners if present
  try {
    const consent = page.locator(
      'button:has-text("Accept"), button:has-text("Agree"), button:has-text("Allow all"), #onetrust-accept-btn-handler, .ot-sdk-container button',
    );
    if (await consent.first().isVisible({ timeout: 3000 })) {
      await consent.first().click({ timeout: 3000 });
      await page.waitForTimeout(1000);
    }
  } catch {
    /* no banner */
  }

  await page.waitForTimeout(2000);

  const primary = await extractPageData(page);
  console.log(`Title: ${primary.title}`);
  console.log(`Font faces (DOM sheets): ${primary.fontFaces.length}`);
  console.log(`Sections: ${primary.sections.length}`);

  const cssExtra = await extractCrossOriginStylesheets(page, primary.stylesheets);
  if (cssExtra.fetchErrors.length) {
    unextracted.push(...cssExtra.fetchErrors.map((e) => `CSS fetch: ${e}`));
  }
  if (primary.stylesheetErrors.length) {
    unextracted.push(
      ...primary.stylesheetErrors.map((e) => `CSSOM blocked: ${e}`),
    );
  }

  // Merge font faces
  const allFontFaces = [...primary.fontFaces, ...cssExtra.fontFaceExtra];
  // Dedupe
  const ffKey = (f: Record<string, string>) =>
    `${f.fontFamily}|${f.fontWeight}|${f.fontStyle}|${f.src}`;
  const ffMap = new Map<string, Record<string, string>>();
  for (const f of allFontFaces) ffMap.set(ffKey(f), f);
  const fontFacesDeduped = [...ffMap.values()];

  // Download self-hosted woff2
  const fontDownloads: Array<{
    localPath: string;
    url: string;
    bytes: number;
    family?: string;
  }> = [];
  for (const f of fontFacesDeduped) {
    const urls = [...f.src.matchAll(/url\(([^)]+)\)/g)].map((m) =>
      m[1].replace(/['"]/g, ""),
    );
    for (const u of urls) {
      if (!/\.woff2(\?|$)/i.test(u)) continue;
      let abs = u;
      try {
        abs = new URL(u, f.href || REFERENCE_URL).href;
      } catch {
        continue;
      }
      // Skip obvious Google/Adobe CDN — document provider instead of mirroring
      if (/fonts\.gstatic\.com|use\.typekit\.net|fonts\.adobe\.com/i.test(abs)) {
        continue;
      }
      const familySafe = (f.fontFamily || "font").replace(/[^a-zA-Z0-9-]/g, "_");
      const weight = f.fontWeight || "400";
      const name = `${familySafe}-${weight}${f.fontStyle === "italic" ? "-italic" : ""}.woff2`;
      const dl = await downloadFile(abs, OUT.fonts, name);
      if (dl) fontDownloads.push({ ...dl, family: f.fontFamily });
    }
  }

  // Logo downloads — only header/brand lockup assets (not mega-menu imagery)
  const logoDownloads: Array<{ localPath: string; url: string; bytes: number }> =
    [];
  const brandUrls = [
    "https://www.exlservice.com/themes/exl_service/exl-gb-lockup-logo.png",
    "https://www.exlservice.com/themes/exl_service/favicon-new.ico",
    "https://www.exlservice.com/themes/exl_service/apple-touch-icon.png",
  ];
  // Prefer logos whose src/alt looks like the official lockup
  for (const logo of primary.logos) {
    if (logo.type !== "img" || !logo.src) continue;
    const src = logo.src;
    const alt = (logo.alt || "").toLowerCase();
    const isLockup =
      /lockup|logo|exl-gb|navbar-brand|header/i.test(src) ||
      /exl|logo/i.test(alt);
    const isJunk =
      /mega-menu|files\/2026|card|podcast|watch-video|arrow|slick|cancel|play-icon|ai-search/i.test(
        src,
      );
    if (!isLockup || isJunk) continue;
    try {
      const u = new URL(src, REFERENCE_URL);
      const ext = path.extname(u.pathname) || ".png";
      const hash = createHash("sha1").update(src).digest("hex").slice(0, 8);
      const name = `exl-logo-${hash}${ext}`;
      const dl = await downloadFile(src, OUT.brand, name);
      if (dl) logoDownloads.push(dl);
      if (logo.srcset) {
        for (const part of logo.srcset.split(",")) {
          const s = part.trim().split(/\s+/)[0];
          if (!s) continue;
          const abs = new URL(s, REFERENCE_URL).href;
          const e = path.extname(new URL(abs).pathname) || ".png";
          const h = createHash("sha1").update(abs).digest("hex").slice(0, 8);
          const d = await downloadFile(abs, OUT.brand, `exl-logo-srcset-${h}${e}`);
          if (d) logoDownloads.push(d);
        }
      }
    } catch {
      /* ignore */
    }
  }
  for (const url of brandUrls) {
    const ext = path.extname(new URL(url).pathname) || ".png";
    const base =
      ext === ".ico"
        ? "favicon.ico"
        : /apple-touch/i.test(url)
          ? "apple-touch-icon.png"
          : "exl-gb-lockup-logo.png";
    const dl = await downloadFile(url, OUT.brand, base);
    if (dl) logoDownloads.push(dl);
  }
  for (const icon of primary.icons) {
    if (!icon.href) continue;
    if (!/favicon|apple-touch|icon/i.test(icon.rel + icon.href)) continue;
    const e = path.extname(new URL(icon.href, REFERENCE_URL).pathname) || ".png";
    const dl = await downloadFile(
      icon.href,
      OUT.brand,
      `icon-${icon.rel.replace(/\s+/g, "-")}${e}`,
    );
    if (dl) logoDownloads.push(dl);
  }

  const buttonStates = await captureButtonStates(page);
  const stickyHeader = await captureStickyHeader(page);

  // Brand orange verification
  const orangeValues = new Set<string>();
  for (const c of primary.brandOrangeCandidates) {
    orangeValues.add(`${c.where}: ${c.value}`);
  }
  // Scan button states
  for (const b of buttonStates) {
    for (const s of b.states) {
      for (const v of [s.color, s.backgroundColor, s.borderColor]) {
        const hex = rgbToHex(v);
        if (
          hex?.startsWith("#FB4E0B") ||
          /251,\s*78,\s*11/.test(v) ||
          /#fb4e0b/i.test(v)
        ) {
          orangeValues.add(`button[${b.text}].${s.state}: ${v} (${hex})`);
        }
      }
    }
  }
  // Scan custom props
  const allVars = { ...primary.customProperties, ...cssExtra.rootVarsExtra };
  for (const [k, v] of Object.entries(allVars)) {
    if (/fb4e0b|251,\s*78,\s*11/i.test(v)) {
      orangeValues.add(`var(${k}): ${v}`);
    }
  }

  const screenshotIndex: Record<string, { full: string; sections: string[] }> =
    {};

  // Screenshots for primary viewport
  console.log(`Screenshotting ${primaryVp.name}…`);
  const shot0 = await screenshotSections(page, primaryVp.name);
  screenshotIndex[primaryVp.name] = {
    full: shot0.fullPath,
    sections: shot0.sections,
  };

  // Other viewports
  for (const vp of VIEWPORTS.slice(1)) {
    console.log(`Viewport ${vp.name}…`);
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(800);
    const shot = await screenshotSections(page, vp.name);
    screenshotIndex[vp.name] = { full: shot.fullPath, sections: shot.sections };
  }

  // Reset to 1440 for any final reads
  await page.setViewportSize({
    width: primaryVp.width,
    height: primaryVp.height,
  });

  // Color palette bag
  const colorBag = new Map<string, Set<string>>();
  collectUniqueColors(
    {
      colors: primary.colors,
      typography: primary.typography,
      buttons: buttonStates,
      vars: allVars,
      brandOrange: primary.brandOrangeCandidates,
    },
    colorBag,
  );

  const palette = [...colorBag.entries()].map(([value, paths]) => ({
    value,
    hex: rgbToHex(value),
    seenIn: [...paths].slice(0, 8),
  }));

  // Detect font provider
  const fontProviders: string[] = [];
  if (
    primary.stylesheets.some((s) => /fonts\.googleapis\.com/i.test(s)) ||
    fontFacesDeduped.some((f) => /fonts\.gstatic\.com/i.test(f.src))
  ) {
    fontProviders.push("Google Fonts");
  }
  if (
    primary.stylesheets.some((s) => /use\.typekit\.net|fonts\.adobe/i.test(s)) ||
    fontFacesDeduped.some((f) => /use\.typekit\.net/i.test(f.src))
  ) {
    fontProviders.push("Adobe Fonts / Typekit");
  }

  if (fontFacesDeduped.length === 0) {
    unextracted.push(
      "No @font-face rules extracted — fonts may be cross-origin blocked or injected late. Check loadedFonts + fontFamiliesUsed.",
    );
  }
  if (logoDownloads.length === 0) {
    unextracted.push("No logo asset downloaded — inspect tokens.logos and capture manually if needed.");
  }
  if (!primary.videos.length) {
    unextracted.push(
      "No <video> elements found on careers page at extract time — hero may use background-image or lazy video; check bgImages + screenshots.",
    );
  }
  if (primary.slickConfigs.length === 0 && /slick/i.test(primary.scripts.join(" "))) {
    unextracted.push(
      "Slick script present but no initialized carousel config captured — may init after interaction/scroll.",
    );
  }

  const tokens = {
    meta: {
      referenceUrl: REFERENCE_URL,
      extractedAt: new Date().toISOString(),
      generator: primary.generator,
      title: primary.title,
      htmlClasses: primary.htmlClasses,
      bodyClasses: primary.bodyClasses,
      fidelity: "zero-deviation — values only from live computed styles / CSSOM / fetched CSS",
    },
    brand: {
      orange: {
        expected: "#FB4E0B",
        verified: orangeValues.size > 0,
        evidence: [...orangeValues],
      },
      logo: {
        logos: primary.logos,
        icons: primary.icons,
        downloaded: logoDownloads,
      },
    },
    fonts: {
      providers: fontProviders,
      fontFaces: fontFacesDeduped,
      loadedFonts: primary.loadedFonts,
      familiesUsed: primary.fontFamiliesUsed,
      downloaded: fontDownloads,
      typography: primary.typography,
    },
    colors: {
      samples: primary.colors,
      customProperties: allVars,
      palette,
      buttons: buttonStates,
    },
    layout: {
      primaryViewport: primary.layout,
      mediaQueries: [
        ...new Set([...primary.mediaQueries, ...cssExtra.mqExtra]),
      ].sort(),
      stickyHeader,
    },
    motion: {
      libraries: primary.globals,
      scriptHints: primary.bootstrapHints,
      scripts: primary.scripts,
      stylesheets: primary.stylesheets,
      transitions: [
        ...new Set([...primary.transitions, ...cssExtra.transitionExtra]),
      ],
      animations: [
        ...new Set([...primary.animations, ...cssExtra.animationExtra]),
      ],
      keyframes: [...primary.keyframes, ...cssExtra.keyframeExtra],
      slick: primary.slickConfigs,
      videos: primary.videos,
      bgImages: primary.bgImages,
      prefersReducedMotion: primary.prefersReducedMotion,
    },
    structure: {
      sections: primary.sections,
      buttonsDetailed: primary.buttonsDetailed,
    },
    screenshots: screenshotIndex,
    unextracted,
  };

  await fs.writeFile(OUT.tokens, JSON.stringify(tokens, null, 2), "utf8");

  const notes = buildNotes({
    referenceUrl: REFERENCE_URL,
    extractedAt: tokens.meta.extractedAt,
    viewports: VIEWPORTS,
    primary,
    buttonStates,
    stickyHeader,
    cssExtra,
    logoDownloads,
    fontDownloads,
    unextracted,
    brandOrangeVerified: {
      found: orangeValues.size > 0,
      values: [...orangeValues],
    },
    screenshotIndex,
  });
  await fs.writeFile(OUT.notes, notes, "utf8");

  await context.close();
  await browser.close();

  console.log(`\nWrote ${path.relative(ROOT, OUT.tokens)}`);
  console.log(`Wrote ${path.relative(ROOT, OUT.notes)}`);
  console.log(`Screenshots → ${path.relative(ROOT, OUT.ref)}`);
  console.log(`Fonts downloaded: ${fontDownloads.length}`);
  console.log(`Logos downloaded: ${logoDownloads.length}`);
  console.log(`Unextracted items: ${unextracted.length}`);
  console.log(`Brand orange verified: ${orangeValues.size > 0}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
