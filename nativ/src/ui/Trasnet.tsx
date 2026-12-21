// Fulgerul din chatul gol, ca pe site: un trăsnet lovește, apare fulgerul și din el sar descărcări electrice.
// Atingi oriunde în jur: sare un arc spre deget. Pe fulger îl încarci de 3 ori, apoi trăsnetul îl deblochează
// (ținut minte pe telefon). Deblocat: atingere scurtă = supraîncărcare, ținut apăsat = lanț de arcuri spre margini.
// Desenul e același ca pe site, cu aceeași lumină difuză. Totul se desenează pe placa grafică, într-o singură
// imagine pe cadru, ca să nu încarce restul ecranului.
// TrasnetInline: același trăsnet, mic, pe dala temei alese (ca pe site, „inline”): lovește dintr-un colț și scânteiază.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { AppState, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import {
  BlendMode,
  BlurStyle,
  PaintStyle,
  Skia,
  SkiaPictureView,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type ISkiaViewApi,
  type SkCanvas,
  type SkMaskFilter,
  type SkPicture,
} from "@shopify/react-native-skia";
import { sunetBubuit, sunetIncarca, sunetScanteie, sunetSpreDeget, sunetSupra, sunetTrasnet } from "@/lib/sunete";
import { useAccent } from "@/lib/theme";
import { tr } from "@/lib/limba";

type Pt = [number, number];

/** Fiecare cadru merge direct în vederea Skia (fără React), iar cadrul de dinainte se eliberează pe loc.
 *  Așa atingerile repezi nu mai încarcă ecranul: nimic nu se re-randează la fiecare cadru. */
function useCadre() {
  const ref = useRef<SkiaPictureView>(null);
  const prev = useRef<SkPicture | null>(null);
  const arata = useCallback((pic: SkPicture) => {
    const v = ref.current;
    const api = (globalThis as unknown as { SkiaViewApi?: ISkiaViewApi }).SkiaViewApi;
    if (v && api) {
      api.setJsiProperty(v.nativeId, "picture", pic);
      v.redraw();
    }
    prev.current?.dispose();
    prev.current = pic;
  }, []);
  useEffect(
    () => () => {
      prev.current?.dispose();
      prev.current = null;
    },
    [],
  );
  return { ref, arata };
}
/** Cel mult atâtea arcuri și scântei deodată: la zeci de atingeri pleacă cele mai vechi (nu se vede, dar nu sacadează). */
const MAX_ARCURI = 26;
const MAX_SCANTEI = 240;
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
const S = 4.1;
const CHEIE = "fulger-deblocat";

const rgbDin = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
};
const spreAlb = ([r, g, b]: number[], t: number) => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t].map(Math.round).join(",");

/** Uneltele de desen, comune: culorile temei, trăsnetul (linia frântă cu ramuri), pensula cu lumină difuză.
 *  `z` = cât de mic e fulgerul față de cel din chatul gol (1 = chatul gol; pe dala unei teme, ca pe site, size / 4.1). */
