// Turul cu trăsnet, ca pe site (A.O.): un trăsnet cade pe meniu, pe câmpul de scris și pe butonul de apel,
// apoi pe Chogni. Pe telefon, Chogni e un ecran separat, așa că pașii lui se arată pe o machetă mică
// a panoului, în tur (turul nu schimbă nicio setare). Textele sunt aceleași ca pe site.
// Întunericul cu gaura și trăsnetul se desenează cu Skia, pe firul interfeței (reanimated), ca să fie line.
import { BlurMask, Canvas, Circle, FillType, Group, Path, RadialGradient, Rect, Shadow, Skia, rect as skRect, rrect as skRRect, usePathValue, vec } from "@shopify/react-native-skia";
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Animated, Easing, Modal, Pressable, useWindowDimensions, View, type ViewStyle } from "react-native";
import Reanimated, { cancelAnimation, Easing as REasing, Extrapolation, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Path as SvgPath } from "react-native-svg";
import { sunetTrasnet } from "@/lib/sunete";
import { useStore } from "@/lib/store";
import { C, F, alfa, useAccent } from "@/lib/theme";
import { BOLT, Bolt, ICONS, Icon } from "./Bolt";
import { CHEV, useReduceMotion } from "./Grup";
import { T } from "./kit";
import { tr, useLimbaUi } from "@/lib/limba";

export const TUR_KEY = "fulger-tur-vazut";

export type Tinta = RefObject<ComponentRef<typeof View> | null>;
type R = { x: number; y: number; w: number; h: number; r: number };
type Canal = { main: string; A: string[]; B: string[]; x0: number };
type Lovitura = { id: number; canal: Canal; x: number; y: number };

// ---------- trăsnetul: canal natural (deplasarea mijlocului), ca pe site ----------
type Pt = [number, number];
function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function md(a: Pt, b: Pt, d: number, depth: number, r: () => number): Pt[] {
  if (!depth) return [a, b];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const off = (r() * 2 - 1) * d, along = (r() * 2 - 1) * d * 0.25;
  const m: Pt = [(a[0] + b[0]) / 2 - (dy / len) * off + (dx / len) * along, (a[1] + b[1]) / 2 + (dx / len) * off + (dy / len) * along];
  return md(a, m, d * 0.56, depth - 1, r).concat(md(m, b, d * 0.56, depth - 1, r).slice(1));
}
const pth = (pts: Pt[]) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");

function canal(x1: number, y1: number, vw: number): Canal {
  const r = rnd((Math.random() * 1e9) | 0);
  const side = r() < 0.5 ? -1 : 1;
  const dev = y1 < 140 ? 20 + r() * 40 : 60 + r() * 110;
  const x0 = Math.max(16, Math.min(vw - 16, x1 + side * dev));
  const y0 = -40;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const main = md([x0, y0], [x1, y1], len * 0.2, 7, r);
  const br = (k: number) => {
    const out: Pt[][] = [];
    for (let i = 0; i < k; i++) {
      const idx = 2 + Math.floor(r() * (main.length * 0.72));
      const p = main[idx], q = main[Math.min(idx + 6, main.length - 1)];
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.6);
      const bl = len * (0.1 + r() * 0.22);
      const pts = md(p, [p[0] + Math.cos(ang) * bl, p[1] + Math.sin(ang) * bl], bl * 0.28, 5, r);
      out.push(pts);
      if (r() < 0.45) {
        const pp = pts[Math.floor(pts.length * (0.3 + r() * 0.4))];
        const a2 = ang + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.5), l2 = bl * (0.3 + r() * 0.3);
        out.push(md(pp, [pp[0] + Math.cos(a2) * l2, pp[1] + Math.sin(a2) * l2], l2 * 0.3, 4, r));
      }
    }
    return out.map(pth);
  };
  return { main: pth(main), A: br(3), B: br(3), x0 };
}

/** Cât durează „liderul” (canalul slab care se desenează din cer spre țintă) până lovește. */
const LIDER = 200;
const TOTAL = 1600;

