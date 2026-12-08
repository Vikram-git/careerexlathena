"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import styles from "./HeroKgStage.module.css";

type LabelDef = { name: string; hot: boolean };

type LabelState = {
  name: string;
  hot: boolean;
  x: number;
  y: number;
  visible: boolean;
};

type HudState = {
  entities: string;
  edges: string;
  signals: string;
  exceptions: string;
};

/** Evenly spaced orbital roles — fewer chips so they can revolve without stacking. */
const LABELS: LabelDef[] = [
  { name: "DEMAND", hot: true },
  { name: "INVENTORY", hot: true },
  { name: "ASSETS · PdM", hot: true },
  { name: "SUPPLIERS", hot: true },
  { name: "PRODUCTION", hot: false },
  { name: "ERP · MES", hot: true },
  { name: "SHIP · ETA", hot: true },
  { name: "FLEET", hot: true },
  { name: "PHYSICAL AI", hot: true },
  { name: "CAPACITY", hot: true },
  { name: "PLANNING", hot: true },
  { name: "ATP · OTIF", hot: true },
];

/** Two rings, equal angular gaps, outer ring phase-offset so chips never share a spoke. */
function orbitPosition(index: number, total: number): THREE.Vector3 {
  const ring = index % 2;
  const onRing = Math.ceil(total / 2);
  const slot = Math.floor(index / 2);
  const radius = ring === 0 ? 2.55 : 2.95;
  const tilt = ring === 0 ? 0.18 : -0.22;
  const phase = ring === 0 ? 0 : Math.PI / onRing;
  const angle = phase + (slot / onRing) * Math.PI * 2;
  return new THREE.Vector3(
    Math.cos(angle) * radius,
    Math.sin(angle) * tilt * radius + Math.sin(angle * 0.5) * 0.15,
    Math.sin(angle) * radius,
  );
}

const ACTIONS = [
  {
    t: "Expedite alternate supplier · PO-441",
    m: "Fill-rate −18% · cover < lead time · high confidence",
  },
  {
    t: "Open work order · CNC-07 vibration",
    m: "Predicted degradation window · 36h · capacity impact mapped",
  },
  {
    t: "Resequence Line B · protect OTIF",
    m: "Capacity −22% this shift · BOM-feasible alternate plan",
  },
  {
    t: "Merge duplicate masters · SKU family",
    m: "3 codes · 1 part · evidence ready for steward approve",
  },
  {
    t: "Re-route fleet lane B7 · DC-East",
    m: "Exception cluster · 18 assets · cover risk on 6 SKUs",
  },
  {
    t: "Hold promise · MV Horizon delay +14h",
    m: "Ship ETA risk · SHA→ROT · inventory buffer OK 9d",
  },
  {
    t: "Approve PdM plan shift · Press #4",
    m: "RUL 9–14d · Line B −18% · spare PO staged",
  },
];

