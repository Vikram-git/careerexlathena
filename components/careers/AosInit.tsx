"use client";

import { useEffect } from "react";

export function AosInit() {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const AOS = (await import("aos")).default;
      await import("aos/dist/aos.css");
      if (cancelled) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      AOS.init({
        duration: reduce ? 0 : 700,
        once: true,
        disable: reduce,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