/** O valoare pe cadre cheie (ms → valoare), pe ceasul trăsnetului, calculată pe firul interfeței. */
function useKf(t: SharedValue<number>, pts: [number, number][]) {
  const ms = pts.map(([m]) => m);
  const v = pts.map(([, x]) => x);
  return useDerivedValue(() => interpolate(t.value, ms, v, Extrapolation.CLAMP));
}

/** Trăsnetul întreg, într-un singur Canvas Skia: cerul aprins, liderul, canalul, ramurile, lumina și fulgerul născut. */
function Trasnet({ l, vw, vh, acc }: { l: Lovitura; vw: number; vh: number; acc: string }) {
  const t = useSharedValue(0);
  // Căile se fac o singură dată, înainte să pornească liderul.
  const p = useMemo(() => {
    const mk = (d: string) => Skia.Path.MakeFromSVGString(d);
    const lista = (ds: string[]) => ds.map(mk).filter((x): x is NonNullable<typeof x> => !!x);
    return { main: mk(l.canal.main), A: lista(l.canal.A), B: lista(l.canal.B), bolt: mk(BOLT) };
  }, [l]);
  useEffect(() => {
    t.value = 0;
    t.value = withTiming(TOTAL, { duration: TOTAL, easing: REasing.linear });
    return () => cancelAnimation(t);
  }, [l.id, t]);

  const cer = useKf(t, [[0, 0], [199, 0], [200, 0.5], [250, 0.06], [288, 0.36], [339, 0.04], [418, 0.22], [620, 0]]);
  const liderO = useKf(t, [[0, 0.6], [190, 0.6], [200, 0]]);
  const liderEnd = useKf(t, [[0, 0], [190, 1]]);
  const can = useKf(t, [[0, 0], [199, 0], [200, 1], [248, 0.22], [290, 1], [338, 0.12], [422, 0.85], [500, 0.45], [800, 0]]);
  const ramA = useKf(t, [[0, 0], [199, 0], [200, 1], [248, 0.15], [280, 0]]);
  const ramB = useKf(t, [[0, 0], [280, 0], [289, 0.95], [338, 0.1], [419, 0.75], [730, 0]]);
  const bloomO = useKf(t, [[0, 0], [199, 0], [200, 1], [494, 0.55], [1600, 0]]);
  const bloomS = useKf(t, [[0, 1], [200, 1], [494, 1.15], [1600, 1.3]]);
  const caldO = useKf(t, [[0, 0], [200, 0], [236, 1], [515, 1], [1100, 0]]);
  const caldS = useKf(t, [[0, 1.5], [200, 1.5], [236, 1.35], [515, 1], [1100, 0.9]]);
  const bloomT = useDerivedValue(() => [{ scale: bloomS.value }]);
  const caldT = useDerivedValue(() => [{ scale: caldS.value }]);

  // Strălucirea din jurul canalului e încețoșată (ca blur-ul de pe site): wg × 0,6.
  const strat = (ps: NonNullable<typeof p.main>[], wg: number, wm: number, wc: number) =>
    ps.map((pp, i) => (
      <Group key={i}>
        <Path path={pp} style="stroke" strokeWidth={wg} strokeCap="round" strokeJoin="round" color={acc} opacity={0.55}>
          <BlurMask blur={wg * 0.6} style="normal" />
        </Path>
        <Path path={pp} style="stroke" strokeWidth={wm} strokeCap="round" strokeJoin="round" color={acc} opacity={0.9}>
          <BlurMask blur={0.6} style="normal" />
        </Path>
        <Path path={pp} style="stroke" strokeWidth={wc} strokeCap="round" strokeJoin="round" color="#FBFFF0" />
      </Group>
    ));

  // Cerul: elipsă 120% × 70% din colțul de sus, deasupra locului de unde pleacă trăsnetul.
  const rx = vw * 1.2, ry = vh * 0.7, k = ry / rx;
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, width: vw, height: vh }}>
      <Canvas style={{ width: vw, height: vh }}>
        <Group opacity={cer} transform={[{ scaleY: k }]} origin={vec(l.canal.x0, 0)}>
          <Rect x={0} y={0} width={vw} height={vh / k}>
            <RadialGradient c={vec(l.canal.x0, 0)} r={rx} colors={["rgba(244,255,222,0.85)", alfa(acc, 0.18), alfa(acc, 0)]} positions={[0, 0.5, 0.85]} />
          </Rect>
        </Group>
        {p.main ? <Path path={p.main} style="stroke" strokeWidth={1.1} strokeCap="round" strokeJoin="round" color={acc} start={0} end={liderEnd} opacity={liderO} /> : null}
        {p.main ? <Group opacity={can}>{strat([p.main], 12, 3.4, 1.5)}</Group> : null}
        <Group opacity={ramA}>{strat(p.A, 6, 1.8, 0.8)}</Group>
        <Group opacity={ramB}>{strat(p.B, 6, 1.8, 0.8)}</Group>
        <Group opacity={bloomO} transform={bloomT} origin={vec(l.x, l.y)}>
          <Circle cx={l.x} cy={l.y} r={60}>
            <RadialGradient c={vec(l.x, l.y)} r={60} colors={["rgba(250,255,236,0.95)", alfa(acc, 0.45), alfa(acc, 0)]} positions={[0, 0.22, 0.62]} />
          </Circle>
        </Group>
        {p.bolt ? (
          <Group opacity={caldO} transform={caldT} origin={vec(l.x, l.y)}>
            <Group transform={[{ translateX: l.x - 15 }, { translateY: l.y - 15 }, { scale: 30 / 24 }]}>
              <Path path={p.bolt} color="#FDFFF5">
                <Shadow dx={0} dy={0} blur={3} color="#FFFFFF" />
                <Shadow dx={0} dy={0} blur={8} color={acc} />
              </Path>
            </Group>
          </Group>
        ) : null}
      </Canvas>
    </View>
  );
}

