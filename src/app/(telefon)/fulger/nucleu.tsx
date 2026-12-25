"use client";

import { FisaButon } from "./fisa";
import { CatTeStie, type Provocare } from "./legatura";

// Nucleul de memorie: un creier din particule. Forma e acolo de la început (gri);
// fiecare amintire adevărată aprinde un grup de particule. Verde = felul tău (rămâne),
// albastru = ce știe din conversații (pleacă odată cu ele). Amintirile care țin
// una de alta sunt legate prin fire pe care circulă lumină. Aici doar te uiți: nu se șterge nimic.

import { useCallback, useEffect, useRef, useState } from "react";
import { hexTema, rgb } from "./tema";
import { convDin, nrConv, type ConvId } from "@/lib/conversatii";

type Item = { id: string; fel: "p" | "c"; text: string; conv?: ConvId; at: number };
type Data = { items: Item[]; legaturi: [string, string][]; lucrez: boolean };
type Filter = "toate" | "p" | "c";

/** Culoarea temei (amintirile de personalitate); se citește când pornește desenul. */
let LIME = [198, 255, 74];
const BLUE = [143, 168, 255];

/** Generator de numere pseudo-aleatoare, ca forma să iasă la fel de fiecare dată. */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

type Brain = { pts: Float32Array; n: number; cortex: number; from: Float32Array; delay: Float32Array; size: Float32Array; phase: Float32Array };
let brainCache: Brain | null = null;

/** Creierul: două emisfere cu circumvoluții, cerebel și trunchi, toate din particule. */
function brain(): Brain {
  if (brainCache) return brainCache;
  const rnd = rng(11);
  const list: number[][] = [];
  const fold = (u: number, v: number, side: number) =>
    Math.sin(u * 12 + Math.sin(v * 6 + side * 1.3) * 2.4 + Math.cos(u * 3 + v * 2) * 1.2) * Math.cos(v * 10 + Math.sin(u * 5) * 1.8);
  for (const side of [-1, 1]) {
    let k = 0;
    while (k < 1300) {
      const u = rnd() * Math.PI * 2;
      const v = Math.acos(2 * rnd() - 1);
      const f = fold(u, v, side);
      if (rnd() > (Math.abs(f) < 0.28 ? 1 : 0.22)) continue;
      const x = Math.sin(v) * Math.cos(u), y = Math.cos(v), z = Math.sin(v) * Math.sin(u);
      const inner = rnd() < 0.12 ? 0.6 + rnd() * 0.35 : 1;
      const g = (1 + 0.045 * Math.cos(f * 3)) * inner;
      let px = x * 0.42 * g, py = y * 0.58 * g;
      const pz = z * 0.9 * g;
      if (py < -0.16) py = -0.16 + (py + 0.16) * 0.5;
      if (pz > 0.45) py *= 1 - (pz - 0.45) * 0.35;
      if (pz < -0.35 && py < 0) py += (-0.35 - pz) * 0.25;
      if (px * side < -0.33) continue;
      k++;
      px += side * 0.41;
      list.push([px, py + 0.07, pz]);
    }
  }
  const cortex = list.length;
  for (let i = 0; i < 250; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1);
    const f = 1 + 0.08 * Math.sin(v * 26);
    list.push([Math.sin(v) * Math.cos(u) * 0.38 * f, -0.36 + Math.cos(v) * 0.15 * f, -0.6 + Math.sin(v) * Math.sin(u) * 0.2 * f]);
  }
  for (let i = 0; i < 85; i++) {
    const a = rnd() * Math.PI * 2, h = rnd();
    list.push([Math.cos(a) * 0.08, -0.3 - h * 0.42, -0.3 + Math.sin(a) * 0.08 - h * 0.06]);
  }
  const n = list.length;
  const pts = new Float32Array(n * 3), from = new Float32Array(n * 3), delay = new Float32Array(n), size = new Float32Array(n), phase = new Float32Array(n);
  list.forEach((p, i) => {
    pts.set(p, i * 3);
    const a = rnd() * Math.PI * 2, b = Math.acos(2 * rnd() - 1), r = 1.6 + rnd();
    from.set([Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r], i * 3);
    delay[i] = rnd() * 0.55;
    size[i] = 0.7 + rnd() * 0.9;
    phase[i] = rnd() * Math.PI * 2;
  });
  return (brainCache = { pts, n, cortex, from, delay, size, phase });
}

