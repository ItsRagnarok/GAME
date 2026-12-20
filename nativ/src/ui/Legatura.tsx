// Cât te știe Fulger (ca pe site): provocarea zilei sus în chat, mesajul de după răspuns, ecranul de nivel nou,
// rezumatul de duminică (cu cardul de trimis) și cardul din Nucleu memorie.
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { captureRef } from "react-native-view-shot";
import { deveniti, incarcaLeg, linii, ziScurt, type Leg, type Provocare, type Rezumat } from "@/lib/legatura";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { Bolt, CHAT_ICONS, ICONS, Icon } from "./Bolt";
import { Chevron, lin, useReduceMotion } from "./Grup";
import { Button, T } from "./kit";
import { sunetPocnet } from "@/lib/sunete";
import { tr } from "@/lib/limba";

/** Intră ușor de jos în sus (ca „fg-up” de pe site: 12px, o jumătate de secundă). */
function useIntrare(still: boolean) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(v, { toValue: 1, duration: 500, easing: Easing.bezier(0.2, 0.85, 0.2, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [still, v]);
  return { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };
}

/** Sus în chat: o întrebare mică pe zi. */
export function ProvocareCard({ p, serie, puncte, onRaspunde, onAscunde }: { p: Provocare; serie: number; puncte: number; onRaspunde: () => void; onAscunde: () => void }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const st = useIntrare(still);
  return (
    <Animated.View style={[{ marginHorizontal: 12, marginTop: 10, borderRadius: 20, borderWidth: 1, borderColor: alfa(acc, 0.35), backgroundColor: C.card, padding: 16 }, st]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T weight="bold" style={{ fontSize: 12, letterSpacing: 0.84, color: acc }}>
          PROVOCAREA DE AZI
        </T>
        {serie >= 2 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Bolt size={11} />
            <T weight="semibold" style={{ fontSize: 12, color: acc }}>
              {serie} zile
            </T>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Ascunde azi")}
          onPress={onAscunde}
          hitSlop={4}
          style={({ pressed }) => ({ marginLeft: "auto", marginRight: -8, marginVertical: -8, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
        >
          <Icon d={ICONS.close} size={18} color={C.dim} width={2} />
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityHint={tr("Răspunde la provocare")} onPress={onRaspunde} style={{ marginTop: 4 }}>
        <T weight="semibold" style={{ fontSize: 19, lineHeight: 25, letterSpacing: -0.2 }}>
          {p.q}
        </T>
        <T style={{ marginTop: 8, fontSize: 13, lineHeight: 18, color: C.muted }}>
          {`Răspunde și te știe cu ${puncte}% mai bine${serie >= 1 ? ` · ține seria de ${serie} ${serie === 1 ? "zi" : "zile"}` : ""}`}
        </T>
      </Pressable>
    </Animated.View>
  );
}

/** Un mesaj scurt, sus, după ce răspunzi. */
export function LegToast({ pct, serie }: { pct: number; serie: number }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const st = useIntrare(still);
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[{ position: "absolute", top: 12, left: 0, right: 0, alignItems: "center", paddingHorizontal: 16 }, st]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 8 }}>
        <Bolt size={14} />
        <T style={{ fontSize: 13.5, color: C.soft }}>
          Fulger te știe acum{" "}
          <T weight="bold" style={{ fontSize: 13.5, color: acc }}>
            {pct}%
          </T>
          {serie >= 2 ? <T style={{ fontSize: 13.5, color: C.dim }}>{` · seria: ${serie} zile`}</T> : null}
        </T>
      </View>
    </Animated.View>
  );
}

/** Ai trecut de un prag: trăsnetul pocnește o dată și spune ce s-a schimbat. */
export function NivelNou({ leg, onGata }: { leg: Leg | null; onGata: () => void }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!leg) return;
    sunetPocnet();
    if (still) {
      pop.setValue(1);
      glow.setValue(1);
      return;
    }
    pop.setValue(0);
    glow.setValue(0.55);
    // Lumina respiră ca pe site (fg-niv-glow: 2,4 s, între 0,55 și 1); se oprește când se închide ecranul.
    const val = Easing.inOut(Easing.ease);
    const a = Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 1, duration: 1200, easing: val, useNativeDriver: true }), Animated.timing(glow, { toValue: 0.55, duration: 1200, easing: val, useNativeDriver: true })])),
    ]);
    a.start();
    return () => a.stop();
  }, [leg, still, pop, glow]);
  if (!leg) return null;
  const nume = leg.niveluri[leg.nivel] ?? "";
  const titlu = leg.nivel >= 4 ? "Gata, vorbești cu tine." : leg.nivel === 1 ? "Gata, ne cunoaștem." : `Gata, suntem ${deveniti(nume)}.`;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onGata} statusBarTranslucent>
      <View accessibilityViewIsModal accessibilityLabel={tr("Nivel nou")} style={{ flex: 1, backgroundColor: "rgba(8,8,7,.94)", paddingTop: insets.top + 56, paddingBottom: insets.bottom + 20, paddingHorizontal: 20 }}>
        <ScrollView contentContainerStyle={{ alignItems: "center", paddingBottom: 12 }}>
          <View style={{ width: 150, height: 150, alignItems: "center", justifyContent: "center" }}>
            <Animated.View style={{ position: "absolute", width: 150, height: 150, opacity: glow }}>
              <Svg width={150} height={150}>
                <Defs>
                  <RadialGradient id="g" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={acc} stopOpacity={0.35} />
                    <Stop offset="1" stopColor={acc} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect x={0} y={0} width={150} height={150} fill="url(#g)" />
              </Svg>
            </Animated.View>
            <Animated.View style={{ width: 104, height: 104, borderRadius: 28, borderWidth: 1, borderColor: alfa(acc, 0.3), backgroundColor: C.card, alignItems: "center", justifyContent: "center", transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }], opacity: pop }}>
              <Bolt size={62} />
            </Animated.View>
          </View>
          <T weight="bold" style={{ marginTop: 16, fontSize: 13, letterSpacing: 1, color: acc }}>
            {`NIVEL ${leg.nivel + 1} · ${leg.pct}%`}
          </T>
          <T weight="bold" accessibilityRole="header" style={{ marginTop: 8, fontSize: 34, lineHeight: 37, letterSpacing: -1.2, textAlign: "center" }}>
            {titlu}
          </T>
          <T style={{ marginTop: 12, maxWidth: 320, fontSize: 16, lineHeight: 22, color: "#C9C9C3", textAlign: "center" }}>Mi-ai spus destule despre tine cât să nu mai vorbesc ca un robot.</T>
          <View style={{ marginTop: 26, width: "100%", maxWidth: 380, gap: 8 }}>
            {leg.ceUrmeaza.map((t) => (
              <View key={t} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 14 }}>
                <Icon d={CHAT_ICONS.check} size={20} color={acc} width={2.6} />
                <T style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{t}</T>
              </View>
            ))}
            {leg.urmator && leg.ceAsteapta ? (
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: C.edge, paddingHorizontal: 16, paddingVertical: 14 }}>
                <Icon d={ICONS.lock} size={18} color={C.dim} width={2} />
                <T style={{ flex: 1, fontSize: 15, lineHeight: 21, color: C.dim }}>
                  {`La ${leg.urmator.la}%, ${leg.urmator.nume}: ${leg.ceAsteapta.charAt(0).toLowerCase() + leg.ceAsteapta.slice(1)}`}
                </T>
              </View>
            ) : null}
          </View>
        </ScrollView>
        <Button onPress={onGata} style={{ minHeight: 52, alignSelf: "center", width: "100%", maxWidth: 380 }}>
          Hai să vedem
        </Button>
      </View>
    </Modal>
  );
}

