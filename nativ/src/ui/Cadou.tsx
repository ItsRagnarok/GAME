// Accesul cadou de 30 de minute (dat din panoul de admin), ca pe site: cronometrul din antetul chatului,
// anunțul de la început, nota din ultimul minut și ecranul de final.
// În aplicație nu trimitem la plată (regulile App Store): finalul doar spune că s-a terminat și că totul rămâne salvat.
// Secundele le numără doar pastila (ca <Cadou> pe site): chatul se redesenează doar când se schimbă faza
// (a început, a mai rămas un minut, s-a terminat), nu în fiecare secundă.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { planul } from "@/lib/cont";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { BOLT } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { tr } from "@/lib/limba";

const TOTAL = 30 * 60_000;
const PORTOCALIU = "#FF8A5C";
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** „ramas” e cât rămăsese la ultima schimbare de fază; pastila își numără singură secundele din „pana”. */
export type StareCadou = { pana: number; ramas: number; activ: boolean; scade: boolean; gata: boolean };

/** Starea accesului cadou: întreabă serverul la pornire, la revenirea în aplicație și o dată pe minut cât ține (adminul îl poate opri). */
export function useCadou(): StareCadou {
  const [pana, setPana] = useState(0);
  /** Se schimbă doar la granițe (ultimul minut, final) și la revenirea în aplicație. */
  const [, setFaza] = useState(0);
  const vazut = useRef(false);

  useEffect(() => {
    let viu = true;
    const ia = () =>
      void planul().then((p) => {
        if (!viu || !p) return;
        // Ca până acum: fără pastilă cât sesiunea spune „plătit” (și când a intrat cu cadoul deja pornit, ex. invitația de câteva zile).
        const u = p.platitPana > Date.now() ? 0 : p.cadou;
        if (u > Date.now()) vazut.current = true;
        setPana(u);
      });
    ia();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      setFaza((f) => f + 1);
      ia();
    });
    const t = setInterval(ia, 60_000);
    return () => {
      viu = false;
      sub.remove();
      clearInterval(t);
    };
  }, []);

  // Câte un ceas pentru fiecare graniță: „mai ai un minut” și „s-a terminat”.
  useEffect(() => {
    if (!pana) return;
    const ts = [pana - 60_000, pana]
      .map((m) => m - Date.now())
      .filter((d) => d > 0)
      .map((d) => setTimeout(() => setFaza((f) => f + 1), d + 30));
    return () => ts.forEach(clearTimeout);
  }, [pana]);

  const ramas = pana - Date.now();
  const activ = ramas > 0;
  return { pana, ramas, activ, scade: activ && ramas <= 60_000, gata: !activ && vazut.current && pana > 0 };
}

