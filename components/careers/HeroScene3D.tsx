"use client";

import { useEffect, useRef } from "react";
import styles from "./HeroScene3D.module.css";

type Pt = { x: number; y: number; z: number };
type Proj = { x: number; y: number; d: number; z: number };

type OrbitField = {
  label: string;
  radius: number;
  phase: number;
  speed: number;
  tilt: number;
  az: number;
  kind: "supply" | "software";
};

const ORBIT_FIELDS: Array<
  Omit<OrbitField, "phase" | "radius" | "tilt" | "az" | "speed"> & { ring: number }
> = [
  // Ring 0 — supply chain
  { label: "Demand Planning", ring: 0, kind: "supply" },
  { label: "Inventory Opt", ring: 0, kind: "supply" },
  { label: "GIS Tracking", ring: 0, kind: "supply" },
  { label: "MRP / MPS", ring: 0, kind: "supply" },
  // Ring 1 — software
  { label: "Knowledge Graph", ring: 1, kind: "software" },
  { label: "Full Stack", ring: 1, kind: "software" },
  { label: "ML / PdM", ring: 1, kind: "software" },
  { label: "API Platform", ring: 1, kind: "software" },
  // Ring 2 — ops
  { label: "Production", ring: 2, kind: "supply" },
  { label: "Fleet Ops", ring: 2, kind: "supply" },
  { label: "OTIF", ring: 2, kind: "supply" },
  { label: "Warehouse", ring: 2, kind: "supply" },
  // Ring 3 — engineering
  { label: "Decision AI", ring: 3, kind: "software" },
  { label: "Data Pipeline", ring: 3, kind: "software" },
  { label: "Cloud / AWS", ring: 3, kind: "software" },
  { label: "Live Ops", ring: 3, kind: "supply" },
];

function buildOrbitFields(): OrbitField[] {
  return ORBIT_FIELDS.map((f, i) => {
    const onRing = ORBIT_FIELDS.filter((x) => x.ring === f.ring);
    const slot = onRing.findIndex((x) => x.label === f.label);
    return {
      label: f.label,
      kind: f.kind,
      radius: 1.52 + f.ring * 0.32,
      phase: (slot / onRing.length) * Math.PI * 2 + f.ring * 0.35,
      speed: 0.18 + f.ring * 0.05 + (i % 3) * 0.012,
      tilt: 0.12 + f.ring * 0.16,
      az: f.ring * 0.48,
    };
  });
}

