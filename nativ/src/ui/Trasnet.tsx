// Fulgerul din chatul gol, ca pe site: un trăsnet lovește, apare fulgerul și din el sar descărcări electrice.
// Atingi oriunde în jur: sare un arc spre deget. Pe fulger îl încarci de 3 ori, apoi trăsnetul îl deblochează
// (ținut minte pe telefon). Deblocat: atingere scurtă = supraîncărcare, ținut apăsat = lanț de arcuri spre margini.
// Desenul e același ca pe site; strălucirea e făcută din câteva linii transparente puse una peste alta.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { sunetBubuit, sunetIncarca, sunetScanteie, sunetSpreDeget, sunetSupra, sunetTrasnet } from "@/lib/sunete";
import { useAccent } from "@/lib/theme";
import { tr } from "@/lib/limba";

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

/** O linie de desenat: drumul, culoarea (r,g,b), transparența și grosimea. */
type Linie = { d: string; c: string; a: number; w: number };
type Cadru = {
  linii: Linie[];
  scantei: { x: number; y: number; a: number }[];
  bolt: { d: string; k: number; pop: number; glow: number; hot: number } | null;
  inel: { arc: string; a: number } | null;
  flash: number;
  lf: number;
  fx: number;
  fy: number;
};

const BOLT: Pt[] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];
const S = 4.1;
const CHEIE = "fulger-deblocat";

