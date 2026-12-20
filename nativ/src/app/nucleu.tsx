// Nucleu memorie, ca pe site: un creier din particule. Forma e acolo de la început (gri);
// fiecare amintire adevărată aprinde un grup de particule. Accentul = felul tău (rămâne),
// albastru = ce știe din conversații (pleacă odată cu ele). Amintirile legate au fire cu un puls de lumină.
// Aici doar te uiți: nu se șterge nimic.
//
// Pe telefon desenul e făcut din câteva căi (particulele grupate după culoare și luminozitate), nu din mii de
// cercuri, și îl desenează placa grafică într-o singură imagine pe cadru, ca să meargă lin.
import { router, useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { AppState, PanResponder, Pressable, ScrollView, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Canvas, PaintStyle, Picture, Skia, StrokeCap, TileMode } from "@shopify/react-native-skia";
import { citesteNucleu, type Amintire } from "@/lib/legatura";
import { set, useStore, type ConvId, CONV_IDS } from "@/lib/store";
import { C, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { ICONS, Icon } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { CatTeStie } from "@/ui/Legatura";
import { T } from "@/ui/kit";
import { tr } from "@/lib/limba";

type Filter = "toate" | "p" | "c";
const BLUE = "#8FA8FF";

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

/** Creierul (aceeași formă ca pe site, cu mai puține particule): două emisfere, cerebel și trunchi. */
function brain(): Brain {
  if (brainCache) return brainCache;
  const rnd = rng(11);
  const list: number[][] = [];
  const fold = (u: number, v: number, side: number) =>
    Math.sin(u * 12 + Math.sin(v * 6 + side * 1.3) * 2.4 + Math.cos(u * 3 + v * 2) * 1.2) * Math.cos(v * 10 + Math.sin(u * 5) * 1.8);
  for (const side of [-1, 1]) {
    let k = 0;
    while (k < 560) {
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
  for (let i = 0; i < 110; i++) {
    const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1);
    const f = 1 + 0.08 * Math.sin(v * 26);
    list.push([Math.sin(v) * Math.cos(u) * 0.38 * f, -0.36 + Math.cos(v) * 0.15 * f, -0.6 + Math.sin(v) * Math.sin(u) * 0.2 * f]);
  }
  for (let i = 0; i < 40; i++) {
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
function layout(items: Amintire[]): Layout {
  const b = brain();
  const m = items.length;
  const seeds = new Float32Array(m * 3);
  const minD = m <= 28 ? 0.085 : (0.085 * 28) / m;
  items.forEach((it, k) => {
    const r = rng(hashStr(it.id));
    let pick = 0;
    for (let tries = 0; tries < 300; tries++) {
      const i = Math.floor(r() * b.cortex);
      pick = i;
      let ok = true;
      for (let j = 0; j < k; j++) {
        const dx = b.pts[i * 3] - seeds[j * 3], dy = b.pts[i * 3 + 1] - seeds[j * 3 + 1], dz = b.pts[i * 3 + 2] - seeds[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < minD) {
          ok = false;
          break;
        }
      }
      if (ok) break;
    }
    seeds.set([b.pts[pick * 3], b.pts[pick * 3 + 1], b.pts[pick * 3 + 2]], k * 3);
  });
  // mai puține particule decât pe site, deci fiecare amintire ia dintr-o rază puțin mai mare
  const reach = Math.min(0.05, minD * 0.55);
  const owner = new Int16Array(b.n).fill(-1);
  const near = new Int16Array(b.n).fill(-1);
  for (let i = 0; i < b.n; i++) {
    let best = -1, bd = Infinity;
    for (let j = 0; j < m; j++) {
      const dx = b.pts[i * 3] - seeds[j * 3], dy = b.pts[i * 3 + 1] - seeds[j * 3 + 1], dz = b.pts[i * 3 + 2] - seeds[j * 3 + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    near[i] = best;
    owner[i] = bd < reach ? best : -1;
  }
  const groups: number[][] = items.map(() => []);
  for (let i = 0; i < b.n; i++) if (owner[i] >= 0) groups[owner[i]].push(i);
  const mesh: number[] = [];
  for (const g of groups) {
    for (const i of g) {
      const cl = g
        .filter((j) => j !== i)
        .map((j) => {
          const dx = b.pts[i * 3] - b.pts[j * 3], dy = b.pts[i * 3 + 1] - b.pts[j * 3 + 1], dz = b.pts[i * 3 + 2] - b.pts[j * 3 + 2];
          return [j, dx * dx + dy * dy + dz * dz];
        })
        .sort((x, y) => x[1] - y[1])
        .slice(0, 2);
      for (const [j, d] of cl) if (i < j && d < 0.02) mesh.push(i, j);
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
const nrConv = (c?: string) => Math.max(1, CONV_IDS.indexOf((c ?? "main") as ConvId) + 1);

/** Ce se desenează într-un cadru: câteva căi, nu mii de elemente. */
type Cadru = {
  ghost: string[];
  lit: { p: string[]; c: string[] };
  sel: string;
  selCol: string;
  selA: number;
  mesh: { p: string; c: string };
  rel: { d: string; col: string; a: number; bx: number; by: number }[];
};
const GHOST_A = [0.035, 0.07, 0.11];
const LIT_A = [0.25, 0.45, 0.65, 0.88];
const dot = (x: number, y: number) => `M${x.toFixed(1)} ${y.toFixed(1)}h0.1`;

type Live = {
  items: Amintire[];
  rel: [number, number][];
  lay: Layout | null;
  alpha: number[];
  sel: number;
  filter: Filter;
  rotY: number;
  rotX: number;
  vel: number;
  holdUntil: number;
  drag: null | { x: number; y: number; sx: number; sy: number };
  t0: number;
  burst: { t: number; k: number };
  proj: Float32Array;
  W: number;
  H: number;
  ox: number;
  oy: number;
};

const Desen = memo(function Desen({ f, W, H, acc }: { f: Cadru | null; W: number; H: number; acc: string }) {
  const pic = useMemo(() => {
    if (!W || !H) return null;
    const S = Math.min(W * 0.43, H * 0.52);
    const rec = Skia.PictureRecorder();
    const cv = rec.beginRecording(Skia.XYWHRect(0, 0, W, H));
    const fond = Skia.Paint();
    const cu = (hex: string, a: number) => {
      const c = Skia.Color(hex);
      c[3] = a;
      return c;
    };
    fond.setShader(Skia.Shader.MakeRadialGradient({ x: W / 2, y: H / 2 }, S * 1.15, [cu(acc, 0.07), cu(BLUE, 0.04), cu("#000000", 0)], [0, 0.6, 1], TileMode.Clamp));
    cv.drawRect(Skia.XYWHRect(0, 0, W, H), fond);
    if (f) {
      const p = Skia.Paint();
      p.setAntiAlias(true);
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeCap(StrokeCap.Round);
      const linie = (d: string, col: string, a: number, w: number) => {
        if (!d) return;
        const path = Skia.Path.MakeFromSVGString(d);
        if (!path) return;
        p.setColor(Skia.Color(col));
        p.setAlphaf(Math.max(0, Math.min(1, a)));
        p.setStrokeWidth(w);
        cv.drawPath(path, p);
      };
      f.ghost.forEach((d, i) => linie(d, "#F4F4F1", GHOST_A[i], 1.5));
      linie(f.mesh.p, acc, 0.22, 0.6);
      linie(f.mesh.c, BLUE, 0.22, 0.6);
      f.lit.p.forEach((d, i) => linie(d, acc, LIT_A[i], 2.3));
      f.lit.c.forEach((d, i) => linie(d, BLUE, LIT_A[i], 2.3));
      linie(f.sel, f.selCol, f.selA, 3.4);
      for (const r of f.rel) linie(r.d, r.col, Math.min(0.8, 0.5 * r.a), 1.1);
      const bila = Skia.Paint();
      bila.setAntiAlias(true);
      bila.setColor(Skia.Color("#F4F4F1"));
      for (const r of f.rel) {
        bila.setAlphaf(Math.min(1, 0.85 * r.a));
        cv.drawCircle(r.bx, r.by, 1.8, bila);
      }
    }
    return rec.finishRecordingAsPicture();
  }, [f, W, H, acc]);
  if (!pic) return null;
  return (
    <Canvas style={{ width: W, height: H }}>
      <Picture picture={pic} />
    </Canvas>
  );
});

/** Bucla de desen, separată de restul ecranului: doar ea se redesenează la fiecare cadru. */
function Creier({ L, acc, still, W: WW, H: HH }: { L: Live; acc: string; still: boolean; W: number; H: number }) {
  const [cadru, setCadru] = useState<Cadru | null>(null);
  const [vizibil, setVizibil] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setVizibil(true);
      return () => setVizibil(false);
    }, []),
  );
  const [activ, setActiv] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActiv(s === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!vizibil || !activ || !WW) return;
    const b = brain();
    if (!L.t0) L.t0 = Date.now();
    if (still && Date.now() - L.t0 < 5000) L.t0 -= 5000;
    let raf = 0;
    let last = 0;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (last && now - last < 31) return;
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
      last = now;
      const W = L.W, H = L.H;
      const t = Date.now();
      const el = (t - L.t0) / 1000;
      const sec = t / 1000;
      const S = Math.min(W * 0.43, H * 0.52);
      const items = L.items, lay = L.lay;
      const m = items.length;
      const f = 60 * dt; // rotirea e gândită pe 60 de cadre; aici sunt mai puține

      if (!L.drag && t >= L.holdUntil) {
        L.rotY += L.vel * (still ? 0.3 : 1) * f;
        L.vel += (0.0035 - L.vel) * Math.min(1, 0.02 * f);
      }
      for (let k = 0; k < m; k++) L.alpha[k] += (1 - L.alpha[k]) * Math.min(1, dt * 3);
      const intro = still ? 0 : el < 2.4 ? 1 : Math.max(0, 1 - (el - 2.4) / 1.3);
      const A = L.alpha;
      const cy = Math.cos(L.rotY), sy = Math.sin(L.rotY), cx = Math.cos(L.rotX), sx = Math.sin(L.rotX);
      const P = (x: number, y: number, z: number): [number, number, number, number] => {
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        const persp = 3.4 / Math.max(0.6, 3.4 + z2);
        return [W / 2 + x1 * S * persp, H / 2 - y2 * S * persp + 4, persp, z2];
      };
      const match = (k: number) => L.filter === "toate" || items[k].fel === L.filter;
      const dimOf = (k: number) => (match(k) ? 1 : 0.12) * (L.sel >= 0 && L.sel !== k ? 0.45 : 1);
      const bk = L.burst.k, bt = sec - L.burst.t;
      const bAmp = bk >= 0 && bt < 1.6 ? Math.exp(-bt * 3) * Math.sin(bt * 14) * 0.12 : 0;

      const ghost: string[][] = [[], [], []];
      const litP: string[][] = [[], [], [], []];
      const litC: string[][] = [[], [], [], []];
      const selPts: string[] = [];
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
        const a = o >= 0 ? Math.max(A[o] ?? 0, intro) : nn >= 0 ? intro : 0;
        const c = o >= 0 ? o : nn;
        const g = (depth * (1 - a) * (0.35 + 0.65 * k)) / 1; // 0…1
        if (g > 0.05) ghost[g > 0.66 ? 2 : g > 0.33 ? 1 : 0].push(dot(X, Y));
        if (a > 0.01 && c >= 0 && items[c]) {
          if (L.sel === c && o >= 0) {
            selPts.push(dot(X, Y));
            continue;
          }
          const al = Math.min(1, (o >= 0 ? 0.85 : 0.75) * depth * a * (0.35 + 0.65 * k) * dimOf(c));
          if (al < 0.08) continue;
          const bucket = al > 0.76 ? 3 : al > 0.55 ? 2 : al > 0.35 ? 1 : 0;
          (items[c].fel === "p" ? litP : litC)[bucket].push(dot(X, Y));
        }
      }

      const meshP: string[] = [];
      const meshC: string[] = [];
      const rel: Cadru["rel"] = [];
      if (lay && intro < 0.98) {
        for (let q = 0; q < lay.mesh.length; q += 2) {
          const i = lay.mesh[q], j = lay.mesh[q + 1];
          const o = lay.owner[i];
          if (!items[o] || (A[o] ?? 0) * dimOf(o) * (1 - intro) < 0.3) continue;
          (items[o].fel === "p" ? meshP : meshC).push(`M${proj[i * 3].toFixed(1)} ${proj[i * 3 + 1].toFixed(1)}L${proj[j * 3].toFixed(1)} ${proj[j * 3 + 1].toFixed(1)}`);
        }
        L.rel.forEach(([a, c2], r) => {
          let k = Math.min(A[a] ?? 0, A[c2] ?? 0) * Math.min(1, Math.max(0, (el - 3 - r * 0.05) / 0.8));
          if (L.sel >= 0) k *= a === L.sel || c2 === L.sel ? 1.4 : 0.25;
          k *= Math.max(dimOf(a), dimOf(c2)) > 0.5 ? 1 : 0.3;
          if (k < 0.02) return;
          const s = lay.seeds;
          const p0 = P(s[a * 3], s[a * 3 + 1], s[a * 3 + 2]);
          const pm = P((s[a * 3] + s[c2 * 3]) * 0.36, (s[a * 3 + 1] + s[c2 * 3 + 1]) * 0.36, (s[a * 3 + 2] + s[c2 * 3 + 2]) * 0.36);
          const p2 = P(s[c2 * 3], s[c2 * 3 + 1], s[c2 * 3 + 2]);
          const qx = 2 * pm[0] - (p0[0] + p2[0]) / 2, qy = 2 * pm[1] - (p0[1] + p2[1]) / 2;
          const u = still ? 0.5 : (sec / 1.6 + r * 0.37) % 1;
          const bx = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * qx + u * u * p2[0];
          const by = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * qy + u * u * p2[1];
          const same = items[a].fel === items[c2].fel;
          rel.push({
            d: `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`,
            col: same ? (items[a].fel === "p" ? acc : BLUE) : "#C9D3E8",
            a: k,
            bx,
            by,
          });
        });
      }
      const selItem = L.sel >= 0 ? items[L.sel] : null;
      setCadru({
        ghost: ghost.map((g) => g.join("")),
        lit: { p: litP.map((g) => g.join("")), c: litC.map((g) => g.join("")) },
        sel: selPts.join(""),
        selCol: selItem?.fel === "p" ? acc : BLUE,
        selA: still ? 1 : 0.75 + 0.25 * Math.sin(sec * 5),
        mesh: { p: meshP.join(""), c: meshC.join("") },
        rel,
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [vizibil, activ, WW, still, acc, L]);

  return (
    <View pointerEvents="none" style={{ flex: 1 }}>
      <Desen f={cadru} W={WW} H={HH} acc={acc} />
    </View>
  );
}

export default function NucleuEcran() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const invata = useStore((a) => a.profile.invata);
  const [items, setItems] = useState<Amintire[]>([]);
  const [legaturi, setLegaturi] = useState<[string, string][]>([]);
  const [incarcat, setIncarcat] = useState(false);
  const [lucrez, setLucrez] = useState(false);
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("toate");
  const [dim, setDim] = useState({ W: 0, H: 0 });
  const wrap = useRef<ComponentRef<typeof View>>(null);
  const L = useRef<Live>({
    items: [],
    rel: [],
    lay: null,
    alpha: [],
    sel: -1,
    filter: "toate",
    rotY: 0.6,
    rotX: -0.25,
    vel: 0.0035,
    holdUntil: 0,
    drag: null,
    t0: 0,
    burst: { t: -10, k: -1 },
    proj: new Float32Array(brain().n * 3),
    W: 0,
    H: 0,
    ox: 0,
    oy: 0,
  }).current;

  // citește harta; cât timp se uită prin conversații, mai întreabă din când în când
  useEffect(() => {
    let stop = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      const d = await citesteNucleu();
      if (stop) return;
      setIncarcat(true);
      if ("items" in d) {
        setErr("");
        setItems(d.items);
        setLegaturi(d.legaturi);
        setLucrez(d.lucrez);
        if (d.lucrez && tries++ < 50) timer = setTimeout(load, 3000);
      } else setErr(d.error);
    };
    void load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);

  // amintirile noi se aprind treptat; cele vechi își păstrează locul
  useEffect(() => {
    const old = new Map(L.items.map((it, i) => [it.id, L.alpha[i] ?? 0]));
    const sorted = [...items].sort((a, b) => a.at - b.at);
    const idx = new Map(sorted.map((it, i) => [it.id, i]));
    L.items = sorted;
    L.alpha = sorted.map((it) => old.get(it.id) ?? 0);
    L.rel = legaturi.map(([a, b]) => [idx.get(a) ?? -1, idx.get(b) ?? -1] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0).slice(0, 60);
    L.lay = layout(sorted);
    if (!L.t0) L.t0 = Date.now();
  }, [items, legaturi, L]);

  useEffect(() => {
    L.sel = sel ? L.items.findIndex((i) => i.id === sel) : -1;
    if (L.sel >= 0) L.burst = { t: Date.now() / 1000, k: L.sel };
  }, [sel, L]);
  useEffect(() => {
    L.filter = filter;
  }, [filter, L]);

  // bucla de desen: ~30 de cadre pe secundă, doar cât ecranul e deschis și aplicația e în față
  const pickAt = (px: number, py: number) => {
    const lay = L.lay;
    if (!lay) return;
    let best = -1, bd = 26 * 26;
    for (let i = 0; i < lay.owner.length; i++) {
      const o = lay.owner[i];
      if (o < 0 || (L.alpha[o] ?? 0) < 0.3) continue;
      const d = (L.proj[i * 3] - px) ** 2 + (L.proj[i * 3 + 1] - py) ** 2;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    if (best >= 0) void vibreaza("tick");
    setSel(best >= 0 ? L.items[best].id : null);
  };
  const pick = useRef(pickAt);
  pick.current = pickAt;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { pageX: x, pageY: y } = e.nativeEvent;
        L.drag = { x, y, sx: x, sy: y };
      },
      onPanResponderMove: (e) => {
        const d = L.drag;
        if (!d) return;
        const { pageX, pageY } = e.nativeEvent;
        const dx = pageX - d.x, dy = pageY - d.y;
        if (Math.abs(pageX - d.sx) + Math.abs(pageY - d.sy) >= 8) L.holdUntil = 0;
        L.rotY -= dx * 0.01;
        L.rotX = Math.max(-1.1, Math.min(1.1, L.rotX - dy * 0.008));
        L.vel = -dx * 0.01 * 0.5;
        d.x = pageX;
        d.y = pageY;
      },
      onPanResponderRelease: (e) => {
        const d = L.drag;
        L.drag = null;
        if (!d) return;
        const { pageX, pageY } = e.nativeEvent;
        if (Math.abs(pageX - d.sx) + Math.abs(pageY - d.sy) < 8) {
          pick.current(pageX - L.ox, pageY - L.oy);
          // o apăsare îl oprește 3 secunde, ca să vezi ce ai atins; pornește apoi încet, singur
          L.holdUntil = Date.now() + 3000;
          L.vel = 0;
        }
      },
      onPanResponderTerminate: () => {
        L.drag = null;
      },
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    L.W = Math.round(width);
    L.H = Math.round(height);
    setDim({ W: L.W, H: L.H });
    wrap.current?.measureInWindow((x, y) => {
      L.ox = x;
      L.oy = y;
    });
  };

  const nP = items.filter((i) => i.fel === "p").length;
  const nC = items.length - nP;
  const nL = legaturi.length;
  const s = sel ? items.find((i) => i.id === sel) ?? null : null;
  const linked = s
    ? legaturi
        .filter(([a, b]) => a === s.id || b === s.id)
        .map(([a, b]) => items.find((i) => i.id === (a === s.id ? b : a)))
        .filter((x): x is Amintire => !!x)
        .slice(0, 4)
    : [];
  const chip = (key: Filter, label: string, culoare?: string) => {
    const on = filter === key;
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => {
          setFilter(key);
          setSel(null);
        }}
        style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? C.text : C.edge, backgroundColor: on ? C.text : "transparent", paddingHorizontal: 14 }}
        hitSlop={{ top: 2, bottom: 2 }}
      >
        {culoare ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: culoare }} /> : null}
        <T weight="medium" style={{ fontSize: 13, color: on ? C.bg : C.soft }}>
          {label}
        </T>
      </Pressable>
    );
  };
  const culoare = (a: Amintire) => (a.fel === "p" ? acc : BLUE);
  // pe site e mereu „verde”; aici accentul urmează tema, deci îl numim așa doar când chiar e verde
  const verde = acc.toUpperCase() === "#C6FF4A";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 8, paddingRight: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Înapoi")} onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICONS.back} size={22} />
        </Pressable>
        <T weight="semibold" accessibilityRole="header" style={{ flex: 1, fontSize: 20 }}>
          Nucleu memorie
        </T>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            L.t0 = Date.now();
            L.alpha = L.alpha.map(() => 0);
            setSel(null);
          }}
          style={{ minHeight: 40, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 14 }}
          hitSlop={{ top: 2, bottom: 2 }}
        >
          <T weight="medium" style={{ fontSize: 13, color: C.soft }}>
            Din nou
          </T>
        </Pressable>
      </View>
      <T style={{ paddingHorizontal: 20, fontSize: 13, color: C.muted }}>
        {incarcat ? (items.length ? `${items.length} ${items.length === 1 ? "amintire" : "amintiri"} · trage cu degetul ca să-l învârți` : "Trage cu degetul ca să-l învârți") : "Se adună…"}
        {lucrez ? <T style={{ fontSize: 13, color: BLUE }}> · se uită prin conversații…</T> : null}
      </T>
      <CatTeStie
        onSpune={(p) => {
          set({ spune: p });
          router.back();
        }}
      />

      <View
        ref={wrap}
        onLayout={onLayout}
        {...pan.panHandlers}
        accessible
        accessibilityLabel={tr("Creierul lui Fulger, din particule. Fiecare grup aprins e o amintire.")}
        style={{ flex: 1, minHeight: 220, width: "100%" }}
      >
        <Creier L={L} acc={acc} still={still} W={dim.W} H={dim.H} />
      </View>

      <View style={{ paddingHorizontal: 18, paddingBottom: Math.max(16, insets.bottom) }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {chip("toate", "Toate")}
          {chip("p", "Personalitate", acc)}
          {chip("c", "Din conversații", BLUE)}
        </View>
        <View style={{ borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: "#151514", padding: 16, maxHeight: 260 }}>
          <ScrollView bounces={false}>
            {s ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: culoare(s) }} />
                  <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.6, color: culoare(s) }}>
                    {s.fel === "p" ? "PERSONALITATE" : "DIN CONVERSAȚII"}
                  </T>
                </View>
                <T style={{ marginTop: 8, fontSize: 16, lineHeight: 22 }}>{s.text}</T>
                <T style={{ marginTop: 6, fontSize: 13, color: "#8C8C85" }}>
                  {s.fel === "p" ? "Din felul în care îi scrii · rămâne" : `Conversația ${nrConv(s.conv)} · ${when(s.at)} · pleacă dacă ștergi conversația`}
                </T>
                {linked.length > 0 && (
                  <View style={{ marginTop: 12, gap: 6 }}>
                    <T style={{ fontSize: 12, color: "#8C8C85" }}>Legat de</T>
                    {linked.map((l) => (
                      <Pressable
                        key={l.id}
                        accessibilityRole="button"
                        onPress={() => setSel(l.id)}
                        style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 12 }}
                      >
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: culoare(l) }} />
                        <T numberOfLines={1} style={{ flex: 1, fontSize: 13, color: C.soft }}>
                          {l.text}
                        </T>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            ) : items.length ? (
              <>
                <T style={{ fontSize: 14, lineHeight: 19, color: C.soft }}>Fiecare grup de particule e o amintire adevărată. Apasă pe creier ca să vezi ce ține minte acolo.</T>
                <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
                  {[
                    { n: String(nP), t: "personalitate", c: acc },
                    { n: lucrez && !nC ? "…" : String(nC), t: "din conversații", c: BLUE },
                    { n: lucrez && !nL ? "…" : String(nL), t: "legături", c: C.text },
                  ].map((x) => (
                    <View key={x.t} style={{ flex: 1, borderRadius: 12, backgroundColor: "#1C1C1B", paddingHorizontal: 12, paddingVertical: 8 }}>
                      <T weight="semibold" style={{ fontSize: 18, color: x.c, fontVariant: ["tabular-nums"] }}>
                        {x.n}
                      </T>
                      <T style={{ fontSize: 11, color: "#8C8C85" }}>{x.t}</T>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <T style={{ fontSize: 14, lineHeight: 19, color: C.soft }}>
                {err ||
                  (incarcat
                    ? `Încă n-are amintiri. Vorbește cu el: ${verde ? "verdele" : "culoarea temei"} crește din felul în care îi scrii, albastrul din ce îi povestești.`
                    : "Se adună amintirile…")}
              </T>
            )}
            {!invata ? <T style={{ marginTop: 10, fontSize: 12, lineHeight: 17, color: "#FFB39A" }}>{`„Învață cum vorbești” e oprit în Personalizează, așa că ${verde ? "verdele nu mai crește" : "culoarea temei nu mai crește"}.`}</T> : null}
          </ScrollView>
        </View>
        <T style={{ marginTop: 10, textAlign: "center", fontSize: 12, lineHeight: 17, color: C.dim }}>
          {`${verde ? "Verde" : "Culoarea temei"}: felul tău, rămâne. Albastru: din conversații, pleacă odată cu ele.`}
        </T>
      </View>
    </View>
  );
}
