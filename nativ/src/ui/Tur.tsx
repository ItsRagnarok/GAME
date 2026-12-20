// Turul cu trăsnet, ca pe site: un trăsnet cade pe meniu, pe câmpul de scris și pe butonul de apel,
// apoi pe Chogni. Pe telefon, Chogni e un ecran separat, așa că pașii lui se arată pe o machetă mică
// a panoului, în tur (turul nu schimbă nicio setare). Textele sunt aceleași ca pe site.
import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Animated, Easing, Modal, Pressable, useWindowDimensions, View } from "react-native";
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { sunetTrasnet } from "@/lib/sunete";
import { vibreaza } from "@/lib/vibratii";
import { C, alfa, useAccent } from "@/lib/theme";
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

/** Cât durează „liderul” (canalul slab) până lovește. */
const LIDER = 200;
const TOTAL = 1600;
/** Cadrele cheie (ms, valoare) → interpolare pe un singur ceas 0…1, cu driverul nativ. */
const kf = (v: Animated.Value, pts: [number, number][]) =>
  v.interpolate({ inputRange: pts.map(([ms]) => ms / TOTAL), outputRange: pts.map(([, x]) => x), extrapolate: "clamp" });

function Trasnet({ l, vw, vh, acc }: { l: Lovitura; vw: number; vh: number; acc: string }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    Animated.timing(t, { toValue: 1, duration: TOTAL, easing: Easing.linear, useNativeDriver: true }).start();
  }, [l.id, t]);
  const strat = (ds: string[], wg: number, wm: number, wc: number) =>
    ds.map((d, i) => (
      <G key={i}>
        <Path d={d} stroke={acc} strokeWidth={wg} strokeOpacity={0.22} />
        <Path d={d} stroke={acc} strokeWidth={wm} strokeOpacity={0.9} />
        <Path d={d} stroke="#FBFFF0" strokeWidth={wc} />
      </G>
    ));
  const svg = (children: React.ReactNode) => (
    <Svg width={vw} height={vh} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
  const abs = { position: "absolute" as const, top: 0, left: 0, width: vw, height: vh };
  const cer = kf(t, [[0, 0], [199, 0], [200, 0.5], [250, 0.06], [288, 0.36], [339, 0.04], [418, 0.22], [620, 0]]);
  const lider = kf(t, [[0, 0.6], [190, 0.6], [200, 0]]);
  const can = kf(t, [[0, 0], [199, 0], [200, 1], [248, 0.22], [290, 1], [338, 0.12], [422, 0.85], [500, 0.45], [800, 0]]);
  const ramA = kf(t, [[0, 0], [199, 0], [200, 1], [248, 0.15], [280, 0]]);
  const ramB = kf(t, [[0, 0], [280, 0], [289, 0.95], [338, 0.1], [419, 0.75], [730, 0]]);
  const bloomO = kf(t, [[0, 0], [199, 0], [200, 1], [494, 0.55], [1600, 0]]);
  const bloomS = kf(t, [[0, 1], [200, 1], [494, 1.15], [1600, 1.3]]);
  const caldO = kf(t, [[0, 0], [200, 0], [236, 1], [515, 1], [1100, 0]]);
  const caldS = kf(t, [[0, 1.5], [200, 1.5], [236, 1.35], [515, 1], [1100, 0.9]]);
  return (
    <View pointerEvents="none" style={abs}>
      <Animated.View style={[abs, { opacity: cer }]}>
        <Svg width={vw} height={vh}>
          <Defs>
            <RadialGradient id="cer" cx={l.canal.x0} cy={0} rx={vw * 1.2} ry={vh * 0.7} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#F4FFDE" stopOpacity={0.85} />
              <Stop offset="0.5" stopColor={acc} stopOpacity={0.18} />
              <Stop offset="0.85" stopColor={acc} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={vw} height={vh} fill="url(#cer)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[abs, { opacity: lider }]}>{svg(<Path d={l.canal.main} stroke={acc} strokeWidth={1.1} />)}</Animated.View>
      <Animated.View style={[abs, { opacity: can }]}>{svg(strat([l.canal.main], 12, 3.4, 1.5))}</Animated.View>
      <Animated.View style={[abs, { opacity: ramA }]}>{svg(strat(l.canal.A, 6, 1.8, 0.8))}</Animated.View>
      <Animated.View style={[abs, { opacity: ramB }]}>{svg(strat(l.canal.B, 6, 1.8, 0.8))}</Animated.View>
      <Animated.View style={{ position: "absolute", left: l.x - 60, top: l.y - 60, width: 120, height: 120, opacity: bloomO, transform: [{ scale: bloomS }] }}>
        <Svg width={120} height={120}>
          <Defs>
            <RadialGradient id="bloom" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FAFFEC" stopOpacity={0.95} />
              <Stop offset="0.22" stopColor={acc} stopOpacity={0.45} />
              <Stop offset="0.62" stopColor={acc} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={120} height={120} fill="url(#bloom)" />
        </Svg>
      </Animated.View>
      <Animated.View style={{ position: "absolute", left: l.x - 15, top: l.y - 15, opacity: caldO, transform: [{ scale: caldS }], shadowColor: acc, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } }}>
        <Svg width={30} height={30} viewBox="0 0 24 24">
          <Path d={BOLT} fill="#FDFFF5" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Textul bulei: <b>…</b> = cuvinte aprinse. */
function Cuvinte({ text: ro, acc }: { text: string; acc: string }) {
  useLimbaUi();
  const text = tr(ro);
  return (
    <T brut style={{ fontSize: 16, lineHeight: 23 }}>
      {text.split(/(<b>.*?<\/b>)/).map((seg, i) =>
        seg.startsWith("<b>") ? (
          <T key={i} weight="semibold" style={{ fontSize: 16, lineHeight: 23, color: acc }}>
            {seg.replace(/<\/?b>/g, "")}
          </T>
        ) : (
          seg
        ),
      )}
    </T>
  );
}

const PASI: { text: string; tinta: "meniu" | "mesaj" | "suna" | "chogni" | "comutator" | "cand" | "suna-el"; apasa?: boolean }[] = [
  { tinta: "meniu", text: "De aici îți deschizi o <b>conversație nouă</b> și le găsești pe cele vechi." },
  { tinta: "mesaj", text: "Aici îmi <b>scrii.</b> Cu butonul din stânga îmi trimiți și o poză." },
  { tinta: "suna", text: "Aici mă <b>suni.</b> Vorbim ca la telefon, cu vocea." },
  { tinta: "chogni", text: "Acum e rândul tău: <b>apasă pe Chogni.</b>", apasa: true },
  { tinta: "comutator", text: "Ăsta e întrerupătorul. <b>Pornit,</b> Chogni e treaz și îți scrie singur când are ceva util. <b>Oprit,</b> doarme." },
  { tinta: "cand", text: "Alegi <b>când se trezește:</b> la o oră fixă sau din câte în câte ore. Noaptea doarme." },
  { tinta: "suna-el", text: "Dacă vrei, <b>te sună el.</b> Doar când contează, între 9 și 21, cel mult o dată pe zi." },
];
const N = PASI.length;

/** Un comutator desenat (nu se apasă: e doar macheta). */
function ComutatorMic({ acc }: { acc: string }) {
  return (
    <View style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: acc, justifyContent: "center" }}>
      <View style={{ position: "absolute", left: 23, width: 26, height: 26, borderRadius: 13, backgroundColor: C.bg }} />
    </View>
  );
}