function unelte(W: number, H: number, acc: string, z: number) {
  // culorile: baza temei și nuanțele ei spre alb (miezul, scânteile, lumina)
  const c = rgbDin(acc);
  const culoare = (rgb: string) => Skia.Color(`rgb(${rgb})`);
  const CC = culoare(c.join(",")), CORE = culoare(spreAlb(c, 0.8)), SPARK = culoare(spreAlb(c, 0.4));
  const FLASH = spreAlb(c, 0.65), HOT = culoare(spreAlb(c, 0.9)), FILL = Skia.Color(acc);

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

  // Pensula și lumina difuză (aceeași ca umbra difuză de pe site; pe site e dată în „blur”, aici în sigma = blur / 2).
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  const blururi = new Map<number, SkMaskFilter>();
  const difuz = (blur: number) => {
    const k = Math.max(1, Math.round(blur));
    let m = blururi.get(k);
    if (!m) blururi.set(k, (m = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, k / 2, false)));
    return m;
  };
  const pune = (cul: ReturnType<typeof Skia.Color>, a: number, stil: PaintStyle, w = 0, blur = 0) => {
    paint.setColor(cul);
    paint.setAlphaf(Math.max(0, Math.min(1, a)));
    paint.setStyle(stil);
    paint.setStrokeWidth(w);
    paint.setMaskFilter(blur > 0 ? difuz(blur) : null);
  };
  const linie = (pts: Pt[], n = pts.length) => {
    const b = Skia.PathBuilder.Make();
    b.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) b.lineTo(pts[i][0], pts[i][1]);
    return b.detach();
  };
  const lumina = (cv: SkCanvas, x: number, y: number, a: number, R: number) => {
    const p = Skia.Paint();
    p.setShader(Skia.Shader.MakeRadialGradient({ x, y }, R, [Skia.Color(`rgba(${FLASH},${a.toFixed(3)})`), Skia.Color(`rgba(${FLASH},0)`)], null, TileMode.Clamp));
    cv.drawRect(Skia.XYWHRect(0, 0, W, H), p);
  };
  /** Ca pe site: o linie groasă cu lumină difuză, apoi miezul aproape alb. */
  const stroke = (cv: SkCanvas, pts: Pt[], frac: number, alpha: number, width: number) => {
    const n = Math.max(2, Math.floor(pts.length * frac));
    const p = linie(pts, n);
    const gros = width * 5 * Math.max(0.5, z), miez = width * 1.6 * Math.max(0.6, z);
    pune(CC, 0.35 * alpha * 0.9, PaintStyle.Stroke, gros, 18 * z);
    cv.drawPath(p, paint);
    pune(CC, 0.35 * alpha, PaintStyle.Stroke, gros);
    cv.drawPath(p, paint);
    pune(CC, alpha * 0.9, PaintStyle.Stroke, miez, 8 * z);
    cv.drawPath(p, paint);
    pune(CORE, alpha, PaintStyle.Stroke, miez);
    cv.drawPath(p, paint);
  };
  return { rnd, bolt, paint, pune, linie, lumina, stroke, CC, CORE, SPARK, HOT, FILL };
}

/** Desenul merge doar cât ecranul e în față și aplicația e deschisă. */
function usePornit() {
  const [vizibil, setVizibil] = useState(true);
  const [activ, setActiv] = useState(AppState.currentState === "active");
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
  return vizibil && activ;
}

/** Fulgerul de pe dala unei teme (ca pe site, „Trasnet inline”): un trăsnet lovește dintr-un colț de sus al dalei,
 *  apare fulgerul și rămâne să scânteieze. Pânza acoperă tot părintele (dala); fulgerul stă în `centru`.
 *  `still` (telefonul cere mai puțină mișcare): fără trăsnet și fără scântei, doar fulgerul cu lumina lui. */