const rgbDin = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
};
const spreAlb = ([r, g, b]: number[], t: number) => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t].map(Math.round).join(",");
const drum = (pts: Pt[], n = pts.length) => {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < n; i++) d += `L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  return d;
};

/** Zona chatului gol: fulgerul sus, dedesubt ce scrie în `children`. */
export function ChatGol({ still, children }: { still: boolean; children?: ReactNode }) {
  const acc = useAccent();
  const [dim, setDim] = useState({ W: 0, H: 0 });
  const [cadru, setCadru] = useState<Cadru | null>(null);
  const [vizibil, setVizibil] = useState(true);
  const [activ, setActiv] = useState(AppState.currentState === "active");
  const atinge = useRef<{ jos: (x: number, y: number) => void; sus: () => void; lasa: () => void } | null>(null);
  const deblocatSalvat = useRef<boolean | null>(null);
  const [gataCitit, setGataCitit] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setVizibil(true);
      return () => setVizibil(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActiv(s === "active"));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    void AsyncStorage.getItem(CHEIE)
      .then((v) => (deblocatSalvat.current = v === "1"))
      .catch(() => (deblocatSalvat.current = false))
      .finally(() => setGataCitit(true));
  }, []);

  const { W, H } = dim;
  const cx = W / 2;
  const cy = Math.max(110, Math.min(H * 0.38, H / 2 - 40));

  useEffect(() => {
    if (!W || !H || !gataCitit) return;
    // culorile: baza temei și nuanțele ei spre alb (miezul, scânteile, lumina)
    const c = rgbDin(acc);
    const CC = c.join(","), CORE = spreAlb(c, 0.8), SPARK = spreAlb(c, 0.4);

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

    let linii: Linie[] = [];
    /** Ca pe site (pe Android): strălucirea din trei linii transparente, apoi miezul. */
    const stroke = (pts: Pt[], frac: number, alpha: number, width: number) => {
      const n = Math.max(2, Math.floor(pts.length * frac));
      const d = drum(pts, n);
      for (const [lw, al] of [[13, 0.06], [7.5, 0.15], [4, 0.5]] as const) linii.push({ d, c: CC, a: al * alpha, w: width * lw });
      linii.push({ d, c: CORE, a: alpha, w: width * 1.6 });
    };

    const poly: Pt[] = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S]);
    const polyD = drum(poly) + "Z";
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

    const t0 = Date.now();
    let el = 0, last = 0, next = 1.1, raf = 0;
    let arcs: Arc[] = [];
    let sparks: Spark[] = [];
    let lovituri: Lovitura[] = [{ b: null, t: 0, lovit: false, al2: false, intro: true, deblocheaza: false }];
    let flash = 0, lf = 0, fx = 0, fy = 0;
    let sp = 0, sv = 0, caldura = 0;
    let incarcat = 0, incarcatVazut = 0, asteapta = 0, ultimaIncarcare = 0;
    let deblocat = !!deblocatSalvat.current;
    let tine = false, tineFacut = false, tineUrm = 0;

    const arc = (from: Pt, to: Pt, o: Partial<Arc> & { peste?: number } = {}) => {
      const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
      arcs.push({ crawl: false, rough: L * 0.45, life: 0.16 + rnd() * 0.22, ...o, from, to, born: el + (o.peste ?? 0), pts: null });
    };
    const scantei = (x: number, y: number, n: number, v = 1) => {
      for (let i = 0; i < n; i++) {
        const g = rnd() * 6.283, s = (30 + rnd() * 70) * v;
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
      if (!still) for (let i = 0; i < 2 + incarcat * 2; i++) arc(edge(), edge(), { crawl: true, rough: 18, life: 0.2 + rnd() * 0.2 });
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
          const p = edge(), ang = Math.atan2(p[1] - cy, p[0] - cx) + (rnd() - 0.5) * 0.6, L = 90 + rnd() * 160;
          arc(p, [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L], { life: 0.25 + rnd() * 0.3, rough: L * 0.5, branch: true, gros: 1.2, scantei: 8 });
        }
        scantei(cx, cy, 30, 2.2);
      }
      sunetSupra();
    };
    const lant = () => {
      const tinte = (
        [
          [-10, cy - H * (0.05 + rnd() * 0.15)],
          [W + 10, cy - H * (0.05 + rnd() * 0.15)],
          [W * (0.15 + rnd() * 0.7), -10],
          [rnd() < 0.5 ? -10 : W + 10, cy + H * (0.2 + rnd() * 0.2)],
        ] as Pt[]
      ).sort(() => rnd() - 0.5);
      tinte.forEach((t, i) => {
        const from = spre(t[0], t[1]);
        if (!still) arc(from, t, { peste: i * 0.11, life: 0.42, rough: Math.hypot(t[0] - from[0], t[1] - from[1]) * 0.3, branch: true, gros: 1.3, flash: 0.22, scantei: 10 });
        sunetScanteie(0.8, i * 0.11);
      });
      caldura = Math.max(caldura, 1);
      sv += 2;
    };
    atinge.current = {
      jos: (x, y) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= 95) return spreDeget(x, y, d);
        if (!deblocat) return incarca();
        tine = true;
        tineFacut = false;
        tineUrm = el + 0.4;
      },
      sus: () => {
        if (!tine) return;
        tine = false;
        if (!tineFacut) supra();
      },
      lasa: () => {
        tine = false;
      },
    };

    const T1 = 0.25, T2 = 0.55;
    const show = (rel: number, start: number, grow: number, hold: number, fade: number): [number, number] => {
      if (rel < start) return [0, 0];
      const g = Math.min(1, (rel - start) / grow);
      if (rel < start + grow + hold) return [g, 1];
      const f = 1 - (rel - start - grow - hold) / fade;
      return f > 0 ? [1, f] : [0, 0];
    };

    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (last && now - last < 24) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      el = still ? 10 + (Date.now() - t0) / 1000 : (Date.now() - t0) / 1000;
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
      linii = [];

      // trăsnetele care lovesc, fiecare de două ori
      lovituri = lovituri.filter((l) => el - l.t < 1.2 || (still && l.intro));
      for (const l of lovituri) {
        const rel = still && l.intro ? 10 : el - l.t;
        if (!l.b) {
          const din = rnd();
          const [x0, y0] = din < 0.35 ? [W + 20, cy - H * (0.15 + rnd() * 0.15)] : din < 0.7 ? [-20, cy - H * (0.15 + rnd() * 0.15)] : [cx + (rnd() - 0.5) * W * 0.7, -20];
          l.b = bolt(x0, y0, cx + 2, cy - 4, Math.max(150, W * 0.4), 7, true);
        }
        if (!l.lovit && rel >= T1) {
          l.lovit = true;
          if (!still || !l.intro) {
            flash = Math.max(flash, 0.45);
            sunetTrasnet();
          }
          if (l.deblocheaza) {
            deblocat = true;
            deblocatSalvat.current = true;
            void AsyncStorage.setItem(CHEIE, "1").catch(() => {});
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
          for (const b of l.b) {
            const f = b.from === undefined ? frac : Math.max(0, (frac - b.from) / (1 - b.from));
            if (f > 0.02) stroke(b.pts, f, alpha * (b.w < 1 ? 0.6 : 1), b.w * 1.4);
          }
        }
      }

      // cercul de încărcare din jurul fulgerului
      let inel: Cadru["inel"] = null;
      if (incarcatVazut > 0.01) {
        const R = 96, u = Math.min(0.9999, incarcatVazut / 3), a0 = -Math.PI / 2, a1 = a0 + u * 6.283;
        inel = {
          arc: `M${cx} ${cy - R}A${R} ${R} 0 ${u > 0.5 ? 1 : 0} 1 ${(cx + Math.cos(a1) * R).toFixed(1)} ${(cy + Math.sin(a1) * R).toFixed(1)}`,
          a: Math.min(1, incarcatVazut),
        };
      }

      // fulgerul apare unde a lovit
      const k = Math.min(1, Math.max(0, (el - T1) / 0.35));
      let boltF: Cadru["bolt"] = null;
      if (k > 0) {
        const pop = (1 + 0.18 * (1 - k) * (1 - k)) * (1 + sp);
        const glow = Math.min(1.6, 0.5 + 0.12 * Math.sin(el * 2.2) + (arcs.length ? 0.25 : 0) + Math.max(0, 1.2 - (el - T1) * 1.5) + 0.4 * Math.min(1, caldura));
        const hot = Math.min(1, Math.max(0, 1 - (el - T1) * 1.4) + Math.max(0, caldura - 0.5));
        boltF = { d: polyD, k, pop, glow, hot };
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
            const L = 40 + rnd() * 85;
            const to: Pt = crawl ? edge() : [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L];
            arc(p, to, { rough: crawl ? 18 : L * 0.45, crawl });
            if (j === 0) sunetScanteie(crawl ? 0.2 : (L - 40) / 85);
          }
          next = 0.35 + rnd() * 1.1;
        }
      }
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
      const sc: Cadru["scantei"] = [];
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 60 * dt;
        sc.push({ x: s.x, y: s.y, a: 1 - (el - s.born) / s.life });
      }
      setCadru({ linii, scantei: sc, bolt: boltF, inel, flash, lf, fx, fy });
      // Cerut „mai puțină mișcare”: un singur cadru, liniștit, apoi doar când atingi.
      if (still && !arcs.length && !sparks.length && flash < 0.01 && lf < 0.01 && incarcatVazut < 0.01 && !tine) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    raf = requestAnimationFrame(step);
    const trezeste = atinge.current;
    atinge.current = {
      jos: (x, y) => {
        trezeste.jos(x, y);
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(step);
        }
      },
      sus: () => {
        trezeste.sus();
        if (!raf) raf = requestAnimationFrame(step);
      },
      lasa: trezeste.lasa,
    };
    if (!vizibil || !activ) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    return () => {
      cancelAnimationFrame(raf);
      atinge.current = null;
    };
  }, [W, H, cx, cy, acc, still, vizibil, activ, gataCitit]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - W) > 1 || Math.abs(height - H) > 1) setDim({ W: width, H: height });
  };
  const loc = (e: GestureResponderEvent) => [e.nativeEvent.locationX, e.nativeEvent.locationY] as const;
  const c = rgbDin(acc);
  const CC = c.join(","), FLASH = spreAlb(c, 0.65), HOT = spreAlb(c, 0.9), CORE = spreAlb(c, 0.8);
  const f = cadru;

  return (
    <View
      onLayout={onLayout}
      pointerEvents="box-only"
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => atinge.current?.jos(...loc(e))}
      onResponderRelease={() => atinge.current?.sus()}
      onResponderTerminate={() => atinge.current?.lasa()}
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}
      accessible
      accessibilityLabel={tr("Fulger. Atinge-l ca să-l încarci.")}
    >
      {W > 0 && f && (
        <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <RadialGradient id="tfl" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={`rgb(${FLASH})`} stopOpacity={1} />
              <Stop offset="1" stopColor={`rgb(${FLASH})`} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="tgl" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={`rgb(${CC})`} stopOpacity={0.55} />
              <Stop offset="0.45" stopColor={`rgb(${CC})`} stopOpacity={0.16} />
              <Stop offset="1" stopColor={`rgb(${CC})`} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {f.flash > 0.01 && <Circle cx={cx} cy={cy} r={Math.hypot(W, H) * 0.7} fill="url(#tfl)" opacity={f.flash} />}
          {f.lf > 0.01 && <Circle cx={f.fx} cy={f.fy} r={140} fill="url(#tfl)" opacity={f.lf} />}
          {f.inel && (
            <G opacity={f.inel.a}>
              <Circle cx={cx} cy={cy} r={96} stroke={`rgba(${CC},0.12)`} strokeWidth={4} fill="none" />
              <Path d={f.inel.arc} stroke={`rgba(${CC},0.35)`} strokeWidth={12} strokeLinecap="round" fill="none" />
              <Path d={f.inel.arc} stroke={`rgb(${CORE})`} strokeWidth={4} strokeLinecap="round" fill="none" />
            </G>
          )}
          {f.bolt && (
            <G opacity={f.bolt.k}>
              <Circle cx={cx} cy={cy} r={(80 + 40 * f.bolt.glow) * f.bolt.pop} fill="url(#tgl)" opacity={Math.min(1, 0.45 + 0.4 * f.bolt.glow)} />
              <G transform={`translate(${cx} ${cy}) scale(${f.bolt.pop.toFixed(3)}) translate(${-cx} ${-cy})`}>
                <Path d={f.bolt.d} fill="none" stroke={`rgba(${CC},0.18)`} strokeWidth={14} strokeLinejoin="round" />
                <Path d={f.bolt.d} fill="none" stroke={`rgba(${CC},0.35)`} strokeWidth={6} strokeLinejoin="round" />
                <Path d={f.bolt.d} fill={acc} />
                {f.bolt.hot > 0 && <Path d={f.bolt.d} fill={`rgb(${HOT})`} opacity={f.bolt.hot * 0.85} />}
              </G>
            </G>
          )}
          {f.linii.map((l, i) => (
            <Path key={i} d={l.d} fill="none" stroke={`rgb(${l.c})`} strokeOpacity={Math.max(0, Math.min(1, l.a))} strokeWidth={l.w} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {f.scantei.map((s, i) => (
            <Circle key={`s${i}`} cx={s.x} cy={s.y} r={1.4} fill={`rgb(${spreAlb(c, 0.4)})`} opacity={Math.max(0, s.a)} />
          ))}
        </Svg>
      )}
      <View pointerEvents="none" style={{ position: "absolute", left: 24, right: 24, top: cy + 78, alignItems: "center" }}>
        {children}
      </View>
    </View>
  );
}