type Layout = { seeds: Float32Array; owner: Int16Array; near: Int16Array; mesh: number[] };

/** Fiecare amintire își are locul ei pe creier (același de fiecare dată) și ia particulele din jur. */
function layout(items: Item[]): Layout {
  const b = brain();
  const m = items.length;
  const seeds = new Float32Array(m * 3);
  const minD = m <= 28 ? 0.085 : (0.085 * 28) / m;
  const placed: number[] = [];
  items.forEach((it, k) => {
    const r = rng(hashStr(it.id));
    let pick = 0;
    for (let tries = 0; tries < 300; tries++) {
      const i = Math.floor(r() * b.cortex);
      pick = i;
      let ok = true;
      for (const j of placed) {
        const dx = b.pts[i * 3] - seeds[j * 3], dy = b.pts[i * 3 + 1] - seeds[j * 3 + 1], dz = b.pts[i * 3 + 2] - seeds[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < minD) { ok = false; break; }
      }
      if (ok) break;
    }
    seeds.set([b.pts[pick * 3], b.pts[pick * 3 + 1], b.pts[pick * 3 + 2]], k * 3);
    placed.push(k);
  });
  const reach = Math.min(0.034, minD * 0.4);
  // near = amintirea cea mai apropiată (culoarea la deschidere, ca în varianta 1);
  // owner = doar particulele din jurul ei, care rămân aprinse după aceea
  const owner = new Int16Array(b.n).fill(-1);
  const near = new Int16Array(b.n).fill(-1);
  for (let i = 0; i < b.n; i++) {
    let best = -1, bd = Infinity;
    for (let j = 0; j < m; j++) {
      const dx = b.pts[i * 3] - seeds[j * 3], dy = b.pts[i * 3 + 1] - seeds[j * 3 + 1], dz = b.pts[i * 3 + 2] - seeds[j * 3 + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) { bd = d; best = j; }
    }
    near[i] = best;
    owner[i] = bd < reach ? best : -1;
  }
  // plasa din interiorul fiecărei amintiri: fiecare particulă cu cele mai apropiate 2 surori
  const groups: number[][] = items.map(() => []);
  for (let i = 0; i < b.n; i++) if (owner[i] >= 0) groups[owner[i]].push(i);
  const mesh: number[] = [];
  for (const g of groups) {
    for (const i of g) {
      const near = g
        .filter((j) => j !== i)
        .map((j) => {
          const dx = b.pts[i * 3] - b.pts[j * 3], dy = b.pts[i * 3 + 1] - b.pts[j * 3 + 1], dz = b.pts[i * 3 + 2] - b.pts[j * 3 + 2];
          return [j, dx * dx + dy * dy + dz * dz];
        })
        .sort((x, y) => x[1] - y[1])
        .slice(0, 2);
      for (const [j, d] of near) if (i < j && d < 0.012) mesh.push(i, j);
    }
  }
  return { seeds, owner, near, mesh };
}

function when(at: number) {
  const days = Math.floor((Date.now() - at) / 86_400_000);
  if (days <= 0) return "azi";
  if (days === 1) return "ieri";
  if (days < 7) return `acum ${days} zile`;
  if (days < 14) return "acum o săptămână";
  if (days < 31) return `acum ${Math.round(days / 7)} săptămâni`;
  return days < 60 ? "acum o lună" : `acum ${Math.round(days / 30)} luni`;
}