/** Pastila cu cronometrul, în antet, lângă butoane. Numără singură secundele. */
export function PastilaCadou({ s }: { s: StareCadou }) {
  useAccent();
  const [acum, setAcum] = useState(() => Date.now());
  const merge = s.pana > Date.now();
  useEffect(() => {
    if (!merge) return;
    setAcum(Date.now());
    const t = setInterval(() => setAcum(Date.now()), 1000);
    return () => clearInterval(t);
  }, [merge, s.pana]);
  if (!s.activ && !s.gata) return null;
  const ramas = s.activ ? Math.max(0, s.pana - acum) : 0;
  const frac = Math.min(1, ramas / TOTAL);
  const rosu = s.scade || s.gata || (ramas > 0 && ramas <= 60_000);
  const L = 2 * Math.PI * 9;
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr(`Acces cadou: mai ai ${mmss(ramas)}`)}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingLeft: 4, paddingRight: 10, borderRadius: 16, borderWidth: 1, borderColor: rosu ? alfa(PORTOCALIU, 0.5) : C.edge, backgroundColor: "#161615" }}
    >
      <Svg width={22} height={22} viewBox="0 0 22 22">
        <Circle cx={11} cy={11} r={9} fill="none" stroke={C.edge} strokeWidth={3} />
        <Circle cx={11} cy={11} r={9} fill="none" stroke={rosu ? PORTOCALIU : C.lime} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${L}`} strokeDashoffset={L * (1 - frac)} rotation={-90} origin="11, 11" />
      </Svg>
      <T weight="semibold" style={{ fontSize: 13, color: rosu ? "#FFB39A" : C.text, fontVariant: ["tabular-nums"] }}>
        {mmss(ramas)}
      </T>
    </View>
  );
}

/** Dunga de lumină care trece peste anunț (ca „fg-cadou-shine”: 3,2 s, trece în primele 60%). */
function Luciu({ acc, latime, still }: { acc: string; latime: number; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still || !latime) return;
    const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1920, easing: Easing.inOut(Easing.ease), useNativeDriver: true }), Animated.delay(1280)]));
    a.start();
    return () => a.stop();
  }, [still, latime, v]);
  if (still || !latime) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: latime, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-latime, latime] }) }] }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="luciu" x1="0" y1="0.4" x2="1" y2="0.6">
            <Stop offset="0.3" stopColor={acc} stopOpacity={0} />
            <Stop offset="0.5" stopColor={acc} stopOpacity={0.18} />
            <Stop offset="0.7" stopColor={acc} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#luciu)" />
      </Svg>
    </Animated.View>
  );
}

/**
 * Anunțul de început, nota din ultimul minut și ecranul de final. Stă peste chat.
 * Pozițiile sunt ca pe site (sus: max(12, zona sigură) + 64; jos: max(12, zona sigură) + 76); „sus” și „jos” au rămas pentru compatibilitate.
 */
export function AnunturiCadou({ s, ascuns = false }: { s: StareCadou; ascuns?: boolean; sus?: number; jos?: number }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [salut, setSalut] = useState(false);
  const [inchis, setInchis] = useState(0);
  const [latime, setLatime] = useState(0);
  const intra = useRef(new Animated.Value(0)).current;
  const puls = useRef(new Animated.Value(0)).current;

  // Anunțul apare o singură dată pentru fiecare cadou primit.
  useEffect(() => {
    if (!s.activ || !s.pana) return;
    const cheie = `fulger-cadou-${s.pana}`;
    let t: ReturnType<typeof setTimeout> | undefined;
    void AsyncStorage.getItem(cheie).then((v) => {
      if (v) return;
      void AsyncStorage.setItem(cheie, "1");
      setSalut(true);
      void vibreaza("raspuns");
      AccessibilityInfo.announceForAccessibility("Ai 30 de minute cadou.");
      t = setTimeout(() => setSalut(false), 7000);
    });
    return () => t && clearTimeout(t);
  }, [s.activ, s.pana]);

  // Intră de jos (12 px), în 400 ms, ca „fg-cadou-in”.
  useEffect(() => {
    if (!salut) return;
    intra.setValue(reduce ? 1 : 0);
    if (!reduce) Animated.timing(intra, { toValue: 1, duration: 400, easing: Easing.ease, useNativeDriver: true }).start();
  }, [salut, reduce, intra]);

  useEffect(() => {
    if (s.scade) AccessibilityInfo.announceForAccessibility("Mai ai un minut cu mine.");
  }, [s.scade]);

  const final = s.gata && inchis !== s.pana;
  // Inelul cu fulgerul pulsează: 1 → 1,08 și puțin mai stins la jumătate, 2,2 s.
  useEffect(() => {
    if (!final) return;
    void vibreaza("trasnet");
    if (reduce) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(puls, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(puls, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [final, reduce, puls]);

  return (
    <>
      {salut && s.activ && (
        <View pointerEvents="none" style={{ position: "absolute", top: Math.max(12, insets.top) + 64, left: 12, right: 12, alignItems: "center", zIndex: 40 }}>
          <Animated.View
            accessibilityLiveRegion="polite"
            style={{
              width: "100%",
              maxWidth: 460,
              borderRadius: 18,
              shadowColor: "#000",
              shadowOpacity: 0.25,
              shadowRadius: 25,
              shadowOffset: { width: 0, height: 25 },
              opacity: intra,
              transform: [{ translateY: intra.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
            }}
          >
            <View onLayout={(e) => setLatime(e.nativeEvent.layout.width)} style={{ borderRadius: 18, borderWidth: 1, borderColor: alfa(acc, 0.3), overflow: "hidden", padding: 14, backgroundColor: "#141413" }}>
              {/* fundalul: accentul (8%) în colțul din stânga sus, spre #141413 la 60% */}
              <Svg style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
                <Defs>
                  <LinearGradient id="cadou" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor={amesteca(acc, 0.08)} />
                    <Stop offset="0.6" stopColor="#141413" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#cadou)" />
              </Svg>
              <T weight="semibold" style={{ fontSize: 16 }}>
                Ai 30 de minute cadou.
              </T>
              <T style={{ fontSize: 13, lineHeight: 19, color: "#C9C9C1" }}>Tot ce are Fulger e deschis pentru tine. Cronometrul e sus, în dreapta.</T>
              <Luciu acc={acc} latime={latime} still={reduce} />
            </View>
          </Animated.View>
        </View>
      )}
      {s.scade && (
        <View pointerEvents="none" style={{ position: "absolute", bottom: Math.max(12, insets.bottom) + 76, left: 12, right: 12, alignItems: "center", zIndex: 40 }}>
          <View accessibilityRole="text" style={{ width: "100%", maxWidth: 460, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: alfa(PORTOCALIU, 0.4), backgroundColor: "#1A1A19" }}>
            <T style={{ fontSize: 14 }}>Mai ai un minut cu mine.</T>
          </View>
        </View>
      )}
      {/* „ascuns” = e blocat cu Face ID (sau abia s-a deblocat): finalul se dă la o parte, ca iOS să poată deschide blocarea, și revine după */}
      <Modal visible={final && !ascuns} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setInchis(s.pana)}>
        <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: "rgba(14,14,13,.95)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 }}>
          <Animated.View
            style={{
              width: 110,
              height: 110,
              borderRadius: 55,
              borderWidth: 6,
              borderColor: "#232321",
              alignItems: "center",
              justifyContent: "center",
              opacity: puls.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] }),
              transform: [{ scale: puls.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
            }}
          >
            <Svg width={44} height={44} viewBox="0 0 24 24">
              <Path d={BOLT} fill={acc} />
            </Svg>
          </Animated.View>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 32, marginTop: 20, textAlign: "center" }}>
            Cele 30 de minute s-au terminat.
          </T>
          <T style={{ fontSize: 15, lineHeight: 22, color: "#C9C9C1", marginTop: 8, textAlign: "center", maxWidth: 340 }}>Conversația rămâne salvată, exact cum ai lăsat-o.</T>
          <Pressable
            accessibilityRole="button"
            onPress={() => setInchis(s.pana)}
            style={({ pressed }) => ({ marginTop: 24, width: "100%", maxWidth: 340, minHeight: 48, borderRadius: 16, backgroundColor: acc, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.98 : 1 }] })}
          >
            <T weight="bold" style={{ fontSize: 16, color: C.onLime }}>
              Am înțeles
            </T>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}
