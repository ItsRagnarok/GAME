// Ecranul „Fulger e blocat” (ca EcranLacat de pe site) și acoperirea din lista de aplicații.
// Blocarea: la pornire, dacă e pornită în Setări, când revii după mai mult de 5 minute plecat
// și când revii după un apel preluat din ecranul de apel al iPhone-ului (apelul merge mai departe dedesubt).
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { BlurMask, Canvas, RoundedRect } from "@shopify/react-native-skia";
import { BLOCHEAZA_DUPA_MS, deblocheaza, disponibil, iaBlocareaDupaApel, lacatPornit, numeLacat, setBlocatAcum, useSiguranta, type TipLacat } from "@/lib/lacat";
import { vibreaza } from "@/lib/vibratii";
import { C, useAccent } from "@/lib/theme";
import { Bolt } from "./Bolt";
import { useReduceMotion } from "./Grup";
import { T } from "./kit";
import { tr } from "@/lib/limba";

const RAMA = "M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3";
const FATA = "M9 9v1.5M15 9v1.5M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0";
const DEGET = "M12 8a4 4 0 0 1 4 4v1M8 13v-1a4 4 0 0 1 2-3.5M12 12v4M9.5 16.5c.3-.8.5-1.6.5-2.5";

/** Cât timp telefonul cere fața, aplicația devine „inactivă”: atunci nu punem acoperirea peste. */
let verifica = false;

async function cere(motiv: string) {
  verifica = true;
  try {
    return await deblocheaza(motiv);
  } finally {
    // Telefonul ne face din nou activi puțin după ce se închide fereastra lui.
    setTimeout(() => (verifica = false), 700);
  }
}

/** Pornirea blocării din Setări: întâi o verificare reușită. */
export const verificaPentruPornire = () => cere("Pornește blocarea lui Fulger");

/** Iconița de pe buton: Face ID (sau amprenta), cu o linie care scanează cât verifică telefonul. */
function IconitaLacat({ tip, scan, still }: { tip: TipLacat; scan: boolean; still: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!scan || still) return;
    v.setValue(0);
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [scan, still, v]);
  return (
    <View style={{ width: 22, height: 22, overflow: "hidden" }}>
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
        <Path d={RAMA} stroke={C.bg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        <Path d={tip === "faceid" ? FATA : DEGET} stroke={C.bg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      {scan && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 4,
            right: 4,
            top: 10,
            height: 1.6,
            borderRadius: 1,
            backgroundColor: C.bg,
            opacity: still ? 0.8 : v.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: still ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) }],
          }}
        />
      )}
    </View>
  );
}

