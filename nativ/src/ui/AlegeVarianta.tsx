// Pro sau Pro V3.2, în chat: inelul din jurul fulgerului, butonul de lângă nume, foaia în care alegi și cardul de la 90%.
// Ce știe telefonul despre consum: lib/consum.ts. Pe site: src/app/(telefon)/fulger/alege-varianta.tsx.
import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { AccessibilityInfo, Animated, Easing, Modal, PanResponder, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NUME_VARIANTA, alegeVarianta, gataCard90, type ConsumScurt, type Varianta } from "@/lib/consum";
import { tr } from "@/lib/limba";
import { C, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Bolt, CHAT_ICONS, Icon } from "./Bolt";
import { CHEV, lin, useReduceMotion } from "./Grup";
import { T } from "./kit";

const JOS = "M6 9l6 6 6-6";
const EASE_POP = Easing.bezier(0.2, 0.85, 0.2, 1);
const EASE_OUT = Easing.bezier(0.4, 0, 1, 1);
/** Pro e aceeași culoare, mai stinsă; Pro V3.2 e aprins. */
const culoare = (v: Varianta, acc: string) => (v === "v32" ? acc : amesteca(acc, 0.55));

// ---- Inelul ----

const GROS = 2.5;

/** Jumătate din arc: o jumătate de inel care se rotește în spatele unei jumătăți decupate. */
function Jumatate({ dreapta, s, cul, rotire }: { dreapta?: boolean; s: number; cul: string; rotire: Animated.AnimatedInterpolation<string> }) {
  const h = s / 2;
  return (
    <View style={{ position: "absolute", top: 0, left: dreapta ? h : 0, width: h, height: s, overflow: "hidden" }}>
      <Animated.View style={{ position: "absolute", top: 0, left: dreapta ? -h : 0, width: s, height: s, transform: [{ rotate: rotire }] }}>
        <View style={{ position: "absolute", top: 0, left: dreapta ? 0 : h, width: h, height: s, overflow: "hidden" }}>
          <View style={{ position: "absolute", top: 0, left: dreapta ? 0 : -h, width: s, height: s, borderRadius: h, borderWidth: GROS, borderColor: cul }} />
        </View>
      </Animated.View>
    </View>
  );
}

/** Fulgerul cu inelul lui: cât s-a folosit din lună. Se mișcă doar din rotiri, pe firul nativ (nimic desenat din nou la fiecare cadru). */
export function Inel({ folosit, v, size = 44, bolt = 22, tinta }: { folosit: number; v: Varianta; size?: number; bolt?: number; tinta?: RefObject<ComponentRef<typeof View> | null> }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const cul = culoare(v, acc);
  const p = useRef(new Animated.Value(folosit)).current;
  const [r1, r2, rv] = useRef([
    p.interpolate({ inputRange: [0, 50, 100], outputRange: ["0deg", "180deg", "180deg"], extrapolate: "clamp" }),
    p.interpolate({ inputRange: [0, 50, 100], outputRange: ["0deg", "0deg", "180deg"], extrapolate: "clamp" }),
    p.interpolate({ inputRange: [0, 100], outputRange: ["0deg", "360deg"], extrapolate: "clamp" }),
  ]).current;
  useEffect(() => {
    if (still) return p.setValue(folosit);
    const a = Animated.timing(p, { toValue: folosit, duration: 700, easing: EASE_POP, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [folosit, still, p]);
  const varf = <View style={{ position: "absolute", top: 0, left: (size - GROS) / 2, width: GROS, height: GROS, borderRadius: GROS / 2, backgroundColor: cul }} />;
  return (
    <View ref={tinta} collapsable={false} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", top: 0, left: 0, width: size, height: size, borderRadius: size / 2, borderWidth: GROS, borderColor: "#2F2F2C" }} />
      {folosit > 0 && (
        <>
          <Jumatate dreapta s={size} cul={cul} rotire={r1} />
          <Jumatate s={size} cul={cul} rotire={r2} />
          {varf}
          <Animated.View style={{ position: "absolute", top: 0, left: 0, width: size, height: size, transform: [{ rotate: rv }] }}>{varf}</Animated.View>
        </>
      )}
      <Bolt size={bolt} />
    </View>
  );
}

// ---- Antetul ----

function Pastila({ v }: { v: Varianta }) {
  const acc = useAccent();
  const cul = v === "v32" ? C.onLime : C.text;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 28, paddingLeft: 10, paddingRight: 7, borderRadius: 14, borderWidth: 1, borderColor: v === "v32" ? acc : "#3A3A37", backgroundColor: v === "v32" ? acc : C.bubble }}>
      <T brut weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontSize: 13, color: cul }}>
        {NUME_VARIANTA[v]}
      </T>
      <Icon d={JOS} size={14} width={2.2} color={cul} />
    </View>
  );
}