export function HeroKgStage() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sizeRef = useRef({ w: 1, h: 1 });

  const [labels, setLabels] = useState<LabelState[]>(() =>
    LABELS.map((l) => ({ ...l, x: 0, y: 0, visible: false })),
  );
  const [action, setAction] = useState(ACTIONS[5]!);
  const [swap, setSwap] = useState(false);
  const [hud, setHud] = useState<HudState>({
    entities: "12.6k",
    edges: "87.7k",
    signals: "4.8k",
    exceptions: "24",
  });

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let ai = 5;
    const tick = window.setInterval(() => {
      setSwap(true);
      window.setTimeout(() => {
        ai = (ai + 1) % ACTIONS.length;
        setAction(ACTIONS[ai]!);
        setSwap(false);
      }, 280);
    }, 4200);

    const hudTick = window.setInterval(() => {
      setHud({
        entities: `${(12 + Math.random() * 0.8).toFixed(1)}k`,
        edges: `${(84 + Math.random() * 4).toFixed(1)}k`,
        signals: `${(4.2 + Math.random() * 1.2).toFixed(1)}k`,
        exceptions: String(22 + Math.floor(Math.random() * 12)),
      });
    }, 2800);

    return () => {
      window.clearInterval(tick);
      window.clearInterval(hudTick);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile =
      window.matchMedia("(max-width: 900px)").matches ||
      window.matchMedia("(pointer: coarse)").matches;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x061828, 0.042);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.15, 4.55);
    cameraRef.current = camera;

    const root = new THREE.Group();
    scene.add(root);
    rootRef.current = root;

    scene.add(new THREE.AmbientLight(0x8aa8c4, 0.55));
    const key = new THREE.PointLight(0x1b4f82, 2.4, 20);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0x4a7ab0, 1.2, 18);
    rim.position.set(-4, -2, 3);
    scene.add(rim);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x1b4f82,
      emissive: 0x0a2540,
      emissiveIntensity: 0.9,
      roughness: 0.35,
      metalness: 0.35,
      transparent: true,
      opacity: 0.95,
    });
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, isMobile ? 24 : 48, isMobile ? 24 : 48),
      coreMat,
    );
    root.add(core);

    root.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.78, 32, 32),
        new THREE.MeshBasicMaterial({
          color: 0x1b4f82,
          transparent: true,
          opacity: 0.12,
          side: THREE.BackSide,
        }),
      ),
    );

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x9bb8d4,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    [1.55, 2.05, 2.55, 2.95].forEach((r, i) => {
      if (isMobile && i > 2) return;
      const segs = isMobile ? 64 : 128;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.01, r + 0.01, segs),
        ringMat.clone(),
      );
      ring.rotation.x = Math.PI / 2.4 + i * 0.18;
      ring.rotation.y = i * 0.4;
      root.add(ring);
    });

    const NODE_COUNT = isMobile ? 110 : 420;
    const RADIUS = 2.2;
    const positions: THREE.Vector3[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < NODE_COUNT; i += 1) {
      const y = 1 - (i / (NODE_COUNT - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      positions.push(
        new THREE.Vector3(
          Math.cos(theta) * radiusAtY * RADIUS,
          y * RADIUS,
          Math.sin(theta) * radiusAtY * RADIUS,
        ),
      );
    }

    const INNER = isMobile ? 36 : 110;
    const INNER_R = 1.18;
    const innerPositions: THREE.Vector3[] = [];
    for (let i = 0; i < INNER; i += 1) {
      const y = 1 - (i / (INNER - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i + 0.85;
      innerPositions.push(
        new THREE.Vector3(
          Math.cos(theta) * radiusAtY * INNER_R,
          y * INNER_R,
          Math.sin(theta) * radiusAtY * INNER_R,
        ),
      );
    }

    root.add(
      new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(positions),
        new THREE.PointsMaterial({
          color: 0xd6e4f2,
          size: 0.05,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.95,
        }),
      ),
    );
    root.add(
      new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(innerPositions),
        new THREE.PointsMaterial({
          color: 0x9bb8d4,
          size: 0.038,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.85,
        }),
      ),
    );

    const labeledNodes: THREE.Mesh[] = [];
    const labelItems: Array<{ pos: THREE.Vector3; mesh: THREE.Mesh }> = [];
    LABELS.forEach((lab, i) => {
      const p = orbitPosition(i, LABELS.length);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(lab.hot ? 0.085 : 0.058, 16, 16),
        new THREE.MeshStandardMaterial({
          color: lab.hot ? 0x1b4f82 : 0x061828,
          emissive: lab.hot ? 0x4a7ab0 : 0x0a2540,
          emissiveIntensity: lab.hot ? 0.75 : 0.25,
          roughness: 0.3,
          metalness: 0.4,
        }),
      );
      mesh.position.copy(p);
      root.add(mesh);
      labeledNodes.push(mesh);
      labelItems.push({ pos: p, mesh });
    });

    const midNodes: THREE.Mesh[] = [];
    for (let i = 0; i < 56; i += 1) {
      const p = positions[(i * 7 + 13) % NODE_COUNT]!
        .clone()
        .multiplyScalar(0.9 + (i % 6) * 0.025);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 10),
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xc5d5e8 : 0x4a7ab0,
          transparent: true,
          opacity: 0.9,
        }),
      );
      mesh.position.copy(p);
      root.add(mesh);
      midNodes.push(mesh);
    }

    const linePositions: number[] = [];
    const maxDist = isMobile ? 0.72 : 0.9;
    for (let i = 0; i < positions.length; i += 1) {
      for (let j = i + 1; j < positions.length; j += 1) {
        if (positions[i]!.distanceTo(positions[j]!) < maxDist) {
          const a = positions[i]!;
          const b = positions[j]!;
          linePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    for (let i = 0; i < innerPositions.length; i += 2) {
      const a = innerPositions[i]!;
      let best: THREE.Vector3 | null = null;
      let bestD = 99;
      for (let j = 0; j < positions.length; j += 5) {
        const d = a.distanceTo(positions[j]!);
        if (d < bestD) {
          bestD = d;
          best = positions[j]!;
        }
      }
      if (best && bestD < 1.55) {
        linePositions.push(a.x, a.y, a.z, best.x, best.y, best.z);
      }
    }
    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(linePositions, 3),
        ),
        new THREE.LineBasicMaterial({ color: 0x4a7ab0, transparent: true, opacity: 0.3 }),
      ),
    );

    const spokePos: number[] = [];
    labeledNodes.forEach((n) => {
      spokePos.push(0, 0, 0, n.position.x, n.position.y, n.position.z);
    });
    root.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(spokePos, 3),
        ),
        new THREE.LineBasicMaterial({ color: 0x9bb8d4, transparent: true, opacity: 0.42 }),
      ),
    );

    const packetTargets = [...labeledNodes, ...midNodes.slice(0, isMobile ? 8 : 20)];
    const packets = Array.from({ length: isMobile ? 3 : 6 }, (_, i) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, isMobile ? 8 : 12, isMobile ? 8 : 12),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xc5d5e8 }),
      );
      root.add(mesh);
      return { mesh, offset: i * 0.17, speed: 0.42 + i * 0.08, idx: i * 3 };
    });

    let width = 0;
    let height = 0;
    let inView = true;
    let rafId = 0;
    let contextLost = false;
    let lastFrameAt = 0;
    let loopAlive = false;
    let disposed = false;
    let labelRaf = 0;

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const clock = new THREE.Clock();
    const origin = new THREE.Vector3(0, 0, 0);
    const stage = stageRef.current;

    const resize = () => {
      if (disposed) return;
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height || rect.width));
      sizeRef.current = { w: width, h: height };
      if (width < 2) {
        if (inView && !document.hidden) requestAnimationFrame(resize);
        return;
      }
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    let labelFrame = 0;
    const estimateHalf = (name: string) => ({
      hw: Math.max(30, name.length * 4.35 + 14),
      hh: 15,
    });
    const rectHit = (
      x: number,
      y: number,
      hw: number,
      hh: number,
      box: { x: number; y: number; w: number; h: number },
    ) =>
      !(
        x + hw < box.x ||
        x - hw > box.x + box.w ||
        y + hh < box.y ||
        y - hh > box.y + box.h
      );

    const projectLabels = (elapsed = 0) => {
      if (disposed || !width || !height) return;
      // Throttle React label updates — orbit math still runs every call
      labelFrame += 1;
      if (labelFrame % 2 !== 0 && elapsed > 0.2) return;

      const cx = width * 0.52;
      const cy = height * 0.46;
      const n = LABELS.length;
      const spin = reduceMotion ? 0 : elapsed * 0.18;
      const base = Math.min(width, height);

      // Keep chips clear of HUD (top-left) and NBA card (bottom-right)
      const hudW = Math.min(170, width * 0.36);
      const hudH = Math.min(292, height * 0.58);
      const nbaW = Math.min(252, width * 0.52);
      const nbaH = Math.min(200, height * 0.4);
      const hudBox = { x: 2, y: 2, w: hudW + 10, h: hudH + 10 };
      const nbaBox = {
        x: width - nbaW - 10,
        y: height - nbaH - 10,
        w: nbaW + 8,
        h: nbaH + 8,
      };
      const pad = 8;

      const placed = LABELS.map((lab, i) => {
        const angle = spin + (i / n) * Math.PI * 2;
        const outer = i % 2 === 1;
        const rx = base * (outer ? 0.44 : 0.36);
        const ry = base * (outer ? 0.37 : 0.3);
        const x = cx + Math.cos(angle) * rx;
        const y = cy + Math.sin(angle) * ry;
        const { hw, hh } = estimateHalf(lab.name);
        const inBounds =
          x - hw > pad &&
          x + hw < width - pad &&
          y - hh > pad &&
          y + hh < height - pad;
        const blocked =
          rectHit(x, y, hw, hh, hudBox) || rectHit(x, y, hw, hh, nbaBox);
        return {
          name: lab.name,
          hot: lab.hot,
          x,
          y,
          visible: inBounds && !blocked,
          hw,
          hh,
        };
      });

      // Separate any remaining visible neighbors that still collide in screen space
      for (let iter = 0; iter < 4; iter += 1) {
        for (let i = 0; i < placed.length; i += 1) {
          const a = placed[i]!;
          if (!a.visible) continue;
          for (let j = i + 1; j < placed.length; j += 1) {
            const b = placed[j]!;
            if (!b.visible) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minX = a.hw + b.hw + 8;
            const minY = a.hh + b.hh + 6;
            const ox = minX - Math.abs(dx);
            const oy = minY - Math.abs(dy);
            if (ox <= 0 || oy <= 0) continue;
            // Push along the weaker overlap axis
            if (ox < oy) {
              const push = (ox / 2) * (dx === 0 ? 1 : Math.sign(dx) || 1);
              a.x -= push;
              b.x += push;
            } else {
              const push = (oy / 2) * (dy === 0 ? 1 : Math.sign(dy) || 1);
              a.y -= push;
              b.y += push;
            }
          }
        }
      }

      // Re-hide anything pushed into HUD / NBA / edges after separation
      for (const p of placed) {
        if (!p.visible) continue;
        const inBounds =
          p.x - p.hw > pad &&
          p.x + p.hw < width - pad &&
          p.y - p.hh > pad &&
          p.y + p.hh < height - pad;
        if (
          !inBounds ||
          rectHit(p.x, p.y, p.hw, p.hh, hudBox) ||
          rectHit(p.x, p.y, p.hw, p.hh, nbaBox)
        ) {
          p.visible = false;
        }
      }

      if (labelRaf) cancelAnimationFrame(labelRaf);
      labelRaf = requestAnimationFrame(() => {
        if (!disposed) {
          setLabels(
            placed.map(({ name, hot, x, y, visible }) => ({
              name,
              hot,
              x,
              y,
              visible,
            })),
          );
        }
      });
    };

    const isWrapVisible = () => {
      const r = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      return r.width > 2 && r.height > 2 && r.bottom > -vh * 0.35 && r.top < vh * 1.35;
    };

    const glLost = () => {
      try {
        const gl = renderer.getContext();
        return !gl || (typeof gl.isContextLost === "function" && gl.isContextLost());
      } catch {
        return true;
      }
    };

    const ensureLoop = () => {
      if (disposed) return;
      const stalled = !loopAlive || performance.now() - lastFrameAt > 250;
      if (!stalled) return;
      if (rafId) cancelAnimationFrame(rafId);
      loopAlive = true;
      rafId = requestAnimationFrame(animate);
    };

    const wake = () => {
      if (disposed) return;
      inView = isWrapVisible();
      contextLost = glLost();
      if (document.hidden) return;
      ensureLoop();
      if (contextLost || !inView) return;
      resize();
      try {
        clock.getDelta();
      } catch {
        /* ignore */
      }
      projectLabels(clock.getElapsedTime());
      try {
        renderer.render(scene, camera);
      } catch {
        /* ignore */
      }
    };

    function animate() {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      lastFrameAt = performance.now();
      loopAlive = true;
      contextLost = glLost();
      if (document.hidden || contextLost) return;

      if (!inView) {
        if (isWrapVisible()) {
          inView = true;
          resize();
        } else {
          return;
        }
      }

      const t = clock.getElapsedTime();
      pointer.x += (pointer.tx - pointer.x) * (isMobile ? 0.1 : 0.06);
      pointer.y += (pointer.ty - pointer.y) * (isMobile ? 0.1 : 0.06);

      if (!reduceMotion) {
        const spin = isMobile ? 0.2 : 0.16;
        root.rotation.y = t * spin + pointer.x * 0.45;
        root.rotation.x = 0.22 + pointer.y * 0.25;
        core.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04);
        coreMat.emissiveIntensity = 0.95 + Math.sin(t * 3) * 0.25;

        packets.forEach((p) => {
          const u = (t * p.speed + p.offset) % 1;
          const target =
            packetTargets[Math.floor((t * 0.35 + p.idx) % packetTargets.length)];
          if (!target) return;
          p.mesh.position.lerpVectors(origin, target.position, u);
          p.mesh.visible = true;
        });

        if (stage) {
          stage.style.setProperty("--rx", `${(-pointer.y * 4).toFixed(2)}deg`);
          stage.style.setProperty("--ry", `${(pointer.x * 5).toFixed(2)}deg`);
        }
      }

      projectLabels(t);
      try {
        renderer.render(scene, camera);
      } catch {
        /* ignore */
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onPointerLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    const onPointerDown = (e: PointerEvent) => {
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };

    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);
    requestAnimationFrame(() => requestAnimationFrame(resize));
    window.addEventListener("resize", resize);
    wrap.addEventListener("pointermove", onPointerMove, { passive: true });
    wrap.addEventListener("pointerleave", onPointerLeave);
    wrap.addEventListener("pointerdown", onPointerDown, { passive: true });

    let vio: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      vio = new IntersectionObserver(
        (entries) => {
          const hit = entries.some((e) => e.isIntersecting);
          inView = hit || isWrapVisible();
          if (inView) wake();
        },
        { rootMargin: "40% 0px 40% 0px", threshold: [0, 0.01, 0.1] },
      );
      vio.observe(wrap);
    }

    let wakeRaf = 0;
    const scheduleWake = () => {
      if (wakeRaf || disposed) return;
      wakeRaf = requestAnimationFrame(() => {
        wakeRaf = 0;
        wake();
      });
    };
    window.addEventListener("scroll", scheduleWake, { passive: true });
    window.addEventListener("hashchange", scheduleWake);
    window.addEventListener("popstate", scheduleWake);
    window.addEventListener("pageshow", scheduleWake);
    window.addEventListener("focus", scheduleWake, { passive: true });
    document.addEventListener("visibilitychange", scheduleWake);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      loopAlive = false;
    };
    const onContextRestored = () => {
      contextLost = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
      wake();
    };
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);

    ensureLoop();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (labelRaf) cancelAnimationFrame(labelRaf);
      if (wakeRaf) cancelAnimationFrame(wakeRaf);
      ro.disconnect();
      vio?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", scheduleWake);
      window.removeEventListener("hashchange", scheduleWake);
      window.removeEventListener("popstate", scheduleWake);
      window.removeEventListener("pageshow", scheduleWake);
      window.removeEventListener("focus", scheduleWake);
      document.removeEventListener("visibilitychange", scheduleWake);
      wrap.removeEventListener("pointermove", onPointerMove);
      wrap.removeEventListener("pointerleave", onPointerLeave);
      wrap.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      renderer.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      rootRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      aria-label="3D supply chain brain"
    >
      <div ref={wrapRef} className={styles.wrap}>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        <div className={styles.labels} aria-hidden="true">
          {labels.map((lab) => (
            <span
              key={lab.name}
              className={`${styles.label}${lab.hot ? ` ${styles.labelHot}` : ""}`}
              style={{
                transform: `translate(${lab.x}px, ${lab.y}px) translate(-50%, -50%)`,
                opacity: lab.visible ? 1 : 0,
              }}
            >
              {lab.name}
            </span>
          ))}
        </div>
        <div className={styles.caption} aria-hidden="true">
          <small>Knowledge Graph AI</small>
          <strong>Supply Chain Brain</strong>
        </div>
        <div className={styles.hud} aria-hidden="true">
          <div className={styles.chip}>
            <em>Entities</em>
            <strong>{hud.entities}</strong>
          </div>
          <div className={styles.chip}>
            <em>Edges</em>
            <strong>{hud.edges}</strong>
          </div>
          <div className={styles.chip}>
            <em>Signals / min</em>
            <strong>{hud.signals}</strong>
          </div>
          <div className={`${styles.chip} ${styles.chipAlert}`}>
            <em>Exceptions</em>
            <strong>{hud.exceptions}</strong>
          </div>
          <div className={styles.chip}>
            <em>Ship ETA risk</em>
            <strong>11 lanes</strong>
          </div>
          <div className={styles.chip}>
            <em>PdM window</em>
            <strong>Press #4</strong>
          </div>
        </div>
        <aside className={`${styles.float}${swap ? ` ${styles.floatSwap}` : ""}`}>
          <p className={styles.floatMini}>Next best action</p>
          <b className={styles.floatTitle}>{action.t}</b>
          <p className={styles.floatMeta}>{action.m}</p>
          <Link href="/contact" className={styles.approve}>
            Approve recommendation
          </Link>
        </aside>
      </div>
    </div>
  );
}