export function TrasnetInline({ color, centru, size = 1.45, still }: { color: string; centru: { x: number; y: number } | null; size?: number; still: boolean }) {
  const [dim, setDim] = useState({ W: 0, H: 0 });
  const { ref: vedere, arata } = useCadre();
  const pornit = usePornit();
  const { W, H } = dim;
  const cx = centru?.x ?? W / 2;
  const cy = centru?.y ?? H / 2;
  const gata = W > 0 && !!centru;
  // ce s-a petrecut deja (trăsnetul de la început nu se repetă când revii pe ecran)
  const lovit = useRef(false);

  useEffect(() => {
    if (!gata || !pornit) return;
    const S = size, z = size / 4.1;
    const { rnd, bolt, paint, pune, lumina, stroke, CC, SPARK, HOT, FILL } = unelte(W, H, color, z);
    const rec = Skia.PictureRecorder();
    const cadru = Skia.XYWHRect(0, 0, W, H);
    const poly: Pt[] = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S]);
    const polyB = Skia.PathBuilder.Make();
    poly.forEach(([x, y], i) => (i ? polyB.lineTo(x, y) : polyB.moveTo(x, y)));
    polyB.close();
    const polyP = polyB.detach();
    const edge = (): Pt => {
      const i = Math.floor(rnd() * poly.length), a = poly[i], b = poly[(i + 1) % poly.length], u = rnd();
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    };

    const t0 = Date.now();
    // Revenit pe ecran: fulgerul e deja acolo, doar scânteile continuă.
    const dinainte = lovit.current ? 5 : 0;
    let el = 0, last = 0, next = 1.1, raf = 0;
    let arcs: Arc[] = [];
    let sparks: Spark[] = [];
    let lovituri: Lovitura[] = dinainte ? [] : [{ b: null, t: 0, lovit: false, al2: false, intro: true, deblocheaza: false }];
    let flash = 0, sp = 0, sv = 0;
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
      if (last && now - last < 12) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      el = (still ? 10 : dinainte) + (Date.now() - t0) / 1000;
      sv += (-300 * sp - 11 * sv) * dt;
      sp += sv * dt;
      flash *= Math.exp(-dt * 7);
      const cv = rec.beginRecording(cadru);

      lovituri = lovituri.filter((l) => el - l.t < 1.2 || (still && l.intro));
      for (const l of lovituri) {
        const rel = still ? 10 : el - l.t;
        if (!l.b) {
          // dintr-un colț de sus al dalei
          const [x0, y0] = rnd() < 0.5 ? [-6, -6] : [W + 6, -6];
          l.b = bolt(x0, y0, cx + 2 * z, cy - 4 * z, Math.max(24, W * 0.3), 6, true);
        }
        if (!l.lovit && rel >= T1) {
          l.lovit = true;
          lovit.current = true;
          if (!still) {
            flash = Math.max(flash, 0.45);
            sunetTrasnet();
          }
        }
        if (!l.al2 && rel >= T2) {
          l.al2 = true;
          if (!still) flash = Math.max(flash, 0.25);
        }
        if (still) continue;
        for (const [frac, alpha] of [show(rel, T1 - 0.1, 0.1, 0.06, 0.22), show(rel, T2, 0.02, 0.05, 0.3)]) {
          if (alpha <= 0) continue;
          paint.setBlendMode(BlendMode.Plus);
          for (const b of l.b) {
            const f = b.from === undefined ? frac : Math.max(0, (frac - b.from) / (1 - b.from));
            if (f > 0.02) stroke(cv, b.pts, f, alpha * (b.w < 1 ? 0.6 : 1), b.w * 1.4);
          }
          paint.setBlendMode(BlendMode.SrcOver);
        }
      }

      // fulgerul apare unde a lovit, cu lumina difuză din jur
      const k = Math.min(1, Math.max(0, (el - T1) / 0.35));
      if (k > 0) {
        const pop = (1 + 0.18 * (1 - k) * (1 - k)) * (1 + sp);
        const glow = 0.5 + 0.12 * Math.sin(el * 2.2) + (arcs.length ? 0.25 : 0) + Math.max(0, 1.2 - (el - T1) * 1.5);
        cv.save();
        cv.translate(cx, cy);
        cv.scale(pop, pop);
        cv.translate(-cx, -cy);
        pune(CC, k, PaintStyle.Fill, 0, (26 + 30 * Math.min(1, glow)) * z);
        cv.drawPath(polyP, paint);
        pune(FILL, k, PaintStyle.Fill);
        cv.drawPath(polyP, paint);
        const hot = Math.min(1, Math.max(0, 1 - (el - T1) * 1.4));
        if (hot > 0) {
          pune(HOT, hot * 0.85 * k, PaintStyle.Fill);
          cv.drawPath(polyP, paint);
        }
        cv.restore();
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
            arcs.push({ crawl, rough: crawl ? 18 * z : L * 0.45, life: 0.16 + rnd() * 0.22, from: p, to, born: el, pts: null });
            if (j === 0) sunetScanteie(crawl ? 0.2 : (L / z - 40) / 85);
          }
          next = 0.35 + rnd() * 1.1;
        }
      }
      paint.setBlendMode(BlendMode.Plus);
      arcs = arcs.filter((a) => el - a.born < a.life);
      for (const a of arcs) {
        if (!a.pts || rnd() < 0.45) a.pts = bolt(a.from[0], a.from[1], a.to[0], a.to[1], a.rough, 5, !a.crawl && rnd() < 0.5);
        const life = 1 - (el - a.born) / a.life;
        const fl = (0.55 + 0.45 * rnd()) * Math.min(1, life * 2.5);
        for (const b of a.pts) stroke(cv, b.pts, 1, fl * (b.w < 1 ? 0.55 : 1), b.w * (a.crawl ? 0.7 : 0.9));
        if (!a.sparked && !a.crawl) {
          a.sparked = true;
          for (let i = 0; i < 6; i++) {
            const g = rnd() * 6.283, s = (30 + rnd() * 70) * Math.max(0.4, z);
            sparks.push({ x: a.to[0], y: a.to[1], vx: Math.cos(g) * s, vy: Math.sin(g) * s, born: el, life: 0.3 + rnd() * 0.4 });
          }
        }
      }
      sparks = sparks.filter((s) => el - s.born < s.life);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 60 * Math.max(0.4, z) * dt;
        pune(SPARK, 1 - (el - s.born) / s.life, PaintStyle.Fill);
        cv.drawCircle(s.x, s.y, 1.3 * Math.max(0.6, z), paint);
      }
      paint.setBlendMode(BlendMode.SrcOver);
      if (flash > 0.01) lumina(cv, cx, cy, flash, Math.hypot(W, H) * 0.7);
      arata(rec.finishRecordingAsPicture());
      // Mai puțină mișcare: un singur cadru, liniștit.
      if (still) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [gata, pornit, W, H, cx, cy, color, size, still, arata]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - W) > 1 || Math.abs(height - H) > 1) setDim({ W: width, H: height });
  };
  return (
    <View pointerEvents="none" onLayout={onLayout} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}>
      {W > 0 && <SkiaPictureView ref={vedere} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />}
    </View>
  );
}

