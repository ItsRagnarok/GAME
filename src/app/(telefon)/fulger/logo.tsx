"use client";

import { useEffect, useRef, type RefObject } from "react";
import { hexTema, rgb } from "./tema";
import { sunetBubuit, sunetIncarca, sunetScanteie, sunetSpreDeget, sunetSupra, sunetTrasnet } from "./sunete";

type Pt = [number, number];
type Ramura = { pts: Pt[]; w: number; from?: number };
type Arc = {
  from: Pt;
  to: Pt;
  born: number;
  life: number;
  rough: number;
  crawl: boolean;
  pts: Ramura[] | null;
  sparked?: boolean;
  branch?: boolean;
  gros?: number;
  flash?: number;
  scantei?: number;
  pornit?: boolean;
};
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number };
type Lovitura = { b: Ramura[] | null; t: number; lovit: boolean; al2: boolean; intro: boolean; deblocheaza: boolean };

const BOLT: Pt[] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];

/** Amestecă o culoare spre alb (0 = culoarea, 1 = alb). */
const spreAlb = ([r, g, b]: number[], t: number) => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t].map(Math.round).join(",");

/** Logo-ul din chatul gol: un trăsnet lovește de la marginea ecranului, apare fulgerul și din el sar descărcări electrice.
 *  Pânza acoperă tot ecranul; fulgerul stă pe centrul lui `anchor`.
 *  `inline`: pânza stă doar în părintele ei (de ex. dala unei teme), iar `size` micșorează fulgerul.
 *  `zona`: unde se poate atinge (chatul gol). Oriunde în jur sare un arc spre deget; pe fulger îl încarci de 3 ori,
 *  apoi trăsnetul îl deblochează: atingere scurtă = supraîncărcare, ținut apăsat = lanț de arcuri spre margini. */
