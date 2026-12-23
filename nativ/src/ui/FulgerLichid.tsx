// Fulgerul de la „Consumul tău”: o sticlă în formă de fulger, plină cu lichid de neon cât a mai rămas din lună.
// Lichidul curge după cum ții telefonul (senzorul de gravitație), face valuri și bule; dacă atingi sticla, se clatină și scapără.
// Fiecare cadru se face pe firul interfeței (useFrameCallback + Skia), ca la ui/Scanteie.tsx: nimic din React.
// Fizica e în lib/lichid.ts (aceeași pe site). Cu „Reduce mișcarea”: un singur desen, la nivelul adevărat.
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, View, type GestureResponderEvent } from "react-native";
import {
  BlendMode,
  BlurStyle,
  Canvas,
  ClipOp,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkColor,
  type SkMaskFilter,
  type SkPaint,
  type SkPath,
  type SkPathBuilder,
  type SkPicture,
  type SkPictureRecorder,
  type SkRect,
  type SkShader,
} from "@shopify/react-native-skia";
import { SensorType, useAnimatedSensor, useFrameCallback, useSharedValue, type FrameInfo, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { CX, CY, PUNCTE, RAZA, atinge, contur, lichidNou, pas, suprafata, type Lichid } from "@/lib/lichid";
import { alfa, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { useReduceMotion } from "./Grup";

type Pt = [number, number];
type Arc = { from: Pt; to: Pt; born: number; life: number; pts: Pt[] | null; sarit: boolean };
type Stropi = { x: number; y: number; vx: number; vy: number; born: number; life: number };
/** Ce desenăm cu ele, făcute o dată: culorile și luminile temei, plus părțile de sticlă care nu se schimbă. */
type Unelte = {
  paint: SkPaint;
  pb: SkPathBuilder;
  rec: SkPictureRecorder;
  cadru: SkRect;
  bolt: SkPath;
  banda: SkRect;
  mfHalou: SkMaskFilter;
  mfLinie: SkMaskFilter;
  mfFin: SkMaskFilter;
  mfVolum: SkMaskFilter;
  shLichid: SkShader;
  shSpate: SkShader;
  shLumina: SkShader;
  shSticla: SkShader;
  margine: SkColor[];
  miezMargine: SkColor[];
  volum: SkColor[];
  ACC: SkColor;
  LUCIU: SkColor;
  MIEZ: SkColor;
  fund: SkPicture;
  luciri: SkPicture;
  rama: SkPicture;
};
type Culori = ReturnType<typeof culori>;
/** Unde stă fulgerul pe pânză: marginea pentru lumină și câți pixeli are o unitate din 24. */
type Loc = { w: number; h: number; x: number; y: number; k: number };
/** Tot ce ține minte animația de la un cadru la altul (stă pe firul interfeței). */
type Stare = {
  cheie: string;
  u: Unelte | null;
  l: Lichid;
  el: number;
  /** Cât a stat fără nicio citire de la senzor. */
  orb: number;
  gx: number;
  cerere: number;
  arcs: Arc[];
  stropi: Stropi[];
  /** Pentru vibrația la perete: viteza de dinainte, cea mai mare de la ultima întoarcere și când a fost ultima. */
  v: number;
  vMax: number;
  poc: number;
  scris: number;
  vechi: SkPicture[];
};

const BOLT: Pt[] = [[15.6, 1], [4.4, 13.6], [11.3, 13.6], [8.6, 23], [19.7, 10.3], [12.8, 10.3]];
/** Cutia din schiță: 186 × 286, cu fulgerul la mijloc. Pânza trece de ea cu MARGINE, ca lumina să nu fie tăiată. */
const RAPORT = 286 / 186;
const LAT = 17.7;
const MARGINE = 46;
const SENZOR = { interval: "auto" } as const;

export function culori(acc: string) {
  const alb = (t: number) => amesteca(acc, 1 - t, "#FFFFFF");
  const stins = (p: number) => amesteca(acc, p, "#070B02");
  return {
    acc,
    luciu: alb(0.45),
    miez: alb(0.86),
    volum: [alfa(stins(0.45), 0), alfa(stins(0.45), 0.9), stins(0.45)],
    lichid: [alb(0.62), alb(0.22), acc, acc, stins(0.8)],
    spate: [stins(0.74), stins(0.5), stins(0.34)],
    lumina: [alfa(alb(0.7), 0.62), alfa(alb(0.4), 0.26), alfa(acc, 0)],
    sticla: [alfa(acc, 0), alfa(acc, 0.05), alfa(acc, 0.24)],
    margine: [alfa(acc, 0), alfa(acc, 0.28), acc],
    miezMargine: [alfa(alb(0.6), 0), alfa(alb(0.6), 0.12), alb(0.66)],
    corp: [amesteca(acc, 0.04, "#2B2B29"), amesteca(acc, 0.03, "#1B1B19"), "#131312"],
  };
}

const ticPerete = () => void vibreaza("tick");

function poligon(pb: SkPathBuilder, p: Pt[]): SkPath {
  "worklet";
  for (let i = 0; i < p.length; i++) {
    if (i) pb.lineTo(p[i][0], p[i][1]);
    else pb.moveTo(p[i][0], p[i][1]);
  }
  pb.close();
  return pb.detach();
}

/** Uneltele și părțile fixe ale sticlei. Coordonatele sunt cele ale fulgerului (24 × 24). */
export function faUnelte(c: Culori, loc: Loc): Unelte {
  "worklet";
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  const pb = Skia.PathBuilder.Make();
  const rec = Skia.PictureRecorder();
  const bolt = poligon(pb, BOLT);
  const tot = Skia.XYWHRect(-4, -4, 32, 32);
  const vertical = (y0: number, y1: number, cul: string[], poz: number[]) =>
    Skia.Shader.MakeLinearGradient({ x: 0, y: y0 }, { x: 0, y: y1 }, cul.map((x) => Skia.Color(x)), poz, TileMode.Clamp);
  const blur = (s: number) => Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s, true);
  const linie = (cv: SkCanvas, x1: number, y1: number, x2: number, y2: number, gros: number, cul: string[]) => {
    pb.moveTo(x1, y1);
    pb.lineTo(x2, y2);
    const p = pb.detach();
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(gros);
    paint.setShader(Skia.Shader.MakeLinearGradient({ x: x1, y: y1 }, { x: x2, y: y2 }, cul.map((x) => Skia.Color(x)), null, TileMode.Clamp));
    cv.drawPath(p, paint);
    paint.setShader(null);
  };

  // sticla goală: închisă, puțin mai deschisă sus-stânga, cu umbră spre margini
  let cv = rec.beginRecording(tot);
  paint.setStyle(PaintStyle.Fill);
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: 6, y: 3 }, { x: 17, y: 20 }, c.corp.map((x) => Skia.Color(x)), [0, 0.55, 1], TileMode.Clamp));
  cv.drawPath(bolt, paint);
  paint.setShader(null);
  cv.save();
  cv.clipPath(bolt, ClipOp.Intersect, true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setColor(Skia.Color("rgba(0,0,0,0.42)"));
  paint.setStrokeWidth(1.3);
  paint.setMaskFilter(blur(0.5));
  cv.drawPath(bolt, paint);
  paint.setMaskFilter(null);
  cv.restore();
  const fund = rec.finishRecordingAsPicture();

  paint.setAlphaf(1);
  // luciul sticlei: dunga lungă din stânga, cu bucata ei scurtă, și una slabă pe marginea din dreapta
  cv = rec.beginRecording(tot);
  paint.setMaskFilter(blur(0.05));
  linie(cv, 12.7, 5.3, 7.35, 11.32, 0.34, ["rgba(255,255,255,0)", "rgba(255,255,255,0.34)", "rgba(255,255,255,0.72)", "rgba(255,255,255,0.1)"]);
  linie(cv, 6.72, 12.03, 6.42, 12.36, 0.3, ["rgba(255,255,255,0.6)", "rgba(255,255,255,0.4)"]);
  linie(cv, 17.7, 11.45, 12.4, 17.5, 0.16, ["rgba(255,255,255,0)", "rgba(255,255,255,0.5)", "rgba(255,255,255,0)"]);
  paint.setMaskFilter(null);
  const luciri = rec.finishRecordingAsPicture();

  // rama: mai luminoasă sus-stânga, cu o dungă fină pe mijloc
  cv = rec.beginRecording(tot);
  paint.setStrokeWidth(0.38);
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: 5, y: 4 }, { x: 19, y: 18 }, ["#52524E", "#383835", "#2C2C2A"].map((x) => Skia.Color(x)), null, TileMode.Clamp));
  cv.drawPath(bolt, paint);
  paint.setShader(null);
  paint.setColor(Skia.Color("rgba(255,255,255,0.13)"));
  paint.setStrokeWidth(0.1);
  cv.drawPath(bolt, paint);
  const rama = rec.finishRecordingAsPicture();

  return {
    paint,
    pb,
    rec,
    cadru: Skia.XYWHRect(0, 0, loc.w, loc.h),
    bolt,
    banda: Skia.XYWHRect(-RAZA, -9, 2 * RAZA, 40),
    mfHalou: blur(2.1),
    mfLinie: blur(0.5),
    mfFin: blur(0.22),
    mfVolum: blur(0.42),
    shLichid: vertical(0, 22, c.lichid, [0, 0.045, 0.16, 0.55, 1]),
    shSpate: vertical(0, 8, c.spate, [0, 0.35, 1]),
    shLumina: Skia.Shader.MakeRadialGradient({ x: 0, y: 1.6 }, 7.5, c.lumina.map((x) => Skia.Color(x)), [0, 0.45, 1], TileMode.Clamp),
    shSticla: vertical(-8, 0, c.sticla, [0, 0.5, 1]),
    margine: c.margine.map((x) => Skia.Color(x)),
    miezMargine: c.miezMargine.map((x) => Skia.Color(x)),
    volum: c.volum.map((x) => Skia.Color(x)),
    ACC: Skia.Color(c.acc),
    LUCIU: Skia.Color(c.luciu),
    MIEZ: Skia.Color(c.miez),
    fund,
    luciri,
    rama,
  };
}