/** „vazut”: fereastra chiar e pe ecran (Face ID pornește abia atunci, nu sub altă fereastră). */
function EcranLacat({ onGata, vazut }: { onGata: () => void; vazut: boolean }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const [tip, setTip] = useState<TipLacat>("faceid");
  const [stare, setStare] = useState<"astept" | "verific" | "gresit" | "deschis">("astept");
  const respira = useRef(new Animated.Value(0)).current;
  const scutura = useRef(new Animated.Value(0)).current;
  const deschide = useRef(new Animated.Value(0)).current;
  // Ca „fg-in” de pe site: titlul, textul și butonul apar pe rând (300 ms, de jos, 0/80/160 ms).
  const intra = useRef([0, 1, 2].map(() => new Animated.Value(still ? 1 : 0))).current;
  const pornit = useRef(false);

  useEffect(() => {
    if (still) return;
    const l = Animated.loop(Animated.timing(respira, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    l.start();
    Animated.stagger(
      80,
      intra.map((v) => Animated.timing(v, { toValue: 1, duration: 300, easing: Easing.bezier(0.2, 0.85, 0.2, 1), useNativeDriver: true })),
    ).start();
    return () => l.stop();
  }, [still, respira, intra]);

  const incearca = useCallback(async () => {
    setStare("verific");
    const r = await cere("Deschide Fulger");
    if (r === "ok") {
      setStare("deschis");
      void vibreaza("succes");
      if (still) return onGata();
      Animated.timing(deschide, { toValue: 1, duration: 400, easing: Easing.bezier(0.3, 0.7, 0.2, 1), useNativeDriver: true }).start(() => onGata());
      return;
    }
    // A apăsat Anulează: doar așteptăm, fără „greșit”.
    if (r === "anulat") return setStare("astept");
    // În fundal (pornită de un apel) telefonul nu arată Face ID: mai încercăm când vii în aplicație.
    if (AppState.currentState === "background") {
      pornit.current = false;
      return setStare("astept");
    }
    setStare("gresit");
    void vibreaza("eroare");
    if (still) return;
    scutura.setValue(0);
    Animated.sequence([-9, 9, -9, 9, 0].map((x) => Animated.timing(scutura, { toValue: x, duration: 90, useNativeDriver: true }))).start();
  }, [onGata, deschide, scutura, still]);

  useEffect(() => {
    void disponibil().then((t) => setTip(t === "nimic" ? "cod" : t));
  }, []);
  useEffect(() => {
    if (!vazut || pornit.current) return;
    // Aplicația pornită în fundal de un apel: Face ID abia când vii în ea (mai jos).
    if (AppState.currentState === "background") return;
    const t = setTimeout(() => {
      pornit.current = true;
      void incearca();
    }, 350);
    return () => clearTimeout(t);
  }, [vazut, incearca]);
  // Revii din fundal și e tot blocat (de ex. după un apel venit cu aplicația închisă): cere fața din nou.
  // Doar din fundal: fereastra Face ID face aplicația doar „inactivă”, deci Anulează nu pornește o buclă.
  const stareRef = useRef(stare);
  stareRef.current = stare;
  useEffect(() => {
    let inainte = AppState.currentState;
    let t: ReturnType<typeof setTimeout> | null = null;
    const sub = AppState.addEventListener("change", (s) => {
      const dinFundal = inainte === "background";
      inainte = s;
      if (s !== "active" || !dinFundal || !vazut) return;
      if (stareRef.current !== "astept" && stareRef.current !== "gresit") return;
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        pornit.current = true;
        void incearca();
      }, 350);
    });
    return () => {
      sub.remove();
      if (t) clearTimeout(t);
    };
  }, [vazut, incearca]);

  const nume = numeLacat(tip);
  const scale = respira.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.045, 1] });
  const halo = respira.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.12, 0.3, 0.12] });
  const haloScale = respira.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.92, 1.04, 0.92] });
  const fade = deschide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const mare = deschide.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const semn = deschide.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });
  const roteste = deschide.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-8deg"] });
  const pop = (i: number) => ({ opacity: intra[i], transform: [{ translateY: intra[i].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] });

  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel={tr("Fulger e blocat")}
      style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, alignItems: "center", justifyContent: "space-between", paddingHorizontal: 32, paddingTop: Math.max(56, insets.top), paddingBottom: Math.max(40, insets.bottom), opacity: fade, transform: [{ scale: mare }] }]}
    >
      <View />
      <View style={{ alignItems: "center", gap: 18 }}>
        <Animated.View style={{ transform: [{ translateX: scutura }] }}>
          {/* Haloul: pătratul accentului, încețoșat (blur 40, ca pe site), care pulsează. */}
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", top: -138, left: -138, width: 372, height: 372, opacity: still ? 0.2 : halo, transform: [{ scale: still ? 1 : haloScale }] }}
          >
            <Canvas style={{ width: 372, height: 372 }}>
              <RoundedRect x={120} y={120} width={132} height={132} r={40} color={acc}>
                <BlurMask blur={40} style="normal" />
              </RoundedRect>
            </Canvas>
          </Animated.View>
          <Animated.View
            style={{
              width: 96,
              height: 96,
              borderRadius: 28,
              backgroundColor: acc,
              alignItems: "center",
              justifyContent: "center",
              transform: stare === "deschis" ? [{ scale: semn }, { rotate: roteste }] : [{ scale: still ? 1 : scale }],
            }}
          >
            <Bolt size={48} color={C.onLime} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[{ marginTop: 4 }, pop(0)]}>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 24, letterSpacing: -0.6, textAlign: "center" }}>
            Fulger e blocat
          </T>
        </Animated.View>
        <Animated.View style={pop(1)}>
          <T accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 24, color: C.muted, textAlign: "center" }}>
            {stare === "gresit" ? "Nu te-am recunoscut. Mai încearcă." : "Conversațiile se deschid doar pentru tine."}
          </T>
        </Animated.View>
      </View>
      <Animated.View style={[{ width: "100%", maxWidth: 360 }, pop(2)]}>
        <Pressable
          accessibilityRole="button"
          disabled={stare === "verific" || stare === "deschis"}
          onPress={() => void incearca()}
          style={({ pressed }) => ({
            minHeight: 54,
            borderRadius: 27,
            backgroundColor: C.text,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: stare === "verific" ? 0.8 : 1,
            transform: [{ scale: pressed && !still ? 0.97 : 1 }],
          })}
        >
          <IconitaLacat tip={tip} scan={stare === "verific"} still={still} />
          <T weight="semibold" style={{ fontSize: 16.5, color: C.bg }}>
            {tip === "cod" ? "Deschide cu codul telefonului" : `Deschide cu ${nume}`}
          </T>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/** Acoperirea din lista de aplicații: fundalul închis, cu fulgerul în culoarea temei. */
function Acoperire() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }]}>
      <Bolt size={96} />
    </View>
  );
}

/**
 * Siguranța întregii aplicații: blocarea cu Face ID și ascunderea conversației când schimbi aplicația.
 * Stă peste toate ecranele (și peste meniul sau apelul deschise), doar cât e intrat cineva în cont.
 */
