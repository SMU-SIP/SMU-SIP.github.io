/* =========================================================
   nooora · birthday
   Vanilla JS. No dependencies. All light is generated at runtime.
   ========================================================= */

(() => {
  "use strict";

  const CONFIG = {
    name: "nooora",
    from: "Vincent Diao",
    // 粒子数量会自动按屏幕尺寸调整；这里控制的是密度上限。
    bouquetDensity: "auto",
    cakeDensity: "auto",
    autoSound: true,
    colors: {
      deep: "188, 84, 112",
      rose: "222, 122, 147",
      blush: "242, 165, 182",
      cream: "255, 218, 208",
      ivory: "255, 240, 223",
      gold: "229, 191, 140",
      goldBright: "250, 226, 186",
      sage: "121, 135, 105",
      sageLight: "171, 166, 126",
      white: "255, 249, 240",
      smoke: "196, 186, 180",
    },
  };

  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const rand = (min, max) => min + Math.random() * (max - min);

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE_POINTER = window.matchMedia("(pointer: fine)").matches;
  const IS_TOUCH = window.matchMedia("(pointer: coarse)").matches;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const spriteCache = new Map();

  function getSprite(rgb) {
    if (spriteCache.has(rgb)) return spriteCache.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, `rgba(${rgb}, 1)`);
    gradient.addColorStop(0.12, `rgba(${rgb}, 0.94)`);
    gradient.addColorStop(0.34, `rgba(${rgb}, 0.34)`);
    gradient.addColorStop(0.68, `rgba(${rgb}, 0.06)`);
    gradient.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    spriteCache.set(rgb, canvas);
    return canvas;
  }

  const flareCache = new Map();

  function getFlare(rgb) {
    if (flareCache.has(rgb)) return flareCache.get(rgb);
    const canvas = document.createElement("canvas");
    canvas.width = 72;
    canvas.height = 72;
    const ctx = canvas.getContext("2d");
    ctx.translate(36, 36);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 36);
    glow.addColorStop(0, `rgba(${rgb}, 0.85)`);
    glow.addColorStop(0.14, `rgba(${rgb}, 0.3)`);
    glow.addColorStop(0.55, `rgba(${rgb}, 0.035)`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, TAU);
    ctx.fill();

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      const line = ctx.createLinearGradient(0, 0, 0, -44);
      line.addColorStop(0, `rgba(${rgb}, 0.72)`);
      line.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = line;
      ctx.lineWidth = i % 2 === 0 ? 1.1 : 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, i % 2 === 0 ? -30 : -18);
      ctx.stroke();
      ctx.restore();
    }
    flareCache.set(rgb, canvas);
    return canvas;
  }

  function setCanvasSize(canvas, dprCap = 2) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const effectiveCap = w < 700 ? Math.min(dprCap, 1.75) : dprCap;
    const dpr = Math.min(window.devicePixelRatio || 1, effectiveCap);
    if (canvas.dataset.cssW === String(w) && canvas.dataset.cssH === String(h) && canvas.dataset.dpr === String(dpr)) {
      return { w, h, dpr, changed: false };
    }
    canvas.dataset.cssW = String(w);
    canvas.dataset.cssH = String(h);
    canvas.dataset.dpr = String(dpr);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h, dpr, changed: true };
  }

  /* =========================================================
     sky
     ========================================================= */

  class Sky {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 0;
      this.h = 0;
      this.stars = [];
      this.shooting = null;
      this.nextShoot = performance.now() + rand(5000, 10000);
      this.resize();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas);
    }

    resize() {
      const size = setCanvasSize(this.canvas, 1.75);
      if (!size.changed) return;
      this.w = size.w;
      this.h = size.h;
      const count = Math.round(clamp((this.w * this.h) / 9000, 55, 180));
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        size: rand(0.55, 1.9),
        alpha: rand(0.16, 0.75),
        phase: rand(0, TAU),
        speed: rand(0.00035, 0.0012),
        color: Math.random() < 0.12 ? "rose" : Math.random() < 0.22 ? "gold" : "white",
      }));
      this.shooting = null;
    }

    draw(now) {
      if (!this.w || !this.h) return;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.globalCompositeOperation = "lighter";

      for (const star of this.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(now * star.speed + star.phase);
        const alpha = star.alpha * twinkle;
        if (alpha < 0.02) continue;
        const rgb =
          star.color === "rose"
            ? CONFIG.colors.rose
            : star.color === "gold"
              ? CONFIG.colors.gold
              : CONFIG.colors.white;
        const sprite = getSprite(rgb);
        const s = star.size * 5;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, star.x - s / 2, star.y - s / 2, s, s);
      }

      if (!REDUCED) {
        if (!this.shooting && now > this.nextShoot) {
          this.shooting = {
            x: rand(this.w * 0.08, this.w * 0.7),
            y: rand(this.h * 0.06, this.h * 0.42),
            vx: rand(110, 190),
            vy: rand(34, 68),
            start: now,
            life: rand(900, 1500),
          };
        }
        if (this.shooting) {
          const age = (now - this.shooting.start) / this.shooting.life;
          if (age >= 1) {
            this.shooting = null;
            this.nextShoot = now + rand(8000, 17000);
          } else {
            const sh = this.shooting;
            const headX = sh.x + sh.vx * (age * sh.life) * 0.001;
            const headY = sh.y + sh.vy * (age * sh.life) * 0.001;
            const tailX = headX - sh.vx * 0.12;
            const tailY = headY - sh.vy * 0.12;
            const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
            grad.addColorStop(0, "rgba(255, 239, 220, 0)");
            grad.addColorStop(0.7, `rgba(255, 225, 207, ${0.4 * (1 - age)})`);
            grad.addColorStop(1, `rgba(255, 250, 242, ${0.8 * (1 - age)})`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(headX, headY);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  /* =========================================================
     bouquet
     ========================================================= */

  class Bouquet {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 0;
      this.h = 0;
      this.unit = 300;
      this.cx = 0;
      this.cy = 0;
      this.particles = [];
      this.startTime = 0;
      this.inView = true;
      this.pointer = 0;
      this.pointerTarget = 0;
      this.reduced = REDUCED;
      this.resize();
      this.build();
      this.ro = new ResizeObserver(() => {
        if (this.resize()) this.build();
      });
      this.ro.observe(canvas);
    }

    resize() {
      const size = setCanvasSize(this.canvas, 2);
      if (!size.changed) return false;
      this.w = size.w;
      this.h = size.h;
      return true;
    }

    build() {
      const { w, h } = this;
      if (!w || !h) return;
      const desktop = w >= 760;
      this.unit = desktop ? Math.min(w * 0.44, h * 0.53) : Math.min(w * 0.88, h * 0.44);
      this.cx = desktop ? w * (w < 1100 ? 0.73 : 0.66) : w * 0.5;
      this.cy = h * 0.615;
      this.particles = [];

      const rng = mulberry32(90723);
      const mobile = w < 700;
      const petals = mobile ? 7 : 11;

      const heads = [
        { x: -0.01, y: -0.285, z: 0.16, r: 0.195, seed: 11, rot: -0.2 },
        { x: -0.305, y: -0.085, z: 0.02, r: 0.182, seed: 29, rot: 0.12 },
        { x: 0.295, y: -0.125, z: -0.035, r: 0.182, seed: 41, rot: -0.34 },
        { x: -0.16, y: 0.135, z: 0.255, r: 0.172, seed: 53, rot: 0.28 },
        { x: 0.175, y: 0.15, z: 0.205, r: 0.17, seed: 67, rot: -0.14 },
      ];

      for (const head of heads) this.addRose(head, petals, rng);
      this.addStems(heads, rng);
      this.addLeaves(rng);
      this.addBabysBreath(rng);
      this.addRibbon(rng);

      const now = performance.now();
      if (this.startTime > 0) this.startTime = now - 2300;
    }

    addPoint(x, y, z, rgb, size, alpha, extra = {}) {
      const { flare: flareFlag, ...rest } = extra;
      const p = {
        ...rest,
        x,
        y,
        z,
        sprite: getSprite(rgb),
        flare: flareFlag ? getFlare(rgb) : null,
        size,
        alpha,
        phase: rand(0, TAU),
        twinkleSpeed: rest.twinkleSpeed ?? rand(0.0008, 0.0026),
        startX: rand(0, this.w),
        startY: rand(0, this.h),
        delay: rand(0, 460),
        drift: rand(0.3, 1.8),
      };
      this.particles.push(p);
      return p;
    }

    addRose(head, petals, rng) {
      const { x: cx, y: cy, z: cz, r: radius, seed, rot } = head;
      const localRand = mulberry32(seed);
      const ringCounts = [11, 9, 8, 7, 6];
      const palettes = [
        [
          [CONFIG.colors.deep, 0.48],
          [CONFIG.colors.rose, 0.34],
          [CONFIG.colors.blush, 0.13],
          [CONFIG.colors.cream, 0.05],
        ],
        [
          [CONFIG.colors.rose, 0.34],
          [CONFIG.colors.blush, 0.38],
          [CONFIG.colors.cream, 0.2],
          [CONFIG.colors.ivory, 0.08],
        ],
        [
          [CONFIG.colors.blush, 0.32],
          [CONFIG.colors.cream, 0.4],
          [CONFIG.colors.ivory, 0.2],
          [CONFIG.colors.gold, 0.08],
        ],
        [
          [CONFIG.colors.cream, 0.38],
          [CONFIG.colors.ivory, 0.32],
          [CONFIG.colors.gold, 0.2],
          [CONFIG.colors.blush, 0.1],
        ],
        [
          [CONFIG.colors.ivory, 0.46],
          [CONFIG.colors.gold, 0.24],
          [CONFIG.colors.white, 0.2],
          [CONFIG.colors.blush, 0.1],
        ],
      ];

      const pick = (ring) => {
        const palette = palettes[ring];
        let value = localRand();
        for (const [rgb, weight] of palette) {
          value -= weight;
          if (value <= 0) return rgb;
        }
        return palette[palette.length - 1][0];
      };

      const cosRot = Math.cos(rot);
      const sinRot = Math.sin(rot);

      for (let ring = 0; ring < ringCounts.length; ring += 1) {
        const count = ringCounts[ring];
        const ringRadius = radius * (0.045 + ring * 0.155);
        const petalLength = radius * (0.9 - ring * 0.115);
        const startAngle = ring * 0.63 + localRand() * 0.5;

        for (let petal = 0; petal < count; petal += 1) {
          const angle = startAngle + (petal / count) * TAU;
          const ca = Math.cos(angle);
          const sa = Math.sin(angle);

          for (let i = 0; i < petals; i += 1) {
            const t = 0.06 + localRand() * 0.94;
            const broad = Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.13)));
            const halfWidth = radius * (0.175 - ring * 0.013) * broad;
            const edge = localRand() < 0.34;
            const off = edge
              ? (localRand() < 0.5 ? -1 : 1) * halfWidth * (0.82 + localRand() * 0.18)
              : (localRand() * 2 - 1) * halfWidth;

            const radial = ringRadius + t * petalLength;
            let px = ca * radial - sa * off;
            let py = sa * radial * 0.84 + ca * off * 0.62;

            const rx = px * cosRot - py * sinRot;
            const ry = px * sinRot + py * cosRot;

            const lift = Math.sin(t * Math.PI) * radius * 0.055 * (1 - ring * 0.08);
            const pz = cz + ring * radius * 0.012 + lift + (localRand() - 0.5) * radius * 0.03;

            const rgb =
              edge && ring >= 2 && localRand() < 0.5
                ? ring >= 4
                  ? CONFIG.colors.ivory
                  : CONFIG.colors.cream
                : pick(ring);
            const size = edge ? rand(1.3, 2.05) : rand(1, 1.65);
            const alpha = edge ? rand(0.56, 0.8) : rand(0.36, 0.66);

            this.addPoint(cx + rx, cy + ry, pz, rgb, size, alpha, {
              flare: localRand() < 0.012,
            });
          }

          // 花瓣顶端的亮边，让每一瓣的轮廓能被看见
          const tipCount = ring === 0 ? 5 : 4;
          for (let tip = 0; tip < tipCount; tip += 1) {
            const t = 0.93 + localRand() * 0.055;
            const broad = Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.13)));
            const halfWidth = radius * (0.175 - ring * 0.013) * broad;
            const off = ((tip / (tipCount - 1)) * 2 - 1) * halfWidth * 0.94;
            const radial = ringRadius + t * petalLength;
            let px = ca * radial - sa * off;
            let py = sa * radial * 0.84 + ca * off * 0.62;
            const rx = px * cosRot - py * sinRot;
            const ry = px * sinRot + py * cosRot;
            const lift = Math.sin(t * Math.PI) * radius * 0.055 * (1 - ring * 0.08);
            let tipRgb;
            if (ring === 0) {
              tipRgb = localRand() < 0.62 ? CONFIG.colors.rose : CONFIG.colors.deep;
            } else if (ring === 1) {
              tipRgb = localRand() < 0.58 ? CONFIG.colors.blush : CONFIG.colors.rose;
            } else if (ring === 2) {
              tipRgb = localRand() < 0.56 ? CONFIG.colors.cream : CONFIG.colors.blush;
            } else if (ring === 3) {
              tipRgb = localRand() < 0.5 ? CONFIG.colors.ivory : CONFIG.colors.cream;
            } else {
              tipRgb = localRand() < 0.56 ? CONFIG.colors.goldBright : CONFIG.colors.ivory;
            }
            this.addPoint(
              cx + rx,
              cy + ry,
              cz + ring * radius * 0.012 + lift + radius * 0.018,
              tipRgb,
              rand(1.15, 1.75),
              rand(0.52, 0.78),
              { flare: localRand() < 0.01 },
            );
          }
        }
      }

      // 花心：一条香槟色的螺旋
      for (let i = 0; i < 30; i += 1) {
        const t = i / 29;
        const a = t * TAU * 2.35;
        const rr = radius * (0.012 + t * 0.095);
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr * 0.8;
        const rx = px * cosRot - py * sinRot;
        const ry = px * sinRot + py * cosRot;
        this.addPoint(
          cx + rx,
          cy + ry,
          cz + radius * (0.06 + (1 - t) * 0.018),
          i % 3 === 0
            ? CONFIG.colors.rose
            : i % 3 === 1
              ? CONFIG.colors.cream
              : CONFIG.colors.ivory,
          rand(0.95, 1.65),
          rand(0.5, 0.82),
          { flare: localRand() < 0.045 },
        );
      }
    }

    addStems(heads, rng) {
      const knot = { x: 0, y: 0.52 };
      for (const head of heads) {
        const end = { x: head.x, y: head.y + head.r * 0.34 };
        const bend = head.x > 0 ? 0.055 : -0.055;
        const cp = { x: head.x * 0.3 + bend, y: 0.25 };
        const count = 46;
        for (let i = 0; i < count; i += 1) {
          const t = i / (count - 1);
          const mt = 1 - t;
          const x = mt * mt * knot.x + 2 * mt * t * cp.x + t * t * end.x;
          const y = mt * mt * knot.y + 2 * mt * t * cp.y + t * t * end.y;
          const jitter = (Math.random() - 0.5) * 0.005;
          this.addPoint(
            x + jitter,
            y,
            -0.1 + Math.random() * 0.03,
            Math.random() < 0.45 ? CONFIG.colors.sageLight : CONFIG.colors.sage,
            rand(0.9, 1.55),
            rand(0.2, 0.52),
          );
        }
      }

      for (let i = 0; i < 42; i += 1) {
        const t = Math.random();
        this.addPoint(
          (Math.random() - 0.5) * 0.02,
          0.52 + t * 0.12,
          -0.08 + Math.random() * 0.05,
          CONFIG.colors.sageLight,
          rand(0.9, 1.4),
          rand(0.18, 0.42),
        );
      }
    }

    addLeaves(rng) {
      const leaves = [
        { x: -0.27, y: 0.37, a: -2.2, l: 0.16 },
        { x: 0.25, y: 0.32, a: -0.8, l: 0.18 },
        { x: -0.12, y: 0.47, a: -2.7, l: 0.14 },
        { x: 0.08, y: 0.45, a: -0.35, l: 0.15 },
        { x: -0.4, y: 0.22, a: -2.05, l: 0.14 },
        { x: 0.39, y: 0.18, a: -0.95, l: 0.15 },
        { x: -0.45, y: 0.1, a: -2.5, l: 0.16 },
        { x: 0.44, y: 0.06, a: -0.55, l: 0.17 },
      ];

      for (const leaf of leaves) {
        const ca = Math.cos(leaf.a);
        const sa = Math.sin(leaf.a);
        const count = 34;
        for (let i = 0; i < count; i += 1) {
          const t = 0.05 + Math.random() * 0.9;
          const width = Math.sin(Math.PI * t) * leaf.l * 0.38;
          const off = (Math.random() * 2 - 1) * width;
          const x = leaf.x + ca * leaf.l * t - sa * off;
          const y = leaf.y + sa * leaf.l * t + ca * off;
          const edge = Math.random() < 0.34;
          this.addPoint(
            x,
            y,
            -0.04 + Math.random() * 0.05,
            edge ? CONFIG.colors.sageLight : CONFIG.colors.sage,
            rand(0.9, 1.75),
            rand(0.22, 0.52),
          );
        }
      }
    }

    addBabysBreath(rng) {
      for (let i = 0; i < 135; i += 1) {
        const angle = rng() * TAU;
        const radius = 0.34 + rng() * 0.26;
        const x = Math.cos(angle) * radius * 0.92;
        const y = -0.14 + Math.sin(angle) * radius * 0.58;
        const warm = rng();
        const rgb =
          warm < 0.18
            ? CONFIG.colors.gold
            : warm < 0.55
              ? CONFIG.colors.white
              : CONFIG.colors.blush;
        this.addPoint(
          x + (rng() - 0.5) * 0.1,
          y + (rng() - 0.5) * 0.08,
          rand(-0.05, 0.3),
          rgb,
          rand(0.65, 1.8),
          rand(0.26, 0.75),
          { flare: rng() < 0.06, twinkleSpeed: rand(0.0012, 0.004) },
        );
      }

      for (let i = 0; i < 55; i += 1) {
        this.addPoint(
          (rng() * 2 - 1) * 0.82,
          (rng() * 2 - 1) * 0.7,
          rand(-0.6, 0.4),
          rng() < 0.55 ? CONFIG.colors.blush : CONFIG.colors.gold,
          rand(0.5, 1.25),
          rand(0.05, 0.22),
          { twinkleSpeed: rand(0.0007, 0.0022) },
        );
      }
    }

    addRibbon(rng) {
      const sampleCurve = (points, count) => {
        const result = [];
        for (let i = 0; i < count; i += 1) {
          const u = (i / (count - 1)) * (points.length - 1);
          const index = Math.min(points.length - 2, Math.floor(u));
          const t = u - index;
          const p0 = points[Math.max(0, index - 1)];
          const p1 = points[index];
          const p2 = points[index + 1];
          const p3 = points[Math.min(points.length - 1, index + 2)];
          const t2 = t * t;
          const t3 = t2 * t;
          result.push({
            x:
              0.5 *
              (2 * p1.x +
                (-p0.x + p2.x) * t +
                (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
                (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y:
              0.5 *
              (2 * p1.y +
                (-p0.y + p2.y) * t +
                (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
                (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
          });
        }
        return result;
      };

      const curls = [
        [
          { x: 0, y: 0.51 },
          { x: 0.08, y: 0.59 },
          { x: 0.26, y: 0.67 },
          { x: 0.2, y: 0.78 },
          { x: 0.08, y: 0.88 },
        ],
        [
          { x: 0, y: 0.52 },
          { x: -0.08, y: 0.63 },
          { x: -0.22, y: 0.71 },
          { x: -0.14, y: 0.81 },
          { x: -0.25, y: 0.91 },
        ],
        [
          { x: 0, y: 0.52 },
          { x: 0.03, y: 0.66 },
          { x: -0.02, y: 0.76 },
          { x: 0.05, y: 0.85 },
          { x: 0.12, y: 0.94 },
        ],
      ];

      for (const curl of curls) {
        const points = sampleCurve(curl, 58);
        for (const point of points) {
          this.addPoint(
            point.x + (rng() - 0.5) * 0.008,
            point.y,
            rand(0.12, 0.28),
            rng() < 0.4 ? CONFIG.colors.goldBright : CONFIG.colors.rose,
            rand(0.8, 1.8),
            rand(0.18, 0.5),
            { flare: rng() < 0.035 },
          );
        }
      }

      // 蝴蝶结中心
      for (let i = 0; i < 26; i += 1) {
        const a = rng() * TAU;
        const rr = rng() * 0.045;
        this.addPoint(
          Math.cos(a) * rr,
          0.515 + Math.sin(a) * rr * 0.7,
          0.25,
          rng() < 0.5 ? CONFIG.colors.goldBright : CONFIG.colors.blush,
          rand(0.9, 2),
          rand(0.4, 0.9),
          { flare: rng() < 0.1 },
        );
      }
    }

    draw(now) {
      if (!this.startTime || !this.w) return;
      const { ctx, w, h, unit } = this;
      ctx.clearRect(0, 0, w, h);

      const intro = this.reduced ? 1 : clamp((now - this.startTime) / 1750, 0, 1);
      if (intro <= 0) return;

      const pointerEase = this.reduced ? 0 : 0.015;
      this.pointer += (this.pointerTarget - this.pointer) * pointerEase;
      const angle =
        (this.reduced ? 0 : Math.sin(now * 0.00016) * 0.085) + this.pointer * 0.065;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const swayX = this.reduced ? 0 : Math.sin(now * 0.00053) * unit * 0.006;
      const swayY = this.reduced ? 0 : Math.cos(now * 0.00041) * unit * 0.004;

      ctx.globalCompositeOperation = "lighter";

      for (const p of this.particles) {
        const progress = this.reduced
          ? 1
          : easeOutCubic(clamp((now - this.startTime - p.delay) / 1500, 0, 1));
        if (progress <= 0) continue;

        const xr = p.x * cos + p.z * sin;
        const zr = -p.x * sin + p.z * cos;
        const persp = 1 + zr * 0.17;
        const targetX = this.cx + xr * unit * persp + swayX;
        const targetY = this.cy + p.y * unit * persp + swayY;

        const driftX = this.reduced ? 0 : Math.sin(now * 0.0007 + p.phase) * p.drift;
        const driftY = this.reduced ? 0 : Math.cos(now * 0.00054 + p.phase) * p.drift * 0.65;
        const x = p.startX + (targetX - p.startX) * progress + driftX * progress;
        const y = p.startY + (targetY - p.startY) * progress + driftY * progress;

        const twinkle = p.flare
          ? 0.62 + 0.38 * Math.sin(now * 0.0021 + p.phase)
          : 0.8 + 0.2 * Math.sin(now * p.twinkleSpeed + p.phase);
        const depth = 0.64 + 0.36 * clamp(zr + 0.45, 0, 1);
        const alpha = p.alpha * progress * twinkle * depth;
        if (alpha < 0.012) continue;

        if (p.flare) {
          const s = (7 + p.size * 4) * (0.9 + twinkle * 0.2);
          ctx.globalAlpha = Math.min(1, alpha * 0.8);
          ctx.drawImage(p.flare, x - s / 2, y - s / 2, s, s);
        }

        const s = p.size * 4.5 * (0.85 + twinkle * 0.25);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(p.sprite, x - s / 2, y - s / 2, s, s);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  /* =========================================================
     fireworks
     ========================================================= */

  class Fireworks {
    constructor() {
      this.bursts = [];
      this.active = false;
      this.end = 0;
      this.next = 0;
      this.w = 0;
      this.h = 0;
      this.colors = [
        CONFIG.colors.goldBright,
        CONFIG.colors.rose,
        CONFIG.colors.blush,
        CONFIG.colors.ivory,
        CONFIG.colors.gold,
        CONFIG.colors.white,
      ];
    }

    start(now, w, h) {
      this.active = true;
      this.end = now + 6800;
      this.next = now + 60;
      this.w = w;
      this.h = h;
      this.bursts.length = 0;
    }

    stop() {
      this.active = false;
      this.bursts.length = 0;
    }

    addBurst(now) {
      const x = rand(this.w * 0.1, this.w * 0.9);
      const y = rand(this.h * 0.16, this.h * 0.48);
      const rgb = this.colors[Math.floor(Math.random() * this.colors.length)];
      const sprite = getSprite(rgb);
      const count = this.w < 600 ? 58 : 84;
      const particles = [];
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * TAU;
        const speed = rand(28, 170);
        particles.push({
          x: 0,
          y: 0,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: rand(0.9, 2.4),
          life: rand(0.9, 2.1),
          sprite,
          phase: rand(0, TAU),
        });
      }
      this.bursts.push({ x, y, t: now, particles, flare: getSprite(CONFIG.colors.ivory) });
    }

    update(now) {
      if (!this.active) return;
      if (now < this.end && now >= this.next) {
        this.addBurst(now);
        if (Math.random() < 0.3) this.addBurst(now);
        this.next = now + rand(360, 760);
      }
      this.bursts = this.bursts.filter((burst) => {
        const age = (now - burst.t) / 1000;
        return age < 2.3;
      });
      if (now > this.end + 2600) this.active = false;
    }

    draw(ctx, now) {
      if (!this.bursts.length) return;
      ctx.globalCompositeOperation = "lighter";
      for (const burst of this.bursts) {
        const age = (now - burst.t) / 1000;
        const flash = clamp(1 - age / 0.26, 0, 1);
        if (flash > 0) {
          const s = 60 + flash * 100;
          ctx.globalAlpha = flash * 0.38;
          ctx.drawImage(burst.flare, burst.x - s / 2, burst.y - s / 2, s, s);
        }
        for (const p of burst.particles) {
          if (age > p.life) continue;
          const t = age;
          const lifeRatio = clamp(1 - age / p.life, 0, 1);
          const x = burst.x + p.vx * t;
          const y = burst.y + p.vy * t + 0.5 * 68 * t * t;
          const alpha = Math.pow(lifeRatio, 1.5) * (0.72 + 0.28 * Math.sin(now * 0.009 + p.phase));
          const s = p.size * 4.4 * (0.55 + lifeRatio * 0.65);
          ctx.globalAlpha = alpha;
          ctx.drawImage(p.sprite, x - s / 2, y - s / 2, s, s);
          if (age > 0.035) {
            const tx = burst.x + p.vx * (age - 0.035);
            const ty = burst.y + p.vy * (age - 0.035) + 0.5 * 68 * Math.pow(age - 0.035, 2);
            ctx.globalAlpha = alpha * 0.26;
            ctx.drawImage(p.sprite, tx - s * 0.35, ty - s * 0.35, s * 0.7, s * 0.7);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  /* =========================================================
     cake
     ========================================================= */

  class Cake {
    constructor(canvas, section) {
      this.canvas = canvas;
      this.section = section;
      this.ctx = canvas.getContext("2d");
      this.w = 0;
      this.h = 0;
      this.unit = 320;
      this.cx = 0;
      this.cy = 0;
      this.particles = [];
      this.candles = [];
      this.startTime = 0;
      this.hasStarted = false;
      this.inView = false;
      this.pointer = 0;
      this.pointerTarget = 0;
      this.state = "idle";
      this.blowStart = 0;
      this.explodeAt = 0;
      this.exploded = false;
      this.reduced = REDUCED;
      this.fireworks = new Fireworks();
      this.resize();
      this.build();
      this.ro = new ResizeObserver(() => {
        if (this.resize()) this.build();
      });
      this.ro.observe(canvas);
    }

    resize() {
      const size = setCanvasSize(this.canvas, 2);
      if (!size.changed) return false;
      this.w = size.w;
      this.h = size.h;
      return true;
    }

    build() {
      const { w, h } = this;
      if (!w || !h) return;
      const desktop = w >= 760;
      this.unit = Math.min(desktop ? w * 0.42 : w * 0.98, h * (desktop ? 0.62 : 0.5), 620);
      this.cx = desktop ? w * 0.69 : w * 0.5;
      this.cy = h * (desktop ? 0.6 : 0.615);
      this.particles = [];
      this.candles = [];
      this.state = "idle";
      this.exploded = false;
      this.explodeAt = 0;
      this.blowStart = 0;
      this.fireworks.stop();

      const tiers = [
        { r: 0.44, h: 0.16, y: 0.28 },
        { r: 0.33, h: 0.15, y: 0.11 },
        { r: 0.215, h: 0.145, y: -0.04 },
      ];

      const mobile = w < 700;
      const bodyCounts = mobile ? [360, 285, 195] : [500, 390, 270];

      for (let tierIndex = 0; tierIndex < tiers.length; tierIndex += 1) {
        const tier = tiers[tierIndex];
        const top = tier.y - tier.h / 2;
        const bottom = tier.y + tier.h / 2;
        const rimColor = tierIndex === 2 ? CONFIG.colors.goldBright : CONFIG.colors.gold;

        // 上下边缘的灯线
        const rimCount = Math.round(tier.r * (mobile ? 460 : 620));
        for (let i = 0; i < rimCount; i += 1) {
          const a = (i / rimCount) * TAU + Math.random() * 0.018;
          const r = tier.r * (0.995 + Math.random() * 0.008);
          const z = Math.sin(a) * r;
          const front = z > 0;
          this.addPoint(
            Math.cos(a) * r,
            top,
            z,
            i % 9 === 0 ? CONFIG.colors.ivory : rimColor,
            front ? rand(1.1, 2) : rand(0.7, 1.3),
            front ? rand(0.55, 0.92) : rand(0.14, 0.3),
          );
        }
        const bottomRim = Math.round(rimCount * 0.55);
        for (let i = 0; i < bottomRim; i += 1) {
          const a = (i / bottomRim) * TAU;
          const z = Math.sin(a) * tier.r;
          this.addPoint(
            Math.cos(a) * tier.r,
            bottom,
            z,
            tierIndex === 0 ? CONFIG.colors.gold : CONFIG.colors.ivory,
            rand(0.7, 1.4),
            z > 0 ? rand(0.25, 0.5) : rand(0.08, 0.18),
          );
        }

        // 蛋糕体：半透明的奶油金粉
        const bodyCount = bodyCounts[tierIndex];
        for (let i = 0; i < bodyCount; i += 1) {
          const a = Math.random() * TAU;
          const r = tier.r * (0.965 + Math.random() * 0.035);
          const y = lerp(top + 0.003, bottom - 0.002, Math.random());
          const z = Math.sin(a) * r;
          const front = z > 0;
          const warm = Math.random();
          const rgb =
            warm < 0.18
              ? CONFIG.colors.rose
              : warm < 0.42
                ? CONFIG.colors.ivory
                : warm < 0.82
                  ? CONFIG.colors.gold
                  : CONFIG.colors.goldBright;
          this.addPoint(
            Math.cos(a) * r,
            y,
            z,
            rgb,
            rand(0.6, 1.55),
            front ? rand(0.2, 0.52) : rand(0.055, 0.17),
          );
        }

        // 一道道垂挂的糖霜 / 珍珠帘
        const swags = tierIndex === 0 ? 10 : tierIndex === 1 ? 9 : 7;
        const sag = tier.h * (tierIndex === 0 ? 0.9 : 0.82);
        const step = TAU / swags;
        const perSwag = mobile ? 13 : 17;
        for (let s = 0; s < swags; s += 1) {
          const a0 = s * step;
          for (let i = 0; i <= perSwag; i += 1) {
            const t = i / perSwag;
            const a = a0 + t * step;
            const z = Math.sin(a) * tier.r;
            const front = z > 0;
            const y = top + sag * Math.pow(Math.sin(Math.PI * t), 1.15);
            this.addPoint(
              Math.cos(a) * tier.r * 1.004,
              y,
              z,
              i % 4 === 0 ? CONFIG.colors.ivory : CONFIG.colors.gold,
              front ? rand(0.9, 1.7) : rand(0.55, 1),
              front ? rand(0.42, 0.82) : rand(0.08, 0.2),
              { flare: front && i % 5 === 0 },
            );
          }
          // 帘子交接处的珍珠
          const jointAngle = a0;
          const z = Math.sin(jointAngle) * tier.r;
          const y = top + tier.h * 0.1;
          for (let i = 0; i < 4; i += 1) {
            this.addPoint(
              Math.cos(jointAngle + rand(-0.02, 0.02)) * tier.r,
              y + rand(-0.005, 0.005),
              z + rand(-0.005, 0.005),
              CONFIG.colors.ivory,
              rand(0.8, 1.6),
              rand(0.35, 0.7),
            );
          }
        }

        // 竖向的点状裱花
        const columns = tierIndex === 0 ? 18 : 14;
        for (let i = 0; i < columns; i += 1) {
          const a = (i / columns) * TAU + 0.08;
          const z = Math.sin(a) * tier.r;
          const front = z > 0;
          if (!front) continue;
          for (let j = 0; j < 9; j += 1) {
            this.addPoint(
              Math.cos(a) * tier.r * 1.003,
              lerp(top + tier.h * 0.14, bottom - tier.h * 0.06, j / 8),
              z,
              j % 3 === 0 ? CONFIG.colors.blush : CONFIG.colors.gold,
              rand(0.55, 1.1),
              rand(0.18, 0.44),
            );
          }
        }
      }

      // 盘子：几圈细细的金色光环
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = 0.52 + ring * 0.035;
        const count = ring === 0 ? 150 : 100;
        for (let i = 0; i < count; i += 1) {
          const a = (i / count) * TAU;
          const z = Math.sin(a) * radius;
          this.addPoint(
            Math.cos(a) * radius,
            0.408,
            z,
            ring === 2 ? CONFIG.colors.rose : CONFIG.colors.gold,
            rand(0.6, 1.3),
            (z > 0 ? 0.35 : 0.12) * (1 - ring * 0.14),
          );
        }
      }

      // 顶端的小玫瑰装饰
      this.addSugarRose(-0.135, -0.102, 0.162, 0.038);
      this.addSugarRose(0.13, -0.102, 0.16, 0.034);
      this.addSugarRose(0.005, -0.102, 0.205, 0.03);
      this.addSugarRose(-0.22, 0.295, 0.405, 0.042);
      this.addSugarRose(0.24, 0.31, 0.395, 0.038);
      this.addSugarRose(-0.16, 0.125, 0.295, 0.03);

      // 五根蜡烛
      const candleData = [
        { x: -0.145, z: 0.035 },
        { x: -0.073, z: -0.035 },
        { x: 0.0, z: 0.05 },
        { x: 0.073, z: -0.035 },
        { x: 0.145, z: 0.035 },
      ];
      const candleBaseY = -0.112;
      for (let c = 0; c < candleData.length; c += 1) {
        const item = candleData[c];
        const height = 0.1 + (c % 3) * 0.009;
        const topY = candleBaseY - height;
        const z = item.z;
        this.candles.push({ x: item.x, y: topY, z, phase: rand(0, TAU) });
        for (let i = 0; i < 11; i += 1) {
          const t = i / 10;
          this.addPoint(
            item.x + rand(-0.0016, 0.0016),
            lerp(candleBaseY, topY, t),
            z + rand(-0.0016, 0.0016),
            i % 4 === 0 ? CONFIG.colors.rose : CONFIG.colors.ivory,
            rand(0.7, 1.25),
            rand(0.4, 0.75),
          );
        }
      }

      // 蛋糕顶端的一颗星
      const starY = -0.31;
      const starZ = -0.05;
      for (let i = 0; i < 42; i += 1) {
        const point = this.starPoint(i / 42);
        this.addPoint(
          point.x * 0.098,
          starY + point.y * 0.098,
          starZ + rand(-0.006, 0.006),
          i % 3 === 0 ? CONFIG.colors.white : CONFIG.colors.goldBright,
          rand(0.9, 1.8),
          rand(0.75, 1),
          { flare: i % 7 === 0 },
        );
      }
      for (let i = 0; i < 58; i += 1) {
        const point = this.starPoint(Math.random());
        const scale = Math.sqrt(Math.random()) * 0.09;
        this.addPoint(
          point.x * scale,
          starY + point.y * scale,
          starZ + rand(-0.008, 0.008),
          i % 4 === 0 ? CONFIG.colors.ivory : CONFIG.colors.gold,
          rand(0.5, 1.15),
          rand(0.18, 0.55),
        );
      }
      for (let i = 0; i < 12; i += 1) {
        this.addPoint(
          (Math.random() - 0.5) * 0.02,
          lerp(-0.15, starY + 0.012, i / 11),
          starZ,
          CONFIG.colors.gold,
          rand(0.5, 0.9),
          rand(0.2, 0.45),
        );
      }

      const now = performance.now();
      if (this.hasStarted) this.startTime = now - 2300;
    }

    starPoint(t) {
      const vertices = [];
      for (let i = 0; i < 10; i += 1) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 === 0 ? 1 : 0.42;
        vertices.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
      }
      const position = (t % 1) * vertices.length;
      const index = Math.floor(position) % vertices.length;
      const next = (index + 1) % vertices.length;
      const mix = position - Math.floor(position);
      return {
        x: lerp(vertices[index].x, vertices[next].x, mix),
        y: lerp(vertices[index].y, vertices[next].y, mix),
      };
    }

    addSugarRose(cx, cy, cz, radius) {
      const count = 42;
      for (let i = 0; i < count; i += 1) {
        const a = i * 2.39996;
        const rr = Math.sqrt(i / count) * radius;
        const rgb =
          i % 4 === 0
            ? CONFIG.colors.ivory
            : i % 3 === 0
              ? CONFIG.colors.blush
              : CONFIG.colors.rose;
        this.addPoint(
          cx + Math.cos(a) * rr,
          cy + Math.sin(a) * rr * 0.72,
          cz + Math.sin(i) * 0.012,
          rgb,
          rand(0.55, 1.2),
          rand(0.35, 0.72),
        );
      }
      for (let i = 0; i < 7; i += 1) {
        this.addPoint(
          cx + (Math.random() - 0.5) * 0.03,
          cy + (Math.random() - 0.5) * 0.03,
          cz + 0.01,
          CONFIG.colors.goldBright,
          rand(0.5, 1),
          rand(0.4, 0.8),
        );
      }
    }

    addPoint(x, y, z, rgb, size, alpha, extra = {}) {
      const { flare: flareFlag, ...rest } = extra;
      const p = {
        ...rest,
        x,
        y,
        z,
        sprite: getSprite(rgb),
        flare: flareFlag ? getFlare(rgb) : null,
        size,
        alpha,
        phase: rand(0, TAU),
        twinkleSpeed: rest.twinkleSpeed ?? rand(0.0008, 0.0028),
        startX: rand(0, this.w),
        startY: rand(0, this.h),
        delay: rand(0, 700),
        ex: 0,
        ey: 0,
        vx: 0,
        vy: 0,
        gravity: 0,
        expAlpha: 1,
        sway: rand(2, 18),
        swayFreq: rand(0.6, 1.8),
      };
      this.particles.push(p);
    }

    project(x, y, z, cos, sin) {
      const xr = x * cos + z * sin;
      const zr = -x * sin + z * cos;
      const persp = 1 + zr * 0.16;
      return {
        x: this.cx + xr * this.unit * persp,
        y: this.cy + (y + zr * 0.22) * this.unit * persp,
        z: zr,
        persp,
      };
    }

    start(now) {
      if (this.hasStarted) return;
      this.hasStarted = true;
      this.startTime = now;
    }

    blow(now) {
      if (this.state !== "idle") return;
      this.state = "blowing";
      this.blowStart = now;
    }

    explode(now) {
      if (this.exploded) return;
      this.exploded = true;
      this.explodeAt = now;
      const cos = Math.cos(this.rotation(now));
      const sin = Math.sin(this.rotation(now));
      for (const p of this.particles) {
        const projected = this.project(p.x, p.y, p.z, cos, sin);
        p.ex = projected.x;
        p.ey = projected.y;
        const dx = projected.x - this.cx;
        const dy = projected.y - this.cy;
        const dist = Math.hypot(dx, dy) || 1;
        const spread = rand(45, 190);
        p.vx = (dx / dist) * spread + rand(-55, 55);
        p.vy = (dy / dist) * spread * 0.45 - rand(60, 190);
        p.gravity = rand(3, 18);
        p.expAlpha = rand(0.45, 1);
      }
      this.fireworks.start(now, this.w, this.h);
    }

    reset(now) {
      this.state = "idle";
      this.exploded = false;
      this.explodeAt = 0;
      this.blowStart = 0;
      this.startTime = now;
      this.fireworks.stop();
    }

    rotation(now) {
      if (this.reduced) return 0;
      return Math.sin(now * 0.00014) * 0.075 + this.pointer * 0.05;
    }

    draw(now, dt) {
      if (!this.startTime || !this.w) return;
      const { ctx, w, h, unit } = this;
      ctx.clearRect(0, 0, w, h);

      const pointerEase = this.reduced ? 0 : 0.02;
      this.pointer += (this.pointerTarget - this.pointer) * pointerEase;
      const rot = this.rotation(now);
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const intro = this.reduced ? 1 : clamp((now - this.startTime) / 2200, 0, 1);

      this.fireworks.update(now);

      ctx.globalCompositeOperation = "lighter";

      const warmBase = clamp((now - this.startTime - 1100) / 1300, 0, 1);
      let flameLevel = warmBase;
      if (this.state === "blowing" || this.exploded) {
        flameLevel *= clamp(1 - (now - this.blowStart) / 700, 0, 1);
      }

      const glowY = this.cy - unit * 0.1;
      const glow = ctx.createRadialGradient(
        this.cx,
        glowY,
        0,
        this.cx,
        glowY,
        unit * (this.exploded ? 1.1 : 0.88),
      );
      const glowAlpha = this.exploded ? 0.13 : 0.05 + flameLevel * 0.05;
      glow.addColorStop(0, `rgba(235, 168, 150, ${glowAlpha})`);
      glow.addColorStop(0.42, `rgba(203, 123, 143, ${glowAlpha * 0.45})`);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      if (!this.exploded) {
        const assembly = easeOutCubic(intro);
        for (const p of this.particles) {
          const progress = this.reduced
            ? 1
            : easeOutCubic(clamp((now - this.startTime - p.delay) / 1750, 0, 1));
          if (progress <= 0) continue;
          const projected = this.project(p.x, p.y, p.z, cos, sin);
          const targetX = projected.x;
          const targetY = projected.y;
          const x = lerp(p.startX, targetX, progress);
          const y = lerp(p.startY, targetY, progress);
          const twinkle = 0.72 + 0.28 * Math.sin(now * p.twinkleSpeed + p.phase);
          const depth = 0.6 + 0.4 * clamp(projected.z + 0.45, 0, 1);
          let alpha = p.alpha * progress * twinkle * depth;
          if (this.state === "blowing") {
            alpha *= 0.86 + 0.14 * Math.sin(now * 0.02 + p.phase);
          }
          if (alpha < 0.012) continue;

          if (p.flare) {
            const s = (6 + p.size * 5) * (0.9 + twinkle * 0.2);
            ctx.globalAlpha = Math.min(1, alpha * 0.85);
            ctx.drawImage(p.flare, x - s / 2, y - s / 2, s, s);
          }
          const s = p.size * 4.2 * (0.86 + twinkle * 0.2);
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.drawImage(p.sprite, x - s / 2, y - s / 2, s, s);
        }

        this.drawFlames(now, flameLevel, cos, sin);
        this.drawSmoke(now, cos, sin);
      } else {
        this.drawStarSea(now);
      }

      this.fireworks.draw(ctx, now);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      if (!this.exploded && intro > 0.9) {
        // 微弱的呼吸光，避免静止画面太沉
        ctx.globalCompositeOperation = "lighter";
        const breathe = 0.5 + 0.5 * Math.sin(now * 0.0008);
        ctx.globalAlpha = 0.05 + breathe * 0.035;
        ctx.drawImage(
          getSprite(CONFIG.colors.goldBright),
          this.cx - unit * 0.42,
          this.cy - unit * 0.15,
          unit * 0.84,
          unit * 0.84,
        );
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
    }

    drawFlames(now, level, cos, sin) {
      if (level <= 0.01) return;
      const { ctx } = this;
      for (let i = 0; i < this.candles.length; i += 1) {
        const candle = this.candles[i];
        const p = this.project(candle.x, candle.y, candle.z, cos, sin);
        const flicker = 0.82 + 0.18 * Math.sin(now * 0.011 + candle.phase) + 0.05 * Math.sin(now * 0.031 + candle.phase * 2);
        const scale = level * flicker;
        const flameH = 16 * scale;
        const flameW = 5.2 * scale;
        const sway = Math.sin(now * 0.006 + candle.phase) * 2.2 * scale;
        const flameX = p.x + sway * 0.6;
        const flameY = p.y - 2;

        const halo = ctx.createRadialGradient(flameX, flameY - flameH * 0.45, 0, flameX, flameY - flameH * 0.45, 34 * scale);
        halo.addColorStop(0, `rgba(255, 223, 160, ${0.4 * scale})`);
        halo.addColorStop(0.35, `rgba(240, 151, 103, ${0.13 * scale})`);
        halo.addColorStop(1, "rgba(240, 151, 103, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(flameX, flameY - flameH * 0.4, 34 * scale, 0, TAU);
        ctx.fill();

        const grad = ctx.createLinearGradient(0, flameY - flameH, 0, flameY + 1);
        grad.addColorStop(0, "rgba(255, 250, 231, 0)");
        grad.addColorStop(0.18, "rgba(255, 246, 210, 0.92)");
        grad.addColorStop(0.55, "rgba(255, 205, 132, 0.9)");
        grad.addColorStop(1, "rgba(238, 126, 104, 0)");

        ctx.beginPath();
        ctx.moveTo(flameX + sway, flameY - flameH);
        ctx.bezierCurveTo(
          flameX + flameW + sway * 0.6,
          flameY - flameH * 0.5,
          flameX + flameW * 0.6,
          flameY,
          flameX,
          flameY + 1,
        );
        ctx.bezierCurveTo(
          flameX - flameW * 0.7,
          flameY,
          flameX - flameW - sway * 0.4,
          flameY - flameH * 0.48,
          flameX + sway,
          flameY - flameH,
        );
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.92;
        ctx.fill();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = "rgba(255, 251, 235, 0.9)";
        ctx.beginPath();
        ctx.ellipse(flameX, flameY - flameH * 0.22, flameW * 0.18, flameH * 0.16, 0, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawSmoke(now, cos, sin) {
      if (this.state !== "blowing" && !this.exploded) return;
      const age = (now - this.blowStart) / 1000;
      if (age < 0 || age > 2.7) return;
      const { ctx } = this;
      const fade = clamp(1 - age / 2.7, 0, 1);
      for (let i = 0; i < this.candles.length; i += 1) {
        const candle = this.candles[i];
        const p = this.project(candle.x, candle.y, candle.z, cos, sin);
        for (let wisp = 0; wisp < 3; wisp += 1) {
          const phase = i * 2.1 + wisp * 1.7;
          const x = p.x + Math.sin(age * 2.4 + phase) * (4 + age * 7) + wisp * 2;
          const y = p.y - age * (24 + wisp * 9) - wisp * 5;
          const s = 10 + age * 30 + wisp * 4;
          ctx.globalAlpha = fade * (0.14 - wisp * 0.025);
          ctx.drawImage(getSprite(CONFIG.colors.smoke), x - s / 2, y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    }

    drawStarSea(now) {
      const age = (now - this.explodeAt) / 1000;
      const { ctx } = this;
      const centerGlow = ctx.createRadialGradient(
        this.cx,
        this.cy - this.unit * 0.15,
        0,
        this.cx,
        this.cy - this.unit * 0.15,
        this.unit * 0.95,
      );
      centerGlow.addColorStop(0, `rgba(245, 195, 178, ${clamp(0.14 - age * 0.012, 0, 0.14)})`);
      centerGlow.addColorStop(0.5, "rgba(204, 121, 146, 0.025)");
      centerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, this.w, this.h);

      for (const p of this.particles) {
        const sway = Math.sin(age * p.swayFreq + p.phase) * p.sway * Math.min(age, 1);
        const x = p.ex + p.vx * age + sway;
        const y = p.ey + p.vy * age + 0.5 * p.gravity * age * age;
        if (x < -40 || x > this.w + 40 || y < -40 || y > this.h + 40) continue;
        const twinkle = 0.55 + 0.45 * Math.sin(now * p.twinkleSpeed * 1.4 + p.phase);
        const alpha = p.expAlpha * twinkle * clamp(0.94 - age * 0.018, 0.42, 0.94);
        const s = p.size * 4.4 * (0.9 + twinkle * 0.18);
        if (p.flare) {
          const fs = (7 + p.size * 5) * twinkle;
          ctx.globalAlpha = Math.min(0.9, alpha * 0.8);
          ctx.drawImage(p.flare, x - fs / 2, y - fs / 2, fs, fs);
        }
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(p.sprite, x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* =========================================================
     ambient audio (generated, no files)
     ========================================================= */

  class MusicBox {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.delaySend = null;
      this.timer = null;
      this.playing = false;
      this.step = 0;
      this.supported = Boolean(window.AudioContext || window.webkitAudioContext);
      this.notes = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
      this.pattern = [0, 2, 4, 3, 1, 3, 5, 4, 2, 3, 0, 4, 3, 1, 2, 4];
      this.droneNodes = null;
    }

    create() {
      if (this.ctx || !this.supported) return true;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 22;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.12;
        compressor.release.value = 1.4;
        compressor.connect(ctx.destination);

        const master = ctx.createGain();
        master.gain.value = 0.0001;
        master.connect(compressor);

        const delay = ctx.createDelay(1.2);
        delay.delayTime.value = 0.46;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.28;
        const wet = ctx.createGain();
        wet.gain.value = 0.22;
        delay.connect(feedback);
        feedback.connect(delay);
        delay.connect(wet);
        wet.connect(master);

        const delaySend = ctx.createGain();
        delaySend.gain.value = 1;
        delaySend.connect(delay);

        this.ctx = ctx;
        this.master = master;
        this.delaySend = delaySend;
        this.createDrone();
        return true;
      } catch (error) {
        this.supported = false;
        return false;
      }
    }

    createDrone() {
      const ctx = this.ctx;
      if (!ctx) return;
      const gain = ctx.createGain();
      gain.gain.value = 0.018;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      filter.Q.value = 0.7;
      gain.connect(filter);
      filter.connect(this.master);

      const frequencies = [73.42, 110.0, 146.83];
      const oscillators = frequencies.map((freq, index) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        osc.detune.value = index === 1 ? 4 : index === 2 ? -5 : 0;
        const g = ctx.createGain();
        g.gain.value = index === 2 ? 0.36 : index === 1 ? 0.5 : 1;
        osc.connect(g);
        g.connect(gain);
        osc.start();
        return osc;
      });

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.055;
      lfoGain.gain.value = 0.006;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start();

      this.droneNodes = { oscillators, gain, lfo };
    }

    async start() {
      if (!this.create()) return false;
      if (!this.ctx) return false;
      try {
        if (this.ctx.state === "suspended") await this.ctx.resume();
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
        this.master.gain.exponentialRampToValueAtTime(0.15, now + 1.8);
        this.playing = true;
        document.body.classList.add("audio-on");
        this.queue(280);
        return true;
      } catch (error) {
        return false;
      }
    }

    stop() {
      this.playing = false;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      document.body.classList.remove("audio-on");
      if (this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
        this.master.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      }
    }

    queue(delay = 0) {
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.tick(), delay);
    }

    tick() {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const index = this.pattern[this.step % this.pattern.length];
      const freq = this.notes[index];
      this.note(freq, now, 3.5, 0.1);
      if (this.step % 5 === 2) {
        this.note(this.notes[(index + 2) % this.notes.length] * 2, now + 0.18, 2.2, 0.045);
      }
      if (this.step % 8 === 0) {
        this.note(146.83, now, 7.5, 0.045, "sine");
      }
      this.step += 1;
      this.queue(rand(1750, 2700));
    }

    note(freq, when, duration, volume, type = "sine") {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = type;
      osc.frequency.value = freq;
      overtone.type = "triangle";
      overtone.frequency.value = freq * 2.002;
      overtone.detune.value = rand(-5, 5);

      filter.type = "lowpass";
      filter.frequency.value = Math.min(3200, freq * 4.2);
      filter.Q.value = 0.5;

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(volume, when + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = 0.3;
      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(filter);
      if (pan) {
        pan.pan.value = rand(-0.32, 0.32);
        filter.connect(pan);
        pan.connect(this.master);
        pan.connect(this.delaySend);
      } else {
        filter.connect(this.master);
        filter.connect(this.delaySend);
      }

      osc.start(when);
      overtone.start(when);
      osc.stop(when + duration + 0.08);
      overtone.stop(when + duration + 0.08);
    }

    async toggle() {
      if (this.playing) {
        this.stop();
        return false;
      }
      return this.start();
    }
  }

  /* =========================================================
     boot
     ========================================================= */

  const body = document.body;
  const hero = document.querySelector(".hero");
  const heroCanvas = document.getElementById("bouquetCanvas");
  const cakeSection = document.getElementById("cake");
  const cakeCanvas = document.getElementById("cakeCanvas");
  const gate = document.getElementById("gate");
  const enterBtn = document.getElementById("enterBtn");
  const soundBtn = document.getElementById("soundBtn");
  const blowBtn = document.getElementById("blowBtn");
  const againBtn = document.getElementById("againBtn");
  const wishReveal = document.getElementById("wishReveal");
  const cakeHint = document.getElementById("cakeHint");
  const scrollCue = document.querySelector(".scroll-cue");
  const siteHead = document.querySelector(".site-head");
  const fromName = document.getElementById("fromName");
  const mainEl = document.getElementById("top");

  mainEl.inert = true;
  siteHead.inert = true;

  const name = (CONFIG.name || "nooora").trim();

  document.querySelectorAll(".js-name").forEach((el) => {
    const current = el.textContent.trim();
    const upper = current.length > 0 && current === current.toUpperCase();
    el.textContent = upper ? name.toUpperCase() : name;
  });
  if (fromName) fromName.textContent = CONFIG.from;
  document.title = `${name} · Happy Birthday`;

  if (wishReveal) wishReveal.setAttribute("aria-hidden", "true");

  const sky = new Sky(document.getElementById("sky"));
  const bouquet = new Bouquet(heroCanvas);
  const cake = new Cake(cakeCanvas, cakeSection);
  const music = new MusicBox();

  const state = {
    started: false,
    replayTimer: null,
    blowTimer: null,
    soundOn: false,
    last: performance.now(),
  };

  /* reveal on scroll */
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  revealEls.forEach((el, index) => {
    el.style.setProperty("--reveal-delay", `${Math.min(index * 0.05, 0.3)}s`);
  });
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -7% 0px" },
    );
    revealEls.forEach((el) => revealObserver.observe(el));

    const heroObserver = new IntersectionObserver(
      (entries) => {
        bouquet.inView = entries[0].isIntersecting;
      },
      { threshold: 0.04, rootMargin: "12% 0px 12% 0px" },
    );
    heroObserver.observe(hero);

    const cakeObserver = new IntersectionObserver(
      (entries) => {
        cake.inView = entries[0].isIntersecting;
        if (entries[0].isIntersecting) {
          cake.start(performance.now());
        }
      },
      { threshold: 0.12, rootMargin: "8% 0px 8% 0px" },
    );
    cakeObserver.observe(cakeSection);
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
    bouquet.inView = true;
    cake.inView = true;
    cake.start(performance.now());
  }

  /* header + scroll */
  const onScroll = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    siteHead.classList.toggle("is-scrolled", y > 24);
    if (scrollCue) scrollCue.classList.toggle("is-hidden", y > 60);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* pointer parallax */
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      const nx = (event.clientX / window.innerWidth) * 2 - 1;
      bouquet.pointerTarget = clamp(nx, -1, 1);
      cake.pointerTarget = clamp(nx, -1, 1);
    },
    { passive: true },
  );

  if (IS_TOUCH && !REDUCED) {
    window.addEventListener(
      "deviceorientation",
      (event) => {
        if (typeof event.gamma !== "number") return;
        const value = clamp(event.gamma / 36, -1, 1);
        bouquet.pointerTarget = value;
        cake.pointerTarget = value;
      },
      { passive: true },
    );
  }

  /* opening */
  function openGift() {
    if (state.started) return;
    state.started = true;
    gate.classList.add("is-leaving");
    body.classList.remove("is-locked");
    body.classList.add("is-ready");
    mainEl.inert = false;
    siteHead.inert = false;
    window.scrollTo(0, 0);
    bouquet.startTime = performance.now();
    fromName && (fromName.textContent = CONFIG.from);

    if (CONFIG.autoSound) {
      music
        .start()
        .then((started) => {
          state.soundOn = started;
          updateSoundButton();
        })
        .catch(() => {
          state.soundOn = false;
          updateSoundButton();
        });
    } else {
      state.soundOn = false;
      updateSoundButton();
    }

    window.setTimeout(() => {
      gate.style.display = "none";
      gate.setAttribute("aria-hidden", "true");
      hero.setAttribute("tabindex", "-1");
      hero.focus({ preventScroll: true });
    }, 1150);
  }

  enterBtn.addEventListener("click", openGift);
  gate.addEventListener("click", openGift);

  function updateSoundButton() {
    if (!soundBtn) return;
    soundBtn.setAttribute("aria-pressed", state.soundOn ? "true" : "false");
    soundBtn.setAttribute("aria-label", state.soundOn ? "关闭声音" : "开启声音");
  }

  soundBtn.addEventListener("click", async () => {
    const playing = await music.toggle();
    state.soundOn = playing;
    updateSoundButton();
  });

  /* cake interaction */
  const blowText = blowBtn ? blowBtn.querySelector(".btn__text") : null;

  function setCakeUi(mode) {
    if (blowText) {
      blowText.textContent =
        mode === "wished" ? "再看一次蛋糕" : mode === "blowing" ? "蜡烛正在熄灭…" : "轻轻吹灭蜡烛";
    }
    if (cakeHint) {
      cakeHint.textContent =
        mode === "wished" ? "星光会记得你的愿望 · YOUR WISH IS ON ITS WAY" : "也可以轻触蛋糕 · TAP THE CAKE";
      cakeHint.classList.toggle("is-hidden", mode === "wished");
    }
  }

  function blowCake() {
    if (!state.started) return;
    if (cake.state === "wished") {
      resetCake();
      return;
    }
    if (cake.state !== "idle") return;
    const now = performance.now();
    cake.blow(now);
    setCakeUi("blowing");

    state.blowTimer = window.setTimeout(
      () => {
        cake.explode(performance.now());
        cake.state = "wished";
        cakeSection.classList.add("is-wished");
        wishReveal && wishReveal.setAttribute("aria-hidden", "false");
        setCakeUi("wished");
      },
      REDUCED ? 180 : 820,
    );
  }

  function resetCake() {
    if (state.blowTimer) {
      clearTimeout(state.blowTimer);
      state.blowTimer = null;
    }
    cake.reset(performance.now());
    cakeSection.classList.remove("is-wished");
    if (wishReveal) wishReveal.setAttribute("aria-hidden", "true");
    setCakeUi("idle");
  }

  blowBtn && blowBtn.addEventListener("click", blowCake);

  cakeCanvas.addEventListener("click", (event) => {
    const rect = cakeSection.getBoundingClientRect();
    const relativeY = (event.clientY - rect.top) / rect.height;
    if (relativeY < 0.38) return;
    blowCake();
  });

  againBtn &&
    againBtn.addEventListener("click", () => {
      if (state.replayTimer) clearTimeout(state.replayTimer);
      resetCake();
      cakeSection.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
      state.replayTimer = window.setTimeout(
        () => {
          blowCake();
        },
        REDUCED ? 400 : 1500,
      );
    });

  /* main loop */
  function frame(now) {
    window.requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(42, now - state.last);
    state.last = now;

    sky.draw(now);

    if (state.started && bouquet.inView) bouquet.draw(now);
    if (state.started && cake.inView) cake.draw(now, dt);
  }

  window.requestAnimationFrame(frame);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (music.playing) music.ctx && music.ctx.suspend();
    } else {
      state.last = performance.now();
      if (music.playing && music.ctx && music.ctx.state === "suspended") music.ctx.resume();
    }
  });

  // In case the page is restored from the back-forward cache while the gate is gone.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && state.started) {
      gate.style.display = "none";
    }
    state.last = performance.now();
  });
})();