/** Partea de sticlă de sub suprafață, fără valuri: din ea iese lumina din spate. */
function taiat(pb: SkPathBuilder, dx: number, dy: number, h: number): SkPath {
  "worklet";
  let n = 0;
  for (let i = 0; i < BOLT.length; i++) {
    const a = BOLT[i], b = BOLT[(i + 1) % BOLT.length];
    const da = (a[0] - CX) * dx + (a[1] - CY) * dy - h;
    const db = (b[0] - CX) * dx + (b[1] - CY) * dy - h;
    if (da >= 0) {
      if (n++) pb.lineTo(a[0], a[1]);
      else pb.moveTo(a[0], a[1]);
    }
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      if (n++) pb.lineTo(x, y);
      else pb.moveTo(x, y);
    }
  }
  if (n) pb.close();
  return pb.detach();
}

/** Trage conturul sticlei cu o culoare care se schimbă în dreptul suprafeței (de la `de` la `la` față de ea). */
function laSuprafata(cv: SkCanvas, u: Unelte, dx: number, dy: number, h: number, de: number, la: number, cul: SkColor[]) {
  "worklet";
  const sh = Skia.Shader.MakeLinearGradient({ x: CX + dx * (h + de), y: CY + dy * (h + de) }, { x: CX + dx * (h + la), y: CY + dy * (h + la) }, cul, [0, 0.75, 1], TileMode.Clamp);
  u.paint.setShader(sh);
  cv.drawPath(u.bolt, u.paint);
  u.paint.setShader(null);
  sh.dispose();
}

