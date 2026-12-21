// Ecranul de acord de dinaintea primului mesaj: ce pleacă la furnizorii externi de inteligență artificială și de ce.
// Fără nume de furnizori. „Nu acum” lasă aplicația deschisă, dar fără trimis mesaje până nu ești de acord.
// E un strat peste chat, nu o fereastră separată (Modal): iOS ține sus o singură fereastră o dată, iar dacă era deja
// una (meniul, blocarea, acoperirea, un anunț), ecranul nu mai apărea deloc și „Vezi din nou” nu mai avea ce redeschide.
import { FoaieLegala, type Pagina } from "@/ui/Legal";
import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { amanaAcord, cereDinNouAcord, daAcord } from "@/lib/acord";
import { useBlocat } from "@/lib/lacat";
import { vibreaza } from "@/lib/vibratii";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { Bolt, CHAT_ICONS, Icon } from "./Bolt";
import { useReduceMotion } from "./Grup";
import { Button, T } from "./kit";

const PUNCTE = [
  { icon: "M4 5h16v11H9l-5 4z", titlu: "Mesajele", text: "Ce îi scrii și conversația de până acum, ca să înțeleagă despre ce vorbiți." },
  { icon: CHAT_ICONS.photo, titlu: "Pozele", text: "Pozele pe care i le trimiți, ca să le poată vedea și explica." },
  { icon: CHAT_ICONS.mic, titlu: "Vocea", text: "Mesajele vocale și ce spui în apeluri, ca să fie transformate în text și să-ți răspundă." },
];

