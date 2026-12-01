"use client";

import { useEffect, useRef } from "react";

type Node3 = {
  x: number;
  y: number;
  z: number;
  r: number;
  pulse: number;
};

type PortalScene3DProps = {
  /** Floating cards/rings on the right. Hide when a page owns that space. */
  showStage?: boolean;
};

/**
 * Lightweight 3D job-network backdrop (canvas projection + CSS stage).
 * Uses brand tokens only — no extra libraries.
 */
export function PortalScene3D({ showStage = true }: PortalScene3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let t = 0;
    const nodes: Node3[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      nodes.length = 0;
      const count = w < 768 ? 18 : 36;
      for (let i = 0; i < count; i += 1) {
        nodes.push({
          x: (Math.random() - 0.5) * 2.2,
          y: (Math.random() - 0.5) * 1.6,
          z: Math.random() * 2.4 + 0.4,
          r: 1.4 + Math.random() * 2.2,
          pulse: Math.random() * Math.PI * 2,
        });
      }
    };

    const project = (n: Node3, rotY: number) => {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const x1 = n.x * cos - n.z * sin;
      const z1 = n.x * sin + n.z * cos;
      const fov = 520;
      const scale = fov / (fov + z1 * 180);
      return {
        x: w * 0.55 + x1 * 220 * scale,
        y: h * 0.42 + n.y * 180 * scale,
        s: scale,
        z: z1,
      };
    };

    const draw = () => {
      t += reduce ? 0 : 0.0045;
      ctx.clearRect(0, 0, w, h);

      const rotY = t * 0.55;
      const projected = nodes
        .map((n, i) => {
          const bob = Math.sin(t * 1.4 + n.pulse) * 0.04;
          return project({ ...n, y: n.y + bob }, rotY + i * 0.0001);
        })
        .sort((a, b) => a.z - b.z);

      // connection web
      for (let i = 0; i < projected.length; i += 1) {
        for (let j = i + 1; j < projected.length; j += 1) {
          const a = projected[i]!;
          const b = projected[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 150) continue;
          const alpha = (1 - dist / 150) * 0.18 * Math.min(a.s, b.s);
          ctx.strokeStyle = `rgba(251, 78, 11, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // nodes
      projected.forEach((p, i) => {
        const n = nodes[i]!;
        const pulse = 0.55 + 0.45 * Math.sin(t * 2 + n.pulse);
        const radius = n.r * p.s * (1.1 + pulse * 0.25);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 4);
        g.addColorStop(0, `rgba(251, 78, 11, ${0.28 * p.s})`);
        g.addColorStop(0.45, `rgba(236, 82, 23, ${0.08 * p.s})`);
        g.addColorStop(1, "rgba(251, 78, 11, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = i % 5 === 0 ? "rgba(46, 54, 67, 0.55)" : "rgba(251, 78, 11, 0.75)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onResize = () => {
      resize();
      seed();
    };

    resize();
    seed();
    draw();
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className="exlc-scene3d" aria-hidden="true">
      <canvas ref={canvasRef} className="exlc-scene3d-canvas" />
      {showStage ? (
        <div className="exlc-scene3d-stage">
          <div className="exlc-scene3d-card exlc-scene3d-card-a" />
          <div className="exlc-scene3d-card exlc-scene3d-card-b" />
          <div className="exlc-scene3d-card exlc-scene3d-card-c" />
          <div className="exlc-scene3d-ring" />
          <div className="exlc-scene3d-ring exlc-scene3d-ring-b" />
        </div>
      ) : null}
    </div>
  );
}