/** O linie frântă între două puncte (deplasarea mijlocului), ca descărcările din restul aplicației. */
export function zigzag(a: Pt, b: Pt, tare: number): Pt[] {
  "worklet";
  let pts: Pt[] = [a, b];
  let off = tare;
  for (let g = 0; g < 5; g++) {
    const np: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
      const k = (Math.random() - 0.5) * off;
      np.push([(p[0] + q[0]) / 2 - (dy / len) * k, (p[1] + q[1]) / 2 + (dx / len) * k], q);
    }
    pts = np;
    off *= 0.55;
  }
  return pts;
}

/** Un cadru întreg. `luciu` = cât s-a mutat lucirea sticlei (după cum e înclinat telefonul). */
export function deseneaza(cv: SkCanvas, u: Unelte, loc: Loc, l: Lichid, luciu: number, arcs: Arc[], stropi: Stropi[], el: number) {
  "worklet";
  const pt = u.paint;
  const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
  // aproape gol sau plin de tot, suprafața se stinge (n-ar mai avea unde să se vadă)
  const plin = Math.max(0, Math.min(1, l.nivel / 0.03));
  const fata = Math.max(0, Math.min(1, l.nivel / 0.03, (1 - l.nivel) / 0.02));
  cv.save();
  cv.translate(loc.x, loc.y);
  cv.scale(loc.k, loc.k);

  // lumina din spatele sticlei: urmează lichidul și tresare la valuri
  pt.setStyle(PaintStyle.Fill);
  if (plin > 0) {
    const p = taiat(u.pb, dx, dy, l.h);
    pt.setColor(u.ACC);
    pt.setAlphaf(plin * Math.min(0.9, 0.64 + 0.16 * l.val));
    pt.setMaskFilter(u.mfHalou);
    cv.drawPath(p, pt);
    pt.setMaskFilter(null);
    p.dispose();
  }
  pt.setAlphaf(1);
  cv.drawPicture(u.fund);

  cv.save();
  cv.clipPath(u.bolt, ClipOp.Intersect, true);
  if (plin > 0) {
    // de aici, axele lichidului: zero la suprafață, în jos spre fund
    cv.save();
    cv.translate(CX + dx * l.h, CY + dy * l.h);
    cv.rotate((-l.unghi * 180) / Math.PI, 0, 0);
    pt.setAlphaf(plin);
    pt.setShader(u.shSticla);
    cv.drawRect(u.banda, pt);
    let suprafataSus: SkPath | null = null;
    for (let strat = 1; strat >= 0; strat--) {
      const c = contur(l, strat);
      let xp = 0, yp = 0;
      for (let i = 0; i < PUNCTE; i++) {
        const x = -RAZA + (2 * RAZA * i) / (PUNCTE - 1);
        // valul din spate se vede puțin deasupra: e marginea din spate a sticlei
        const y = (c[2 * i] - CX) * dx + (c[2 * i + 1] - CY) * dy - l.h - strat * 0.85 * fata;
        // prin mijlocul dintre puncte, ca valul să fie rotund
        if (i) u.pb.quadTo(xp, yp, (xp + x) / 2, (yp + y) / 2);
        else u.pb.moveTo(x, y);
        xp = x;
        yp = y;
      }
      u.pb.lineTo(xp, yp);
      if (!strat) suprafataSus = u.pb.build();
      u.pb.lineTo(RAZA, 32);
      u.pb.lineTo(-RAZA, 32);
      u.pb.close();
      const p = u.pb.detach();
      pt.setShader(strat ? u.shSpate : u.shLichid);
      cv.drawPath(p, pt);
      if (!strat) {
        pt.setShader(u.shLumina);
        cv.drawPath(p, pt);
      }
      p.dispose();
    }
    pt.setShader(null);
    if (suprafataSus) {
      if (fata > 0) {
        // muchia fierbinte a suprafeței
        pt.setStyle(PaintStyle.Stroke);
        pt.setColor(u.LUCIU);
        pt.setAlphaf(0.7 * fata);
        pt.setStrokeWidth(0.75);
        pt.setMaskFilter(u.mfLinie);
        cv.drawPath(suprafataSus, pt);
        pt.setMaskFilter(null);
        pt.setColor(u.MIEZ);
        pt.setAlphaf(fata);
        pt.setStrokeWidth(0.18);
        cv.drawPath(suprafataSus, pt);
        pt.setStyle(PaintStyle.Fill);
      }
      suprafataSus.dispose();
    }
    cv.restore();

    for (let i = 0; i < l.bule.length; i += 5) {
      const x = l.bule[i], y = l.bule[i + 1], r = l.bule[i + 2];
      const a = plin * Math.max(0, Math.min(1, ((x - CX) * dx + (y - CY) * dy - l.h - 0.35) / 0.9));
      if (a <= 0) continue;
      pt.setColor(u.LUCIU);
      pt.setAlphaf(0.3 * a);
      cv.drawCircle(x, y, r, pt);
      pt.setColor(u.MIEZ);
      pt.setStyle(PaintStyle.Stroke);
      pt.setStrokeWidth(0.07);
      pt.setAlphaf(0.75 * a);
      cv.drawCircle(x, y, r, pt);
      pt.setStyle(PaintStyle.Fill);
      pt.setAlphaf(0.95 * a);
      cv.drawCircle(x - r * 0.35, y - r * 0.38, r * 0.2, pt);
    }
    // marginile mai închise îi dau grosime; se pierd spre suprafață
    pt.setStyle(PaintStyle.Stroke);
    pt.setAlphaf(0.62 * plin);
    pt.setStrokeWidth(1);
    pt.setMaskFilter(u.mfVolum);
    laSuprafata(cv, u, dx, dy, l.h, 0, 2.2, u.volum);
    pt.setMaskFilter(null);
    pt.setAlphaf(1);
  }
  // lucirea sticlei se plimbă puțin pe margine când înclini telefonul
  cv.translate(luciu * 0.66, -luciu * 0.75);
  cv.drawPicture(u.luciri);
  cv.restore();

  // marginea sticlei, apoi lumina lichidului prinsă în ea
  cv.drawPicture(u.rama);
  pt.setStyle(PaintStyle.Stroke);
  if (plin > 0) {
    // întâi culoarea, apoi un miez subțire aproape alb: așa arată un tub de neon
    pt.setAlphaf(plin);
    pt.setStrokeWidth(0.4);
    laSuprafata(cv, u, dx, dy, l.h, -5, 0.8, u.margine);
    pt.setStrokeWidth(0.13);
    laSuprafata(cv, u, dx, dy, l.h, -5, 0.8, u.miezMargine);
  }

  // descărcările de la atingere
  if (arcs.length || stropi.length) {
    pt.setBlendMode(BlendMode.Screen);
    for (const a of arcs) {
      if (!a.pts) continue;
      const viata = 1 - (el - a.born) / a.life;
      const f = Math.min(1, viata * 2.2) * (0.65 + 0.35 * Math.random());
      for (let i = 0; i < a.pts.length; i++) {
        if (i) u.pb.lineTo(a.pts[i][0], a.pts[i][1]);
        else u.pb.moveTo(a.pts[i][0], a.pts[i][1]);
      }
      const p = u.pb.detach();
      pt.setColor(u.ACC);
      pt.setAlphaf(0.6 * f);
      pt.setStrokeWidth(0.62);
      pt.setMaskFilter(u.mfLinie);
      cv.drawPath(p, pt);
      pt.setAlphaf(0.9 * f);
      pt.setStrokeWidth(0.24);
      pt.setMaskFilter(u.mfFin);
      cv.drawPath(p, pt);
      pt.setMaskFilter(null);
      pt.setColor(u.MIEZ);
      pt.setAlphaf(f);
      pt.setStrokeWidth(0.13);
      cv.drawPath(p, pt);
      p.dispose();
    }
    pt.setStyle(PaintStyle.Fill);
    pt.setColor(u.LUCIU);
    for (const x of stropi) {
      pt.setAlphaf(Math.max(0, 1 - (el - x.born) / x.life));
      cv.drawCircle(x.x, x.y, 0.11, pt);
    }
    pt.setBlendMode(BlendMode.SrcOver);
  }
  pt.setAlphaf(1);
  cv.restore();
}