/** Întunericul cu gaura luminată pe țintă; gaura se mută și își schimbă mărimea lin (300 ms, ca pe site). */
function Intuneric({ rect, vw, vh, calm }: { rect: R | null; vw: number; vh: number; calm: boolean }) {
  const hx = useSharedValue(vw / 2);
  const hy = useSharedValue(vh / 2);
  const hw = useSharedValue(0);
  const hh = useSharedValue(0);
  const hr = useSharedValue(0);
  useEffect(() => {
    const r = rect ?? { x: vw / 2, y: vh / 2, w: 0, h: 0, r: 0 };
    const cfg = { duration: calm ? 0 : 300, easing: REasing.bezier(0, 0, 0.58, 1) };
    hx.value = withTiming(r.x, cfg);
    hy.value = withTiming(r.y, cfg);
    hw.value = withTiming(r.w, cfg);
    hh.value = withTiming(r.h, cfg);
    hr.value = withTiming(r.r, cfg);
  }, [rect, vw, vh, calm, hx, hy, hw, hh, hr]);
  const gaura = usePathValue((b) => {
    "worklet";
    b.addRect(skRect(-2, -2, vw + 4, vh + 4));
    b.addRRect(skRRect(skRect(hx.value, hy.value, hw.value, hh.value), hr.value, hr.value));
    b.setFillType(FillType.EvenOdd);
  });
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, width: vw, height: vh }}>
      <Canvas style={{ width: vw, height: vh }}>
        <Path path={gaura} color="rgba(6,6,5,0.74)" />
      </Canvas>
    </View>
  );
}

/** Butonul principal pulsează: un inel care se lărgește 12 px și se stinge (1,6 s, la nesfârșit), ca pe site. */
function Puls({ acc, delay, calm, style, children }: { acc: string; delay: number; calm: boolean; style?: ViewStyle; children: ReactNode }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    p.value = 0;
    p.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 1120, easing: REasing.ease }), withTiming(1, { duration: 480 })), -1, false));
    return () => cancelAnimation(p);
  }, [delay, calm, p]);
  const inel = useAnimatedStyle(() => {
    const s = -12 * p.value;
    return { top: s, bottom: s, left: s, right: s, opacity: 0.55 * (1 - p.value) };
  });
  return (
    <View style={style}>
      {calm ? null : <Reanimated.View pointerEvents="none" style={[{ position: "absolute", borderRadius: 999, backgroundColor: acc }, inel]} />}
      {children}
    </View>
  );
}

