// „Fulger te sună”: ecranul de apel care intră, ca în A.O. (te-suna.tsx). Sună și vibrează până răspunzi,
// respingi sau trec 45 de secunde. Tot ce se mișcă merge pe firul nativ.
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Pressable, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pasProba } from "@/lib/proba";
import { cereSaScrie, ecranDeApel, lasaNota, maiTarziu, raspunde, type Apel } from "@/lib/apel";
import { switchConv } from "@/lib/conv";
import { sunaApel } from "@/lib/sunete";
import { esteConv, get } from "@/lib/store";
import { C, alfa, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { tr } from "@/lib/limba";
import { Bolt, CALL_ICONS, CHAT_ICONS, ICONS, Icon } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";

const RING_MS = 45_000;
const PING = Easing.bezier(0.2, 0.6, 0.3, 1);
const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1);
const POP = Easing.bezier(0.2, 0.85, 0.2, 1);

/** Un inel care pleacă din cerc și se stinge (`fg-ts-ping`): 1,6 s; întârzierea doar la început. */
function Ping({ delay, acc, still }: { delay: number; acc: string; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: PING, useNativeDriver: true }))]);
    l.start();
    return () => l.stop();
  }, [v, delay, still]);
  if (still) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: 132, height: 132, borderRadius: 66, borderWidth: 1.5, borderColor: alfa(acc, 0.55),
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }],
      }}
    />
  );
}

/** Fulgerul tresare (`fg-shake`): stă până la 55%, apoi -14°, 14°, -10°, 10°, 0°. */
function Tresare({ children, still }: { children: ReactNode; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [v, still]);
  const rotate = v.interpolate({ inputRange: [0, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 1], outputRange: ["0deg", "0deg", "-14deg", "14deg", "-10deg", "10deg", "0deg", "0deg"] });
  return <Animated.View style={{ transform: [{ rotate }] }}>{children}</Animated.View>;
}

/** Butonul verde se ridică ușor, din secundă în secundă (`fg-nudge`). */
function Salta({ children, still }: { children: ReactNode; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 600, easing: EASE_IN_OUT, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 600, easing: EASE_IN_OUT, useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [v, still]);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }}>{children}</Animated.View>;
}

function Pastila({ d, label, onPress }: { d: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 14, backgroundColor: pressed ? "#262624" : C.bubble, paddingHorizontal: 14 })}
    >
      <Icon d={d} size={16} width={2} color={C.soft} />
      <T weight="medium" style={{ fontSize: 13, color: C.soft }}>
        {label}
      </T>
    </Pressable>
  );
}

function Rotund({ label, bg, color, onPress, rot }: { label: string; bg: string; color: string; onPress: () => void; rot?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(label)}
      onPress={onPress}
      style={({ pressed }) => ({ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: bg, opacity: pressed ? 0.85 : 1 })}
    >
      <View style={rot ? { transform: [{ rotate: "135deg" }] } : undefined}>
        <Icon d={CALL_ICONS.phone} size={28} color={color} />
      </View>
    </Pressable>
  );
}

