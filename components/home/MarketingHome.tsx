"use client";

import { useEffect } from "react";
import { HOME_MAIN_HTML } from "@/content/home-main";
import "@/styles/exa-home.css";

declare global {
  interface Window {
    THREE?: unknown;
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-exa-src="${src}"]`,
    );
    if (existing) {
      resolve();
      return;
    }
    const el = document.createElement("script");
    el.src = src;
    el.async = false;
    el.dataset.exaSrc = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(el);
  });
}

export function MarketingHome() {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const THREE = await import("three");
        if (cancelled) return;
        window.THREE = THREE;
        await loadScript("/exlathena/js/brain3d.js");
        await loadScript("/exlathena/js/main.js");
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className="exa-home"
      dangerouslySetInnerHTML={{ __html: HOME_MAIN_HTML }}
    />
  );
}
