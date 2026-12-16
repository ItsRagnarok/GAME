"use client";

import { useEffect, useRef, type RefObject } from "react";
import { hexTema, rgb } from "./tema";
import { sunetScanteie, sunetTrasnet } from "./sunete";

type Pt = [number, number];
type Ramura = { pts: Pt[]; w: number; from?: number };
type Arc = { from: Pt; to: Pt; born: number; life: number; rough: number; crawl: boolean; pts: Ramura[] | null; sparked?: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number };

const BOLT: Pt[] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];

/** Amestecă o culoare spre alb (0 = culoarea, 1 = alb). */
const spreAlb = ([r, g, b]: number[], t: number) => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t].map(Math.round).join(",");

/** Logo-ul din chatul gol: un trăsnet lovește de la marginea ecranului, apare fulgerul și din el sar descărcări electrice.
 *  Pânza acoperă tot ecranul; fulgerul stă pe centrul lui `anchor`.
 *  `inline`: pânza stă doar în părintele ei (de ex. dala unei teme), iar `size` micșorează fulgerul. */
export function Trasnet({ anchor, color, size = 4.1, inline = false }: { anchor: RefObject<HTMLElement | null>; color?: string; size?: number; inline?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const S = size, z = size / 4.1;
    // culorile: baza temei și nuanțele ei spre alb (miezul, scânteile, lumina)
    let C = "", CORE = "", SPARK = "", FLASH = "", HOT = "", FILL = "";
    const culori = (hex: string) => {
      const c = rgb(hex);
      FILL = hex;
      C = c.join(",");
      CORE = spreAlb(c, 0.8);
      SPARK = spreAlb(c, 0.4);
      FLASH = spreAlb(c, 0.65);
      HOT = spreAlb(c, 0.9);
    };
    culori(color ?? hexTema());
    const schimba = () => culori(color ?? hexTema());
    window.addEventListener("fulger-tema", schimba);

    let seed = (Math.random() * 1e9) | 0;
    const rnd = () => {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const bolt = (x1: number, y1: number, x2: number, y2: number, rough: number, depth: number, branches: boolean): Ramura[] => {
      let pts: Pt[] = [[x1, y1], [x2, y2]];
      let off = rough;
      for (let g = 0; g < depth; g++) {
        const np: Pt[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
          const k = (rnd() - 0.5) * off;
          np.push([(a[0] + b[0]) / 2 - (dy / len) * k, (a[1] + b[1]) / 2 + (dx / len) * k], b);
        }
        pts = np;
        off *= 0.55;
      }
      const out: Ramura[] = [{ pts, w: 1 }];
      if (branches) {
        for (let i = 4; i < pts.length - 6; i++) {
          if (rnd() > 0.07) continue;
          const a = pts[i], end = pts[pts.length - 1];
          const ang = Math.atan2(end[1] - a[1], end[0] - a[0]) + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6);
          const L = Math.hypot(end[0] - a[0], end[1] - a[1]) * (0.25 + rnd() * 0.3);
          const sub = bolt(a[0], a[1], a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L, rough * 0.35, depth - 1, false);
          out.push({ pts: sub[0].pts, w: 0.5, from: i / pts.length });
        }
      }
      return out;
    };

    const stroke = (pts: Pt[], frac: number, alpha: number, width: number) => {
      const n = Math.max(2, Math.floor(pts.length * frac));
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = `rgba(${C},0.9)`;
      ctx.shadowBlur = 18 * z;
      ctx.strokeStyle = `rgba(${C},${(0.35 * alpha).toFixed(3)})`;
      ctx.lineWidth = width * 5 * Math.max(0.5, z);
      ctx.stroke();
      ctx.shadowBlur = 8 * z;
      ctx.strokeStyle = `rgba(${CORE},${alpha.toFixed(3)})`;
      ctx.lineWidth = width * 1.6 * Math.max(0.6, z);
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    let W = 0, H = 0;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const t0 = performance.now();
    let last = 0, raf = 0, next = 1.1;
    let strike: Ramura[] | null = null;
    let lovit = false;
    let arcs: Arc[] = [];
    let sparks: Spark[] = [];

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (!W) return;
      const el = still ? 10 : (t - t0) / 1000;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      ctx.clearRect(0, 0, W, H);
      const box = anchor.current?.getBoundingClientRect();
      const o = inline ? cv.getBoundingClientRect() : { left: 0, top: 0 };
      const cx = box ? box.left - o.left + box.width / 2 : W / 2, cy = box ? box.top - o.top + box.height / 2 : H / 2;
      const poly = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S] as Pt);
      const edge = (): Pt => {
        const i = Math.floor(rnd() * poly.length), a = poly[i], b = poly[(i + 1) % poly.length], u = rnd();
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };

      // trăsnetul care lovește, de două ori
      const T1 = 0.25, T2 = 0.55;
      if (!strike) {
        // de fiecare dată altfel: din dreapta, din stânga sau de sus
        const din = rnd();
        const [x0, y0] = inline
          ? // în dală: dintr-un colț de sus
            din < 0.5 ? [-6, -6] : [W + 6, -6]
          : din < 0.35 ? [W + 20, cy - H * (0.2 + rnd() * 0.15)] : din < 0.7 ? [-20, cy - H * (0.2 + rnd() * 0.15)] : [cx + (rnd() - 0.5) * W * 0.7, -20];
        strike = bolt(x0, y0, cx + 2 * z, cy - 4 * z, inline ? Math.max(24, W * 0.3) : Math.max(150, W * 0.4), inline ? 6 : 8, true);
      }
      const show = (start: number, grow: number, hold: number, fade: number): [number, number] => {
        if (el < start) return [0, 0];
        const g = Math.min(1, (el - start) / grow);
        if (el < start + grow + hold) return [g, 1];
        const f = 1 - (el - start - grow - hold) / fade;
        return f > 0 ? [1, f] : [0, 0];
      };
      for (const [frac, alpha] of [show(T1 - 0.1, 0.1, 0.06, 0.22), show(T2, 0.02, 0.05, 0.3)]) {
        if (alpha <= 0) continue;
        ctx.globalCompositeOperation = "lighter";
        for (const b of strike) {
          const f = b.from === undefined ? frac : Math.max(0, (frac - b.from) / (1 - b.from));
          if (f > 0.02) stroke(b.pts, f, alpha * (b.w < 1 ? 0.6 : 1), b.w * 1.4);
        }
        ctx.globalCompositeOperation = "source-over";
      }
      // sunetul: pârâit de scântei când lovește (varianta aleasă)
      if (!lovit && el >= T1) {
        lovit = true;
        sunetTrasnet();
      }
      let flash = 0;
      if (el > T1) flash = Math.max(flash, 0.45 * Math.exp(-(el - T1) * 7));
      if (el > T2) flash = Math.max(flash, 0.25 * Math.exp(-(el - T2) * 8));

      // fulgerul apare unde a lovit
      const k = Math.min(1, Math.max(0, (el - T1) / 0.35));
      if (k > 0) {
        const pop = 1 + 0.18 * (1 - k) * (1 - k);
        const glow = 0.5 + 0.12 * Math.sin(el * 2.2) + (arcs.length ? 0.25 : 0) + Math.max(0, 1.2 - (el - T1) * 1.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pop, pop);
        ctx.translate(-cx, -cy);
        ctx.beginPath();
        poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.globalAlpha = k;
        ctx.shadowColor = `rgba(${C},1)`;
        ctx.shadowBlur = (26 + 30 * Math.min(1, glow)) * z;
        ctx.fillStyle = FILL;
        ctx.fill();
        ctx.shadowBlur = 0;
        const hot = Math.max(0, 1 - (el - T1) * 1.4);
        if (hot > 0) {
          ctx.fillStyle = `rgba(${HOT},${(hot * 0.85).toFixed(3)})`;
          ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }

      // descărcările care sar din el
      if (!still && el > 0.95) {
        next -= dt;
        if (next <= 0) {
          const n = rnd() < 0.3 ? 2 : 1;
          for (let j = 0; j < n; j++) {
            const p = edge();
            const ang = Math.atan2(p[1] - cy, p[0] - cx) + (rnd() - 0.5) * 1.1;
            const crawl = rnd() < 0.25;
            const L = (40 + rnd() * 85) * z;
            const to: Pt = crawl ? edge() : [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L];
            arcs.push({ from: p, to, born: el, life: 0.16 + rnd() * 0.22, rough: crawl ? 18 * z : L * 0.45, pts: null, crawl });
            // scânteile se aud la început; după câteva secunde fulgerul tace, ca să nu deranjeze
            if (j === 0 && el < 12) sunetScanteie(crawl ? 0.2 : (L / z - 40) / 85);
          }
          next = 0.35 + rnd() * 1.1;
        }
      }
      ctx.globalCompositeOperation = "lighter";
      arcs = arcs.filter((a) => el - a.born < a.life);
      for (const a of arcs) {
        if (!a.pts || rnd() < 0.45) a.pts = bolt(a.from[0], a.from[1], a.to[0], a.to[1], a.rough, 5, !a.crawl && rnd() < 0.5);
        const life = 1 - (el - a.born) / a.life;
        const fl = (0.55 + 0.45 * rnd()) * Math.min(1, life * 2.5);
        for (const b of a.pts) stroke(b.pts, 1, fl * (b.w < 1 ? 0.55 : 1), b.w * (a.crawl ? 0.7 : 0.9));
        if (!a.sparked && !a.crawl) {
          a.sparked = true;
          for (let i = 0; i < 6; i++) {
            const g = rnd() * 6.283, v = (30 + rnd() * 70) * Math.max(0.4, z);
            sparks.push({ x: a.to[0], y: a.to[1], vx: Math.cos(g) * v, vy: Math.sin(g) * v, born: el, life: 0.3 + rnd() * 0.35 });
          }
        }
      }
      sparks = sparks.filter((s) => el - s.born < s.life);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 60 * Math.max(0.4, z) * dt;
        ctx.fillStyle = `rgba(${SPARK},${(1 - (el - s.born) / s.life).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.3 * Math.max(0.6, z), 0, 6.283);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      if (flash > 0.01) {
        const R = Math.hypot(W, H) * 0.7;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, `rgba(${FLASH},${flash.toFixed(3)})`);
        g.addColorStop(1, `rgba(${FLASH},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("fulger-tema", schimba);
    };
  }, [anchor, color, size, inline]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${inline ? "absolute" : "fixed"} inset-0 z-20 h-full w-full`} />;
}