/** Zona cu numele din antetul chatului, când ai ce alege: un singur buton. Cu chatul gol (`doarPastila`) rămâne doar alegerea. */
export function AntetVarianta({ d, v, scrie, deschis, doarPastila, tinta, onOpen }: { d: ConsumScurt; v: Varianta; scrie: boolean; deschis: boolean; doarPastila?: boolean; tinta: RefObject<ComponentRef<typeof View> | null>; onOpen: () => void }) {
  const stare = scrie ? "scrie…" : "activ acum";
  const alegere = tr(`Alege între Pro și Pro V3.2. Acum: ${NUME_VARIANTA[v]}, ${d.folosit}% folosit luna asta.`);
  if (doarPastila)
    return (
      <View style={{ flex: 1, alignItems: "flex-start" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={alegere} accessibilityState={{ expanded: deschis }} onPress={onOpen} hitSlop={{ left: 4, right: 12 }} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
          <Pastila v={v} />
        </Pressable>
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fulger, ${tr(stare)}. ${alegere}`}
      accessibilityState={{ expanded: deschis }}
      onPress={onOpen}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, flexDirection: "row", alignItems: "center", opacity: pressed ? 0.7 : 1 })}
    >
      <Inel tinta={tinta} folosit={d.folosit} v={v} />
      <View style={{ flex: 1, minWidth: 0, paddingLeft: 10 }}>
        {/* Pe ecrane înguste sau cu litere mari, numele trece pe rândul ascuns de dedesubt și rămâne alegerea: fulgerul e oricum lângă. */}
        <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "flex-end", alignContent: "flex-start", columnGap: 8, height: 28, overflow: "hidden" }}>
          <Pastila v={v} />
          <View style={{ height: 28, justifyContent: "center" }}>
            <T brut weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 17 }}>
              Fulger
            </T>
          </View>
        </View>
        <T numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, color: C.muted }}>
          {stare}
        </T>
      </View>
    </Pressable>
  );
}

// ---- Foaia ----

const OPTIUNI: { v: Varianta; pentru: string; consum: string; n: number }[] = [
  { v: "pro", pentru: "Pentru zi cu zi: mesaje, idei, căutări, mail.", consum: "Consumă puțin", n: 1 },
  { v: "v32", pentru: "Pentru lucruri grele: planuri, analize, comparații.", consum: "Consumă mai repede din lună", n: 3 },
];

/** Foaia de jos în care alegi. Se închide singură la o clipă după ce ai ales; `onGata` vine după ce a coborât de tot. */
export function AlegeVarianta({ d, v, onGata }: { d: ConsumScurt; v: Varianta; onGata: (spreConsum: boolean) => void }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const ecran = useWindowDimensions().height;
  const maxim = ecran - insets.top - 12;
  /** 0 = jos, 1 = sus. */
  const p = useRef(new Animated.Value(0)).current;
  const tras = useRef(new Animated.Value(0)).current;
  const [h, setH] = useState(0);
  const [continut, setContinut] = useState(0);
  const [loc, setLoc] = useState(0);
  const ruleaza = continut > loc + 1;
  const pleaca = useRef(false);
  const ceas = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const laGata = useRef(onGata);
  laGata.current = onGata;
  useEffect(() => () => clearTimeout(ceas.current), []);
  // Urcă abia după ce știe cât e de înaltă.
  useEffect(() => {
    if (!h || pleaca.current) return;
    const a = Animated.timing(p, { toValue: 1, duration: still ? 150 : 300, easing: EASE_POP, useNativeDriver: true });
    a.start();
    return () => {
      if (!pleaca.current) a.stop();
    };
  }, [h, still, p]);
  const inchide = (spreConsum = false) => {
    if (pleaca.current) return;
    pleaca.current = true;
    clearTimeout(ceas.current);
    let gata = false;
    const scoate = () => {
      if (gata) return;
      gata = true;
      clearTimeout(ceas.current);
      laGata.current(spreConsum);
    };
    Animated.timing(p, { toValue: 0, duration: still ? 150 : 210, easing: EASE_OUT, useNativeDriver: true }).start(scoate);
    ceas.current = setTimeout(scoate, 450);
  };
  const inchideRef = useRef(inchide);
  inchideRef.current = inchide;
  const alege = (x: Varianta) => {
    if (pleaca.current) return;
    void vibreaza("atingere");
    if (x !== v) alegeVarianta(x);
    clearTimeout(ceas.current);
    ceas.current = setTimeout(() => inchideRef.current(), 280);
  };
  // Trasă în jos cu degetul, se închide.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.2,
      onPanResponderMove: (_, g) => tras.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) return inchideRef.current();
        Animated.spring(tras, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => Animated.spring(tras, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start(),
    }),
  ).current;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => inchide()} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }} accessibilityViewIsModal onAccessibilityEscape={() => inchide()}>
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,.62)", opacity: p }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide")} onPress={() => inchide()} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}
          {...(ruleaza ? {} : pan.panHandlers)}
          style={{
            maxHeight: maxim,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderTopWidth: 1,
            borderColor: C.edge,
            backgroundColor: C.card,
            opacity: still ? p : h ? 1 : 0,
            transform: [{ translateY: still ? tras : Animated.add(tras, p.interpolate({ inputRange: [0, 1], outputRange: [h || ecran, 0] })) }],
          }}
        >
          <View {...pan.panHandlers} style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 }}>
            <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "#4A4A46" }} />
            <T weight="bold" accessibilityRole="header" style={{ marginTop: 18, fontSize: 22, lineHeight: 28, letterSpacing: -0.44 }}>
              Pe care îl folosești?
            </T>
            <T style={{ marginTop: 4, fontSize: 14.5, lineHeight: 20, color: C.muted }}>Schimbi oricând, în aceeași conversație.</T>
          </View>
          <ScrollView
            scrollEnabled={ruleaza}
            bounces={false}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, y) => setContinut(y)}
            onLayout={(e) => setLoc(e.nativeEvent.layout.height)}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(20, insets.bottom), gap: 12 }}
          >
            <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
              {OPTIUNI.map((o) => {
                const on = o.v === v;
                return (
                  <Pressable
                    key={o.v}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${NUME_VARIANTA[o.v]}. ${tr(o.pentru)} ${tr(o.consum)}`}
                    onPress={() => alege(o.v)}
                    style={({ pressed }) => ({ gap: 10, padding: 16, borderRadius: 20, borderWidth: 1.5, borderColor: on ? acc : "#2F2F2C", backgroundColor: on ? amesteca(acc, 0.08) : pressed ? "#20201E" : "#1B1B19" })}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Bolt size={20} color={culoare(o.v, acc)} />
                      <T brut weight="semibold" style={{ flex: 1, fontSize: 17 }}>
                        {NUME_VARIANTA[o.v]}
                      </T>
                      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: on ? 0 : 1.5, borderColor: "#6E6E68", backgroundColor: on ? acc : "transparent" }}>
                        {on && <Icon d={CHAT_ICONS.check} size={15} width={2.8} color={C.onLime} />}
                      </View>
                    </View>
                    <T style={{ fontSize: 14.5, lineHeight: 20, color: C.soft }}>{o.pentru}</T>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={{ flexDirection: "row", gap: 3 }}>
                        {[0, 1, 2].map((i) => (
                          <View key={i} style={{ width: 18, height: 5, borderRadius: 3, backgroundColor: i < o.n ? acc : "#34342F" }} />
                        ))}
                      </View>
                      <T style={{ flex: 1, fontSize: 13, lineHeight: 18, color: C.muted }}>{o.consum}</T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" onPress={() => inchide(true)} style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, opacity: pressed ? 0.6 : 1 })}>
              <T weight="medium" style={{ fontSize: 14.5, color: C.soft }}>{`Luna asta ai folosit ${d.folosit}%`}</T>
              <Icon d={CHEV} size={16} width={2} />
            </Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ---- Cardul de la 90% ----

/** O dată pe lună, la 90% pe Pro V3.2: îi propunem Pro, ca să-i ajungă ce a rămas. */
export function Card90({ d, v }: { d: ConsumScurt; v: Varianta }) {
  const acc = useAccent();
  const titlu = `Luna asta ai folosit ${d.folosit}%`;
  // O singură dată, când apare.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(tr(titlu));
  }, []);
  const apasa = (pro: boolean) => {
    void vibreaza("atingere");
    lin();
    if (pro) alegeVarianta("pro");
    gataCard90();
  };
  return (
    <View style={{ marginHorizontal: 12, marginBottom: 10, gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: "#3A3A37", backgroundColor: "#141413" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Inel folosit={d.folosit} v={v} size={40} bolt={18} />
        <View style={{ flex: 1 }}>
          <T weight="semibold" maxFontSizeMultiplier={1.6} style={{ fontSize: 14.5, lineHeight: 20 }}>
            {titlu}
          </T>
          <T maxFontSizeMultiplier={1.6} style={{ fontSize: 14.5, lineHeight: 20, color: C.soft }}>Pe Pro, ce a rămas ține mai mult.</T>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[true, false].map((pro) => (
          <Pressable
            key={String(pro)}
            accessibilityRole="button"
            onPress={() => apasa(pro)}
            style={({ pressed }) => ({ flex: 1, minHeight: 44, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: pro ? acc : "#3A3A37", backgroundColor: pro ? acc : "transparent", opacity: pressed ? 0.8 : 1 })}
          >
            <T weight="semibold" maxFontSizeMultiplier={1.6} style={{ fontSize: 14.5, textAlign: "center", color: pro ? C.onLime : C.text }}>
              {pro ? "Treci pe Pro" : "Rămân pe V3.2"}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