/** Cardul săptămânii: același pe ecran și în poza trimisă. */
function CardSaptamana({ r }: { r: Rezumat }) {
  const acc = useAccent();
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      collapsable={false}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        // O singură schimbare, și doar dacă s-a schimbat ceva (altfel cardul s-ar desena de două ori).
        setSize((s) => (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5 ? s : { w: width, h: height }));
      }}
      style={{ borderRadius: 24, borderWidth: 1, borderColor: alfa(acc, 0.3), padding: 20, overflow: "hidden", backgroundColor: "#141413" }}
    >
      {w > 0 && (
        <Svg width={w} height={h} style={{ position: "absolute", top: 0, left: 0 }}>
          <Defs>
            <LinearGradient id="card" x1="0" y1="0" x2="0.55" y2="1">
              <Stop offset="0" stopColor={amesteca(acc, 0.13, "#121211")} />
              <Stop offset="0.55" stopColor="#141413" />
              <Stop offset="1" stopColor="#141413" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill="url(#card)" />
        </Svg>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
          <Bolt size={17} />
        </View>
        <T weight="semibold" style={{ fontSize: 14 }}>
          Săptămâna mea cu Fulger
        </T>
        <T style={{ marginLeft: "auto", fontSize: 12, color: C.dim }}>{ziScurt(r.zi)}</T>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 20 }}>
        <T weight="bold" style={{ fontSize: 56, lineHeight: 58, letterSpacing: -2.5, color: acc }}>
          {r.pct}%
        </T>
        <View style={{ paddingBottom: 8 }}>
          <T style={{ fontSize: 14, lineHeight: 18, color: "#C9C9C3" }}>mă știe Fulger</T>
          {r.crestere > 0 ? (
            <T weight="bold" style={{ fontSize: 14, lineHeight: 18 }}>
              {`+${r.crestere}% săptămâna asta`}
            </T>
          ) : null}
        </View>
      </View>
      <View style={{ marginTop: 12, height: 6, borderRadius: 3, backgroundColor: "#262624", overflow: "hidden" }}>
        <View style={{ width: `${Math.max(2, Math.min(100, r.pct))}%`, height: 6, borderRadius: 3, backgroundColor: acc }} />
      </View>
      <T weight="bold" style={{ marginTop: 16, fontSize: 12, letterSpacing: 0.8, color: C.dim }}>
        {r.aflat.length ? "CE A AFLAT" : "CE ȘTIE DESPRE MINE"}
      </T>
      <View style={{ marginTop: 8, gap: 8 }}>
        {linii(r).map((t, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <T weight="bold" style={{ fontSize: 15, color: acc }}>
              {i + 1}
            </T>
            <T style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{t}</T>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 16, flexDirection: "row", justifyContent: "space-between" }}>
        <T style={{ fontSize: 13, color: C.dim }}>
          Nivel:{" "}
          <T weight="bold" style={{ fontSize: 13, color: acc }}>
            {r.nivel}
          </T>
        </T>
        {r.serie >= 2 ? (
          <T style={{ fontSize: 13, color: C.dim }}>
            Seria:{" "}
            <T weight="bold" style={{ fontSize: 13, color: C.text }}>
              {`${r.serie} zile`}
            </T>
          </T>
        ) : null}
        <T style={{ fontSize: 13, color: C.dim }}>fulger.app</T>
      </View>
    </View>
  );
}