export default function TeSuna() {
  const acc = useAccent();
  const still = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const scurt = height <= 760;
  const p = useLocalSearchParams<{ motiv?: string; conv?: string; at?: string; demo?: string }>();
  // Pasul 3 din probă: orice ai alege, în afară de „Răspunde”, proba se termină aici.
  const proba = p.demo === "1";
  const a: Apel = { motiv: String(p.motiv ?? "").slice(0, 200), conv: esteConv(p.conv) ? p.conv : get().conv, at: Number(p.at) || Date.now() };
  const gata = useRef(false);

  // Ecranul intră de jos, ușor (`fg-up`); motivul apare ca un balon (`fg-in`).
  const intra = useRef(new Animated.Value(still ? 1 : 0)).current;
  const balon = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    Animated.parallel([
      Animated.timing(intra, { toValue: 1, duration: 500, easing: Easing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: true }),
      Animated.timing(balon, { toValue: 1, duration: 300, easing: POP, useNativeDriver: true }),
    ]).start();
  }, [intra, balon, still]);

  /** Închide ecranul o singură dată (tonul și vibrația se opresc când pleacă). */
  const pleaca = (fa: () => void) => {
    if (gata.current) return;
    gata.current = true;
    fa();
  };
  const inapoi = () => {
    if (proba) pasProba(4);
    return router.canGoBack() ? router.back() : router.replace("/chat");
  };

  const missed = useRef(() => {});
  missed.current = () =>
    pleaca(() => {
      lasaNota(a.conv, `Te-am sunat: ${a.motiv}`);
      inapoi();
    });
  useEffect(() => {
    const opreste = sunaApel();
    const iesi = ecranDeApel();
    const t = setTimeout(() => missed.current(), RING_MS);
    return () => {
      opreste();
      iesi();
      clearTimeout(t);
    };
  }, []);

  if (!a.motiv) return null;

  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel={tr("Fulger te sună")}
      style={{ flex: 1, backgroundColor: C.bg, opacity: intra, transform: [{ translateY: intra.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}
    >
      <View style={{ flex: 1, alignItems: "center", paddingHorizontal: 28, paddingTop: scurt ? Math.max(22, insets.top + 12) : Math.max(64, insets.top + 40), overflow: "hidden" }}>
        <T weight="medium" style={{ fontSize: 14, letterSpacing: 0.35, color: C.muted }}>
          Apel vocal
        </T>
        <T weight="semibold" accessibilityRole="header" style={{ marginTop: scurt ? 2 : 6, fontSize: scurt ? 32 : 40, lineHeight: scurt ? 38 : 46, letterSpacing: scurt ? -0.8 : -1 }}>
          Fulger
        </T>
        <T style={{ marginTop: 4, fontSize: 16, color: C.soft }}>te sună…</T>
        <View style={{ marginTop: scurt ? 8 : 28, width: scurt ? 190 : 250, height: scurt ? 190 : 250, alignItems: "center", justifyContent: "center" }}>
          <Ping delay={0} acc={acc} still={still} />
          <Ping delay={500} acc={acc} still={still} />
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={tr("Fulger")}
            style={{ width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: alfa(acc, 0.45), backgroundColor: "#141413", alignItems: "center", justifyContent: "center", shadowColor: acc, shadowOpacity: 0.25, shadowRadius: 23, shadowOffset: { width: 0, height: 0 } }}
          >
            <Tresare still={still}>
              <Bolt size={58} color={acc} />
            </Tresare>
          </View>
        </View>
        <Animated.View
          style={{
            marginTop: scurt ? 4 : 16, maxWidth: 290, borderRadius: 18, borderWidth: 1, borderColor: C.edge, backgroundColor: alfa(C.bubble, 0.85), paddingHorizontal: 16, paddingVertical: 12,
            opacity: balon, transform: [{ translateY: balon.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
          }}
        >
          <T brut style={{ fontSize: 15, lineHeight: 22, textAlign: "center" }}>
            {a.motiv}
          </T>
        </Animated.View>
      </View>

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, paddingHorizontal: 24, paddingBottom: 16 }}>
        <Pastila
          d={ICONS.chat}
          label="Răspunde cu mesaj"
          onPress={() =>
            pleaca(() => {
              if (a.conv !== get().conv && get().convs.includes(a.conv)) switchConv(a.conv);
              lasaNota(a.conv, a.motiv);
              inapoi();
              setTimeout(cereSaScrie, 80);
            })
          }
        />
        <Pastila
          d={CHAT_ICONS.clock}
          label="Mai târziu"
          onPress={() =>
            pleaca(() => {
              if (!proba) maiTarziu(a);
              inapoi();
            })
          }
        />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 56, paddingTop: 14, paddingBottom: scurt ? Math.max(18, insets.bottom + 10) : Math.max(40, insets.bottom + 24) }}>
        <View style={{ alignItems: "center", gap: 8 }}>
          <Rotund
            label="Respinge"
            bg="#E5484D"
            color="#FFFFFF"
            rot
            onPress={() =>
              pleaca(() => {
                void vibreaza("apelNu");
                lasaNota(a.conv, `Te-am sunat: ${a.motiv}`);
                inapoi();
              })
            }
          />
          <T style={{ fontSize: 13, color: C.muted }}>Respinge</T>
        </View>
        <View style={{ alignItems: "center", gap: 8 }}>
          <Salta still={still}>
            <Rotund
              label="Răspunde"
              bg={acc}
              color="#0E0E0D"
              onPress={() =>
                pleaca(() => {
                  void vibreaza("apelDa");
                  raspunde(a, true, undefined, proba);
                })
              }
            />
          </Salta>
          <T style={{ fontSize: 13, color: C.muted }}>Răspunde</T>
        </View>
      </View>
    </Animated.View>
  );
}
