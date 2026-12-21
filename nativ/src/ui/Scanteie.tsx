// Animația de pe cardul Fulger Pro, ca pe site (scanteie.tsx): o lumină curge pe margine, fulgerul din dreapta
// pulsează și din el sar descărcări (unele până pe marginea cardului), iar când alegi Pro îl lovește un trăsnet de sus.
// Totul e în culoarea temei. Fiecare cadru se face pe firul interfeței (useFrameCallback + Skia): nimic pe firul JS,
// nicio re-randare. Cu „Reduce mișcarea”: doar fulgerul, liniștit, fără lumină pe margine și fără scântei.
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, View, type LayoutChangeEvent } from "react-native";
import {
  BlendMode,
  BlurMask,
  BlurStyle,
  Canvas,
  DashPathEffect,
  Group,
  PaintStyle,
  Path,
  Picture,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  createPicture,
  rect,
  rrect,
  type SkCanvas,
  type SkColor,
  type SkMaskFilter,
  type SkPaint,
  type SkPathBuilder,
  type SkPicture,
  type SkPictureRecorder,
  type SkRect,
  type SkShader,
} from "@shopify/react-native-skia";
import { useFrameCallback, useSharedValue, type FrameInfo } from "react-native-reanimated";
import { useAccent } from "@/lib/theme";
import { useReduceMotion } from "./Grup";

type Pt = [number, number];
type Ramura = { pts: Pt[]; w: number; from?: number };
type Arc = { from: Pt; to: Pt; born: number; life: number; rough: number; pts: Ramura[] | null; sparked: boolean };
type Stropi = { x: number; y: number; vx: number; vy: number; born: number; life: number };
/** Uneltele de desen, făcute o dată pe firul interfeței. */
type Unelte = { paint: SkPaint; pb: SkPathBuilder; rec: SkPictureRecorder; cadru: SkRect; gol: SkPicture; mf7: SkMaskFilter; mf3: SkMaskFilter; flash: SkShader; CC: SkColor; CORE: SkColor; SPARK: SkColor };
/** Tot ce ține minte animația de la un cadru la altul (stă pe firul interfeței). */
type Stare = {
  cheie: string;
  u: Unelte | null;
  el: number;
  viu: number;
  ph: number;
  picked: number;
  cerere: number;
  strike: Ramura[] | null;
  next: number;
  arcs: Arc[];
  sparks: Stropi[];
  gol: boolean;
};

const BOLT: Pt[] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];
/** Cât e de mare fulgerul și unde stă (ca pe site: 58 de la dreapta, 70 de sus). */
const S = 2.5;
const DX = 58;
const CY = 70;

const rgbDin = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
};
const spreAlb = ([r, g, b]: number[], t: number) => [r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t].map(Math.round).join(",");

/** O linie frântă între două puncte (deplasarea mijlocului), ca pe site. */
function zigzag(x1: number, y1: number, x2: number, y2: number, rough: number, depth: number): Pt[] {
  "worklet";
  let pts: Pt[] = [[x1, y1], [x2, y2]];
  let off = rough;
  for (let g = 0; g < depth; g++) {
    const np: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      const k = (Math.random() - 0.5) * off;
      np.push([(a[0] + b[0]) / 2 - (dy / len) * k, (a[1] + b[1]) / 2 + (dx / len) * k], b);
    }
    pts = np;
    off *= 0.55;
  }
  return pts;
}

/** Trăsnetul: linia principală și, uneori, ramuri mai subțiri. */
function fulger(x1: number, y1: number, x2: number, y2: number, rough: number, depth: number, branches: boolean): Ramura[] {
  "worklet";
  const pts = zigzag(x1, y1, x2, y2, rough, depth);
  const out: Ramura[] = [{ pts, w: 1 }];
  if (branches) {
    for (let i = 4; i < pts.length - 6; i++) {
      if (Math.random() > 0.06) continue;
      const a = pts[i], end = pts[pts.length - 1];
      const ang = Math.atan2(end[1] - a[1], end[0] - a[0]) + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
      const L = Math.hypot(end[0] - a[0], end[1] - a[1]) * (0.25 + Math.random() * 0.3);
      out.push({ pts: zigzag(a[0], a[1], a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L, rough * 0.35, depth - 1), w: 0.5, from: i / pts.length });
    }
  }
  return out;
}