/** Duminică seara, de la Chogni: ce a aflat săptămâna asta. Cardul se poate trimite (sau salva, din fereastra telefonului). */
export function RezumatDuminica({ r, onClose }: { r: Rezumat | null; onClose: () => void }) {
  useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [nota, setNota] = useState("");
  const [busy, setBusy] = useState(false);
  const trimite = async () => {
    if (busy || !card.current) return;
    setBusy(true);
    setNota("");
    try {
      const uri = await captureRef(card as never, { format: "png", quality: 1, result: "tmpfile", width: 1080 });
      if (!(await Sharing.isAvailableAsync())) return setNota("Telefonul nu poate trimite poza de aici.");
      await Sharing.shareAsync(uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Săptămâna mea cu Fulger" });
    } catch {
      setNota("N-am putut face poza.");
    } finally {
      setBusy(false);
    }
  };
  if (!r) return null;
  return (
    <Modal visible animationType={still ? "fade" : "slide"} presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide")} onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon d={ICONS.back} size={22} />
          </Pressable>
          <T weight="semibold" accessibilityRole="header" style={{ flex: 1, fontSize: 17 }}>
            Chogni
          </T>
          <T style={{ paddingRight: 12, fontSize: 13, color: C.dim }}>duminică</T>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}>
          <T style={{ marginTop: 8, fontSize: 15, lineHeight: 21, color: "#C9C9C3" }}>Gata săptămâna. Uite ce am aflat despre tine.</T>
          <View ref={card} collapsable={false} style={{ marginTop: 12, backgroundColor: C.bg }}>
            <CardSaptamana r={r} />
          </View>
          <Button onPress={() => void trimite()} disabled={busy} style={{ marginTop: 14, minHeight: 50, borderRadius: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon d={ICONS.share} size={18} color={C.onLime} />
              <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
                {busy ? "Fac poza…" : "Trimite cardul"}
              </T>
            </View>
          </Button>
          <T accessibilityLiveRegion="polite" style={{ marginTop: 10, fontSize: 13, lineHeight: 18, color: C.dim, textAlign: "center" }}>
            {nota || "Pe card nu apare nimic din conversații. Doar ce vezi aici. Din fereastra care se deschide îl poți și salva în Poze."}
          </T>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** În Nucleu memorie: procentul, nivelul și ce nu știe încă. */
export function CatTeStie({ onSpune }: { onSpune: (p: Provocare) => void }) {
  const acc = useAccent();
  const [leg, setLeg] = useState<Leg | null>(null);
  const [deschis, setDeschis] = useState(false);
  useEffect(() => {
    void incarcaLeg().then(setLeg);
  }, []);
  if (!leg) return null;
  const nestiute = [...(leg.azi ? [leg.azi] : []), ...leg.nestiute].slice(0, 3);
  const r = 22, L = 2 * Math.PI * r;
  return (
    <View style={{ marginHorizontal: 18, marginTop: 8, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: "#151514", padding: 14 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: deschis }}
        accessibilityLabel={tr(`Fulger te știe ${leg.pct}%, ${leg.niveluri[leg.nivel] ?? ""}`)}
        onPress={() => {
          lin();
          setDeschis(!deschis);
        }}
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <Svg width={56} height={56} viewBox="0 0 56 56" style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle cx={28} cy={28} r={r} fill="none" stroke="#262624" strokeWidth={6} />
          <Circle cx={28} cy={28} r={r} fill="none" stroke={acc} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${(L * leg.pct) / 100} ${L}`} />
        </Svg>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={{ fontSize: 12, color: C.dim }}>Fulger te știe</T>
          <T weight="bold" style={{ fontSize: 22, lineHeight: 27, fontVariant: ["tabular-nums"] }}>
            {leg.pct}%{" "}
            <T weight="semibold" style={{ fontSize: 14, color: acc }}>
              {`· ${leg.niveluri[leg.nivel] ?? ""}`}
            </T>
          </T>
          {leg.urmator ? <T style={{ fontSize: 12.5, color: C.muted }}>{`La ${leg.urmator.la}% deveniți ${deveniti(leg.urmator.nume)}`}</T> : null}
        </View>
        <Chevron open={deschis} size={18} color={C.dim} width={2} closed={90} opened={270} />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 4, marginTop: 12 }}>
        {leg.niveluri.map((n, i) => (
          <View key={n} style={{ flex: 1 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= leg.nivel ? acc : "#262624" }} />
            <T numberOfLines={1} weight={i === leg.nivel ? "semibold" : "regular"} style={{ marginTop: 4, fontSize: 10.5, color: i === leg.nivel ? acc : "#6E6E68" }}>
              {n}
            </T>
          </View>
        ))}
      </View>
      {deschis && nestiute.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.6, color: C.dim }}>
            CE NU ȘTIE ÎNCĂ
          </T>
          <View style={{ marginTop: 6, gap: 6 }}>
            {nestiute.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, backgroundColor: "#1C1C1B", paddingHorizontal: 12, paddingVertical: 10 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={{ fontSize: 13.5, lineHeight: 18 }}>{p.q}</T>
                  <T style={{ fontSize: 11.5, color: C.dim }}>{`+${leg.puncte}%`}</T>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr(`Spune-i: ${p.q}`)}
                  onPress={() => onSpune(p)}
                  hitSlop={{ top: 4, bottom: 4 }}
                  style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: "center", backgroundColor: i === 0 ? acc : "transparent", borderWidth: i === 0 ? 0 : 1, borderColor: C.edge }}
                >
                  <T weight="semibold" style={{ fontSize: 13, color: i === 0 ? C.onLime : C.text }}>
                    Spune-i
                  </T>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
