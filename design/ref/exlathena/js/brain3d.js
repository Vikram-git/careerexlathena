(() => {
  const canvas = document.getElementById("brain3d");
  const wrap = document.querySelector(".brain3d-wrap");
  const labelRoot = document.getElementById("brainLabels");
  if (!canvas || !wrap || typeof THREE === "undefined") return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer:fine)").matches;
  const isMobile =
    window.matchMedia("(max-width: 900px)").matches ||
    window.matchMedia("(pointer: coarse)").matches ||
    /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: true,
    powerPreference: "high-performance",
    // Survives offscreen/tab switches better on Windows Chrome
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x061828, 0.042);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0.15, 4.55);

  const root = new THREE.Group();
  scene.add(root);

  scene.add(new THREE.AmbientLight(0x8aa8c4, 0.55));
  const key = new THREE.PointLight(0x1b4f82, 2.4, 20);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0x4a7ab0, 1.2, 18);
  rim.position.set(-4, -2, 3);
  scene.add(rim);

  const coreGeo = new THREE.SphereGeometry(0.55, isMobile ? 24 : 48, isMobile ? 24 : 48);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x1b4f82,
    emissive: 0x0a2540,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    metalness: 0.35,
    transparent: true,
    opacity: 0.95,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  root.add(core);

  const haloGeo = new THREE.SphereGeometry(0.78, 32, 32);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x1b4f82,
    transparent: true,
    opacity: 0.12,
    side: THREE.BackSide,
  });
  root.add(new THREE.Mesh(haloGeo, haloMat));

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x9bb8d4,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  [1.55, 2.05, 2.55, 2.95].forEach((r, i) => {
    if (isMobile && i > 2) return;
    const segs = isMobile ? 64 : 128;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.01, r + 0.01, segs), ringMat.clone());
    ring.rotation.x = Math.PI / 2.4 + i * 0.18;
    ring.rotation.y = i * 0.4;
    root.add(ring);
  });

  // Dense outer graph + labeled enterprise entities (lighter on mobile)
  const NODE_COUNT = isMobile ? 110 : 420;
  const RADIUS = 2.2;
  const positions = [];
  const labels = [
    { name: "DEMAND", hot: true },
    { name: "INVENTORY", hot: true },
    { name: "PLANNING", hot: true },
    { name: "ASSETS · PdM", hot: true },
    { name: "SUPPLIERS", hot: true },
    { name: "PRODUCTION", hot: false },
    { name: "ERP · MES", hot: true },
    { name: "MASTER DATA", hot: true },
    { name: "FORECAST", hot: false },
    { name: "SHIP · ETA", hot: true },
    { name: "FLEET", hot: true },
    { name: "PHYSICAL AI", hot: true },
    { name: "BOM", hot: false },
    { name: "ROUTING", hot: false },
    { name: "CAPACITY", hot: true },
    { name: "WAREHOUSE", hot: false },
    { name: "ORDERS", hot: false },
    { name: "QUALITY", hot: false },
    { name: "PROCUREMENT", hot: false },
    { name: "ATP · OTIF", hot: true },
  ];

  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < NODE_COUNT; i++) {
    const y = 1 - (i / (NODE_COUNT - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = golden * i;
    positions.push(
      new THREE.Vector3(
        Math.cos(theta) * radiusAtY * RADIUS,
        y * RADIUS,
        Math.sin(theta) * radiusAtY * RADIUS
      )
    );
  }

  // Inner shell — denser core cloud
  const INNER = isMobile ? 36 : 110;
  const INNER_R = 1.18;
  const innerPositions = [];
  for (let i = 0; i < INNER; i++) {
    const y = 1 - (i / (INNER - 1)) * 2;
    const radiusAtY = Math.sqrt(1 - y * y);
    const theta = golden * i + 0.85;
    innerPositions.push(
      new THREE.Vector3(
        Math.cos(theta) * radiusAtY * INNER_R,
        y * INNER_R,
        Math.sin(theta) * radiusAtY * INNER_R
      )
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
      })
    )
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
      })
    )
  );

  const labeledNodes = [];
  const labelItems = [];
  labels.forEach((lab, i) => {
    const p = positions[Math.floor((i / labels.length) * NODE_COUNT) % NODE_COUNT].clone();
    p.multiplyScalar(1.1);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(lab.hot ? 0.085 : 0.058, 16, 16),
      new THREE.MeshStandardMaterial({
        color: lab.hot ? 0x1b4f82 : 0x061828,
        emissive: lab.hot ? 0x4a7ab0 : 0x0a2540,
        emissiveIntensity: lab.hot ? 0.75 : 0.25,
        roughness: 0.3,
        metalness: 0.4,
      })
    );
    mesh.position.copy(p);
    root.add(mesh);
    labeledNodes.push(mesh);

    if (labelRoot) {
      const el = document.createElement("span");
      el.className = "brain3d-label" + (lab.hot ? " is-hot" : "");
      el.textContent = lab.name;
      labelRoot.appendChild(el);
      labelItems.push({ el, pos: p });
    }
  });

  // Mid-tier data points (SKU / PO / WO / ASN style)
  const midNodes = [];
  for (let i = 0; i < 56; i++) {
    const p = positions[(i * 7 + 13) % NODE_COUNT].clone().multiplyScalar(0.9 + (i % 6) * 0.025);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xc5d5e8 : 0x4a7ab0,
        transparent: true,
        opacity: 0.9,
      })
    );
    mesh.position.copy(p);
    root.add(mesh);
    midNodes.push(mesh);
  }

  // Dense connection fabric
  const linePositions = [];
  const maxDist = isMobile ? 0.72 : 0.9;
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      if (positions[i].distanceTo(positions[j]) < maxDist) {
        linePositions.push(
          positions[i].x,
          positions[i].y,
          positions[i].z,
          positions[j].x,
          positions[j].y,
          positions[j].z
        );
      }
    }
  }
  for (let i = 0; i < innerPositions.length; i += 2) {
    const a = innerPositions[i];
    let best = null;
    let bestD = 99;
    for (let j = 0; j < positions.length; j += 5) {
      const d = a.distanceTo(positions[j]);
      if (d < bestD) {
        bestD = d;
        best = positions[j];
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
        new THREE.Float32BufferAttribute(linePositions, 3)
      ),
      new THREE.LineBasicMaterial({ color: 0x4a7ab0, transparent: true, opacity: 0.3 })
    )
  );

  // Spokes to labeled entities
  const spokePos = [];
  labeledNodes.forEach((n) => {
    spokePos.push(0, 0, 0, n.position.x, n.position.y, n.position.z);
  });
  root.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(spokePos, 3)
      ),
      new THREE.LineBasicMaterial({ color: 0x9bb8d4, transparent: true, opacity: 0.42 })
    )
  );

  // Travelling packets (fewer on mobile, still animated)
  const packetTargets = [...labeledNodes, ...midNodes.slice(0, isMobile ? 8 : 20)];
  const packetCount = isMobile ? 3 : 6;
  const packets = Array.from({ length: packetCount }, (_, i) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, isMobile ? 8 : 12, isMobile ? 8 : 12),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xc5d5e8 })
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

  const resize = () => {
    const rect = wrap.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height || rect.width));
    if (width < 2) {
      if (inView && !document.hidden) requestAnimationFrame(resize);
      return;
    }
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const ro = new ResizeObserver(() => resize());
  ro.observe(wrap);
  requestAnimationFrame(() => requestAnimationFrame(resize));
  window.addEventListener("resize", resize);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollSpin = 0;
  window.ExlBrain3D = {
    setScrollSpin(v) {
      scrollSpin = v;
    },
  };

  // Pointer + touch drag (keep brain interactive on mobile)
  wrap.addEventListener(
    "pointermove",
    (e) => {
      const r = wrap.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    },
    { passive: true }
  );
  wrap.addEventListener("pointerleave", () => {
    pointer.tx = 0;
    pointer.ty = 0;
  });
  wrap.addEventListener(
    "pointerdown",
    (e) => {
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch (_) {}
    },
    { passive: true }
  );

  const clock = new THREE.Clock();
  const origin = new THREE.Vector3(0, 0, 0);

  const projectLabels = () => {
    if (!width || !height) return;
    labelItems.forEach(({ el, pos }) => {
      const v = pos.clone().applyMatrix4(root.matrixWorld);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * width;
      const y = (-v.y * 0.5 + 0.5) * height;
      const visible = v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.15 && v.y < 1.15;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.opacity = visible ? "1" : "0";
    });
  };

  const isWrapVisible = () => {
    const r = wrap.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    // Generous: keep alive while hero is near the viewport
    return r.width > 2 && r.height > 2 && r.bottom > -vh * 0.35 && r.top < vh * 1.35;
  };

  const glLost = () => {
    try {
      const gl = renderer.getContext();
      return !gl || (typeof gl.isContextLost === "function" && gl.isContextLost());
    } catch (_) {
      return true;
    }
  };

  const ensureLoop = () => {
    const stalled = !loopAlive || performance.now() - lastFrameAt > 250;
    if (!stalled) return;
    if (rafId) {
      try {
        cancelAnimationFrame(rafId);
      } catch (_) {}
    }
    loopAlive = true;
    rafId = requestAnimationFrame(animate);
  };

  const wake = () => {
    inView = isWrapVisible();
    contextLost = glLost();
    if (document.hidden) return;
    ensureLoop();
    if (contextLost || !inView) return;
    resize();
    try {
      clock.getDelta();
    } catch (_) {}
    projectLabels();
    try {
      renderer.render(scene, camera);
    } catch (_) {}
  };

  function animate() {
    rafId = requestAnimationFrame(animate);
    lastFrameAt = performance.now();
    loopAlive = true;
    contextLost = glLost();
    if (document.hidden || contextLost) return;

    // Re-check visibility cheaply each frame near edges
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
      root.rotation.y = t * spin + scrollSpin * 2.2 + pointer.x * 0.45;
      root.rotation.x = 0.22 + pointer.y * 0.25 + scrollSpin * 0.4;
      core.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04);
      coreMat.emissiveIntensity = 0.95 + Math.sin(t * 3) * 0.25;

      packets.forEach((p) => {
        const u = (t * p.speed + p.offset) % 1;
        const target = packetTargets[Math.floor((t * 0.35 + p.idx) % packetTargets.length)];
        if (!target) return;
        p.mesh.position.lerpVectors(origin, target.position, u);
        p.mesh.visible = true;
      });
    }

    projectLabels();
    try {
      renderer.render(scene, camera);
    } catch (_) {}
  }

  if ("IntersectionObserver" in window) {
    const vio = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        inView = hit || isWrapVisible();
        if (inView) wake();
      },
      { rootMargin: "40% 0px 40% 0px", threshold: [0, 0.01, 0.1] }
    );
    vio.observe(wrap);
  }

  // Soft scroll/hash recovery — IO alone is unreliable after nav / bfcache
  let wakeRaf = 0;
  const scheduleWake = () => {
    if (wakeRaf) return;
    wakeRaf = requestAnimationFrame(() => {
      wakeRaf = 0;
      wake();
    });
  };
  window.addEventListener("scroll", scheduleWake, { passive: true });
  window.addEventListener("hashchange", scheduleWake);
  window.addEventListener("popstate", scheduleWake);

  ensureLoop();

  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      contextLost = true;
      loopAlive = false;
    },
    false
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      contextLost = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
      wake();
    },
    false
  );

  window.addEventListener("pageshow", () => {
    loopAlive = false;
    wake();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      loopAlive = false;
      wake();
    }
  });
  window.addEventListener("focus", () => {
    loopAlive = false;
    wake();
  }, { passive: true });
  if (window.ExlBrain3D) window.ExlBrain3D.wake = wake;
})();
