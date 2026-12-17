"use client";

import { useEffect } from "react";

/**
 * ExlAthena-style chrome motion: scroll progress, page enter, cursor glow,
 * and IntersectionObserver reveals for `.exlc-reveal`.
 */
export function PortalMotion() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const mobile =
      window.matchMedia("(max-width: 900px)").matches ||
      /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

    document.body.classList.add("exlc-page-enter");
    const enterTimer = window.setTimeout(() => {
      document.body.classList.remove("exlc-page-enter");
    }, 800);

    let progress = document.getElementById("exlc-scroll-progress");
    if (!progress) {
      progress = document.createElement("div");
      progress.id = "exlc-scroll-progress";
      progress.className = "exlc-scroll-progress";
      progress.setAttribute("aria-hidden", "true");
      document.body.prepend(progress);
    }

    let glow: HTMLDivElement | null = null;
    if (!reduce && fine && !mobile) {
      glow = document.createElement("div");
      glow.className = "exlc-cursor-glow";
      glow.setAttribute("aria-hidden", "true");
      document.body.appendChild(glow);
      const onMove = (e: PointerEvent) => {
        glow!.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      (glow as HTMLDivElement & { __onMove?: typeof onMove }).__onMove = onMove;
    }

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY || 0;
        const max = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        progress!.style.width = `${(y / max) * 100}%`;
        const header = document.querySelector(".exlc-root header");
        header?.classList.toggle("exlc-header-scrolled", y > 10);
        const onHome = window.location.pathname === "/";
        let overDark = true;
        if (onHome && y > 10) {
          const navH = 72;
          const x = Math.min(window.innerWidth - 8, Math.max(8, window.innerWidth * 0.5));
          const probeY = Math.min(window.innerHeight - 2, navH + 24);
          const stack = document.elementsFromPoint(x, probeY) || [];
          overDark = false;
          for (const el of stack) {
            if (el.closest(".exlc-root header, .exlc-scroll-progress, .exlc-cursor-glow")) {
              continue;
            }
            overDark = Boolean(
              el.closest(
                ".hero, .corp-billboard, .section-ink, .cta-band, .page-hero",
              ),
            );
            break;
          }
        }
        header?.classList.toggle(
          "exlc-header-light",
          onHome && y > 10 && !overDark,
        );
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const reveals = () => document.querySelectorAll(".exlc-reveal");
    let io: IntersectionObserver | null = null;
    if (!reduce && "IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add("is-in");
            io?.unobserve(entry.target);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
      );
      reveals().forEach((el) => io!.observe(el));
    } else {
      reveals().forEach((el) => el.classList.add("is-in"));
    }

    // Re-scan reveals when jobs list mutates
    const mo = new MutationObserver(() => {
      if (!io) return;
      reveals().forEach((el) => {
        if (!el.classList.contains("is-in")) io!.observe(el);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(enterTimer);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      mo.disconnect();
      progress?.remove();
      if (glow) {
        const onMove = (
          glow as HTMLDivElement & { __onMove?: (e: PointerEvent) => void }
        ).__onMove;
        if (onMove) window.removeEventListener("pointermove", onMove);
        glow.remove();
      }
      document.body.classList.remove("exlc-page-enter");
    };
  }, []);

  return null;
}