/** Ca pe site: o linie groasă cu lumină difuză, apoi miezul aproape alb (umbra de pe site = blur cu sigma pe jumătate). */
function trage(cv: SkCanvas, u: Unelte, pts: Pt[], frac: number, alpha: number, width: number) {
  "worklet";
  const n = Math.max(2, Math.floor(pts.length * frac));
  const b = u.pb;
  b.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n; i++) b.lineTo(pts[i][0], pts[i][1]);
  const p = b.detach();
  const pt = u.paint;
  pt.setStyle(PaintStyle.Stroke);
  pt.setColor(u.CC);
  pt.setAlphaf(Math.min(1, 0.315 * alpha));
  pt.setStrokeWidth(width * 4.5);
  pt.setMaskFilter(u.mf7);
  cv.drawPath(p, pt);
  pt.setAlphaf(Math.min(1, 0.35 * alpha));
  pt.setMaskFilter(null);
  cv.drawPath(p, pt);
  pt.setAlphaf(Math.min(1, 0.9 * alpha));
  pt.setStrokeWidth(width * 1.4);
  pt.setMaskFilter(u.mf3);
  cv.drawPath(p, pt);
  pt.setColor(u.CORE);
  pt.setAlphaf(Math.min(1, alpha));
  pt.setMaskFilter(null);
  cv.drawPath(p, pt);
}

