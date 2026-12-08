(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer:fine)").matches;
  const isMobile =
    window.matchMedia("(max-width: 900px)").matches ||
    window.matchMedia("(pointer: coarse)").matches ||
    /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "");

  /* ---------- chrome ---------- */
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  let progress = document.getElementById("scrollProgress");
  if (!progress) {
    progress = document.createElement("div");
    progress.className = "scroll-progress";
    progress.id = "scrollProgress";
    progress.setAttribute("aria-hidden", "true");
    document.body.prepend(progress);
  }

  /* cursor glow — desktop only */
  let glow = document.querySelector(".cursor-glow");
  if (!glow && finePointer && !reduceMotion && !isMobile) {
    glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);
    window.addEventListener(
      "pointermove",
      (e) => {
        glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      },
      { passive: true }
    );
  }

  const DARK_SEL =
    ".hero, .corp-billboard, .section-ink, .cta-band, .page-hero, .ind-hero, .ind-ops, .section-ink.ind-ops";
  let darkProbeY = 0;
  let lastDark = false;
  const probeDarkUnderNav = () => {
    // Cheap path on mobile: sample scroll against known dark section tops
    if (isMobile) {
      const y = window.scrollY || 0;
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 72;
      const probe = y + navH + 24;
      const darks = document.querySelectorAll(DARK_SEL);
      for (const el of darks) {
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        if (probe >= top && probe <= bottom) return true;
      }
      return false;
    }
    const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 72;
    const x = Math.min(window.innerWidth - 8, Math.max(8, window.innerWidth * 0.5));
    const y = Math.min(window.innerHeight - 2, navH + 24);
    const stack = document.elementsFromPoint(x, y) || [];
    for (const el of stack) {
      if (el.closest && el.closest(".site-header, .scroll-progress, .cursor-glow")) continue;
      return Boolean(el.closest(DARK_SEL));
    }
    return false;
  };

  let scrollRaf = 0;
  const onScrollChrome = () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const y = window.scrollY || 0;
      if (header) {
        header.classList.toggle("is-scrolled", y > 10);
        // Throttle expensive dark probe
        if (Math.abs(y - darkProbeY) > 24 || y < 20) {
          darkProbeY = y;
          lastDark = y > 10 && probeDarkUnderNav();
        }
        header.classList.toggle("is-over-dark", lastDark);
      }
      if (progress) {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progress.style.width = `${(y / max) * 100}%`;
      }
    });
  };
  onScrollChrome();
  window.addEventListener("scroll", onScrollChrome, { passive: true });
  window.addEventListener("resize", onScrollChrome, { passive: true });

  /* page enter */
  if (!reduceMotion) {
    document.body.classList.add("page-enter");
    window.setTimeout(() => document.body.classList.remove("page-enter"), 800);
  }

  if (toggle && links) {
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        links.classList.remove("is-open");
        toggle.classList.remove("is-open");
      });
    });
  }

  /* ---------- nav dropdown (Solutions) ---------- */
  const drops = document.querySelectorAll(".nav-drop");
  const closeDrops = (except) => drops.forEach((d) => {
    if (d === except) return;
    d.classList.remove("is-open");
    d.querySelector(".nav-drop-btn").setAttribute("aria-expanded", "false");
  });
  drops.forEach((drop) => {
    const btn = drop.querySelector(".nav-drop-btn");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = drop.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      closeDrops(drop);
    });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".nav-drop")) closeDrops(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrops(); });

  /* ---------- tabs / modules ---------- */
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = [...root.querySelectorAll("[data-tab]")];
    const panels = [...root.querySelectorAll("[data-panel]")];
    const activate = (id) => {
      tabs.forEach((t) => t.classList.toggle("is-active", t.dataset.tab === id));
      panels.forEach((p) => p.classList.toggle("is-active", p.dataset.panel === id));
    };
    tabs.forEach((tab) => tab.addEventListener("click", () => activate(tab.dataset.tab)));
  });

  document.querySelectorAll("[data-modules]").forEach((root) => {
    const buttons = [...root.querySelectorAll("[data-module]")];
    const panels = [...root.querySelectorAll("[data-module-panel]")];
    buttons.forEach((btn) =>
      btn.addEventListener("click", () => {
        const id = btn.dataset.module;
        buttons.forEach((b) => {
          const on = b.dataset.module === id;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        panels.forEach((p) => {
          p.hidden = p.dataset.modulePanel !== id;
        });
      })
    );
  });

  /* ---------- sticky story ---------- */
  const storySteps = document.querySelectorAll("[data-story-step]");
  if (storySteps.length && "IntersectionObserver" in window) {
    const sio = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            storySteps.forEach((s) => s.classList.remove("is-active"));
            e.target.classList.add("is-active");
          }
        });
      },
      { threshold: 0.55, rootMargin: "-20% 0px -35% 0px" }
    );
    storySteps.forEach((s) => sio.observe(s));
  }

  /* ---------- reveal + count-up ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if (reveals.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          e.target.querySelectorAll("[data-count]").forEach(animateCount);
          // Drop will-change after settle for smoother scroll
          window.setTimeout(() => e.target.classList.add("is-settled"), 900);
          io.unobserve(e.target);
        });
      },
      {
        threshold: isMobile ? 0.02 : 0.08,
        rootMargin: isMobile ? "0px 0px -2% 0px" : "0px 0px -6% 0px",
      }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  function animateCount(el) {
    if (reduceMotion) return;
    const target = el.dataset.count;
    const numeric = parseFloat(String(target).replace(/[^\d.]/g, ""));
    if (Number.isNaN(numeric)) return;
    const suffix = String(target).replace(/[\d.]/g, "");
    const start = performance.now();
    const dur = 1400;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(numeric * eased);
      el.textContent = `${val}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- living bars ---------- */
  const fillBars = (root, count) => {
    if (!root) return [];
    root.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      s.style.height = `${30 + Math.random() * 70}%`;
      if (root.hasAttribute("data-bento-bars")) {
        s.style.left = `${8 + i * 14}px`;
        s.style.animationDelay = `${i * 0.1}s`;
      }
      root.appendChild(s);
    }
    return [...root.children];
  };
  const waveBars = fillBars(document.querySelector("[data-waves]"), 18);
  const bentoBars = fillBars(document.querySelector("[data-bento-bars]"), 12);
  if (!reduceMotion) {
    setInterval(() => {
      waveBars.forEach((b) => {
        b.style.height = `${25 + Math.random() * 75}%`;
      });
    }, 1200);
    setInterval(() => {
      bentoBars.forEach((b, i) => {
        b.style.height = `${30 + Math.random() * 60}%`;
        b.style.left = `${8 + i * 14}px`;
      });
    }, 1800);
  }

  /* ---------- hero intro (runs on mobile too) ---------- */
  document.body.classList.add("is-ready");
  if (!reduceMotion) {
    document.querySelectorAll("[data-hero-line]").forEach((el, i) => {
      el.style.setProperty("--d", `${0.08 + i * (isMobile ? 0.07 : 0.1)}s`);
      el.classList.add("hero-line-in");
    });
  }

  /* ---------- magnetic buttons (desktop) ---------- */
  if (finePointer && !reduceMotion && !isMobile) {
    document.querySelectorAll(".btn-primary, .btn-ghost").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.18}px, ${y * 0.22}px)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  /* ---------- KG SVG packets (legacy) + 3D scroll scrub ---------- */
  const kgStage = document.querySelector(".kg-stage");
  const kgSvg = kgStage?.querySelector("svg");
  if (kgSvg && !reduceMotion) {
    const paths = [...kgSvg.querySelectorAll(".kg-edge-active")];
    paths.forEach((path, i) => {
      const len = path.getTotalLength?.() || 200;
      path.style.strokeDasharray = `${Math.max(18, len * 0.12)} ${len}`;
      const packet = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      packet.setAttribute("r", "4.5");
      packet.setAttribute("class", "kg-packet");
      kgSvg.appendChild(packet);
      const dur = 2200 + i * 180;
      const offset = i * 220;
      const run = (now) => {
        const t = ((now + offset) % dur) / dur;
        const p = path.getPointAtLength(t * len);
        packet.setAttribute("cx", p.x);
        packet.setAttribute("cy", p.y);
        requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    });
  }

  if (kgStage && finePointer && !reduceMotion && !document.getElementById("brain3d")) {
    kgStage.addEventListener("pointermove", (e) => {
      const r = kgStage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      kgStage.style.setProperty("--tx", `${x * 18}px`);
      kgStage.style.setProperty("--ty", `${y * 14}px`);
      kgStage.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
      kgStage.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
    });
  }

  /* scroll scrub: rotate 3D brain + light parallax */
  const scrubEls = isMobile ? [] : [...document.querySelectorAll("[data-scrub]")];
  let scrubRaf = 0;
  const onScrub = () => {
    if (scrubRaf) return;
    scrubRaf = requestAnimationFrame(() => {
      scrubRaf = 0;
      const y = window.scrollY || 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = y / max;
      if (window.ExlBrain3D) {
        window.ExlBrain3D.setScrollSpin(p);
        if (y < window.innerHeight * 1.4 && typeof window.ExlBrain3D.wake === "function") {
          window.ExlBrain3D.wake();
        }
      }
      scrubEls.forEach((el) => {
        const speed = parseFloat(el.dataset.scrub || "0.12");
        const rect = el.getBoundingClientRect();
        const mid = rect.top + rect.height / 2 - window.innerHeight / 2;
        const offset = mid * speed * -0.15;
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      });
    });
  };
  onScrub();
  window.addEventListener("scroll", onScrub, { passive: true });
  window.addEventListener("pageshow", onScrub);
  window.addEventListener("popstate", onScrub);

  /* touch / pointer tilt for kg stage (mobile + desktop) */
  if (kgStage && !reduceMotion) {
    const applyTilt = (clientX, clientY) => {
      const r = kgStage.getBoundingClientRect();
      const x = (clientX - r.left) / r.width - 0.5;
      const y = (clientY - r.top) / r.height - 0.5;
      kgStage.style.setProperty("--tx", `${x * (isMobile ? 10 : 18)}px`);
      kgStage.style.setProperty("--ty", `${y * (isMobile ? 8 : 14)}px`);
      kgStage.style.setProperty("--rx", `${(-y * (isMobile ? 5 : 8)).toFixed(2)}deg`);
      kgStage.style.setProperty("--ry", `${(x * (isMobile ? 6 : 10)).toFixed(2)}deg`);
    };
    kgStage.addEventListener(
      "pointermove",
      (e) => applyTilt(e.clientX, e.clientY),
      { passive: true }
    );
    kgStage.addEventListener(
      "pointerleave",
      () => {
        kgStage.style.setProperty("--tx", "0px");
        kgStage.style.setProperty("--ty", "0px");
        kgStage.style.setProperty("--rx", "0deg");
        kgStage.style.setProperty("--ry", "0deg");
      },
      { passive: true }
    );
  }

  /* cycling action card */
  const actionTitle = document.querySelector("[data-action-title]");
  const actionMeta = document.querySelector("[data-action-meta]");
  if (actionTitle && actionMeta && !reduceMotion) {
    const actions = [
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
    let ai = 0;
    const card = actionTitle.closest(".kg-float");
    const ent = document.querySelector("[data-kg-entities]");
    const edges = document.querySelector("[data-kg-edges]");
    const signals = document.querySelector("[data-kg-signals]");
    const exceptions = document.querySelector("[data-kg-exceptions]");
    const tickHud = () => {
      if (ent) ent.textContent = (12 + Math.random() * 0.8).toFixed(1) + "k";
      if (edges) edges.textContent = (84 + Math.random() * 4).toFixed(1) + "k";
      if (signals) signals.textContent = (4.2 + Math.random() * 1.2).toFixed(1) + "k";
      if (exceptions) exceptions.textContent = String(22 + Math.floor(Math.random() * 12));
    };
    tickHud();
    setInterval(tickHud, 2800);
    setInterval(() => {
      ai = (ai + 1) % actions.length;
      if (card) card.classList.add("is-swap");
      setTimeout(() => {
        actionTitle.textContent = actions[ai].t;
        actionMeta.textContent = actions[ai].m;
        if (card) card.classList.remove("is-swap");
      }, 280);
    }, 4200);
  }

  /* ---------- neural canvas (dense + mouse attract) ---------- */
  const canvas = document.getElementById("neural-canvas");
  if (canvas && canvas.getContext && !reduceMotion) {
    const ctx = canvas.getContext("2d");
    let w = 0;
    let h = 0;
    let nodes = [];
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    let heroInView = true;
    const DPR = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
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
      nodes = Array.from({ length: Math.max(lo, Math.min(count, hi)) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * (isMobile ? 0.4 : 0.55),
        vy: (Math.random() - 0.5) * (isMobile ? 0.4 : 0.55),
        r: 1 + Math.random() * 2.2,
      }));
    };

    canvas.parentElement?.addEventListener(
      "pointermove",
      (e) => {
        const r = canvas.parentElement.getBoundingClientRect();
        mx = e.clientX - r.left;
        my = e.clientY - r.top;
      },
      { passive: true }
    );
    canvas.parentElement?.addEventListener("pointerleave", () => {
      mx = -9999;
      my = -9999;
    });

    let lastNeuralFrame = 0;
    let neuralLoopAlive = false;
    const linkDist = isMobile ? 90 : 120;

    function draw() {
      raf = requestAnimationFrame(draw);
      lastNeuralFrame = performance.now();
      neuralLoopAlive = true;
      if (!heroInView || document.hidden) return;
      ctx.clearRect(0, 0, w, h);
      const step = isMobile ? 2 : 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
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
          const b = nodes[j];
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
    }

    const ensureNeuralLoop = () => {
      const stalled = !neuralLoopAlive || performance.now() - lastNeuralFrame > 250;
      if (!stalled) return;
      if (raf) {
        try {
          cancelAnimationFrame(raf);
        } catch (_) {}
      }
      neuralLoopAlive = true;
      raf = requestAnimationFrame(draw);
    };

    const wakeNeural = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const r = parent.getBoundingClientRect();
      heroInView = r.bottom > 0 && r.top < window.innerHeight && r.width > 2;
      ensureNeuralLoop();
      if (!heroInView || document.hidden) return;
      resize();
    };

    if ("IntersectionObserver" in window && canvas.parentElement) {
      const hio = new IntersectionObserver(
        (entries) => {
          heroInView = entries.some((e) => e.isIntersecting);
          if (heroInView) wakeNeural();
        },
        { rootMargin: "80px", threshold: 0.01 }
      );
      hio.observe(canvas.parentElement);
    }

    window.addEventListener("pageshow", () => {
      neuralLoopAlive = false;
      wakeNeural();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        neuralLoopAlive = false;
        wakeNeural();
      }
    });
    window.addEventListener("focus", () => {
      neuralLoopAlive = false;
      wakeNeural();
    }, { passive: true });

    resize();
    ensureNeuralLoop();
    window.addEventListener("resize", () => {
      resize();
    });
  }

  /* Restart SVG/CSS KG animations when sections re-enter (scroll / back-nav) */
  const restartAnimEl = (el) => {
    if (!el) return;
    el.getAnimations?.().forEach((a) => {
      try {
        a.cancel();
        a.play();
      } catch (_) {}
    });
    // Force CSS animation restart
    const prev = el.style.animation;
    el.style.animation = "none";
    // eslint-disable-next-line no-unused-expressions
    el.offsetHeight;
    el.style.animation = prev || "";
  };

  const restartSvgIn = (root) => {
    if (!root) return;
    root.querySelectorAll("animateMotion, .orbit-ring, .mg-dot.hot, .gis-lanes path, .bird-lanes path, .mg-halo, .mg-halo2, .mg-spokes path").forEach(restartAnimEl);
    root.querySelectorAll("animateMotion").forEach((node) => {
      try {
        const clone = node.cloneNode(true);
        node.parentNode.replaceChild(clone, node);
      } catch (_) {}
    });
  };

  const watchAnimRoots = document.querySelectorAll(
    ".mini-graph, .orbit360, .gis-map, .bird-map, [data-mini-graph], .kg-stage, .dash"
  );
  const kickVisibleAnims = () => {
    if (reduceMotion) return;
    watchAnimRoots.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) restartSvgIn(el);
    });
  };

  if (watchAnimRoots.length && "IntersectionObserver" in window && !reduceMotion) {
    const aio = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          restartSvgIn(e.target);
        });
      },
      { rootMargin: "10% 0px", threshold: 0.05 }
    );
    watchAnimRoots.forEach((el) => aio.observe(el));
  }
  window.addEventListener("pageshow", kickVisibleAnims);
  window.addEventListener("popstate", kickVisibleAnims);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) kickVisibleAnims();
  });

  /* ---------- forms ---------- */
  const DEMO_INBOX = "info@exlathena.com";
  document.querySelectorAll("form[data-demo-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const note = form.querySelector("[data-form-status]");
      const submitBtn = form.querySelector('[type="submit"]');
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const company = String(data.get("company") || "").trim();
      const interestEl = form.querySelector("[name=interest]");
      const interest =
        (interestEl && interestEl.selectedOptions && interestEl.selectedOptions[0]
          ? interestEl.selectedOptions[0].textContent
          : String(data.get("interest") || "")
        ).trim();
      const message = String(data.get("message") || "").trim();
      const subject = `Demo request — ${company || name || "ExlAthena"}`;

      if (submitBtn) submitBtn.disabled = true;
      if (note) {
        note.style.color = "";
        note.style.fontWeight = "";
        note.textContent = "Sending your request…";
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      try {
        const res = await fetch(`https://formsubmit.co/ajax/${DEMO_INBOX}`, {
          method: "POST",
          signal: ctrl.signal,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name,
            email,
            company,
            interest,
            message: message || "(No additional message)",
            _subject: subject,
            _template: "table",
            _captcha: "false",
          }),
        });
        const payload = await res.json().catch(() => ({}));
        // FormSubmit replies HTTP 200 with success:"false" until the inbox is activated
        const ok = res.ok && String(payload.success) === "true";
        if (!ok) throw new Error(payload.message || "Send failed");

        if (note) {
          note.style.color = "#0a7a3d";
          note.style.fontWeight = "600";
          note.textContent = `Thank you, ${name || "we"} — your demo request was sent. We will reply to ${email} shortly.`;
        }
        form.reset();
      } catch (err) {
        const body = [
          `Name: ${name}`,
          `Email: ${email}`,
          `Company: ${company}`,
          `Interest: ${interest}`,
          "",
          message || "(No additional message)",
        ].join("\n");
        const href = `mailto:${DEMO_INBOX}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        if (note) {
          note.style.color = "#b42318";
          note.style.fontWeight = "600";
          note.innerHTML = `We could not send your request automatically. Please <a href="${href}" style="text-decoration:underline">click here to email it</a> or write to ${DEMO_INBOX}.`;
        }
      } finally {
        clearTimeout(timer);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  });

  /* White papers: casual copy and cut do nothing. */
  if (document.querySelector(".article.no-copy")) {
    document.addEventListener("copy", (e) => e.preventDefault());
    document.addEventListener("cut", (e) => e.preventDefault());
  }
})();

// Plum sparkles: scatter twinkling points over the dark sections, weighted to the top-right glow.
(() => {
  document.querySelectorAll(".hero, .page-hero, .section-ink, .cta-band, .corp-billboard, .section-deep, .section-soft").forEach((sec) => {
    const light = sec.matches(".section-deep, .section-soft");
    const box = document.createElement("div");
    box.className = light ? "sparkles light" : "sparkles";
    box.setAttribute("aria-hidden", "true");
    const n = sec.classList.contains("hero") ? 70 : light ? 30 : 48;
    for (let k = 0; k < n; k++) {
      const i = document.createElement("i");
      const star = Math.random() < 0.4;
      if (star) i.className = "star";
      const x = Math.random() < 0.65 ? 45 + Math.random() * 55 : Math.random() * 100;
      const y = x > 45 ? Math.random() * 70 : Math.random() * 100;
      i.style.left = x.toFixed(1) + "%";
      i.style.top = y.toFixed(1) + "%";
      i.style.setProperty("--s", star ? (14 + Math.random() * 22).toFixed(0) + "px" : (2.5 + Math.random() * 3.5).toFixed(1) + "px");
      i.style.setProperty("--d", (2.2 + Math.random() * 3).toFixed(2) + "s");
      i.style.setProperty("--delay", (-Math.random() * 6).toFixed(2) + "s");
      box.appendChild(i);
    }
    sec.prepend(box);
  });
})();