export function Trasnet({
  anchor,
  color,
  size = 4.1,
  inline = false,
  zona,
}: {
  anchor: RefObject<HTMLElement | null>;
  color?: string;
  size?: number;
  inline?: boolean;
  zona?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const usor = /Android/i.test(navigator.userAgent);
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
      if (usor) {
        // Pe Android umbra difuză e foarte scumpă (la supraîncărcare sunt zeci de arcuri deodată):
        // aceeași strălucire, din câteva linii transparente puse una peste alta.
        ctx.shadowBlur = 0;
        const g = width * Math.max(0.5, z);
        for (const [lw, al, col] of [[13, 0.06, C], [7.5, 0.15, C], [4, 0.5, C]] as const) {
          ctx.strokeStyle = `rgba(${col},${(al * alpha).toFixed(3)})`;
          ctx.lineWidth = g * lw;
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(${CORE},${alpha.toFixed(3)})`;
        ctx.lineWidth = width * 1.6 * Math.max(0.6, z);
        ctx.stroke();
        return;
      }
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
      // Pe Android, pânza pe tot ecranul la rezoluție mai mică: arată la fel, dar nu mai trage telefonul în jos.
      const dpr = Math.min(!inline && /Android/i.test(navigator.userAgent) ? 1.5 : 2, window.devicePixelRatio || 1);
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
    let last = 0, raf = 0, next = 1.1, el = 0, cadru = 0;
    let arcs: Arc[] = [];
    let sparks: Spark[] = [];
    // trăsnetele din cer: primul la intrare, apoi cel care deblochează fulgerul
    let lovituri: Lovitura[] = [{ b: null, t: 0, lovit: false, al2: false, intro: true, deblocheaza: false }];
    let flash = 0, lf = 0, fx = 0, fy = 0;
    // arcul care împinge fulgerul (umflare / tresărire) și căldura lui (cât de tare strălucește)
    let sp = 0, sv = 0, caldura = 0;
    // deblocat o dată, rămâne deblocat (ținut minte pe telefon); încărcarea neterminată se golește după 3 secunde fără atingere
    let incarcat = 0, incarcatVazut = 0, asteapta = 0, ultimaIncarcare = 0;
    let deblocat = !!zona && localStorage.getItem("fulger-deblocat") === "1";
    let tine = false, tineFacut = false, tineUrm = 0;
    let cx = 0, cy = 0;
    let poly: Pt[] = [];

    const edge = (): Pt => {
      const i = Math.floor(rnd() * poly.length), a = poly[i], b = poly[(i + 1) % poly.length], u = rnd();
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    };
    const spre = (tx: number, ty: number): Pt => {
      let best = edge(), bd = Infinity;
      for (let i = 0; i < 14; i++) {
        const p = edge(), d = Math.hypot(tx - p[0], ty - p[1]);
        if (d < bd) [bd, best] = [d, p];
      }
      return best;
    };
    const arc = (from: Pt, to: Pt, o: Partial<Arc> & { peste?: number } = {}) => {
      const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
      arcs.push({ crawl: false, rough: L * 0.45, life: 0.16 + rnd() * 0.22, ...o, from, to, born: el + (o.peste ?? 0), pts: null });
    };
    const scantei = (x: number, y: number, n: number, v = 1) => {
      for (let i = 0; i < n; i++) {
        const g = rnd() * 6.283, s = (30 + rnd() * 70) * Math.max(0.4, z) * v;
        sparks.push({ x, y, vx: Math.cos(g) * s, vy: Math.sin(g) * s, born: el, life: 0.3 + rnd() * 0.4 });
      }
    };

    // ---- atingerile ----
    const spreDeget = (x: number, y: number, d: number) => {
      if (!still) {
        arc(spre(x, y), [x, y], { life: 0.45, rough: d * 0.32, branch: true, gros: 1.2, scantei: 16 });
        fx = x;
        fy = y;
        lf = 0.45;
        caldura = Math.max(caldura, 0.8);
        sv += 1.5;
      }
      sunetSpreDeget(Math.min(1, d / 450));
    };
    const incarca = () => {
      if (asteapta) return;
      incarcat = Math.min(3, incarcat + 1);
      ultimaIncarcare = el;
      sv += 1.5 + incarcat;
      if (!still) for (let i = 0; i < 2 + incarcat * 2; i++) arc(edge(), edge(), { crawl: true, rough: 18 * z, life: 0.2 + rnd() * 0.2 });
      sunetIncarca(incarcat);
      if (incarcat >= 3) {
        lovituri.push({ b: null, t: el, lovit: false, al2: false, intro: false, deblocheaza: true });
        asteapta = el + 0.9;
      }
    };
    const supra = () => {
      sv += 7;
      flash = Math.max(flash, 0.5);
      caldura = 1.3;
      if (!still) {
        for (let i = 0; i < 11; i++) {
          const p = edge(), ang = Math.atan2(p[1] - cy, p[0] - cx) + (rnd() - 0.5) * 0.6, L = (90 + rnd() * 160) * z;
          arc(p, [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L], { life: 0.25 + rnd() * 0.3, rough: L * 0.5, branch: true, gros: 1.2, scantei: 8 });
        }
        scantei(cx, cy, 30, 2.2);
      }
      sunetSupra();
    };
    const lant = () => {
      const tinte: Pt[] = [
        [-10, cy - H * (0.15 + rnd() * 0.2)],
        [W + 10, cy - H * (0.1 + rnd() * 0.2)],
        [W * (0.15 + rnd() * 0.7), -10],
        [rnd() < 0.5 ? -10 : W + 10, cy + H * (0.2 + rnd() * 0.2)],
      ].sort(() => rnd() - 0.5) as Pt[];
      tinte.forEach((t, i) => {
        const from = spre(t[0], t[1]);
        if (!still) arc(from, t, { peste: i * 0.11, life: 0.42, rough: Math.hypot(t[0] - from[0], t[1] - from[1]) * 0.3, branch: true, gros: 1.3, flash: 0.22, scantei: 10 });
        sunetScanteie(0.8, i * 0.11);
      });
      caldura = Math.max(caldura, 1);
      sv += 2;
    };
    const punct = (e: PointerEvent) => {
      const o = inline ? cv.getBoundingClientRect() : { left: 0, top: 0 };
      const x = e.clientX - o.left, y = e.clientY - o.top;
      return { x, y, d: Math.hypot(x - cx, y - cy) };
    };
    const jos = (e: PointerEvent) => {
      if (!poly.length || (e.pointerType === "mouse" && e.button !== 0)) return;
      const p = punct(e);
      if (p.d >= 95 * z) return spreDeget(p.x, p.y, p.d);
      if (!deblocat) return incarca();
      tine = true;
      tineFacut = false;
      tineUrm = el + 0.4;
    };
    const sus = () => {
      if (!tine) return;
      tine = false;
      if (!tineFacut) supra();
    };
    const lasa = () => {
      tine = false;
    };
    const faraMeniu = (e: Event) => e.preventDefault();
    const z0 = zona?.current;
    if (z0) {
      z0.addEventListener("pointerdown", jos);
      z0.addEventListener("pointerup", sus);
      z0.addEventListener("pointercancel", lasa);
      z0.addEventListener("pointerleave", lasa);
      z0.addEventListener("contextmenu", faraMeniu);
    }

    const T1 = 0.25, T2 = 0.55;
    const show = (rel: number, start: number, grow: number, hold: number, fade: number): [number, number] => {
      if (rel < start) return [0, 0];
      const g = Math.min(1, (rel - start) / grow);
      if (rel < start + grow + hold) return [g, 1];
      const f = 1 - (rel - start - grow - hold) / fade;
      return f > 0 ? [1, f] : [0, 0];
    };

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (!W) return;
      el = still ? 10 + (t - t0) / 1000 : (t - t0) / 1000;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      sv += (-300 * sp - 11 * sv) * dt;
      sp += sv * dt;
      flash *= Math.exp(-dt * 7);
      lf *= Math.exp(-dt * 6);
      caldura += ((deblocat ? 0.3 : 0) + incarcat * 0.2 - caldura) * Math.min(1, dt * 2.5);
      incarcatVazut += (incarcat - incarcatVazut) * Math.min(1, dt * 10);
      if (!deblocat && !asteapta && incarcat > 0 && el - ultimaIncarcare > 3) incarcat = 0;
      if (asteapta && el > asteapta) {
        incarcat = 0;
        asteapta = 0;
      }
      if (tine && el >= tineUrm) {
        tineFacut = true;
        tineUrm = el + 0.75;
        lant();
      }
      ctx.clearRect(0, 0, W, H);
      // Locul fulgerului îl măsurăm de câteva ori pe secundă, nu la fiecare cadru.
      if (cadru++ % 8 === 0 || !cx) {
        const box = anchor.current?.getBoundingClientRect();
        const o = inline ? cv.getBoundingClientRect() : { left: 0, top: 0 };
        cx = box ? box.left - o.left + box.width / 2 : W / 2;
        cy = box ? box.top - o.top + box.height / 2 : H / 2;
      }
      poly = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S] as Pt);

      // trăsnetele care lovesc, fiecare de două ori
      lovituri = lovituri.filter((l) => el - l.t < 1.2 || (still && l.intro));
      for (const l of lovituri) {
        const rel = still && l.intro ? 10 : el - l.t;
        if (!l.b) {
          // de fiecare dată altfel: din dreapta, din stânga sau de sus
          const din = rnd();
          const [x0, y0] = inline
            ? // în dală: dintr-un colț de sus
              din < 0.5 ? [-6, -6] : [W + 6, -6]
            : din < 0.35 ? [W + 20, cy - H * (0.2 + rnd() * 0.15)] : din < 0.7 ? [-20, cy - H * (0.2 + rnd() * 0.15)] : [cx + (rnd() - 0.5) * W * 0.7, -20];
          l.b = bolt(x0, y0, cx + 2 * z, cy - 4 * z, inline ? Math.max(24, W * 0.3) : Math.max(150, W * 0.4), inline ? 6 : 8, true);
        }
        if (!l.lovit && rel >= T1) {
          l.lovit = true;
          if (!still || !l.intro) flash = Math.max(flash, 0.45);
          // sunetul: pârâit de scântei când lovește (varianta aleasă), cu bubuit la deblocare
          if (!still || !l.intro) sunetTrasnet();
          if (l.deblocheaza) {
            deblocat = true;
            try {
              localStorage.setItem("fulger-deblocat", "1");
            } catch {}
            caldura = 1.4;
            sv += 3;
            sunetBubuit();
          }
        }
        if (!l.al2 && rel >= T2) {
          l.al2 = true;
          if (!still) flash = Math.max(flash, 0.25);
        }
        if (still) continue;
        for (const [frac, alpha] of [show(rel, T1 - 0.1, 0.1, 0.06, 0.22), show(rel, T2, 0.02, 0.05, 0.3)]) {
          if (alpha <= 0) continue;
          ctx.globalCompositeOperation = "lighter";
          for (const b of l.b) {
            const f = b.from === undefined ? frac : Math.max(0, (frac - b.from) / (1 - b.from));
            if (f > 0.02) stroke(b.pts, f, alpha * (b.w < 1 ? 0.6 : 1), b.w * 1.4);
          }
          ctx.globalCompositeOperation = "source-over";
        }
      }

      // cercul de încărcare din jurul fulgerului
      if (incarcatVazut > 0.01) {
        const R = 96 * z;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, 6.283);
        ctx.strokeStyle = `rgba(${C},0.12)`;
        ctx.lineWidth = 4 * z;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.min(1, incarcatVazut / 3) * 6.283);
        ctx.shadowColor = `rgba(${C},1)`;
        ctx.shadowBlur = 16 * z;
        ctx.strokeStyle = `rgba(${CORE},0.95)`;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // fulgerul apare unde a lovit
      const k = Math.min(1, Math.max(0, (el - T1) / 0.35));
      if (k > 0) {
        const pop = (1 + 0.18 * (1 - k) * (1 - k)) * (1 + sp);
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
        ctx.shadowBlur = (26 + 30 * Math.min(1, glow) + 22 * Math.min(1, caldura)) * z;
        ctx.fillStyle = FILL;
        ctx.fill();
        ctx.shadowBlur = 0;
        const hot = Math.min(1, Math.max(0, 1 - (el - T1) * 1.4) + Math.max(0, caldura - 0.5));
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
            arc(p, to, { rough: crawl ? 18 * z : L * 0.45, crawl });
            // fiecare scânteie se aude, cât timp se vede fulgerul
            if (j === 0) sunetScanteie(crawl ? 0.2 : (L / z - 40) / 85);
          }
          next = 0.35 + rnd() * 1.1;
        }
      }
      ctx.globalCompositeOperation = "lighter";
      arcs = arcs.filter((a) => el - a.born < a.life);
      for (const a of arcs) {
        if (el < a.born) continue;
        if (!a.pornit) {
          a.pornit = true;
          if (a.flash) flash = Math.max(flash, a.flash);
        }
        if (!a.pts || rnd() < 0.45) a.pts = bolt(a.from[0], a.from[1], a.to[0], a.to[1], a.rough, 5, a.branch ?? (!a.crawl && rnd() < 0.5));
        const life = 1 - (el - a.born) / a.life;
        const fl = (0.55 + 0.45 * rnd()) * Math.min(1, life * 2.5);
        for (const b of a.pts) stroke(b.pts, 1, fl * (b.w < 1 ? 0.55 : 1), b.w * (a.crawl ? 0.7 : 0.9) * (a.gros ?? 1));
        if (!a.sparked && !a.crawl) {
          a.sparked = true;
          scantei(a.to[0], a.to[1], a.scantei ?? 6);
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

      const lumina = (x: number, y: number, a: number, R: number) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, `rgba(${FLASH},${a.toFixed(3)})`);
        g.addColorStop(1, `rgba(${FLASH},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      };
      if (flash > 0.01) lumina(cx, cy, flash, Math.hypot(W, H) * 0.7);
      if (lf > 0.01) lumina(fx, fy, lf, 140 * z);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("fulger-tema", schimba);
      if (z0) {
        z0.removeEventListener("pointerdown", jos);
        z0.removeEventListener("pointerup", sus);
        z0.removeEventListener("pointercancel", lasa);
        z0.removeEventListener("pointerleave", lasa);
        z0.removeEventListener("contextmenu", faraMeniu);
      }
    };
  }, [anchor, color, size, inline, zona]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${inline ? "absolute" : "fixed"} inset-0 z-20 h-full w-full`} />;
}