/** Full-viewport knowledge-graph 3D — fixed behind page content. */
export function HeroScene3D() {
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

    const globe: Pt[] = [];
    const rings = 10;
    const segs = 18;
    for (let i = 0; i <= rings; i += 1) {
      const lat = (i / rings) * Math.PI - Math.PI / 2;
      for (let j = 0; j < segs; j += 1) {
        const lon = (j / segs) * Math.PI * 2;
        globe.push({
          x: Math.cos(lat) * Math.cos(lon),
          y: Math.sin(lat),
          z: Math.cos(lat) * Math.sin(lon),
        });
      }
    }

    const orbitFields = buildOrbitFields();

    const sats = Array.from({ length: 8 }, (_, i) => ({
      phase: (i / 8) * Math.PI * 2 + 0.35,
      speed: 0.55 + (i % 3) * 0.18,
      radius: 1.32 + (i % 2) * 0.14,
      size: 2.6 + (i % 3),
      tilt: (i % 4) * 0.28,
    }));

    const drift = Array.from({ length: 40 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random() * 2 - 1,
      s: 1.1 + Math.random() * 2.2,
      v: 0.00035 + Math.random() * 0.0008,
      hot: i % 3 === 0,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(320, window.innerWidth);
      h = Math.max(320, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const rot = (p: Pt, ax: number, ay: number, az = 0): Pt => {
      let { x, y, z } = p;
      const cosY = Math.cos(ay);
      const sinY = Math.sin(ay);
      const xz = x * cosY - z * sinY;
      z = x * sinY + z * cosY;
      x = xz;
      const cosX = Math.cos(ax);
      const sinX = Math.sin(ax);
      const yz = y * cosX - z * sinX;
      z = y * sinX + z * cosX;
      y = yz;
      const cosZ = Math.cos(az);
      const sinZ = Math.sin(az);
      const xy = x * cosZ - y * sinZ;
      y = x * sinZ + y * cosZ;
      x = xy;
      return { x, y, z };
    };

    const project = (p: Pt, scale: number, ox: number, oy: number): Proj => {
      const fov = 2.9;
      const depth = fov / (fov + p.z + 2.5);
      return {
        x: ox + p.x * scale * depth,
        y: oy + p.y * scale * depth,
        d: depth,
        z: p.z,
      };
    };

    const drawOrbit = (
      radius: number,
      ax: number,
      ay: number,
      az: number,
      scale: number,
      ox: number,
      oy: number,
      color: string,
      width: number,
    ) => {
      ctx.beginPath();
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (let i = 0; i <= 72; i += 1) {
        const a = (i / 72) * Math.PI * 2;
        const p = project(
          rot({ x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius }, ax, ay, az),
          scale,
          ox,
          oy,
        );
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.stroke();
    };

    const drawFieldChip = (f: OrbitField, p: Proj, scale: number) => {
      const depth = Math.max(0.72, Math.min(1.15, p.d));
      const fontSize = Math.max(13, Math.min(18, scale * 0.07)) * depth;
      ctx.font = `600 ${fontSize}px Yantramanav, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const padX = 14 * depth;
      const padY = 8 * depth;
      const metrics = ctx.measureText(f.label);
      const tw = metrics.width;
      const th = fontSize;
      const bw = tw + padX * 2;
      const bh = th + padY * 2;
      const alpha = 0.82 + 0.18 * depth;

      // Soft shadow for pop against light bg
      ctx.save();
      ctx.shadowColor = "rgba(46, 54, 67, 0.22)";
      ctx.shadowBlur = 10 * depth;
      ctx.shadowOffsetY = 3 * depth;

      ctx.beginPath();
      const r = 6 * depth;
      const x0 = p.x - bw / 2;
      const y0 = p.y - bh / 2;
      ctx.moveTo(x0 + r, y0);
      ctx.arcTo(x0 + bw, y0, x0 + bw, y0 + bh, r);
      ctx.arcTo(x0 + bw, y0 + bh, x0, y0 + bh, r);
      ctx.arcTo(x0, y0 + bh, x0, y0, r);
      ctx.arcTo(x0, y0, x0 + bw, y0, r);
      ctx.closePath();
      ctx.fillStyle =
        f.kind === "supply"
          ? `rgba(255, 255, 255, ${alpha})`
          : `rgba(46, 54, 67, ${alpha})`;
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = 2 * depth;
      ctx.strokeStyle =
        f.kind === "supply"
          ? `rgba(251, 78, 11, ${0.95 * alpha})`
          : `rgba(251, 78, 11, ${0.8 * alpha})`;
      ctx.stroke();

      // Accent bar
      ctx.fillStyle = "#FB4E0B";
      ctx.fillRect(x0, y0 + 3 * depth, 3 * depth, bh - 6 * depth);

      ctx.fillStyle =
        f.kind === "supply"
          ? `rgba(46, 54, 67, ${alpha})`
          : `rgba(255, 255, 255, ${alpha})`;
      ctx.fillText(f.label, p.x + 2 * depth, p.y);
    };

    const draw = () => {
      t += reduce ? 0 : 0.012;
      ctx.clearRect(0, 0, w, h);

      const mobile = w < 760;
      const ox = w * (mobile ? 0.72 : 0.62);
      const oy = h * (mobile ? 0.58 : 0.46);
      const ax = 0.45 + Math.sin(t * 0.3) * 0.1;
      const ay = t * 0.4;
      const scale = Math.min(w, h) * (mobile ? 0.22 : 0.34);

      const bg = ctx.createRadialGradient(ox, oy, 20, ox, oy, Math.max(w, h) * 0.75);
      bg.addColorStop(0, "rgba(251, 78, 11, 0.1)");
      bg.addColorStop(0.45, "rgba(251, 78, 11, 0.04)");
      bg.addColorStop(1, "rgba(251, 78, 11, 0)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drift.forEach((d) => {
        if (!reduce) {
          d.y -= d.v;
          if (d.y < -0.02) {
            d.y = 1.02;
            d.x = Math.random();
          }
        }
        const px = d.x * w;
        const py = d.y * h;
        const alpha = 0.16 + 0.3 * ((d.z + 1) / 2);
        ctx.beginPath();
        ctx.fillStyle = d.hot
          ? `rgba(251, 78, 11, ${alpha})`
          : `rgba(46, 54, 67, ${alpha * 0.85})`;
        ctx.arc(px, py, d.s, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.translate(ox, oy + scale * 0.95);
      ctx.scale(1, 0.28);
      const ped = ctx.createRadialGradient(0, 0, 4, 0, 0, scale * 1.35);
      ped.addColorStop(0, "rgba(251, 78, 11, 0.4)");
      ped.addColorStop(0.55, "rgba(251, 78, 11, 0.12)");
      ped.addColorStop(1, "rgba(251, 78, 11, 0)");
      ctx.fillStyle = ped;
      ctx.beginPath();
      ctx.arc(0, 0, scale * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const disc = project(rot({ x: 0, y: 0, z: 0 }, ax, ay), scale, ox, oy);
      const discGrad = ctx.createRadialGradient(
        disc.x,
        disc.y,
        scale * 0.12,
        disc.x,
        disc.y,
        scale * 1.15,
      );
      discGrad.addColorStop(0, "rgba(251, 78, 11, 0.22)");
      discGrad.addColorStop(0.55, "rgba(251, 78, 11, 0.07)");
      discGrad.addColorStop(1, "rgba(251, 78, 11, 0)");
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(disc.x, disc.y, scale * 1.15, 0, Math.PI * 2);
      ctx.fill();

      drawOrbit(1.3, ax + 0.15, ay, 0.35, scale, ox, oy, "rgba(251, 78, 11, 0.8)", 2.8);
      drawOrbit(1.52, ax - 0.18, -ay * 0.7, -0.45, scale, ox, oy, "rgba(46, 54, 67, 0.5)", 2);
      drawOrbit(1.84, ax + 0.5, ay * 0.5, 0.8, scale, ox, oy, "rgba(251, 78, 11, 0.45)", 1.8);
      drawOrbit(2.16, ax + 0.1, ay * 0.35, 1.1, scale, ox, oy, "rgba(46, 54, 67, 0.35)", 1.5);
      drawOrbit(2.48, ax - 0.35, ay * 0.25, -0.9, scale, ox, oy, "rgba(251, 78, 11, 0.3)", 1.3);

      const projected = globe.map((n) => project(rot(n, ax, ay), scale, ox, oy));
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < globe.length; i += 1) {
        const a = projected[i]!;
        const ringIndex = i % segs;
        const next =
          projected[ringIndex === segs - 1 ? i - (segs - 1) : i + 1]!;
        const alpha = 0.4 + 0.4 * Math.min(a.d, next.d);
        ctx.strokeStyle = `rgba(251, 78, 11, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
        if (i + segs < globe.length) {
          const down = projected[i + segs]!;
          ctx.strokeStyle = `rgba(46, 54, 67, ${alpha * 0.8})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(down.x, down.y);
          ctx.stroke();
        }
      }

      projected
        .map((p, i) => ({ p, i }))
        .sort((a, b) => a.p.z - b.p.z)
        .forEach(({ p, i }) => {
          const hot = i % 3 === 0;
          const r = (hot ? 5.2 : 3.1) * p.d;
          ctx.beginPath();
          ctx.fillStyle = hot
            ? `rgba(251, 78, 11, ${0.9 + 0.1 * p.d})`
            : `rgba(46, 54, 67, ${0.65 + 0.25 * p.d})`;
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        });

      const pulse = 0.88 + Math.sin(t * 2.1) * 0.12;
      const coreGrad = ctx.createRadialGradient(
        disc.x,
        disc.y,
        2,
        disc.x,
        disc.y,
        36 * pulse,
      );
      coreGrad.addColorStop(0, "rgba(251, 78, 11, 1)");
      coreGrad.addColorStop(0.4, "rgba(251, 78, 11, 0.65)");
      coreGrad.addColorStop(1, "rgba(251, 78, 11, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(disc.x, disc.y, 36 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = "#FB4E0B";
      ctx.arc(disc.x, disc.y, 8 * pulse, 0, Math.PI * 2);
      ctx.fill();

      sats.forEach((s) => {
        const ang = s.phase + t * s.speed;
        const raw = {
          x: Math.cos(ang) * s.radius,
          y: Math.sin(ang * 1.25 + s.tilt) * 0.35,
          z: Math.sin(ang) * s.radius,
        };
        const p = project(rot(raw, ax * 0.85, -ay * 0.65, 0.25), scale, ox, oy);
        ctx.beginPath();
        ctx.fillStyle = `rgba(251, 78, 11, ${0.75 * p.d})`;
        ctx.arc(p.x, p.y, s.size * p.d, 0, Math.PI * 2);
        ctx.fill();
      });

      // Field labels — fewer / quieter on narrow screens so hero copy stays readable
      if (!mobile || w >= 520) {
        const visibleFields = mobile
          ? orbitFields.filter((_, i) => i % 4 === 0)
          : orbitFields;
        const fieldProjs = visibleFields.map((f) => {
          const ang = f.phase + t * f.speed;
          const raw = {
            x: Math.cos(ang) * f.radius,
            y: Math.sin(ang * 0.85 + f.tilt) * 0.42,
            z: Math.sin(ang) * f.radius,
          };
          const p = project(rot(raw, ax * 0.85, -ay * 0.5, f.az), scale, ox, oy);
          return { f, p };
        });
        fieldProjs
          .sort((a, b) => a.p.z - b.p.z)
          .forEach(({ f, p }) => {
            if (p.z < -0.85) return;
            if (mobile && p.x < w * 0.42) return;
            drawFieldChip(f, p, scale);
          });
      }

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onResize = () => {
      resize();
      if (reduce) draw();
    };
    window.addEventListener("resize", onResize);
    resize();
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div className={styles.wrap} aria-hidden="true">
      <div className={styles.glow} />
      <div className={styles.stage}>
        <div className={styles.ring} />
        <div className={`${styles.ring} ${styles.ringB}`} />
        <canvas ref={canvasRef} className={styles.canvas} />
      </div>
      <div className={styles.veil} />
    </div>
  );
}