/** Zona chatului gol: fulgerul sus, dedesubt ce scrie în `children`. */
export function ChatGol({ still, tinta, children }: { still: boolean; tinta?: RefObject<ComponentRef<typeof View> | null>; children?: ReactNode }) {
  const acc = useAccent();
  const [dim, setDim] = useState({ W: 0, H: 0 });
  const { ref: vedere, arata } = useCadre();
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
    const { rnd, bolt, paint, pune, linie, lumina, stroke, CC, CORE, SPARK, HOT, FILL } = unelte(W, H, acc, 1);
    const rec = Skia.PictureRecorder();
    const cadruGol = Skia.XYWHRect(0, 0, W, H);

    const poly: Pt[] = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, cy + (y - 12) * S]);
    const polyB = Skia.PathBuilder.Make();
    poly.forEach(([x, y], i) => (i ? polyB.lineTo(x, y) : polyB.moveTo(x, y)));
    polyB.close();
    const polyP = polyB.detach();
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
      if (arcs.length > MAX_ARCURI) arcs.splice(0, arcs.length - MAX_ARCURI);
    };
    const scantei = (x: number, y: number, n: number, v = 1) => {
      if (sparks.length + n > MAX_SCANTEI) sparks.splice(0, sparks.length + n - MAX_SCANTEI);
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
      if (last && now - last < 12) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      el = still ? 10 + (Date.now() - t0) / 1000 : (Date.now() - t0) / 1000;
      sv += (-300 * sp - 11 * sv) * dt;
      sp += sv * dt;
      // la atingeri foarte repezi arcul nu se mai umflă peste măsură (altfel fulgerul sare)
      if (sp > 0.4 || sp < -0.3) {
        sp = Math.max(-0.3, Math.min(0.4, sp));
        sv *= 0.5;
      }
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
      const cv = rec.beginRecording(cadruGol);

      // trăsnetele care lovesc, fiecare de două ori
      lovituri = lovituri.filter((l) => el - l.t < 1.2 || (still && l.intro));
      for (const l of lovituri) {
        const rel = still && l.intro ? 10 : el - l.t;
        if (!l.b) {
          const din = rnd();
          const [x0, y0] = din < 0.35 ? [W + 20, cy - H * (0.2 + rnd() * 0.15)] : din < 0.7 ? [-20, cy - H * (0.2 + rnd() * 0.15)] : [cx + (rnd() - 0.5) * W * 0.7, -20];
          l.b = bolt(x0, y0, cx + 2, cy - 4, Math.max(150, W * 0.4), 8, true);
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
          paint.setBlendMode(BlendMode.Plus);
          for (const b of l.b) {
            const f = b.from === undefined ? frac : Math.max(0, (frac - b.from) / (1 - b.from));
            if (f > 0.02) stroke(cv, b.pts, f, alpha * (b.w < 1 ? 0.6 : 1), b.w * 1.4);
          }
          paint.setBlendMode(BlendMode.SrcOver);
        }
      }

      // cercul de încărcare din jurul fulgerului
      if (incarcatVazut > 0.01) {
        const R = 96;
        pune(CC, 0.12, PaintStyle.Stroke, 4);
        cv.drawCircle(cx, cy, R, paint);
        const u = Math.min(1, incarcatVazut / 3), pas = Math.max(2, Math.ceil(u * 72));
        const pts: Pt[] = [];
        for (let i = 0; i <= pas; i++) {
          const a = -Math.PI / 2 + (u * 6.283 * i) / pas;
          pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
        }
        const arcP = linie(pts);
        pune(CC, 0.95, PaintStyle.Stroke, 4, 16);
        cv.drawPath(arcP, paint);
        pune(CORE, 0.95, PaintStyle.Stroke, 4);
        cv.drawPath(arcP, paint);
      }

      // fulgerul apare unde a lovit, cu lumina difuză din jur (ca pe site)
      const k = Math.min(1, Math.max(0, (el - T1) / 0.35));
      if (k > 0) {
        const pop = (1 + 0.18 * (1 - k) * (1 - k)) * (1 + sp);
        const glow = 0.5 + 0.12 * Math.sin(el * 2.2) + (arcs.length ? 0.25 : 0) + Math.max(0, 1.2 - (el - T1) * 1.5);
        cv.save();
        cv.translate(cx, cy);
        cv.scale(pop, pop);
        cv.translate(-cx, -cy);
        pune(CC, k, PaintStyle.Fill, 0, 26 + 30 * Math.min(1, glow) + 22 * Math.min(1, caldura));
        cv.drawPath(polyP, paint);
        pune(FILL, k, PaintStyle.Fill);
        cv.drawPath(polyP, paint);
        const hot = Math.min(1, Math.max(0, 1 - (el - T1) * 1.4) + Math.max(0, caldura - 0.5));
        if (hot > 0) {
          pune(HOT, hot * 0.85 * k, PaintStyle.Fill);
          cv.drawPath(polyP, paint);
        }
        cv.restore();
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
      paint.setBlendMode(BlendMode.Plus);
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
        for (const b of a.pts) stroke(cv, b.pts, 1, fl * (b.w < 1 ? 0.55 : 1), b.w * (a.crawl ? 0.7 : 0.9) * (a.gros ?? 1));
        if (!a.sparked && !a.crawl) {
          a.sparked = true;
          scantei(a.to[0], a.to[1], a.scantei ?? 6);
        }
      }
      sparks = sparks.filter((s) => el - s.born < s.life);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 60 * dt;
        pune(SPARK, 1 - (el - s.born) / s.life, PaintStyle.Fill);
        cv.drawCircle(s.x, s.y, 1.3, paint);
      }
      paint.setBlendMode(BlendMode.SrcOver);
      if (flash > 0.01) lumina(cv, cx, cy, flash, Math.hypot(W, H) * 0.7);
      if (lf > 0.01) lumina(cv, fx, fy, lf, 140);
      arata(rec.finishRecordingAsPicture());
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
  }, [W, H, cx, cy, acc, still, vizibil, activ, gataCitit, arata]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - W) > 1 || Math.abs(height - H) > 1) setDim({ W: width, H: height });
  };
  const loc = (e: GestureResponderEvent) => [e.nativeEvent.locationX, e.nativeEvent.locationY] as const;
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
      {W > 0 && <SkiaPictureView ref={vedere} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />}
      {/* locul fulgerului, pentru turul ghidat (ca pe site) */}
      {W > 0 && <View ref={tinta} collapsable={false} pointerEvents="none" style={{ position: "absolute", left: cx - 56, top: cy - 56, width: 112, height: 112 }} />}
      <View pointerEvents="none" style={{ position: "absolute", left: 24, right: 24, top: cy + 78, alignItems: "center" }}>
        {children}
      </View>
    </View>
  );
}