/** Cadrul liniștit, făcut o dată (tot pe firul JS): primul de pe ecran și singurul la „Reduce mișcarea”. */
export function cadruLinistit(c: Culori, loc: Loc, nivel: number): SkPicture {
  const u = faUnelte(c, loc);
  const l = lichidNou(nivel);
  l.h = suprafata(0, nivel);
  l.val = 0.42;
  l.faza = 0.9;
  for (let i = 0; i < l.bule.length; i += 5) {
    const t = i / l.bule.length;
    l.bule[i] = CX - 2.6 + 5.2 * Math.abs(Math.sin(i * 7.7 + 1));
    l.bule[i + 1] = CY + l.h + (11 - l.h) * (0.15 + 0.7 * t);
  }
  const cv = u.rec.beginRecording(u.cadru);
  deseneaza(cv, u, loc, l, 0, [], [], 0);
  return u.rec.finishRecordingAsPicture();
}

/** Desenul merge doar cât ecranul e în față și aplicația nu e în fundal (ca la ui/Scanteie.tsx). */
function usePornit() {
  const [vizibil, setVizibil] = useState(true);
  const [activ, setActiv] = useState(AppState.currentState !== "background");
  useFocusEffect(
    useCallback(() => {
      setVizibil(true);
      return () => setVizibil(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActiv(s !== "background"));
    setActiv(AppState.currentState !== "background");
    return () => sub.remove();
  }, []);
  return vizibil && activ;
}

type Legaturi = {
  c: Culori;
  loc: Loc;
  st: SharedValue<Stare | null>;
  pic: SharedValue<SkPicture>;
  tinta: SharedValue<number>;
  cerere: SharedValue<{ n: number; x: number; y: number }>;
  nivel?: SharedValue<number>;
};

/** Motorul: există doar cât se mișcă lichidul. La plecarea lui se opresc și cadrele, și senzorul; starea rămâne în `st`. */
function Motor({ c, loc, st, pic, tinta, cerere, nivel }: Legaturi) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, SENZOR);
  const cheie = `${c.acc}|${loc.w}`;
  const cadru = useCallback(
    (fi: FrameInfo) => {
      "worklet";
      let s = st.value;
      if (!s) {
        s = { cheie: "", u: null, l: lichidNou(1), el: 0, orb: 0, gx: 0, cerere: cerere.value.n, arcs: [], stropi: [], v: 0, vMax: 0, poc: 0, scris: 0, vechi: [] };
        // intră plin și deja clătinat, ca o sticlă abia pusă jos
        s.l.viteza = 2.6;
        s.l.val = 1;
        st.value = s;
      }
      if (s.cheie !== cheie || !s.u) {
        s.u = faUnelte(c, loc);
        s.cheie = cheie;
      }
      const u = s.u;
      const l = s.l;
      const dt = fi.timeSincePreviousFrame == null ? 0 : Math.min(0.05, fi.timeSincePreviousFrame / 1000);
      s.el += dt;
      const el = s.el;

      // Încotro e josul: x spre dreapta, y în sus, în m/s² (la fel pe iPhone și pe Android).
      const g = sensor.value;
      let gx = g.x / 9.81, gy = -g.y / 9.81;
      const simulat = g.x === 0 && g.y === 0 && g.z === 0;
      if (simulat) {
        // nicio citire: întâi drept, iar dacă telefonul n-are senzor, se leagănă încet singur
        s.orb += dt;
        const cat = Math.max(0, Math.min(1, (s.orb - 0.8) / 1.5));
        gx = cat * (0.17 * Math.sin(el * 0.9) + 0.08 * Math.sin(el * 2.1 + 1));
        gy = Math.sqrt(1 - gx * gx);
      } else s.orb = 0;
      s.gx += (gx - s.gx) * Math.min(1, dt * 7);

      const q = cerere.value;
      if (q.n !== s.cerere) {
        s.cerere = q.n;
        atinge(l, q.x < CX ? 1 : -1);
        // descărcarea pleacă din lichid (sau din vârful fulgerului, dacă ai atins chiar suprafața) și sare la deget
        const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
        const lat = Math.max(-3.2, Math.min(3.2, (q.x - CX) * dy - (q.y - CY) * dx));
        let din: Pt = [CX + dx * l.h + dy * lat * 0.4, CY + dy * l.h - dx * lat * 0.4];
        if (l.nivel < 0.02) din = [8.6, 23];
        if (Math.hypot(din[0] - q.x, din[1] - q.y) < 3) din = Math.hypot(15.6 - q.x, 1 - q.y) > Math.hypot(8.6 - q.x, 23 - q.y) ? [15.6, 1] : [8.6, 23];
        for (let i = 0; i < 2; i++) s.arcs.push({ from: din, to: [q.x, q.y], born: el + i * 0.05, life: 0.2 + 0.12 * Math.random(), pts: null, sarit: false });
      }

      const t = el < 0.45 ? 1 : tinta.value;
      pas(l, dt, gx, gy, t);

      // lovește peretele tare: se oprește și se întoarce brusc. O singură bătaie scurtă, rar, și niciodată la intrare.
      if (l.viteza * s.v < 0) {
        if (!simulat && s.vMax > 5.2 && el > 1.8 && el - s.poc > 0.4) {
          s.poc = el;
          scheduleOnRN(ticPerete);
        }
        s.vMax = 0;
      }
      s.v = l.viteza;
      s.vMax = Math.max(s.vMax, Math.abs(l.viteza));

      // cifra de lângă sticlă merge cu lichidul; de 30 de ori pe secundă ajunge
      if (nivel && nivel.value !== l.nivel && (el - s.scris > 0.033 || l.nivel === t)) {
        s.scris = el;
        nivel.value = l.nivel;
      }

      if (s.arcs.length || s.stropi.length) {
        s.arcs = s.arcs.filter((a) => el - a.born < a.life);
        s.stropi = s.stropi.filter((x) => el - x.born < x.life);
        for (const a of s.arcs) {
          if (el < a.born) continue;
          if (!a.pts || Math.random() < 0.3) a.pts = zigzag(a.from, a.to, Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]) * 0.32);
          if (a.sarit) continue;
          a.sarit = true;
          for (let k = 0; k < 5; k++) {
            const u0 = Math.random() * 6.283, sp = 3 + 6 * Math.random();
            s.stropi.push({ x: a.to[0], y: a.to[1], vx: Math.cos(u0) * sp, vy: Math.sin(u0) * sp, born: el, life: 0.3 + 0.25 * Math.random() });
          }
        }
        for (const x of s.stropi) {
          x.x += x.vx * dt;
          x.y += x.vy * dt;
          x.vx += gx * 12 * dt;
          x.vy += gy * 12 * dt;
        }
      }

      const cv = u.rec.beginRecording(u.cadru);
      deseneaza(cv, u, loc, l, Math.max(-1, Math.min(1, s.gx)) * 1.5, s.arcs, s.stropi, el);
      const nou = u.rec.finishRecordingAsPicture();
      pic.value = nou;
      // Pânza ține singură cadrul pe care îl arată; cele de dinainte se eliberează pe loc, nu când apucă memoria.
      s.vechi.push(nou);
      if (s.vechi.length > 3) s.vechi.shift()!.dispose();
    },
    [c, loc, cheie, st, pic, tinta, cerere, nivel, sensor],
  );
  useFrameCallback(cadru);
  return null;
}