/** Textul bulei, cuvânt cu cuvânt (ca pe site: fiecare apare în 160 ms, la 70 ms unul după altul). <b>…</b> = cuvinte aprinse. */
function Cuvinte({ text: ro, acc, delay, lh, center, calm }: { text: string; acc: string; delay: number; lh: number; center?: boolean; calm: boolean }) {
  useLimbaUi();
  const text = tr(ro);
  const parts = useMemo(() => {
    const out: { w: string; b: boolean }[] = [];
    text.split(/(<b>.*?<\/b>)/).forEach((seg) => {
      if (!seg) return;
      const b = seg.startsWith("<b>");
      seg
        .replace(/<\/?b>/g, "")
        .split(/\s+/)
        .forEach((w) => w && out.push({ w, b }));
    });
    return out;
  }, [text]);
  const vals = useMemo(() => parts.map(() => new Animated.Value(calm ? 1 : 0)), [parts, calm]);
  useEffect(() => {
    if (calm) return;
    const a = Animated.sequence([Animated.delay(delay), Animated.stagger(70, vals.map((v) => Animated.timing(v, { toValue: 1, duration: 160, easing: Easing.ease, useNativeDriver: true })))]);
    a.start();
    return () => a.stop();
  }, [vals, delay, calm]);
  return (
    <View accessible accessibilityLabel={text.replace(/<\/?b>/g, "")} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: center ? "center" : "flex-start" }}>
      {parts.map((p, i) => (
        <Animated.Text
          key={i}
          style={{
            fontFamily: p.b ? F.semibold : F.regular,
            fontSize: 16,
            lineHeight: lh,
            color: p.b ? acc : C.text,
            opacity: vals[i],
            transform: [{ translateY: vals[i].interpolate({ inputRange: [0, 1], outputRange: [2, 0] }) }],
          }}
        >
          {i < parts.length - 1 ? `${p.w} ` : p.w}
        </Animated.Text>
      ))}
    </View>
  );
}

type Pas = { tinta: "meniu" | "mesaj" | "suna" | "chogni" | "comutator" | "cand" | "suna-el"; text: string; alt?: string; apasa?: boolean };
const PASI: Pas[] = [
  { tinta: "meniu", text: "De aici îți deschizi o <b>conversație nouă</b> și le găsești pe cele vechi." },
  { tinta: "mesaj", text: "Aici îmi <b>scrii.</b> Cu butonul din stânga îmi trimiți și o poză." },
  { tinta: "suna", text: "Aici mă <b>suni.</b> Vorbim ca la telefon, cu vocea." },
  { tinta: "chogni", text: "Acum e rândul tău: <b>apasă pe Chogni.</b>", apasa: true },
  { tinta: "comutator", text: "Ăsta e întrerupătorul. <b>Pornit,</b> Chogni e treaz și îți scrie singur când are ceva util. <b>Oprit,</b> doarme." },
  {
    tinta: "cand",
    text: "Alegi <b>când se trezește:</b> la o oră fixă sau din câte în câte ore. Noaptea doarme.",
    alt: "Când îl pornești, alegi <b>când se trezește:</b> la o oră fixă sau din câte în câte ore. Noaptea doarme.",
  },
  {
    tinta: "suna-el",
    text: "Dacă vrei, <b>te sună el.</b> Doar când contează, între 9 și 21, cel mult o dată pe zi.",
    alt: "Tot de aici îi dai voie să <b>te sune.</b> Doar când contează, între 9 și 21, cel mult o dată pe zi.",
  },
];
const N = PASI.length;
const FINAL = "Asta e tot. Le găsești oricând în <b>meniu.</b>";

/** Colțurile fiecărei ținte (ca pe site: raza ei, cel mult jumătate din latura mică, plus 4). */
const RAZA: Record<string, number> = { meniu: 999, suna: 999, fulger: 999, mesaj: 23, chogni: 14, comutator: 16, cand: 16, "suna-el": 16, card: 24 };