/** Apare pe rând, ușor, de jos (fără mișcare dacă telefonul cere mai puțină). */
function Pe({ i, still, children }: { i: number; still: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    Animated.timing(v, { toValue: 1, duration: 380, delay: 90 + i * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [i, still, v]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>;
}

/** Peste tot ecranul chatului (pus ultimul, în afara tastaturii). Apare și se stinge ca înainte (300 ms), pe firul nativ. */
export function EcranAcord({ visible }: { visible: boolean }) {
  const acc = useAccent();
  const [legal, setLegal] = useState<Pagina | null>(null);
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const glow = useRef(new Animated.Value(0)).current;
  // Rămâne pe ecran cât se stinge, apoi dispare de tot, și când stingerea e întreruptă: nu rămâne nimic invizibil peste chat.
  const [montat, setMontat] = useState(visible);
  if (visible && !montat) setMontat(true);
  const vizibil = useRef(visible);
  vizibil.current = visible;
  const fost = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      fost.current = true;
      if (still) return fade.setValue(1);
      const a = Animated.timing(fade, { toValue: 1, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
      a.start();
      return () => a.stop();
    }
    setLegal(null);
    if (!fost.current) return;
    const scoate = () => {
      if (!vizibil.current) setMontat(false);
    };
    if (still) {
      fade.setValue(0);
      return scoate();
    }
    const a = Animated.timing(fade, { toValue: 0, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    a.start(scoate);
    // plasă de siguranță, dacă stingerea nu anunță că s-a terminat
    const t = setTimeout(scoate, 500);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, [visible, still, fade]);
  useEffect(() => {
    if (!visible || still) return;
    const l = Animated.loop(Animated.timing(glow, { toValue: 1, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [visible, still, glow]);
  // Stratul rămâne și sub blocare, dar foaia cu politica e o fereastră separată: se închide, altfel iOS n-ar deschide blocarea.
  const blocat = useBlocat();
  useEffect(() => {
    if (blocat) setLegal(null);
  }, [blocat]);
  // Pe Android, „înapoi” face ce făcea fereastra: „Nu acum”.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      amanaAcord();
      return true;
    });
    return () => sub.remove();
  }, [visible]);

  if (!montat) return null;
  return (
    <Animated.View accessibilityViewIsModal pointerEvents={visible ? "auto" : "none"} style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: C.bg, opacity: fade }]}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: Math.max(40, insets.top + 28), paddingBottom: 16 }}>
          <Pe i={0} still={still}>
            <View style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center" }}>
              <Animated.View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  width: 64,
                  height: 64,
                  borderRadius: 20,
                  backgroundColor: acc,
                  opacity: still ? 0.14 : glow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.08, 0.2, 0.08] }),
                  transform: [{ scale: still ? 1.1 : glow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.18, 1] }) }],
                }}
              />
              <View style={{ width: 64, height: 64, borderRadius: 20, borderWidth: 1, borderColor: alfa(acc, 0.3), backgroundColor: alfa(acc, 0.06), alignItems: "center", justifyContent: "center" }}>
                <Bolt size={32} />
              </View>
            </View>
          </Pe>
          <Pe i={1} still={still}>
            <T weight="bold" accessibilityRole="header" style={{ fontSize: 27, letterSpacing: -0.5, marginTop: 22 }}>
              Înainte să vorbim
            </T>
          </Pe>
          <Pe i={2} still={still}>
            <T style={{ fontSize: 16, lineHeight: 23, color: C.soft, marginTop: 10 }}>
              Ca să-ți poată răspunde, Fulger trimite mesajele, pozele și mesajele vocale unor furnizori externi de inteligență artificială. Ei îl ajută să înțeleagă și să scrie răspunsul.
            </T>
          </Pe>
          <View style={{ gap: 10, marginTop: 22 }}>
            {PUNCTE.map((p, k) => (
              <Pe key={p.titlu} i={3 + k} still={still}>
                <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "#1F1F1E", backgroundColor: "#141413" }}>
                  <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: alfa(acc, 0.12) }}>
                    <Icon d={p.icon} size={18} color={acc} width={2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="semibold" style={{ fontSize: 15.5 }}>
                      {p.titlu}
                    </T>
                    <T style={{ fontSize: 13.5, lineHeight: 19, color: C.muted, marginTop: 2 }}>{p.text}</T>
                  </View>
                </View>
              </Pe>
            ))}
          </View>
          <Pe i={6} still={still}>
            <T style={{ fontSize: 14.5, lineHeight: 21, color: C.soft, marginTop: 20 }}>
              Le folosim doar ca să-ți răspundem și pentru funcțiile pe care le pornești tu, cum sunt Chogni, memoria sau conexiunile. Furnizorii le primesc doar pentru asta, nu în alt scop.
            </T>
          </Pe>
          <Pe i={7} still={still}>
            <Pressable
              accessibilityRole="link"
              onPress={() => setLegal("confidentialitate")}
              style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", marginTop: 6 }}
            >
              <T weight="semibold" style={{ fontSize: 14.5, color: acc }}>
                Citește politica de confidențialitate
              </T>
            </Pressable>
          </Pe>
        </ScrollView>
        <Pe i={8} still={still}>
          <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: Math.max(18, insets.bottom), gap: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void vibreaza("succes");
                daAcord();
              }}
              style={{ minHeight: 52, borderRadius: 999, backgroundColor: acc, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 }}
            >
              <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
                Sunt de acord
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => amanaAcord()}
              style={{ minHeight: 50, borderRadius: 999, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 }}
            >
              <T weight="semibold" style={{ fontSize: 15 }}>
                Nu acum
              </T>
            </Pressable>
          </View>
        </Pe>
      </View>
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </Animated.View>
  );
}

/** Sub chat, după „Nu acum”: o frază blândă și butonul care redeschide ecranul. */
export function FaraAcord() {
  const acc = useAccent();
  return (
    <View style={{ gap: 10, paddingVertical: 4 }}>
      <T style={{ fontSize: 14, lineHeight: 20, color: C.muted, textAlign: "center" }}>Ca să-i scrii lui Fulger, e nevoie de acordul tău pentru trimiterea mesajelor.</T>
      <Button onPress={() => cereDinNouAcord()} style={{ minHeight: 46, alignSelf: "center", paddingHorizontal: 24, backgroundColor: amesteca(acc, 0.14) }}>
        <T weight="semibold" style={{ fontSize: 15, color: acc }}>
          Vezi din nou
        </T>
      </Button>
    </View>
  );
}