/**
 * `plin`: 0–1, cât a rămas. `size`: lățimea cutiei (în schiță 186); înălțimea vine din ea.
 * `nivel`: dacă e dat, primește mereu nivelul de pe ecran, ca o cifră de lângă să meargă odată cu lichidul.
 */
export function FulgerLichid({ plin, size = 186, nivel }: { plin: number; size?: number; nivel?: SharedValue<number> }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const pornit = usePornit();
  const c = useMemo(() => culori(acc), [acc]);
  const W = Math.round(size), H = Math.round(size * RAPORT);
  const loc = useMemo<Loc>(() => {
    const k = W / LAT;
    // mijlocul fulgerului în mijlocul cutiei
    return { w: W + 2 * MARGINE, h: H + 2 * MARGINE, x: MARGINE + W / 2 - CX * k, y: MARGINE + H / 2 - CY * k, k };
  }, [W, H]);

  const cat = Math.max(0, Math.min(1, plin));
  const st = useSharedValue<Stare | null>(null);
  const tinta = useSharedValue(cat);
  const cerere = useSharedValue({ n: 0, x: 0, y: 0 });
  // din primul cadru e sticla pe ecran, plină: de aici pornește și mișcarea
  const [prima] = useState(() => cadruLinistit(c, loc, still ? cat : 1));
  const pic = useSharedValue<SkPicture>(prima);
  const nr = useRef(0);

  useEffect(() => {
    tinta.value = cat;
  }, [cat, tinta]);
  useEffect(() => {
    if (!still) return;
    pic.value = cadruLinistit(c, loc, cat);
    if (nivel) nivel.value = cat;
  }, [still, c, loc, cat, pic, nivel]);

  const apasa = (e: GestureResponderEvent) => {
    if (still) return;
    const { locationX, locationY } = e.nativeEvent;
    cerere.value = { n: ++nr.current, x: (locationX + MARGINE - loc.x) / loc.k, y: (locationY + MARGINE - loc.y) / loc.k };
    void vibreaza("scanteie");
  };

  const panza = useMemo(
    () => (
      <Canvas style={{ width: loc.w, height: loc.h }}>
        <Picture picture={pic} />
      </Canvas>
    ),
    [loc, pic],
  );

  // Pentru cititorul de ecran e doar un desen: procentul scrie alături.
  return (
    <Pressable onPress={apasa} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: W, height: H }}>
      <View pointerEvents="none" style={{ position: "absolute", left: -MARGINE, top: -MARGINE }}>
        {panza}
      </View>
      {pornit && !still ? <Motor c={c} loc={loc} st={st} pic={pic} tinta={tinta} cerere={cerere} nivel={nivel} /> : null}
    </Pressable>
  );
}