export function Nucleu(props: { onBack: () => void; invata: boolean; onSpune?: (p: Provocare) => void }) {
  const box = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("toate");

  // tot ce desenează bucla, ținut în afara lui React ca să meargă lin
  const live = useRef({
    items: [] as Item[],
    rel: [] as [number, number][],
    lay: null as Layout | null,
    alpha: [] as number[],
    sel: -1,
    filter: "toate" as Filter,
    rotY: 0.6,
    rotX: -0.25,
    vel: 0.0035,
    /** Apăsat pe creier: stă pe loc până atunci (sau până îl învârți tu). */
    holdUntil: 0,
    drag: null as null | { x: number; y: number; sx: number; sy: number },
    t0: 0,
    burst: { t: -10, k: -1 },
    proj: new Float32Array(0),
    W: 0,
    H: 0,
  });

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onBack();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props.onBack]);

  // citește harta; cât timp se uită prin conversații, mai întreabă din când în când
  useEffect(() => {
    let stop = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const res = await fetch("/api/fulger/nucleu", { cache: "no-store" });
        const d = (await res.json()) as Data & { error?: string };
        if (stop) return;
        if (!res.ok) setErr(d.error ?? "Nu am putut citi memoria acum.");
        else setErr("");
        setData({ items: d.items ?? [], legaturi: d.legaturi ?? [], lucrez: !!d.lucrez });
        if (d.lucrez && tries++ < 50) timer = setTimeout(load, 3000);
      } catch {
        if (!stop) setErr("Nu am putut citi memoria acum.");
      }
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  // amintirile noi se aprind treptat; cele vechi își păstrează locul
  useEffect(() => {
    if (!data) return;
    const L = live.current;
    const old = new Map(L.items.map((it, i) => [it.id, L.alpha[i] ?? 0]));
    const items = [...data.items].sort((a, b) => a.at - b.at);
    const idx = new Map(items.map((it, i) => [it.id, i]));
    L.items = items;
    L.alpha = items.map((it) => old.get(it.id) ?? 0);
    L.rel = data.legaturi.map(([a, b]) => [idx.get(a) ?? -1, idx.get(b) ?? -1] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0);
    L.lay = layout(items);
    if (!L.t0) L.t0 = performance.now();
  }, [data]);

  useEffect(() => {
    const L = live.current;
    L.sel = sel ? L.items.findIndex((i) => i.id === sel) : -1;
    if (L.sel >= 0) L.burst = { t: performance.now() / 1000, k: L.sel };
  }, [sel]);
  useEffect(() => {
    live.current.filter = filter;
  }, [filter]);

  // bucla de desen
  useEffect(() => {
    LIME = rgb(hexTema());
    const L = live.current;
    const b = brain();
    L.proj = new Float32Array(b.n * 3);
    if (!L.t0) L.t0 = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) L.t0 -= 5000;
    let raf = 0;
    let last = 0;
    const sizeUp = () => {
      const c = cv.current, w = wrap.current;
      if (!c || !w) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      L.W = w.clientWidth;
      L.H = w.clientHeight;
      c.width = Math.round(L.W * dpr);
      c.height = Math.round(L.H * dpr);
      c.style.width = `${L.W}px`;
      c.style.height = `${L.H}px`;
    };
    sizeUp();
    const ro = new ResizeObserver(sizeUp);
    if (wrap.current) ro.observe(wrap.current);

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const c = cv.current;
      if (!c || !L.W) return;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const dpr = c.width / L.W;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = L.W, H = L.H;
      ctx.clearRect(0, 0, W, H);
      const el = (t - L.t0) / 1000;
      const sec = t / 1000;
      const S = Math.min(W * 0.43, H * 0.52);
      const items = L.items, lay = L.lay;
      const m = items.length;

      // rotire singură, cu inerție după ce o învârți tu
      if (!L.drag && performance.now() >= L.holdUntil) {
        L.rotY += L.vel * (still ? 0.3 : 1);
        L.vel += (0.0035 - L.vel) * 0.02;
      }
      // amintirile sunt aprinse de la început; una nouă (venită între timp) se aprinde treptat
      for (let k = 0; k < m; k++) L.alpha[k] += (1 - L.alpha[k]) * Math.min(1, dt * 3);
      // deschiderea (varianta 1): tot creierul colorat; apoi rămân aprinse doar amintirile, legate între ele
      const intro = still ? 0 : el < 2.4 ? 1 : Math.max(0, 1 - (el - 2.4) / 1.3);
      const A = L.alpha;
      const cy = Math.cos(L.rotY), sy = Math.sin(L.rotY), cx = Math.cos(L.rotX), sx = Math.sin(L.rotX);
      const P = (x: number, y: number, z: number): [number, number, number, number] => {
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        const persp = 3.4 / Math.max(0.6, 3.4 + z2);
        return [W / 2 + x1 * S * persp, H / 2 - y2 * S * persp + 4, persp, z2];
      };

      const glow = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, S * 1.15);
      glow.addColorStop(0, `rgba(${LIME.join(",")},0.06)`);
      glow.addColorStop(0.6, "rgba(143,168,255,0.035)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      const match = (k: number) => L.filter === "toate" || items[k].fel === L.filter;
      const dimOf = (k: number) => (match(k) ? 1 : 0.12) * (L.sel >= 0 && L.sel !== k ? 0.45 : 1);
      const bk = L.burst.k, bt = sec - L.burst.t;
      const bAmp = bk >= 0 && bt < 1.6 ? Math.exp(-bt * 3) * Math.sin(bt * 14) * 0.12 : 0;

      // particulele: zboară din toate părțile și se adună în creier, apoi respiră ușor
      const proj = L.proj;
      for (let i = 0; i < b.n; i++) {
        let k = Math.min(1, Math.max(0, (el - b.delay[i]) / 1.4));
        k = 1 - Math.pow(1 - k, 3);
        const o = lay ? lay.owner[i] : -1;
        const br = 0.006 * Math.sin(sec * 1.3 + b.phase[i]);
        let x = b.pts[i * 3] * (1 + br), y = b.pts[i * 3 + 1] * (1 + br), z = b.pts[i * 3 + 2] * (1 + br);
        if (bAmp && o === bk && lay) {
          x += (x - lay.seeds[bk * 3]) * bAmp * 6;
          y += (y - lay.seeds[bk * 3 + 1]) * bAmp * 6;
          z += (z - lay.seeds[bk * 3 + 2]) * bAmp * 6;
        }
        x = b.from[i * 3] + (x - b.from[i * 3]) * k;
        y = b.from[i * 3 + 1] + (y - b.from[i * 3 + 1]) * k;
        z = b.from[i * 3 + 2] + (z - b.from[i * 3 + 2]) * k;
        const [X, Y, persp, z2] = P(x, y, z);
        proj[i * 3] = X;
        proj[i * 3 + 1] = Y;
        proj[i * 3 + 2] = persp;
        const depth = 0.45 + 0.55 * (1 - (z2 + 1.1) / 2.2);
        const nn = lay ? lay.near[i] : -1;
        const a = o >= 0 ? Math.max(A[o], intro) : nn >= 0 ? intro : 0;
        const c = o >= 0 ? o : nn;
        const ghost = 0.12 * depth * (1 - a) * (0.35 + 0.65 * k);
        if (ghost > 0.004) {
          ctx.fillStyle = `rgba(244,244,241,${ghost.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(X, Y, Math.max(0.2, b.size[i] * persp * 0.85), 0, 6.283);
          ctx.fill();
        }
        if (a > 0.01 && c >= 0) {
          const col = items[c].fel === "p" ? LIME : BLUE;
          const me = L.sel === c && o >= 0;
          const pulse = me ? 0.75 + 0.25 * Math.sin(sec * 5) : 1;
          const al = Math.min(1, (o >= 0 ? 0.85 : 0.75) * depth * a * (0.35 + 0.65 * k) * dimOf(c) * pulse * (me ? 1.25 : 1));
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(X, Y, Math.max(0.2, b.size[i] * persp * (me ? 1.7 : 1.15)), 0, 6.283);
          ctx.fill();
        }
      }

      if (lay) {
        // plasa din interiorul amintirilor
        ctx.lineWidth = 0.6;
        for (let q = 0; q < lay.mesh.length; q += 2) {
          const i = lay.mesh[q], j = lay.mesh[q + 1];
          const o = lay.owner[i];
          const a = A[o] * dimOf(o) * (1 - intro);
          if (a < 0.02) continue;
          const col = items[o].fel === "p" ? LIME : BLUE;
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.22 * a).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(proj[i * 3], proj[i * 3 + 1]);
          ctx.lineTo(proj[j * 3], proj[j * 3 + 1]);
          ctx.stroke();
        }
        // legăturile dintre amintiri: arce prin interior, cu un puls de lumină care circulă
        L.rel.forEach(([a, c2], r) => {
          let k = Math.min(A[a], A[c2]) * Math.min(1, Math.max(0, (el - 3 - r * 0.05) / 0.8));
          if (L.sel >= 0) k *= a === L.sel || c2 === L.sel ? 1.4 : 0.25;
          k *= Math.max(dimOf(a), dimOf(c2)) > 0.5 ? 1 : 0.3;
          if (k < 0.02) return;
          const s = lay.seeds;
          const p0 = P(s[a * 3], s[a * 3 + 1], s[a * 3 + 2]);
          const pm = P((s[a * 3] + s[c2 * 3]) * 0.36, (s[a * 3 + 1] + s[c2 * 3 + 1]) * 0.36, (s[a * 3 + 2] + s[c2 * 3 + 2]) * 0.36);
          const p2 = P(s[c2 * 3], s[c2 * 3 + 1], s[c2 * 3 + 2]);
          const ca = items[a].fel === "p" ? LIME : BLUE, cb = items[c2].fel === "p" ? LIME : BLUE;
          const qx = 2 * pm[0] - (p0[0] + p2[0]) / 2, qy = 2 * pm[1] - (p0[1] + p2[1]) / 2;
          const g = ctx.createLinearGradient(p0[0], p0[1], p2[0], p2[1]);
          g.addColorStop(0, `rgba(${ca[0]},${ca[1]},${ca[2]},${Math.min(0.8, 0.5 * k).toFixed(3)})`);
          g.addColorStop(1, `rgba(${cb[0]},${cb[1]},${cb[2]},${Math.min(0.8, 0.5 * k).toFixed(3)})`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(p0[0], p0[1]);
          ctx.quadraticCurveTo(qx, qy, p2[0], p2[1]);
          ctx.stroke();
          const u = (sec / 1.6 + r * 0.37) % 1;
          const bx = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * qx + u * u * p2[0];
          const by = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * qy + u * u * p2[1];
          ctx.fillStyle = `rgba(244,244,241,${Math.min(1, 0.85 * k).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx, by, 1.6, 0, 6.283);
          ctx.fill();
        });
      }
      ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const pickAt = useCallback((px: number, py: number) => {
    const L = live.current;
    const lay = L.lay;
    if (!lay) return;
    let best = -1, bd = 24 * 24;
    for (let i = 0; i < lay.owner.length; i++) {
      const o = lay.owner[i];
      if (o < 0 || (L.alpha[o] ?? 0) < 0.3) continue;
      const d = (L.proj[i * 3] - px) ** 2 + (L.proj[i * 3 + 1] - py) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    setSel(best >= 0 ? L.items[best].id : null);
  }, []);

  const items = data?.items ?? [];
  const nP = items.filter((i) => i.fel === "p").length;
  const nC = items.length - nP;
  const nL = data?.legaturi.length ?? 0;
  const s = sel ? items.find((i) => i.id === sel) ?? null : null;
  const linked = s
    ? (data?.legaturi ?? [])
        .filter(([a, b]) => a === s.id || b === s.id)
        .map(([a, b]) => items.find((i) => i.id === (a === s.id ? b : a)))
        .filter((x): x is Item => !!x)
        .slice(0, 4)
    : [];
  const chip = (key: Filter, label: string, dot?: string) => (
    <button
      key={key}
      onClick={() => {
        setFilter(key);
        setSel(null);
      }}
      aria-pressed={filter === key}
      className={`flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium ${
        filter === key ? "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8]"
      }`}
    >
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} aria-hidden />}
      {label}
    </button>
  );

  return (
    <section
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Nucleu memorie"
      className="fg-page absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#0E0E0D] outline-none"
    >
      <header className="flex items-center gap-2 pt-[max(12px,env(safe-area-inset-top))] pr-3 pb-1 pl-2">
        <button onClick={props.onBack} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2 className="flex-1 text-xl font-semibold">Nucleu memorie</h2>
        <button
          onClick={() => {
            live.current.t0 = performance.now();
            live.current.alpha = live.current.alpha.map(() => 0);
            setSel(null);
          }}
          className="min-h-10 rounded-full border border-[#2A2A28] px-3.5 text-[13px] font-medium text-[#CFCFC8]"
        >
          Din nou
        </button>
      </header>
      <p className="px-5 text-[13px] text-[#A3A39C]">
        {data ? (items.length ? `${items.length} ${items.length === 1 ? "amintire" : "amintiri"} · trage cu degetul ca să-l învârți` : "Trage cu degetul ca să-l învârți") : "Se adună…"}
        {data?.lucrez && <span className="text-[#8FA8FF]"> · se uită prin conversații…</span>}
      </p>
      {props.onSpune && <CatTeStie onSpune={props.onSpune} />}

      <div
        ref={wrap}
        className="relative min-h-[240px] w-full flex-1 touch-none select-none"
        onPointerDown={(e) => {
          live.current.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }}
        onPointerMove={(e) => {
          const L = live.current, d = L.drag;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) >= 8) L.holdUntil = 0;
          L.rotY -= dx * 0.01;
          L.rotX = Math.max(-1.1, Math.min(1.1, L.rotX - dy * 0.008));
          L.vel = -dx * 0.01;
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={(e) => {
          const L = live.current, d = L.drag;
          L.drag = null;
          if (!d) return;
          if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) < 8) {
            const r = e.currentTarget.getBoundingClientRect();
            pickAt(e.clientX - r.left, e.clientY - r.top);
            // o apăsare îl oprește 3 secunde, ca să vezi ce ai atins; pornește apoi încet, singur
            L.holdUntil = performance.now() + 3000;
            L.vel = 0;
          }
        }}
        onPointerCancel={() => (live.current.drag = null)}
      >
        <canvas ref={cv} className="absolute inset-0" aria-label="Creierul lui Fulger, din particule. Fiecare grup aprins e o amintire." />
      </div>

      <div className="px-[18px] pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex flex-wrap gap-2">
          {chip("toate", "Toate")}
          {chip("p", "Personalitate", "var(--fg-acc)")}
          {chip("c", "Din conversații", "#8FA8FF")}
        </div>
        <FisaButon />
        <div className="rounded-[20px] border border-[#222220] bg-[#151514] p-4">
          {s ? (
            <>
              <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wide" style={{ color: s.fel === "p" ? "var(--fg-acc)" : "#8FA8FF" }}>
                <span className="size-2 rounded-full" style={{ background: s.fel === "p" ? "var(--fg-acc)" : "#8FA8FF" }} aria-hidden />
                {s.fel === "p" ? "PERSONALITATE" : "DIN CONVERSAȚII"}
              </p>
              <p className="mt-2 text-[16px] leading-snug">{s.text}</p>
              <p className="mt-1.5 text-[13px] text-[#8C8C85]">
                {s.fel === "p"
                  ? "Din felul în care îi scrii · rămâne"
                  : `Conversația ${nrConv(convDin(s.conv))} · ${when(s.at)} · pleacă dacă ștergi conversația`}
              </p>
              {linked.length > 0 && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <p className="text-[12px] text-[#8C8C85]">Legat de</p>
                  {linked.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setSel(l.id)}
                      className="flex min-h-9 items-center gap-2 rounded-xl border border-[#2A2A28] px-3 text-left text-[13px] text-[#CFCFC8]"
                    >
                      <span className="size-2 shrink-0 rounded-full" style={{ background: l.fel === "p" ? "var(--fg-acc)" : "#8FA8FF" }} aria-hidden />
                      <span className="truncate">{l.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : items.length ? (
            <>
              <p className="text-[14px] leading-snug text-[#CFCFC8]">Fiecare grup de particule e o amintire adevărată. Apasă pe creier ca să vezi ce ține minte acolo.</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#1C1C1B] px-3 py-2">
                  <p className="text-[18px] font-semibold text-[color:var(--fg-acc)] tabular-nums">{nP}</p>
                  <p className="text-[11px] text-[#8C8C85]">personalitate</p>
                </div>
                <div className="rounded-xl bg-[#1C1C1B] px-3 py-2">
                  <p className="text-[18px] font-semibold text-[#8FA8FF] tabular-nums">{data?.lucrez && !nC ? "…" : nC}</p>
                  <p className="text-[11px] text-[#8C8C85]">din conversații</p>
                </div>
                <div className="rounded-xl bg-[#1C1C1B] px-3 py-2">
                  <p className="text-[18px] font-semibold tabular-nums">{data?.lucrez && !nL ? "…" : nL}</p>
                  <p className="text-[11px] text-[#8C8C85]">legături</p>
                </div>
              </div>
            </>
          ) : (
            <p className="text-[14px] leading-snug text-[#CFCFC8]">
              {err ||
                (data
                  ? "Încă n-are amintiri. Vorbește cu el: verdele crește din felul în care îi scrii, albastrul din ce îi povestești."
                  : "Se adună amintirile…")}
            </p>
          )}
          {!props.invata && (
            <p className="mt-2.5 text-[12px] leading-snug text-[#FFB39A]">„Învață cum vorbești” e oprit în Personalizează, așa că verdele nu mai crește.</p>
          )}
        </div>
        <p className="mt-2.5 text-center text-[12px] leading-snug text-[#8A8A83]">Verde: felul tău, rămâne. Albastru: din conversații, pleacă odată cu ele.</p>
      </div>
    </section>
  );
}
