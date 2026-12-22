// Ecranul de acord, imediat după prima intrare în cont: Termenii (obligatoriu) și, separat, trimiterea mesajelor, pozelor
// și vocii la furnizorii externi de inteligență artificială (la alegere; fără nume de furnizori). Fără al doilea acord
// aplicația se deschide, dar nu pleacă nimic; rândul de sub chat redeschide ecranul, iar acordul se retrage din Setări.
// E un strat peste toate ecranele, nu o fereastră separată (Modal): iOS ține sus o singură fereastră o dată, iar dacă era deja
// una (meniul, blocarea, acoperirea, un anunț), ecranul nu mai apărea deloc și „Vezi din nou” nu mai avea ce redeschide.
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, BackHandler, Easing, Keyboard, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { accepta, amanaAcord, cereDinNouAcord, daAcord, trimiteInainteDeIesire, type EcranAcordului } from "@/lib/acord";
import { logout } from "@/lib/api";
import { stop } from "@/lib/brain";
import { useBlocat } from "@/lib/lacat";
import { opresteCitirea } from "@/lib/media";
import { set } from "@/lib/store";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Bolt, CHAT_ICONS, Icon, ICONS } from "./Bolt";
import { useReduceMotion } from "./Grup";
import { Button, T } from "./kit";
import { FoaieLegala, type Pagina } from "./Legal";

const PLEACA = [
  { icon: ICONS.chat, titlu: "Mesajele" },
  { icon: CHAT_ICONS.photo, titlu: "Pozele" },
  { icon: CHAT_ICONS.mic, titlu: "Vocea" },
];

/** Apare pe rând, ușor, de jos (fără mișcare dacă telefonul cere mai puțină). */
function Pe({ i, still, children }: { i: number; still: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 380, delay: 90 + i * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [i, still, v]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>;
}

/** Un acord: căsuța cu textul ei (toată linia se apasă), explicația și linkul spre pagina întreagă. */
function Card({ bifat, onBifa, fix, titlu, children, link, onLink }: { bifat: boolean; onBifa: () => void; fix?: boolean; titlu: string; children: React.ReactNode; link: string; onLink: () => void }) {
  const acc = useAccent();
  return (
    <View style={{ borderWidth: 1, borderColor: "#262624", borderRadius: 20, backgroundColor: "#141413", paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: bifat, disabled: !!fix }}
        disabled={fix}
        onPress={onBifa}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-start", gap: 12, paddingTop: 11, paddingBottom: 12, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={{ width: 24, height: 24, marginTop: -1, borderRadius: 8, borderWidth: 2, borderColor: bifat ? acc : "#6E6E68", backgroundColor: bifat ? acc : "transparent", alignItems: "center", justifyContent: "center" }}>
          {bifat ? <Icon d={CHAT_ICONS.check} size={14} width={3.4} color={C.onLime} /> : null}
        </View>
        <T weight="semibold" style={{ flex: 1, fontSize: 15.5, lineHeight: 21 }}>
          {titlu}
        </T>
      </Pressable>
      {children}
      <Pressable accessibilityRole="link" onPress={onLink} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", marginLeft: 36, opacity: pressed ? 0.6 : 1 })}>
        <T weight="semibold" style={{ fontSize: 14, color: acc }}>
          {link}
        </T>
      </Pressable>
    </View>
  );
}

const explicatie = { marginLeft: 36, fontSize: 13.5, lineHeight: 19, color: C.muted } as const;

function Continut({ mod, termeni, still, onLegal }: { mod: Exclude<EcranAcordului, false>; termeni: boolean; still: boolean; onLegal: (p: Pagina) => void }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  // Nimic bifat de la început: acordul e al omului. Termenii acceptați deja rămân bifați.
  const [t, setT] = useState(termeni);
  const [d, setD] = useState(false);
  const iesind = useRef(false);

  const continua = () => {
    if (!t) return;
    void vibreaza("succes");
    if (!termeni) accepta(d);
    else if (d) daAcord();
    else amanaAcord();
  };
  const iesi = async () => {
    if (iesind.current) return;
    iesind.current = true;
    stop();
    opresteCitirea();
    await trimiteInainteDeIesire();
    await logout();
    set({ authed: false, email: null });
    if (router.canDismiss()) router.dismissAll();
    router.replace("/login");
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 14, paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: 16, width: "100%", maxWidth: 560, alignSelf: "center" }}>
        <Pe i={0} still={still}>
          <View style={{ paddingHorizontal: 4, paddingBottom: 4, gap: 6 }}>
            <View style={{ width: 48, height: 48, marginBottom: 8, borderRadius: 15, borderWidth: 1, borderColor: alfa(acc, 0.3), backgroundColor: alfa(acc, 0.06), alignItems: "center", justifyContent: "center" }}>
              <Bolt size={25} />
            </View>
            <T weight="bold" accessibilityRole="header" style={{ fontSize: 27, lineHeight: 31, letterSpacing: -0.5 }}>
              Înainte să începem
            </T>
            <T style={{ fontSize: 15.5, lineHeight: 22, color: C.soft }}>{mod === "nou" ? "Contul tău e făcut. Mai avem nevoie de acordul tău." : "Ca să-i scrii lui Fulger, e nevoie de acordul tău pentru trimiterea mesajelor."}</T>
          </View>
        </Pe>
        <Pe i={1} still={still}>
          <Card bifat={t} fix={termeni} onBifa={() => setT((v) => !v)} titlu="Sunt de acord cu Termenii" link="Citește Termenii" onLink={() => onLegal("termeni")}>
            <T style={explicatie}>Oprești abonamentul oricând. Luna plătită nu se rambursează, în afară de cazurile prevăzute de lege.</T>
          </Card>
        </Pe>
        <Pe i={2} still={still}>
          <Card bifat={d} onBifa={() => setD((v) => !v)} titlu="Sunt de acord ca ce îi trimit lui Fulger să ajungă la furnizori externi de inteligență artificială" link="Citește Confidențialitatea" onLink={() => onLegal("confidentialitate")}>
            <View style={{ flexDirection: "row", gap: 8, marginLeft: 36, marginBottom: 12 }}>
              {PLEACA.map((p) => (
                <View key={p.titlu} style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 14, backgroundColor: "#1B1B1A" }}>
                  <Icon d={p.icon} size={19} width={2} color={acc} />
                  <T weight="medium" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 13, color: C.soft, textAlign: "center" }}>
                    {p.titlu}
                  </T>
                </View>
              ))}
            </View>
            <T style={explicatie}>Doar ca să-ți poată răspunde și pentru funcțiile pornite de tine. Fără acord nu-ți poate răspunde. Îl retragi oricând din Setări.</T>
          </Card>
        </Pe>
      </ScrollView>
      <Pe i={3} still={still}>
        <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14, paddingBottom: Math.max(12, insets.bottom), paddingHorizontal: 20 }}>
          <View style={{ width: "100%", maxWidth: 520, alignSelf: "center", gap: 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !t }}
              disabled={!t}
              onPress={continua}
              style={({ pressed }) => ({ minHeight: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, backgroundColor: t ? acc : amesteca(acc, 0.17), opacity: pressed ? 0.85 : 1 })}
            >
              <T weight="semibold" style={{ fontSize: 16.5, color: t ? C.onLime : amesteca(acc, 0.65) }}>
                Continuă
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => (mod === "nou" ? void iesi() : amanaAcord())}
              style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <T weight="medium" style={{ fontSize: 15, color: C.muted }}>
                {mod === "nou" ? "Ieși din cont" : "Nu acum"}
              </T>
            </Pressable>
          </View>
        </View>
      </Pe>
    </>
  );
}