/** Încălzirea plăcii grafice, cât stă ecranul de pornire: desenăm o dată, nevăzut, aceleași lucruri ca fulgerul din chatul gol
 *  (lumina, trăsnetul cu lumină difuză, fulgerul plin, scânteile). Așa telefonul își pregătește desenele dinainte, pe firul JS,
 *  și primul cadru adevărat nu mai blochează ecranul la deschidere (prima dată după instalare). */
export function incalzesteDesenul(acc: string) {
  try {
    const W = 320, H = 480;
    const s = Skia.Surface.MakeOffscreen(W, H);
    if (!s) return;
    const cv = s.getCanvas();
    const { bolt, paint, pune, linie, lumina, stroke, CC, CORE, SPARK, HOT, FILL } = unelte(W, H, acc, 1);
    lumina(cv, W / 2, H / 3, 0.4, 200);
    const b = bolt(W / 2, 0, W / 2, H / 3, 60, 5, true);
    paint.setBlendMode(BlendMode.Plus);
    for (const r of b) stroke(cv, r.pts, 1, 1, r.w * 1.4);
    pune(SPARK, 0.8, PaintStyle.Fill);
    cv.drawCircle(40, 40, 1.3, paint);
    paint.setBlendMode(BlendMode.SrcOver);
    const pb = Skia.PathBuilder.Make();
    BOLT.forEach(([x, y], i) => (i ? pb.lineTo(W / 2 + (x - 12) * S, H / 3 + (y - 12) * S) : pb.moveTo(W / 2 + (x - 12) * S, H / 3 + (y - 12) * S)));
    pb.close();
    const poly = pb.detach();
    for (const blur of [26, 40, 56, 78]) {
      pune(CC, 1, PaintStyle.Fill, 0, blur);
      cv.drawPath(poly, paint);
    }
    pune(FILL, 1, PaintStyle.Fill);
    cv.drawPath(poly, paint);
    pune(HOT, 0.8, PaintStyle.Fill);
    cv.drawPath(poly, paint);
    pune(CC, 0.12, PaintStyle.Stroke, 4);
    cv.drawCircle(W / 2, H / 3, 96, paint);
    pune(CC, 0.95, PaintStyle.Stroke, 4, 16);
    cv.drawPath(linie([[10, 10], [60, 30], [90, 80]]), paint);
    pune(CORE, 0.95, PaintStyle.Stroke, 4);
    cv.drawPath(linie([[10, 10], [60, 30], [90, 80]]), paint);
    s.flush();
    s.makeImageSnapshot().dispose?.();
    s.dispose?.();
  } catch {
    // Doar o pregătire: dacă nu merge, fulgerul se desenează oricum.
  }
}