/** Un comutator desenat (nu se apasă: e doar macheta). */
function ComutatorMic({ acc, on }: { acc: string; on: boolean }) {
  return (
    <View style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: on ? acc : "#2E2E2C", justifyContent: "center" }}>
      <View style={{ position: "absolute", left: on ? 23 : 3, width: 26, height: 26, borderRadius: 13, backgroundColor: on ? C.bg : C.dim }} />
    </View>
  );
}

/** Intrarea unei bule: de jos (6 px), din 98%, ca „tur-in” de pe site. */
const intrare = (v: Animated.Value) => ({
  opacity: v,
  transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }],
});

export function Tur({ direct, tinte, onDone }: { direct: boolean; tinte: { meniu: Tinta; mesaj: Tinta; suna: Tinta; fulger: Tinta }; onDone: () => void }) {
  const acc = useAccent();
  const calm = useReduceMotion();
  const { width: vw, height: vh } = useWindowDimensions();
  /** Chogni e pornit acum? Dacă nu, pasul cu întrerupătorul se sare și macheta arată „Doarme”. */
  const treaz = useStore((a) => a.chogni?.on === true);
  /** -1 = întrebarea de la început; N = finalul. */
  const [pas, setPas] = useState(direct ? 0 : -1);
  const [rect, setRect] = useState<R | null>(null);
  const [lov, setLov] = useState<Lovitura | null>(null);
  const [gata, setGata] = useState(false);
  const nr = useRef(0);
  const primul = useRef(true);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  const mock = {
    chogni: useRef<ComponentRef<typeof View>>(null),
    comutator: useRef<ComponentRef<typeof View>>(null),
    cand: useRef<ComponentRef<typeof View>>(null),
    "suna-el": useRef<ComponentRef<typeof View>>(null),
    card: useRef<ComponentRef<typeof View>>(null),
  };
  const intra = useRef(new Animated.Value(0)).current;
  const butoane = useRef(new Animated.Value(0)).current;
  const insigna = useRef(new Animated.Value(0)).current;

  /** Ținta pasului și numele ei (pentru colțuri); null = pasul se sare. */
  const tintaPas = (p: number): [Tinta, string] | null => {
    if (p < 0) return null;
    if (p >= N) return [tinte.fulger, "fulger"];
    const t = PASI[p].tinta;
    if (t === "meniu" || t === "mesaj" || t === "suna") return [tinte[t], t];
    if (t === "chogni") return [mock.chogni, t];
    if (treaz) return [mock[t], t];
    // Chogni doarme: fără întrerupător; restul arată tot cardul, cu textele „Când îl pornești…”.
    return t === "comutator" ? null : [mock.card, "card"];
  };

  const loveste = (r: R) => {
    const x = r.x + r.w / 2, y = r.y + Math.min(r.h / 2, 60);
    if (calm) {
      setRect(r);
      setGata(true);
      return;
    }
    setLov({ id: ++nr.current, canal: canal(x, y, vw), x, y });
    later(() => {
      sunetTrasnet();
      setRect(r);
    }, LIDER);
    later(() => setGata(true), LIDER + 420);
  };

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setGata(false);
    intra.setValue(0);
    butoane.setValue(0);
    insigna.setValue(0);
    // macheta lui Chogni apare la pasul 4: îi lăsăm timp să se așeze;
    // prima dată (mai ales din Setări › Refă turul) lăsăm ecranul chatului să termine de intrat
    const wait = primul.current ? 600 : pas === 3 ? 450 : pas >= 4 && pas < N ? 300 : pas === N ? 250 : 60;
    primul.current = false;
    // Răspunsul măsurării vine o singură dată și doar pentru pasul ăsta (unul întârziat de la pasul trecut nu mai contează).
    let viu = true;
    let raspuns = false;
    /** Fără țintă: pasul se sare; întrebarea și finalul apar oricum, jos, ca turul să aibă mereu butoane. */
    const faraTinta = () => {
      if (pas >= 0 && pas < N) return setPas((x) => x + 1);
      setRect(null);
      setGata(true);
    };
    later(() => {
      const t = pas === -1 ? ([tinte.fulger, "fulger"] as const) : tintaPas(pas);
      const el = t?.[0].current;
      if (!t || !el) return faraTinta();
      // Ținta tocmai a dispărut și măsurarea nu mai răspunde: nu rămânem cu ecranul întunecat, fără butoane.
      later(() => {
        if (!viu || raspuns) return;
        raspuns = true;
        faraTinta();
      }, 500);
      el.measureInWindow((x, y, w, h) => {
        if (!viu || raspuns) return;
        raspuns = true;
        if (!w || !h) return faraTinta();
        const r: R = { x: x - 4, y: y - 4, w: w + 8, h: h + 8, r: Math.min(RAZA[t[1]] ?? 12, Math.min(w, h) / 2) + 4 };
        if (pas === -1 || pas === N) {
          setRect(r);
          setGata(true);
        } else loveste(r);
      });
    }, wait);
    return () => {
      viu = false;
      timers.current.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pas]);

  const pasCurent = pas >= 0 && pas < N ? PASI[pas] : null;
  /** Textul pasului: cel obișnuit sau cel pentru Chogni oprit. */
  const text = pasCurent ? (!treaz && pasCurent.alt ? pasCurent.alt : pasCurent.text) : "";
  const cuvinte = tr(text).replace(/<\/?b>/g, "").split(/\s+/).filter(Boolean).length;
  const dupaText = 300 + cuvinte * 70;

  useEffect(() => {
    if (!gata) return;
    if (calm) {
      intra.setValue(1);
      butoane.setValue(1);
      insigna.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.timing(intra, { toValue: 1, duration: pas === -1 ? 350 : pas === N ? 400 : 300, easing: Easing.ease, useNativeDriver: true }),
      Animated.timing(butoane, { toValue: 1, duration: 300, delay: dupaText, easing: Easing.ease, useNativeDriver: true }),
      Animated.timing(insigna, { toValue: 1, duration: 300, easing: Easing.ease, useNativeDriver: true }),
    ]).start();
  }, [gata, pas, calm, intra, butoane, insigna, dupaText]);

  const next = () => setPas((x) => x + 1);
  const inchide = () => {
    timers.current.forEach(clearTimeout);
    onDone();
  };

  // ---------- bula: sub țintă dacă încape, altfel deasupra; lângă țintele foarte înalte ----------
  const bw = Math.min(340, vw - 24);
  let pos: { left: number; top?: number; bottom?: number } = { left: (vw - bw) / 2, bottom: 24 };
  let sageata: { side: "top" | "bottom"; x: number } | null = null;
  if (rect) {
    const cx = rect.x + rect.w / 2;
    const left = Math.max(12, Math.min(vw - bw - 12, cx - bw / 2));
    const ax = Math.max(18, Math.min(bw - 30, cx - left - 6));
    if (rect.h > vh * 0.45) {
      pos = rect.x + rect.w + 14 + bw < vw ? { left: rect.x + rect.w + 14, top: Math.max(16, rect.y + 40) } : { left, bottom: 24 };
    } else if (rect.y + rect.h + 14 + 190 < vh) {
      pos = { left, top: rect.y + rect.h + 14 };
      sageata = { side: "top", x: ax };
    } else {
      pos = { left, bottom: vh - rect.y + 14 };
      sageata = { side: "bottom", x: ax };
    }
  }
  const arataMacheta = pas >= 3 && pas < N;
  const mockTop = Math.max(90, vh * 0.12);

  const card = { position: "absolute" as const, borderRadius: 20, borderWidth: 1, borderColor: alfa(acc, 0.35), backgroundColor: C.card, padding: 16, paddingBottom: 14, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 18 } };
  const btn = { minHeight: 40, borderRadius: 20, backgroundColor: acc, paddingHorizontal: 16, alignItems: "center" as const, justifyContent: "center" as const };
  const iw = Math.min(260, vw - 24);
  const fw = Math.min(300, vw - 24);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={inchide} statusBarTranslucent>
      <View accessibilityViewIsModal accessibilityLabel={tr("Turul Fulger")} style={{ flex: 1 }}>
        {/* macheta lui Chogni (pașii 4–7), sub întuneric, ca ținta să fie „gaura” luminată */}
        {arataMacheta && (
          <View pointerEvents="none" style={{ position: "absolute", left: 16, right: 16, top: mockTop }}>
            {pas === 3 ? (
              <View style={{ borderRadius: 20, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, padding: 8 }}>
                {[
                  ["Chogni", ICONS.chogni],
                  ["Stilul tău", ICONS.sliders],
                  ["Nucleu memorie", ICONS.nucleu],
                  ["Setări", ICONS.gear],
                ].map(([t, d], i) => (
                  <View key={t} ref={i === 0 ? mock.chogni : undefined} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: C.card }}>
                    <Icon d={d} color={C.soft} />
                    <T weight="medium" style={{ flex: 1, fontSize: 16 }}>
                      {t}
                    </T>
                    {i === 0 ? <Icon d={CHEV} size={17} color="#5A5A56" /> : null}
                  </View>
                ))}
              </View>
            ) : (
              <View ref={mock.card} collapsable={false} style={{ borderRadius: 24, borderWidth: 1, borderColor: C.edge, backgroundColor: "#151514", padding: 14, gap: 10 }}>
                <View ref={mock.comutator} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: "#151514", padding: 6 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: treaz ? acc : "#242422" }}>
                    <Bolt size={22} color={treaz ? C.onLime : C.dim} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="semibold" style={{ fontSize: 19 }}>
                      {treaz ? "E treaz" : "Doarme"}
                    </T>
                    <T style={{ fontSize: 12.5, color: C.muted }}>{treaz ? "Îți scrie singur când are ceva util de spus." : "Nu-ți scrie și nu te sună singur. Îți răspunde doar când îi scrii tu."}</T>
                  </View>
                  <ComutatorMic acc={acc} on={treaz} />
                </View>
                {treaz ? (
                  <>
                    <View ref={mock.cand} collapsable={false} style={{ borderRadius: 16, backgroundColor: "#151514", padding: 8 }}>
                      <T style={{ fontSize: 12.5, color: C.dim, marginBottom: 8 }}>Când se trezește</T>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {["1 oră", "3 ore", "La o oră fixă"].map((c, i) => (
                          <View key={c} style={{ minHeight: 34, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderColor: i === 1 ? acc : C.edge, backgroundColor: i === 1 ? alfa(acc, 0.14) : "transparent", paddingHorizontal: 12 }}>
                            <T weight="medium" style={{ fontSize: 13, color: i === 1 ? acc : C.soft }}>
                              {c}
                            </T>
                          </View>
                        ))}
                      </View>
                    </View>
                    <View ref={mock["suna-el"]} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: "#151514", padding: 8 }}>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontSize: 15.5 }}>Te poate suna</T>
                        <T style={{ fontSize: 12.5, color: C.dim }}>Doar când chiar contează.</T>
                      </View>
                      <ComutatorMic acc={acc} on />
                    </View>
                  </>
                ) : null}
              </View>
            )}
          </View>
        )}

        {/* întunericul, cu gaura luminată pe țintă */}
        <Intuneric rect={rect} vw={vw} vh={vh} calm={calm} />

        {rect && gata && pas >= 0 && pas < N && (
          <Animated.View
            key={`inel${pas}`}
            pointerEvents="none"
            style={{ position: "absolute", left: rect.x - 4, top: rect.y - 4, width: rect.w + 8, height: rect.h + 8, borderRadius: rect.r + 4, borderWidth: 2, borderColor: acc, opacity: intra, shadowColor: acc, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }}
          >
            {/* fulgerul născut din trăsnet rămâne pe colțul țintei */}
            <Animated.View style={{ position: "absolute", top: -11, right: -11, opacity: insigna, transform: [{ scale: insigna.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }], shadowColor: acc, shadowOpacity: 1, shadowRadius: 3, shadowOffset: { width: 0, height: 0 } }}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <SvgPath d={BOLT} fill={acc} />
              </Svg>
            </Animated.View>
          </Animated.View>
        )}
        {lov && <Trasnet key={lov.id} l={lov} vw={vw} vh={vh} acc={acc} />}

        {/* pe Chogni apasă omul */}
        {pasCurent?.apasa && rect && gata && (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Chogni")} onPress={next} style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r }} />
        )}

        {pas === -1 && gata && (
          <Animated.View style={[card, { ...pos, width: iw, left: (vw - iw) / 2 }, intrare(intra)]}>
            <T style={{ fontSize: 16, lineHeight: 22, textAlign: "center" }}>Vrei să vezi ce pot să fac?</T>
            <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
              <Puls acc={acc} delay={1000} calm={calm} style={{ flex: 1 }}>
                <Pressable accessibilityRole="button" onPress={next} style={[btn, { paddingHorizontal: 8 }]}>
                  <T weight="semibold" style={{ fontSize: 14, color: C.onLime }} numberOfLines={1}>
                    Da, arată-mi
                  </T>
                </Pressable>
              </Puls>
              <Pressable accessibilityRole="button" onPress={inchide} style={{ flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
                <T style={{ fontSize: 14, color: C.soft }}>Nu acum</T>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {pasCurent && gata && (
          <Animated.View key={`bula${pas}`} accessibilityLiveRegion="polite" style={[card, { ...pos, width: bw }, intrare(intra)]}>
            {sageata && (
              <View
                style={{
                  position: "absolute",
                  left: sageata.x,
                  width: 12,
                  height: 12,
                  backgroundColor: C.card,
                  transform: [{ rotate: "45deg" }],
                  borderColor: alfa(acc, 0.35),
                  ...(sageata.side === "top" ? { top: -7, borderTopWidth: 1, borderLeftWidth: 1 } : { bottom: -7, borderBottomWidth: 1, borderRightWidth: 1 }),
                }}
              />
            )}
            <Cuvinte text={text} acc={acc} delay={300} lh={23} calm={calm} />
            <Animated.View style={{ marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, opacity: butoane }}>
              <View accessible accessibilityLabel={tr(`Pasul ${pas + 1} din ${N}`)} style={{ flexDirection: "row", gap: 6 }}>
                {PASI.map((_, i) => (
                  <View key={i} style={{ height: 6, width: i === pas ? 16 : 6, borderRadius: 3, backgroundColor: i === pas ? acc : "#3A3A37" }} />
                ))}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Pressable accessibilityRole="button" onPress={inchide} style={{ minHeight: 40, justifyContent: "center" }}>
                  <T style={{ fontSize: 14, color: C.dim }}>Sari peste</T>
                </Pressable>
                {pasCurent.apasa ? (
                  <T weight="medium" style={{ fontSize: 13, color: acc }}>
                    Apasă pe Chogni
                  </T>
                ) : (
                  <Puls acc={acc} delay={dupaText + 900} calm={calm}>
                    <Pressable accessibilityRole="button" onPress={next} style={btn}>
                      <T weight="semibold" style={{ fontSize: 14, color: C.onLime }} numberOfLines={1}>
                        {pas === N - 1 ? "Gata" : "Mai departe"}
                      </T>
                    </Pressable>
                  </Puls>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        )}

        {pas === N && gata && (
          <Animated.View
            style={[
              card,
              { width: fw, left: (vw - fw) / 2, alignItems: "center", paddingBottom: 16 },
              rect && rect.y + rect.h + 200 < vh ? { top: rect.y + rect.h + 24 } : { bottom: 32 },
              intrare(intra),
            ]}
          >
            <Cuvinte text={FINAL} acc={acc} delay={250} lh={22} center calm={calm} />
            <Puls acc={acc} delay={1400} calm={calm} style={{ marginTop: 14 }}>
              <Pressable accessibilityRole="button" onPress={inchide} style={[btn, { width: 140 }]}>
                <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                  Încep
                </T>
              </Pressable>
            </Puls>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}
