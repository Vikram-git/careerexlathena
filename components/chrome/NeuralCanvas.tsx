"use client";

import { useEffect, useRef } from "react";

/**
 * Exact neural / plexus field from https://www.exlathena.com/ (main.js #neural-canvas).
 * Dense nodes + proximity links + pointer attract.
 */
export function NeuralCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isMobile =
      window.matchMedia("(max-width: 900px)").matches ||
      /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

    let w = 0;
    let h = 0;
    let nodes: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
    }> = [];
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    let inView = true;
    let lastFrame = 0;
    let loopAlive = false;
    const DPR = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);
    const linkDist = isMobile ? 90 : 120;
    const parent = canvas.parentElement;

    const resize = () => {
      const rect = (parent ?? canvas).getBoundingClientRect();
      w = rect.width || window.innerWidth;
      h = rect.height || window.innerHeight;
      if (w < 2 || h < 2) return;
      canvas.width = w * DPR;
      canvas.height = h * DPR;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const dens = isMobile ? 14000 : 5500;
      const count = Math.floor((w * h) / dens);
      const lo = isMobile ? 36 : 90;
      const hi = isMobile ? 70 : 180;
      nodes = Array.from(
        { length: Math.max(lo, Math.min(count, hi)) },
        () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * (isMobile ? 0.4 : 0.55),
          vy: (Math.random() - 0.5) * (isMobile ? 0.4 : 0.55),
          r: 1 + Math.random() * 2.2,
        }),
      );
    };

    const onMove = (e: PointerEvent) => {
      // Ambient layer is pointer-events:none — track from the window.
      const r = (parent ?? canvas).getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
    };
    const onLeave = () => {
      mx = -9999;
      my = -9999;
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      lastFrame = performance.now();
      loopAlive = true;
      if (!inView || document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      const step = isMobile ? 2 : 1;
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i]!;
        const dxm = mx - a.x;
        const dym = my - a.y;
        const dm = Math.hypot(dxm, dym);
        if (dm < 160 && dm > 0.01) {
          a.vx += (dxm / dm) * 0.02;
          a.vy += (dym / dm) * 0.02;
        }
        a.vx *= 0.99;
        a.vy *= 0.99;
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;

        for (let j = i + step; j < nodes.length; j += step) {
          const b = nodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * 0.45;
            ctx.strokeStyle = `rgba(155, 184, 212, ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.fillStyle = "#C5D5E8";
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const ensureLoop = () => {
      const stalled = !loopAlive || performance.now() - lastFrame > 250;
      if (!stalled) return;
      if (raf) cancelAnimationFrame(raf);
      loopAlive = true;
      raf = requestAnimationFrame(draw);
    };

    const wake = () => {
      const r = (parent ?? canvas).getBoundingClientRect();
      inView = r.bottom > 0 && r.top < window.innerHeight && r.width > 2;
      ensureLoop();
      if (!inView || document.hidden) return;
      resize();
    };

    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window && parent) {
      io = new IntersectionObserver(
        (entries) => {
          inView = entries.some((e) => e.isIntersecting);
          if (inView) wake();
        },
        { rootMargin: "80px", threshold: 0.01 },
      );
      io.observe(parent);
    }

    const onPageShow = () => {
      loopAlive = false;
      wake();
    };
    const onVis = () => {
      if (!document.hidden) {
        loopAlive = false;
        wake();
      }
    };
    const onFocus = () => {
      loopAlive = false;
      wake();
    };
    const onResize = () => resize();

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus, { passive: true });
    window.addEventListener("resize", onResize);

    resize();
    ensureLoop();

    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      id="neural-canvas"
      ref={canvasRef}
      className="exlc-neural-canvas"
      aria-hidden="true"
    />
  );
}
