// Accesul cadou de 30 de minute (dat din panoul de admin), ca pe site: cronometrul din antetul chatului,
// anunțul de la început, nota din ultimul minut și ecranul de final.
// În aplicație nu trimitem la plată (regulile App Store): finalul doar spune că s-a terminat și că totul rămâne salvat.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Modal, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { planul } from "@/lib/cont";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { BOLT } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { Button, T } from "@/ui/kit";
import { tr } from "@/lib/limba";

const TOTAL = 30 * 60_000;
const PORTOCALIU = "#FF8A5C";
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export type StareCadou = { pana: number; ramas: number; activ: boolean; scade: boolean; gata: boolean };

/** Starea accesului cadou: întreabă serverul la pornire, la revenirea în aplicație și o dată pe minut cât ține (adminul îl poate opri). */
export function useCadou(): StareCadou {
  const [pana, setPana] = useState(0);
  const [acum, setAcum] = useState(() => Date.now());
  const vazut = useRef(false);

  useEffect(() => {
    let viu = true;
    const ia = () =>
      void planul().then((p) => {
        if (!viu || !p) return;
        const u = p.platit ? 0 : p.cadou;
        if (u > Date.now()) vazut.current = true;
        setPana(u);
      });
    ia();
    const sub = AppState.addEventListener("change", (s) => s === "active" && ia());
    const t = setInterval(ia, 60_000);
    return () => {
      viu = false;
      sub.remove();
      clearInterval(t);
    };
  }, []);

  const activ = pana > acum;
  useEffect(() => {
    if (!activ) return;
    const t = setInterval(() => setAcum(Date.now()), 1000);
    return () => clearInterval(t);
  }, [activ]);

  const ramas = pana - acum;
  return { pana, ramas, activ, scade: activ && ramas <= 60_000, gata: !activ && vazut.current && pana > 0 };
}

/** Pastila cu cronometrul, în antet, lângă butoane. */
export function PastilaCadou({ s }: { s: StareCadou }) {
  useAccent();
  if (!s.activ && !s.gata) return null;
  const frac = s.activ ? Math.min(1, s.ramas / TOTAL) : 0;
  const rosu = s.scade || s.gata;
  const L = 2 * Math.PI * 9;
  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={tr(`Acces cadou: mai ai ${mmss(s.ramas)}`)}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 32, paddingLeft: 4, paddingRight: 10, borderRadius: 16, borderWidth: 1, borderColor: rosu ? alfa(PORTOCALIU, 0.5) : C.edge, backgroundColor: "#161615" }}
    >
      <Svg width={22} height={22} viewBox="0 0 22 22">
        <Circle cx={11} cy={11} r={9} fill="none" stroke={C.edge} strokeWidth={3} />
        <Circle cx={11} cy={11} r={9} fill="none" stroke={rosu ? PORTOCALIU : C.lime} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${L}`} strokeDashoffset={L * (1 - frac)} rotation={-90} origin="11, 11" />
      </Svg>
      <T weight="semibold" style={{ fontSize: 13, color: rosu ? "#FFB39A" : C.text, fontVariant: ["tabular-nums"] }}>
        {mmss(s.ramas)}
      </T>
    </View>
  );
}

/** Anunțul de început, nota din ultimul minut și ecranul de final. Stă peste chat, sub antet. */
export function AnunturiCadou({ s, sus, jos }: { s: StareCadou; sus: number; jos: number }) {
  useAccent();
  const reduce = useReduceMotion();
  const [salut, setSalut] = useState(false);
  const [inchis, setInchis] = useState(0);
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

  useEffect(() => {
    if (!salut) return;
    intra.setValue(0);
    Animated.timing(intra, { toValue: 1, duration: reduce ? 1 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [salut, reduce, intra]);

  useEffect(() => {
    if (s.scade) AccessibilityInfo.announceForAccessibility("Mai ai un minut cu mine.");
  }, [s.scade]);

  const final = s.gata && inchis !== s.pana;
  useEffect(() => {
    if (!final) return;
    void vibreaza("trasnet");
    if (reduce) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(puls, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(puls, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [final, reduce, puls]);

  return (
    <>
      {salut && s.activ && (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{
            position: "absolute",
            top: sus + 8,
            left: 12,
            right: 12,
            padding: 14,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: alfa(C.lime, 0.3),
            backgroundColor: amesteca(C.lime, 0.08),
            opacity: intra,
            transform: [{ translateY: intra.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
          }}
        >
          <T weight="semibold" style={{ fontSize: 16 }}>Ai 30 de minute cadou.</T>
          <T style={{ fontSize: 13, color: C.soft, marginTop: 2 }}>Tot ce are Fulger e deschis pentru tine. Cronometrul e sus, în dreapta.</T>
        </Animated.View>
      )}
      {s.scade && (
        <View pointerEvents="none" style={{ position: "absolute", bottom: jos + 8, left: 12, right: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: alfa(PORTOCALIU, 0.4), backgroundColor: "#1A1A19" }}>
          <T style={{ fontSize: 14 }}>Mai ai un minut cu mine.</T>
        </View>
      )}
      <Modal visible={final} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setInchis(s.pana)}>
        <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: "rgba(14,14,13,.96)", alignItems: "center", justifyContent: "center", paddingHorizontal: 28 }}>
          <Animated.View
            style={{
              width: 110,
              height: 110,
              borderRadius: 55,
              borderWidth: 6,
              borderColor: "#232321",
              alignItems: "center",
              justifyContent: "center",
              shadowColor: C.lime,
              shadowOpacity: 0.5,
              shadowRadius: 24,
              transform: [{ scale: puls.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
            }}
          >
            <Svg width={44} height={44} viewBox="0 0 24 24">
              <Path d={BOLT} fill={C.lime} />
            </Svg>
          </Animated.View>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 31, marginTop: 20, textAlign: "center" }}>
            Cele 30 de minute s-au terminat.
          </T>
          <T style={{ fontSize: 15, color: C.soft, marginTop: 8, textAlign: "center", maxWidth: 340 }}>Conversația rămâne salvată, exact cum ai lăsat-o.</T>
          <Button onPress={() => setInchis(s.pana)} style={{ marginTop: 24, alignSelf: "stretch", maxWidth: 340, width: "100%" }}>
            Am înțeles
          </Button>
        </View>
      </Modal>
    </>
  );
}
