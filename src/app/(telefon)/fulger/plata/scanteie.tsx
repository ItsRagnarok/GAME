"use client";

import { useEffect, useRef } from "react";

// Animația de pe cardul Fulger Pro: o lumină curge pe margine, din fulgerul din dreapta
// sar descărcări (unele până pe marginea cardului), iar când alegi Pro îl lovește un trăsnet de sus.
const BOLT: [number, number][] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];
type Pt = [number, number];
type Line = { pts: Pt[]; w: number; from?: number };

export function Scanteie({ on }: { on: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  const picked = useRef<number | null>(null);

  useEffect(() => {
    if (on && !onRef.current) picked.current = performance.now();
    onRef.current = on;
  }, [on]);

  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seed = (Math.random() * 1e9) | 0;
    const rnd = () => {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let W = 0, H = 0;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);

    const bolt = (x1: number, y1: number, x2: number, y2: number, rough: number, depth: number, branches: boolean): Line[] => {
      let pts: Pt[] = [[x1, y1], [x2, y2]], off = rough;
      for (let g = 0; g < depth; g++) {
        const np: Pt[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, k = (rnd() - 0.5) * off;
          np.push([(a[0] + b[0]) / 2 - (dy / len) * k, (a[1] + b[1]) / 2 + (dx / len) * k], b);
        }
        pts = np; off *= 0.55;
      }
      const out: Line[] = [{ pts, w: 1 }];
      if (branches) for (let i = 4; i < pts.length - 6; i++) {
        if (rnd() > 0.06) continue;
        const a = pts[i], end = pts[pts.length - 1];
        const ang = Math.atan2(end[1] - a[1], end[0] - a[0]) + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6);
        const L = Math.hypot(end[0] - a[0], end[1] - a[1]) * (0.25 + rnd() * 0.3);
        out.push({ pts: bolt(a[0], a[1], a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L, rough * 0.35, depth - 1, false)[0].pts, w: 0.5, from: i / pts.length });
      }
      return out;
    };
    const stroke = (pts: Pt[], frac: number, alpha: number, width: number) => {
      const n = Math.max(2, Math.floor(pts.length * frac));
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(198,255,74,0.9)"; ctx.shadowBlur = 14;
      ctx.strokeStyle = `rgba(198,255,74,${(0.35 * alpha).toFixed(3)})`; ctx.lineWidth = width * 4.5; ctx.stroke();
      ctx.shadowBlur = 6; ctx.strokeStyle = `rgba(244,255,224,${alpha.toFixed(3)})`; ctx.lineWidth = width * 1.4; ctx.stroke();
      ctx.shadowBlur = 0;
    };
    const border = () => { ctx.beginPath(); ctx.roundRect(1, 1, W - 2, H - 2, 27); };

    const t0 = performance.now();
    if (picked.current === null && onRef.current) picked.current = t0 + 350;
    let arcs: { from: Pt; to: Pt; born: number; life: number; rough: number; pts: Line[] | null; sparked?: boolean }[] = [];
    let sparks: { x: number; y: number; vx: number; vy: number; born: number; life: number }[] = [];
    let strike: Line[] | null = null, next = 0.9, last = 0, raf = 0;

    const draw = (t: number) => {
      const el = (t - t0) / 1000, dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      ctx.clearRect(0, 0, W, H);
      const live = onRef.current, dim = live ? 1 : 0.45;

      if (!still) {
        const per = 2 * (W + H), sp = -el * (live ? 230 : 90);
        ctx.save(); border();
        ctx.setLineDash([90, per - 90]); ctx.lineDashOffset = sp;
        ctx.shadowColor = "rgba(198,255,74,1)"; ctx.shadowBlur = 16;
        ctx.strokeStyle = `rgba(214,255,120,${(0.9 * dim).toFixed(3)})`; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.setLineDash([40, per - 40]); ctx.lineDashOffset = sp - per / 2;
        ctx.strokeStyle = `rgba(198,255,74,${(0.5 * dim).toFixed(3)})`; ctx.stroke();
        ctx.restore();
      }

      const cx = W - 58, cy = 70, S = 2.5;
      const poly = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S] as Pt);
      const sinceP = picked.current === null ? 99 : (t - picked.current) / 1000;
      ctx.save();
      ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      const pulse = still ? 0.6 : 0.55 + 0.15 * Math.sin(el * 2.4) + (arcs.length ? 0.2 : 0) + Math.max(0, 1 - Math.max(0, sinceP) * 1.6);
      ctx.globalAlpha = 0.35 + 0.65 * dim;
      ctx.shadowColor = "rgba(198,255,74,1)"; ctx.shadowBlur = 18 + 26 * Math.min(1, pulse) * dim;
      ctx.fillStyle = "#C6FF4A"; ctx.fill();
      const hot = sinceP < 0 ? 0 : Math.max(0, 1 - sinceP * 1.8);
      if (hot > 0 && live) { ctx.shadowBlur = 0; ctx.fillStyle = `rgba(250,255,235,${(hot * 0.85).toFixed(3)})`; ctx.fill(); }
      ctx.restore();
      if (still) return;

      if (live && sinceP >= 0 && sinceP < 0.6) {
        if (!strike) strike = bolt(cx - 30 + rnd() * 70, -10, cx + 2, cy - 6, 60, 7, true);
        const g = Math.min(1, sinceP / 0.09), a = sinceP < 0.15 ? 1 : Math.max(0, 1 - (sinceP - 0.15) / 0.4);
        ctx.globalCompositeOperation = "lighter";
        for (const b of strike) {
          const f = b.from === undefined ? g : Math.max(0, (g - b.from) / (1 - b.from));
          if (f > 0.02) stroke(b.pts, f, a * (b.w < 1 ? 0.6 : 1), b.w * 1.3);
        }
        ctx.globalCompositeOperation = "source-over";
        const fl = 0.35 * Math.exp(-Math.max(0, sinceP - 0.08) * 7);
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 1.1);
        gr.addColorStop(0, `rgba(236,255,200,${fl.toFixed(3)})`); gr.addColorStop(1, "rgba(236,255,200,0)");
        ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      } else strike = null;

      next -= dt * (live ? 1 : 0.35);
      if (next <= 0) {
        const i = Math.floor(rnd() * poly.length), a = poly[i], b = poly[(i + 1) % poly.length], u = rnd();
        const p: Pt = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        let to: Pt;
        if (rnd() < 0.35) to = rnd() < 0.5 ? [W - 1, 30 + rnd() * 90] : [cx - 40 + rnd() * 80, 1];
        else {
          const ang = Math.atan2(p[1] - cy, p[0] - cx) + (rnd() - 0.5) * 1.2, L = 26 + rnd() * 46;
          to = [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L];
        }
        arcs.push({ from: p, to, born: el, life: 0.14 + rnd() * 0.2, rough: Math.hypot(to[0] - p[0], to[1] - p[1]) * 0.45, pts: null });
        next = 0.45 + rnd() * 1.2;
      }
      ctx.globalCompositeOperation = "lighter";
      arcs = arcs.filter((a) => el - a.born < a.life);
      for (const a of arcs) {
        if (!a.pts || rnd() < 0.45) a.pts = bolt(a.from[0], a.from[1], a.to[0], a.to[1], a.rough, 5, rnd() < 0.4);
        const life = 1 - (el - a.born) / a.life, fl = (0.55 + 0.45 * rnd()) * Math.min(1, life * 2.5) * dim;
        for (const b of a.pts) stroke(b.pts, 1, fl * (b.w < 1 ? 0.55 : 1), b.w * 0.8);
        if (!a.sparked) {
          a.sparked = true;
          for (let k = 0; k < 5; k++) {
            const g = rnd() * 6.283, v = 25 + rnd() * 60;
            sparks.push({ x: a.to[0], y: a.to[1], vx: Math.cos(g) * v, vy: Math.sin(g) * v, born: el, life: 0.3 + rnd() * 0.3 });
          }
        }
      }
      sparks = sparks.filter((s) => el - s.born < s.life);
      for (const s of sparks) {
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt;
        ctx.fillStyle = `rgba(220,255,150,${((1 - (el - s.born) / s.life) * dim).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, 1.2, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };
    const loop = (t: number) => { draw(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={cv} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