/** Desenul merge doar cât ecranul e în față și aplicația nu e în fundal. */
function usePornit() {
  const [vizibil, setVizibil] = useState(true);
  // Doar „background” oprește: la pornirea la rece iOS dă „unknown”, iar sub foaia de plată Apple („inactive”) cardul se vede încă.
  const [activ, setActiv] = useState(AppState.currentState !== "background");
  useFocusEffect(
    useCallback(() => {
      setVizibil(true);
      return () => setVizibil(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActiv(s !== "background"));
    // o schimbare venită între randare și abonare nu se pierde
    setActiv(AppState.currentState !== "background");
    return () => sub.remove();
  }, []);
  return vizibil && activ;
}

/** Pânza acoperă tot cardul (în interiorul chenarului de 2); `on` = cardul e ales. */
export function Scanteie({ on }: { on: boolean }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const pornit = usePornit();
  const [{ W, H }, setDim] = useState({ W: 0, H: 0 });

  // ce vine de pe firul JS (doar când se schimbă ceva, nu la fiecare cadru)
  const tinta = useSharedValue(on ? 1 : 0);
  const cerere = useSharedValue(0);
  const nr = useRef(0);
  const inainte = useRef(on);
  useEffect(() => {
    tinta.value = on ? 1 : 0;
    // Ales acum: trăsnetul lovește fulgerul.
    if (on && !inainte.current) cerere.value = ++nr.current;
    inainte.current = on;
  }, [on, tinta, cerere]);

  // ce scrie fiecare cadru, pe firul interfeței
  const st = useSharedValue<Stare | null>(null);
  const faza1 = useSharedValue(0);
  const faza2 = useSharedValue(0);
  const margine = useSharedValue(on ? 1 : 0.45);
  const boltO = useSharedValue(on ? 1 : 0.64);
  const boltBlur = useSharedValue(on ? 22 : 15);
  const hotO = useSharedValue(0);
  const gol = useMemo(() => createPicture(() => {}, { width: 1, height: 1 }), []);
  const pic = useSharedValue<SkPicture>(gol);

  const geo = useMemo(() => {
    if (W < 40 || H < 40) return null;
    const ring = Skia.PathBuilder.Make().addRRect(rrect(rect(1, 1, W - 2, H - 2), 27, 27)).detach();
    const L = Skia.ContourMeasureIter(ring, false, 1).next()?.length() ?? 2 * (W + H);
    const cx = W - DX;
    const poly: Pt[] = BOLT.map(([x, y]) => [cx + (x - 12.05) * S, CY + (y - 12) * S]);
    const b = Skia.PathBuilder.Make();
    poly.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
    b.close();
    return { ring, L, cx, poly, bolt: b.detach(), clip: rrect(rect(0, 0, W, H), 26, 26) };
  }, [W, H]);

  // culorile: baza temei și nuanțele ei spre alb (miezul, scânteile, lumina), ca pe site
  const cul = useMemo(() => {
    const c = rgbDin(acc);
    return { cc: acc, hi: `rgb(${spreAlb(c, 0.27)})`, core: `rgb(${spreAlb(c, 0.8)})`, spark: `rgb(${spreAlb(c, 0.4)})`, hot: `rgb(${spreAlb(c, 0.9)})`, flash: spreAlb(c, 0.65) };
  }, [acc]);

  const L = geo?.L ?? 0;
  const cx = geo?.cx ?? 0;
  const poly = geo?.poly;
  const cheie = `${acc}|${W}|${H}`;

  const cadru = useCallback(
    (fi: FrameInfo) => {
      "worklet";
      if (!poly || L <= 0) return;
      let s = st.value;
      if (!s) {
        s = { cheie: "", u: null, el: 0, viu: tinta.value ? 1 : 0.45, ph: 0, picked: tinta.value ? 0.35 : -1e6, cerere: cerere.value, strike: null, next: 0.9, arcs: [], sparks: [], gol: true };
        st.value = s;
      }
      if (s.cheie !== cheie || !s.u) {
        // tema sau mărimea s-au schimbat: uneltele din nou, descărcările de dinainte pleacă
        const paint = Skia.Paint();
        paint.setAntiAlias(true);
        paint.setStrokeCap(StrokeCap.Round);
        paint.setStrokeJoin(StrokeJoin.Round);
        const r = Skia.XYWHRect(0, 0, W, H);
        const rec = Skia.PictureRecorder();
        rec.beginRecording(r);
        const golUI = rec.finishRecordingAsPicture();
        const flash = Skia.Shader.MakeRadialGradient({ x: cx, y: CY }, Math.max(W, H) * 1.1, [Skia.Color(`rgba(${cul.flash},1)`), Skia.Color(`rgba(${cul.flash},0)`)], null, TileMode.Clamp);
        s.u = {
          paint,
          pb: Skia.PathBuilder.Make(),
          rec,
          cadru: r,
          gol: golUI,
          mf7: Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 7, false),
          mf3: Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, false),
          flash,
          CC: Skia.Color(cul.cc),
          CORE: Skia.Color(cul.core),
          SPARK: Skia.Color(cul.spark),
        };
        s.cheie = cheie;
        s.arcs = [];
        s.sparks = [];
        s.strike = null;
        s.gol = false;
      }
      const u = s.u;
      const dt = fi.timeSincePreviousFrame == null ? 0 : Math.min(0.05, fi.timeSincePreviousFrame / 1000);
      s.el += dt;
      const el = s.el;
      const live = tinta.value === 1;
      // ales / nu: lumina trece lin de la 0,45 la 1 (pe site sare dintr-odată)
      s.viu += ((live ? 1 : 0.45) - s.viu) * Math.min(1, dt * 12);
      const dim = s.viu;
      if (cerere.value !== s.cerere) {
        s.cerere = cerere.value;
        s.picked = el;
        s.strike = null;
      }

      // lumina de pe margine: două bucăți care fug pe chenar (230 px/s ales, 90 px/s nu)
      const v = 90 + (140 * (dim - 0.45)) / 0.55;
      s.ph = (s.ph - v * dt) % L;
      if (s.ph < 0) s.ph += L;
      faza1.value = s.ph;
      faza2.value = s.ph - L / 2 < 0 ? s.ph + L / 2 : s.ph - L / 2;
      margine.value = dim;

      // fulgerul: pulsează, mai tare când sare o descărcare și imediat după alegere
      const sinceP = el - s.picked;
      const pulse = 0.55 + 0.15 * Math.sin(el * 2.4) + (s.arcs.length ? 0.2 : 0) + Math.max(0, 1 - Math.max(0, sinceP) * 1.6);
      boltO.value = 0.35 + 0.65 * dim;
      // pe jumătăți de pas: nu se vede, dar Skia își poate păstra lumina difuză de la un cadru la altul
      boltBlur.value = Math.round(18 + 26 * Math.min(1, pulse) * dim) / 2;
      const hot = sinceP < 0 ? 0 : Math.max(0, 1 - sinceP * 1.8);
      hotO.value = live ? hot * 0.85 : 0;

      // descărcări noi din marginea fulgerului (mai rare când cardul nu e ales)
      s.next -= dt * (live ? 1 : 0.35);
      if (s.next <= 0) {
        const i = Math.floor(Math.random() * poly.length), a = poly[i], b = poly[(i + 1) % poly.length], t = Math.random();
        const p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        let to: Pt;
        if (Math.random() < 0.35) to = Math.random() < 0.5 ? [W - 1, 30 + Math.random() * 90] : [cx - 40 + Math.random() * 80, 1];
        else {
          const ang = Math.atan2(p[1] - CY, p[0] - cx) + (Math.random() - 0.5) * 1.2, Ln = 26 + Math.random() * 46;
          to = [p[0] + Math.cos(ang) * Ln, p[1] + Math.sin(ang) * Ln];
        }
        s.arcs.push({ from: p, to, born: el, life: 0.14 + Math.random() * 0.2, rough: Math.hypot(to[0] - p[0], to[1] - p[1]) * 0.45, pts: null, sparked: false });
        s.next = 0.45 + Math.random() * 1.2;
      }
      s.arcs = s.arcs.filter((x) => el - x.born < x.life);
      s.sparks = s.sparks.filter((x) => el - x.born < x.life);
      const lovit = live && sinceP >= 0 && sinceP < 0.6;
      if (!lovit) s.strike = null;
      // Nimic de desenat: un singur tablou gol, apoi nimic până la următoarea descărcare.
      if (!lovit && !s.arcs.length && !s.sparks.length) {
        if (!s.gol) {
          pic.value = u.gol;
          s.gol = true;
        }
        return;
      }
      s.gol = false;
      const cv = u.rec.beginRecording(u.cadru);
      const pt = u.paint;

      // trăsnetul de sus, când alegi Pro, și lumina lui
      if (lovit) {
        if (!s.strike) s.strike = fulger(cx - 30 + Math.random() * 70, -10, cx + 2, CY - 6, 60, 7, true);
        const g = Math.min(1, sinceP / 0.09), a = sinceP < 0.15 ? 1 : Math.max(0, 1 - (sinceP - 0.15) / 0.4);
        pt.setBlendMode(BlendMode.Plus);
        for (const r of s.strike) {
          const f = r.from === undefined ? g : Math.max(0, (g - r.from) / (1 - r.from));
          if (f > 0.02) trage(cv, u, r.pts, f, a * (r.w < 1 ? 0.6 : 1), r.w * 1.3);
        }
        pt.setBlendMode(BlendMode.SrcOver);
        pt.setStyle(PaintStyle.Fill);
        pt.setMaskFilter(null);
        pt.setColor(u.CORE);
        pt.setShader(u.flash);
        pt.setAlphaf(0.35 * Math.exp(-Math.max(0, sinceP - 0.08) * 7));
        cv.drawRect(u.cadru, pt);
        pt.setShader(null);
      }

      // descărcările, tremurate (se redesenează des), și scânteile de la capătul lor
      pt.setBlendMode(BlendMode.Plus);
      for (const a of s.arcs) {
        if (!a.pts || Math.random() < 0.45) a.pts = fulger(a.from[0], a.from[1], a.to[0], a.to[1], a.rough, 5, Math.random() < 0.4);
        const viata = 1 - (el - a.born) / a.life;
        const fl = (0.55 + 0.45 * Math.random()) * Math.min(1, viata * 2.5) * dim;
        for (const r of a.pts) trage(cv, u, r.pts, 1, fl * (r.w < 1 ? 0.55 : 1), r.w * 0.8);
        if (!a.sparked) {
          a.sparked = true;
          for (let k = 0; k < 5; k++) {
            const g = Math.random() * 6.283, sp = 25 + Math.random() * 60;
            s.sparks.push({ x: a.to[0], y: a.to[1], vx: Math.cos(g) * sp, vy: Math.sin(g) * sp, born: el, life: 0.3 + Math.random() * 0.3 });
          }
        }
      }
      pt.setStyle(PaintStyle.Fill);
      pt.setMaskFilter(null);
      for (const x of s.sparks) {
        x.x += x.vx * dt;
        x.y += x.vy * dt;
        x.vy += 60 * dt;
        pt.setColor(u.SPARK);
        pt.setAlphaf(Math.max(0, (1 - (el - x.born) / x.life) * dim));
        cv.drawCircle(x.x, x.y, 1.2, pt);
      }
      pt.setBlendMode(BlendMode.SrcOver);
      pic.value = u.rec.finishRecordingAsPicture();
    },
    [poly, L, cx, W, H, cheie, cul, st, tinta, cerere, faza1, faza2, margine, boltO, boltBlur, hotO, pic],
  );

  const fc = useFrameCallback(cadru, false);
  const merge = !!geo && !still && pornit;
  useEffect(() => {
    fc.setActive(merge);
  }, [merge, fc]);

  // Reduce mișcarea: un singur desen, liniștit (fulgerul cu lumina lui, fără nimic care se mișcă).
  useEffect(() => {
    if (!still) return;
    const d = on ? 1 : 0.45;
    boltO.value = 0.35 + 0.65 * d;
    boltBlur.value = (18 + 26 * 0.6 * d) / 2;
    hotO.value = 0;
    pic.value = gol;
  }, [still, on, boltO, boltBlur, hotO, pic, gol]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - W) > 0.5 || Math.abs(height - H) > 0.5) setDim({ W: width, H: height });
  };

  // Pânza nu se redesenează din React când alegi alt card: se schimbă doar valorile de pe firul interfeței.
  const scena = useMemo(() => {
    if (!geo) return null;
    const d1 = [90, Math.max(1, geo.L - 90)];
    const d2 = [40, Math.max(1, geo.L - 40)];
    return (
      <Canvas style={{ width: W, height: H }}>
        <Group clip={geo.clip}>
          {still ? null : (
            <Group opacity={margine}>
              <Path path={geo.ring} style="stroke" strokeWidth={2.5} strokeCap="round" color={cul.cc} opacity={0.9}>
                <DashPathEffect intervals={d1} phase={faza1} />
                <BlurMask blur={8} style="normal" />
              </Path>
              <Path path={geo.ring} style="stroke" strokeWidth={2.5} strokeCap="round" color={cul.hi} opacity={0.9}>
                <DashPathEffect intervals={d1} phase={faza1} />
              </Path>
              <Path path={geo.ring} style="stroke" strokeWidth={2.5} strokeCap="round" color={cul.cc} opacity={0.5}>
                <DashPathEffect intervals={d2} phase={faza2} />
                <BlurMask blur={8} style="normal" />
              </Path>
              <Path path={geo.ring} style="stroke" strokeWidth={2.5} strokeCap="round" color={cul.cc} opacity={0.5}>
                <DashPathEffect intervals={d2} phase={faza2} />
              </Path>
            </Group>
          )}
          <Group opacity={boltO}>
            <Path path={geo.bolt} color={cul.cc}>
              <BlurMask blur={boltBlur} style="normal" />
            </Path>
            <Path path={geo.bolt} color={cul.cc} />
            {still ? null : <Path path={geo.bolt} color={cul.hot} opacity={hotO} />}
          </Group>
          {still ? null : <Picture picture={pic} />}
        </Group>
      </Canvas>
    );
  }, [geo, W, H, cul, still, margine, faza1, faza2, boltO, boltBlur, hotO, pic]);

  return (
    <View
      pointerEvents="none"
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}
    >
      {scena}
    </View>
  );
}