export function Tur({ direct, tinte, onDone }: { direct: boolean; tinte: { meniu: Tinta; mesaj: Tinta; suna: Tinta; fulger: Tinta }; onDone: () => void }) {
  const acc = useAccent();
  const calm = useReduceMotion();
  const { width: vw, height: vh } = useWindowDimensions();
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
  };
  const intra = useRef(new Animated.Value(0)).current;
  const butoane = useRef(new Animated.Value(0)).current;

  const tintaPas = (p: number): Tinta | null => {
    if (p < 0) return null;
    if (p >= N) return tinte.fulger;
    const t = PASI[p].tinta;
    return t === "meniu" ? tinte.meniu : t === "mesaj" ? tinte.mesaj : t === "suna" ? tinte.suna : mock[t];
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
    // macheta lui Chogni apare la pasul 4: îi lăsăm timp să se așeze
    // prima dată (mai ales din Setări › Refă turul) lăsăm ecranul chatului să termine de intrat
    const wait = primul.current ? 600 : pas === 3 ? 450 : pas === 4 ? 300 : pas === N ? 250 : 60;
    primul.current = false;
    later(() => {
      const ref = tintaPas(pas);
      const el = ref?.current;
      if (!el) {
        if (pas >= 0 && pas < N) return setPas((x) => x + 1);
        setRect(null);
        return setGata(true);
      }
      el.measureInWindow((x, y, w, h) => {
        if (!w || !h) {
          if (pas >= 0 && pas < N) return setPas((k) => k + 1);
          setRect(null);
          return setGata(true);
        }
        const r: R = { x: x - 4, y: y - 4, w: w + 8, h: h + 8, r: Math.min(16, (h + 8) / 2) };
        if (pas === -1 || pas === N) {
          setRect(r);
          setGata(true);
        } else loveste(r);
      });
    }, wait);
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pas]);

  useEffect(() => {
    if (!gata) return;
    if (calm) {
      intra.setValue(1);
      butoane.setValue(1);
      return;
    }
    const cuv = pas >= 0 && pas < N ? tr(PASI[pas].text).replace(/<\/?b>/g, "").split(/\s+/).length : 6;
    Animated.parallel([
      Animated.timing(intra, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(butoane, { toValue: 1, duration: 300, delay: Math.min(1400, 300 + cuv * 50), useNativeDriver: true }),
    ]).start();
  }, [gata, pas, calm, intra, butoane]);

  const next = () => setPas((x) => x + 1);
  const inchide = () => {
    timers.current.forEach(clearTimeout);
    onDone();
  };

  // ---------- bula: sub țintă dacă încape, altfel deasupra ----------
  const bw = Math.min(340, vw - 24);
  let pos: { left: number; top?: number; bottom?: number } = { left: (vw - bw) / 2, bottom: 40 };
  let sageata: { side: "top" | "bottom"; x: number } | null = null;
  if (rect) {
    const cx = rect.x + rect.w / 2;
    const left = Math.max(12, Math.min(vw - bw - 12, cx - bw / 2));
    const ax = Math.max(18, Math.min(bw - 30, cx - left - 6));
    if (rect.y + rect.h + 14 + 200 < vh) {
      pos = { left, top: rect.y + rect.h + 14 };
      sageata = { side: "top", x: ax };
    } else {
      pos = { left, bottom: vh - rect.y + 14 };
      sageata = { side: "bottom", x: ax };
    }
  }
  const pasCurent = pas >= 0 && pas < N ? PASI[pas] : null;
  const arataMacheta = pas >= 3 && pas < N;
  const mockTop = Math.max(90, vh * 0.12);
  const inSt = { opacity: intra, transform: [{ translateY: intra.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] };

  const gaura = rect
    ? (() => {
        const { x, y, w, h, r } = rect;
        return `M0 0H${vw}V${vh}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
      })()
    : `M0 0H${vw}V${vh}H0Z`;

  const card = { position: "absolute" as const, borderRadius: 20, borderWidth: 1, borderColor: alfa(acc, 0.35), backgroundColor: C.card, padding: 16, paddingBottom: 14, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 18 } };
  const btn = { minHeight: 44, borderRadius: 22, backgroundColor: acc, paddingHorizontal: 18, alignItems: "center" as const, justifyContent: "center" as const };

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
              <View style={{ borderRadius: 24, borderWidth: 1, borderColor: C.edge, backgroundColor: "#151514", padding: 14, gap: 10 }}>
                <View ref={mock.comutator} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: "#151514", padding: 6 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: acc }}>
                    <Bolt size={22} color={C.onLime} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="semibold" style={{ fontSize: 19 }}>
                      E treaz
                    </T>
                    <T style={{ fontSize: 12.5, color: C.muted }}>Îți scrie singur când are ceva util de spus.</T>
                  </View>
                  <ComutatorMic acc={acc} />
                </View>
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
                  <ComutatorMic acc={acc} />
                </View>
              </View>
            )}
          </View>
        )}

        {/* întunericul, cu gaura luminată pe țintă */}
        <Svg pointerEvents="none" width={vw} height={vh} style={{ position: "absolute", top: 0, left: 0 }}>
          <Path d={gaura} fill="rgb(6,6,5)" fillOpacity={0.74} fillRule="evenodd" />
        </Svg>

        {rect && gata && pas >= 0 && pas < N && (
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", left: rect.x - 4, top: rect.y - 4, width: rect.w + 8, height: rect.h + 8, borderRadius: rect.r + 4, borderWidth: 2, borderColor: acc, opacity: intra, shadowColor: acc, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } }}
          >
            <View style={{ position: "absolute", top: -11, right: -11 }}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d={BOLT} fill={acc} />
              </Svg>
            </View>
          </Animated.View>
        )}
        {lov && <Trasnet key={lov.id} l={lov} vw={vw} vh={vh} acc={acc} />}

        {/* pe Chogni apasă omul */}
        {pasCurent?.apasa && rect && gata && (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Chogni")} onPress={next} style={{ position: "absolute", left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r }} />
        )}

        {pas === -1 && gata && (
          <Animated.View style={[card, { width: Math.min(280, vw - 24), left: (vw - Math.min(280, vw - 24)) / 2, ...(rect ? { top: rect.y + rect.h + 14 } : { bottom: 40 }) }, inSt]}>
            <T style={{ fontSize: 16, lineHeight: 22, textAlign: "center" }}>Vrei să vezi ce pot să fac?</T>
            <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
              <Pressable accessibilityRole="button" onPress={next} style={[btn, { flex: 1, paddingHorizontal: 8 }]}>
                <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                  Da, arată-mi
                </T>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={inchide} style={{ flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
                <T style={{ fontSize: 14, color: C.soft }}>Nu acum</T>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {pasCurent && gata && (
          <Animated.View key={`bula${pas}`} accessibilityLiveRegion="polite" style={[card, { ...pos, width: bw }, inSt]}>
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
            <Cuvinte text={pasCurent.text} acc={acc} />
            <Animated.View style={{ marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, opacity: butoane }}>
              <View accessible accessibilityLabel={tr(`Pasul ${pas + 1} din ${N}`)} style={{ flexDirection: "row", gap: 6 }}>
                {PASI.map((_, i) => (
                  <View key={i} style={{ height: 6, width: i === pas ? 16 : 6, borderRadius: 3, backgroundColor: i === pas ? acc : "#3A3A37" }} />
                ))}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable accessibilityRole="button" onPress={inchide} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}>
                  <T style={{ fontSize: 14, color: C.dim }}>Sari peste</T>
                </Pressable>
                {pasCurent.apasa ? (
                  <T weight="medium" style={{ fontSize: 13, color: acc }}>
                    Apasă pe Chogni
                  </T>
                ) : (
                  <Pressable accessibilityRole="button" onPress={next} style={btn}>
                    <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                      {pas === N - 1 ? "Gata" : "Mai departe"}
                    </T>
                  </Pressable>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        )}

        {pas === N && gata && (
          <Animated.View
            style={[
              card,
              { width: Math.min(300, vw - 24), left: (vw - Math.min(300, vw - 24)) / 2, alignItems: "center" },
              rect && rect.y + rect.h + 200 < vh ? { top: rect.y + rect.h + 24 } : { bottom: 40 },
              inSt,
            ]}
          >
            <Cuvinte text="Asta e tot. Le găsești oricând în <b>meniu.</b>" acc={acc} />
            <Animated.View style={{ opacity: butoane, marginTop: 14 }}>
              <Pressable accessibilityRole="button" onPress={inchide} style={[btn, { width: 140 }]}>
                <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                  Încep
                </T>
              </Pressable>
            </Animated.View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}