/** Peste toate ecranele (pus după ele în _layout, sub blocarea cu Face ID). Apare și se stinge în 300 ms, pe firul nativ. */
export function EcranAcord({ ecran, termeni }: { ecran: EcranAcordului; termeni: boolean }) {
  const visible = !!ecran;
  const still = useReduceMotion();
  const [legal, setLegal] = useState<Pagina | null>(null);
  // Cât se stinge arată ce era pe ecran, apoi dispare de tot, și când stingerea e întreruptă: nu rămâne nimic invizibil deasupra.
  const [arat, setArat] = useState<{ mod: Exclude<EcranAcordului, false>; termeni: boolean } | null>(ecran ? { mod: ecran, termeni } : null);
  if (ecran && (!arat || arat.mod !== ecran)) setArat({ mod: ecran, termeni });
  const vizibil = useRef(visible);
  vizibil.current = visible;
  const fost = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (visible) {
      fost.current = true;
      Keyboard.dismiss();
      if (still) return fade.setValue(1);
      const a = Animated.timing(fade, { toValue: 1, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
      a.start();
      return () => a.stop();
    }
    setLegal(null);
    if (!fost.current) return;
    const scoate = () => {
      if (!vizibil.current) setArat(null);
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
  // Stratul rămâne și sub blocare, dar foaia cu Termenii e o fereastră separată: se închide, altfel iOS n-ar deschide blocarea.
  const blocat = useBlocat();
  useEffect(() => {
    if (blocat) setLegal(null);
  }, [blocat]);
  // Pe Android, „înapoi”: închide ecranul redeschis; la contul nou iese din aplicație (fără Termeni nu se trece mai departe).
  useEffect(() => {
    if (!ecran) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (ecran === "date") amanaAcord();
      else BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, [ecran]);

  if (!arat) return null;
  return (
    <Animated.View accessibilityViewIsModal={visible} pointerEvents={visible ? "auto" : "none"} style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: C.bg, opacity: fade }]}>
      <Continut key={arat.mod} mod={arat.mod} termeni={arat.termeni} still={still} onLegal={setLegal} />
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </Animated.View>
  );
}

/** Sub chat, fără acordul pentru date: o frază blândă și butonul care deschide ecranul. */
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
