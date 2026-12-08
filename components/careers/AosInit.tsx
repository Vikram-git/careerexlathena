"use client";

import { useEffect } from "react";

export function AosInit() {
  useEffect(() => {
    let cancelled = false;
    let failsafe: number | undefined;
    void (async () => {
      const AOS = (await import("aos")).default;
      await import("aos/dist/aos.css");
      if (cancelled) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      AOS.init({
        duration: reduce ? 0 : 700,
        once: true,
        disable: reduce,
        offset: 40,
      });
      AOS.refresh();
      window.setTimeout(() => {
        if (!cancelled) AOS.refresh();
      }, 400);

      // If AOS never marks a section animate (sticky/layout quirks), force visible.
      failsafe = window.setTimeout(() => {
        document.querySelectorAll("[data-aos].aos-init:not(.aos-animate)").forEach((el) => {
          el.classList.add("aos-animate");
          (el as HTMLElement).style.opacity = "1";
          (el as HTMLElement).style.transform = "none";
        });
      }, 1800);
    })();
    return () => {
      cancelled = true;
      if (failsafe) window.clearTimeout(failsafe);
    };
  }, []);

  return null;
}