export function Siguranta({ activ }: { activ: boolean }) {
  const { ascunde } = useSiguranta();
  const [blocat, setBlocat] = useState(() => activ && lacatPornit());
  const [acoperit, setAcoperit] = useState(false);
  const plecat = useRef(0);
  // Pentru revenirea în aplicație: lacătul cerut și dacă iOS chiar l-a arătat (vezi `sus` mai jos).
  const blocatRef = useRef(blocat);
  blocatRef.current = blocat;
  const susRef = useRef(false);

  useEffect(() => {
    if (!activ) setBlocat(false);
  }, [activ]);

  useEffect(() => {
    // A fost în fundal de la ultima revenire (și la pornire: aplicația pornită în fundal de un apel nu trimite „background”).
    let fuseInFundal = AppState.currentState === "background";
    const sub = AppState.addEventListener("change", (s) => {
      const dinFundal = s === "active" && fuseInFundal;
      if (s === "active") fuseInFundal = false;
      if (s === "background") {
        fuseInFundal = true;
        plecat.current = Date.now();
      }
      if (s === "active") {
        setAcoperit(false);
        const dupaApel = iaBlocareaDupaApel();
        const blocheaza = activ && lacatPornit() && (dupaApel || (plecat.current && Date.now() - plecat.current > BLOCHEAZA_DUPA_MS));
        if (blocheaza) setBlocat(true);
        plecat.current = 0;
        // Cerut cât aplicația era în fundal (pornită de un apel, fără ecran): iOS nu l-a arătat. Acum se vede: îl cerem din nou.
        // Doar la venirea din fundal: fereastra Face ID face aplicația doar „inactivă”, deci Anulează nu pornește o buclă.
        if (dinFundal && activ && (blocheaza || blocatRef.current) && !susRef.current) {
          setIncercari(0);
          setCheie((k) => k + 1);
        }
        return;
      }
      if (ascunde && activ && !verifica) setAcoperit(true);
    });
    return () => sub.remove();
  }, [activ, ascunde]);

  const gata = useCallback(() => setBlocat(false), []);
  const vrea = activ && (blocat || acoperit);
  // iOS ține sus o singură fereastră o dată și nu spune când refuză una. „sus” = iOS a confirmat că a deschis-o.
  const [sus, setSus] = useState(false);
  susRef.current = sus;
  // Cerută și încă neconfirmată: n-o închidem în mijlocul deschiderii (iOS ar lăsa-o sus, goală și invizibilă, peste tot).
  const [tine, setTine] = useState(false);
  /** Fereastra lacătului (o cheie nouă = o fereastră nouă) și de câte ori am cerut-o din nou de data asta. */
  const [cheie, setCheie] = useState(0);
  const [incercari, setIncercari] = useState(0);
  useEffect(() => {
    if (vrea && !sus) setTine(true);
  }, [vrea, sus]);
  // Dacă iOS n-a deschis-o deloc (era alta sus), nu mai avem ce aștepta.
  useEffect(() => {
    if (!tine || sus) return;
    const t = setTimeout(() => setTine(false), 1000);
    return () => clearTimeout(t);
  }, [tine, sus]);
  const arata = vrea || (tine && !sus);
  useEffect(() => {
    if (!arata) setSus(false);
  }, [arata]);
  // Lacătul trebuie să apară: dacă iOS l-a refuzat (meniul sau o poză erau încă sus), îl mai cerem, cu o fereastră nouă.
  // După 5 încercări, Face ID pornește oricum (ca înainte), ca să poți ieși din blocare chiar dacă fereastra nu se vede.
  useEffect(() => {
    if (!blocat) setIncercari(0);
  }, [blocat]);
  useEffect(() => {
    if (Platform.OS !== "ios" || !activ || !blocat || sus || incercari >= 5) return;
    const t = setTimeout(() => {
      setIncercari((k) => k + 1);
      setCheie((k) => k + 1);
    }, 1200);
    return () => clearTimeout(t);
  }, [activ, blocat, sus, incercari]);
  useEffect(() => {
    setBlocatAcum(activ && blocat);
  }, [activ, blocat]);
  const confirmat = () => {
    setSus(true);
    setTine(false);
  };
  return (
    <>
      {/* Până apare fereastra de deasupra, conversația nu se vede nici o clipă. */}
      {activ && blocat ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} /> : null}
      <Modal key={cheie} visible={arata} transparent animationType="none" statusBarTranslucent supportedOrientations={["portrait"]} onRequestClose={() => {}} onShow={confirmat}>
      {blocat ? <EcranLacat onGata={gata} vazut={sus || Platform.OS !== "ios" || incercari >= 5} /> : null}
      {/* cât se mai deschide după ce nu mai e nevoie de ea, rămâne acoperirea, nu o fereastră goală */}
      {acoperit || (!vrea && arata) ? <Acoperire /> : null}
      </Modal>
    </>
  );
}
