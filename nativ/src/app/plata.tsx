// Alegerea abonamentului, ca pe site (A.O.). Pe iPhone plata e prin App Store; pe Android cu cardul, în browser.
// Apare după intrare, când contul nu are abonament, și din Setări („Alege abonamentul”).
// Pe iPhone prețurile vin din App Store și nu apare nimic despre alte locuri de plată (regula Apple).
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { FoaieLegala, type Pagina } from "@/ui/Legal";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, AppState, Easing, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { trimiteInainteDeIesire } from "@/lib/acord";
import { cere, logout, tineSesiune } from "@/lib/api";
import { stop } from "@/lib/brain";
import { improspateaza } from "@/lib/consum";
import { opresteCitirea } from "@/lib/media";
import { doarEcranul } from "@/lib/navigare";
import { deschidePlata, plataAjunsa } from "@/lib/plata-site";
import { incarcaProba, useProba } from "@/lib/proba";
import { PRET_IMPLICIT, arePlataApple, cumpara, preturi, restaureaza, type Pachet } from "@/lib/plata";
import { set } from "@/lib/store";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { ICONS, Icon } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { Scanteie } from "@/ui/Scanteie";
import { vibreaza } from "@/lib/vibratii";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
/** Termenii standard Apple pentru aplicații (EULA). */
const TERMENI = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

const PLANURI: Record<Pachet, string[]> = {
  pro: ["Te înțelege mai adânc, din mai puține cuvinte", "Sfaturi mai bune când contează: decizii, bani, muncă, oameni", "Se gândește înainte să răspundă, greșește mai rar", "30 de minute de apel pe lună"],
  fulger: ["Vorbește ca tine și ține minte", "Îți scrie primul", "Bun pentru zi cu zi", "10 minute de apel pe lună"],
};

function Bifa({ c }: { c: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 1 }}>
      <Path d="M5 12.5 10 17 19 7" />
    </Svg>
  );
}

/** Intrarea cardurilor de pe site („fg-up”): apar și urcă 12 px în 0,5 s. Fără, dacă telefonul cere mai puțină mișcare. */
function useUrca() {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(1);
      return;
    }
    const a = Animated.timing(v, { toValue: 1, duration: 500, easing: Easing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [still, v]);
  return useMemo(() => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }), [v]);
}

// Cardul Pro e în culoarea temei alese (accentul), ca tot restul aplicației.
function Card({ id, on, pret, acc, onPress }: { id: Pachet; on: boolean; pret: string; acc: string; onPress: () => void }) {
  const pro = id === "pro";
  const chenar = pro ? (on ? acc : alfa(acc, 0.4)) : on ? C.text : C.edge;
  const urca = useUrca();
  return (
    <Animated.View style={[{ marginTop: pro ? 12 : 0 }, urca]}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={onPress}
        style={{
          borderWidth: 2,
          borderColor: chenar,
          backgroundColor: pro ? amesteca(acc, on ? 0.08 : 0.045) : on ? "#171716" : "#141413",
          borderRadius: 28,
          padding: 20,
          gap: 12,
          ...(pro && on ? { shadowColor: acc, shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } } : null),
        }}
      >
        {pro ? <Scanteie on={on} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? (pro ? acc : C.text) : "#4A4A46", alignItems: "center", justifyContent: "center" }}>
            {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: pro ? acc : C.text }} /> : null}
          </View>
          <T weight="bold" style={{ fontSize: 17 }}>
            Fulger
          </T>
          {pro ? (
            <View style={{ borderWidth: 1, borderColor: acc, borderRadius: 6, paddingHorizontal: 6 }}>
              <T weight="bold" style={{ fontSize: 11, lineHeight: 18, color: acc, letterSpacing: 0.5 }}>
                PRO
              </T>
            </View>
          ) : null}
        </View>
        <T weight="bold" style={{ fontSize: 38, lineHeight: 42, letterSpacing: -0.6 }}>
          {pret}
          <T weight="semibold" style={{ fontSize: 16, color: C.muted }}>
            {" "}/ lună
          </T>
        </T>
        {pro ? (
          <T weight="semibold" style={{ fontSize: 13, color: acc }}>
            Tot ce are Fulger, plus:
          </T>
        ) : null}
        <View style={{ gap: 6 }}>
          {PLANURI[id].map((w) => (
            <View key={w} style={{ flexDirection: "row", gap: 8 }}>
              <Bifa c={pro ? acc : "#8C8C85"} />
              <T weight="medium" style={{ flex: 1, fontSize: 14, lineHeight: 19, color: pro ? C.text : C.soft }}>
                {w}
              </T>
            </View>
          ))}
        </View>
      </Pressable>
      {pro ? (
        <View pointerEvents="none" style={{ position: "absolute", top: -11, left: 20, backgroundColor: acc, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 2 }}>
          <T weight="bold" style={{ fontSize: 12, color: C.onLime }}>
            Cel mai puternic
          </T>
        </View>
      ) : null}
    </Animated.View>
  );
}

function Link({ children, onPress, disabled }: { children: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} disabled={disabled} hitSlop={4} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}>
      <T style={{ fontSize: 13, color: C.muted }}>{children}</T>
    </Pressable>
  );
}

export default function Plata() {
  const insets = useSafeAreaInsets();
  const acc = useAccent();
  const nav = useNavigation();
  // „din=setari”: se deschide din Setări (cu „Înapoi”); altfel e ecranul de după intrare (cu „Ieși din cont”).
  const { din } = useLocalSearchParams<{ din?: string }>();
  const dinSetari = din === "setari" || din === "chat";
  const [plan, setPlan] = useState<Pachet>("pro");
  const [pret, setPret] = useState(PRET_IMPLICIT);
  const [busy, setBusy] = useState<null | "plata" | "restaurare" | "demo">(null);
  const [msg, setMsg] = useState("");
  const proba = useProba();
  /** Android: acordul bifat și plata deschisă în browser, pe care o așteptăm. */
  const [acord, setAcord] = useState(false);
  const [astept, setAstept] = useState(false);

  useEffect(() => {
    void preturi().then(setPret);
  }, []);

  const intra = () => {
    void incarcaProba(); // proba s-a terminat odată cu plata
    improspateaza(true); // planul tocmai s-a schimbat: „Consumul tău” și alegerea apar din prima
    return dinSetari ? router.back() : doarEcranul(nav, "chat");
  };

  // Cât e deschisă plata în browser întrebăm serverul dacă a ajuns: la fiecare întoarcere în aplicație și din 4 în 4 secunde.
  const gata = useRef(false);
  async function verifica(mana = false) {
    if (gata.current) return;
    if (mana) setBusy("plata");
    const r = await plataAjunsa();
    if (mana) setBusy(null);
    if (gata.current) return;
    if (!r) return void (mana && setMsg("Plata n-a ajuns încă. Așteaptă câteva secunde și mai apasă o dată."));
    gata.current = true;
    void vibreaza("succes");
    set({ pro: r.pro });
    intra();
  }
  const verificaRef = useRef(verifica);
  verificaRef.current = verifica;
  useEffect(() => {
    if (!astept) return;
    const cat = () => AppState.currentState === "active" && void verificaRef.current();
    const iv = setInterval(cat, 4000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && cat());
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [astept]);

  async function plateste() {
    if (busy) return;
    if (!arePlataApple) {
      if (!acord) return setMsg("Bifează acordul, apoi deschidem plata.");
      setBusy("plata");
      setMsg("");
      const r = await deschidePlata(plan);
      setBusy(null);
      if (!r.ok) {
        void vibreaza("eroare");
        return setMsg(r.error);
      }
      setAstept(true);
      return void (r.platit && verifica());
    }
    setBusy("plata");
    setMsg("");
    const r = await cumpara(plan);
    setBusy(null);
    if (r.ok) {
      void vibreaza("succes");
      set({ pro: r.pro });
      return intra();
    }
    if (!("anulat" in r)) {
      setMsg(r.error);
      void vibreaza("eroare");
    }
  }

  async function reface() {
    if (busy) return;
    setBusy("restaurare");
    setMsg("");
    const r = await restaureaza();
    setBusy(null);
    if (r.ok) {
      void vibreaza("succes");
      set({ pro: r.pro });
      return intra();
    }
    if (!("anulat" in r)) setMsg(r.error);
  }

  async function demo() {
    if (busy) return;
    setBusy("demo");
    setMsg("");
    try {
      const res = await cere("/api/cont/demo", { method: "POST", headers: { "content-type": "application/json", "x-fulger-nativ": "1" }, body: JSON.stringify({ start: true }) });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; sesiune?: string; error?: string };
      if (res.ok && d.ok) {
        if (d.sesiune) await tineSesiune(d.sesiune);
        await incarcaProba();
        setBusy(null);
        return doarEcranul(nav, "chat");
      }
      setMsg(d.error || "Nu am putut porni demo-ul. Mai încearcă.");
    } catch {
      setMsg("Nu m-am putut conecta. Mai încearcă.");
    }
    setBusy(null);
  }

  async function iesi() {
    stop();
    opresteCitirea();
    await trimiteInainteDeIesire();
    await logout();
    set({ authed: false });
    doarEcranul(nav, "login");
  }

  const [legal, setLegal] = useState<Pagina | null>(null);
  const deschide = (url: string) => void WebBrowser.openBrowserAsync(url, { controlsColor: acc, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {});

  if (astept)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20, paddingHorizontal: 24 }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
          <Svg width={56} height={56} viewBox="0 0 24 24">
            <Path d={BOLT} fill={acc} />
          </Svg>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.3, textAlign: "center" }}>
            Termină plata în browser
          </T>
          <T style={{ fontSize: 15, lineHeight: 21, color: C.muted, textAlign: "center" }}>Când te întorci aici, contul se deschide singur.</T>
          <ActivityIndicator color={acc} style={{ marginTop: 8 }} />
          {msg ? (
            <T accessibilityRole="alert" style={{ fontSize: 14, lineHeight: 20, color: "#FF9C8F", textAlign: "center" }}>
              {msg}
            </T>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void verifica(true)} style={({ pressed }) => ({ minHeight: 56, borderRadius: 999, backgroundColor: acc, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : pressed ? 0.85 : 1 })}>
          <T weight="bold" style={{ fontSize: 17, color: C.onLime }}>
            Am plătit
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!!busy}
          onPress={() => {
            setAstept(false);
            setMsg("");
          }}
          style={{ minHeight: 50, alignItems: "center", justifyContent: "center", marginTop: 6 }}
        >
          <T weight="semibold" style={{ fontSize: 15, color: C.soft }}>
            Înapoi la abonamente
          </T>
        </Pressable>
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, gap: 18, flexGrow: 1, justifyContent: "center" }}>
        <View style={{ alignItems: "center", gap: 6 }}>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 26, letterSpacing: -0.3 }}>
            Alege-ți Fulgerul
          </T>
          <T style={{ fontSize: 15, lineHeight: 20, color: C.muted, textAlign: "center" }}>Contul tău se deschide imediat după plată.</T>
        </View>

        <View accessibilityRole="radiogroup" accessibilityLabel="Abonamentul" style={{ gap: 14 }}>
          <Card id="pro" on={plan === "pro"} pret={pret.pro} acc={acc} onPress={() => setPlan("pro")} />
          <Card id="fulger" on={plan === "fulger"} pret={pret.fulger} acc={acc} onPress={() => setPlan("fulger")} />
        </View>

        {arePlataApple ? null : (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: acord }} onPress={() => (setAcord(!acord), setMsg(""))} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
            <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: acord ? acc : "#76766F", backgroundColor: acord ? acc : "transparent", alignItems: "center", justifyContent: "center" }}>{acord ? <Bifa c={C.onLime} /> : null}</View>
            <T style={{ flex: 1, fontSize: 13, lineHeight: 18, color: C.soft }}>Sunt de acord cu Termenii și cer ca abonamentul să pornească imediat.</T>
          </Pressable>
        )}

        {msg ? (
          <T accessibilityRole="alert" style={{ textAlign: "center", fontSize: 14, color: "#FF9C8F" }}>
            {msg}
          </T>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void plateste()}
          disabled={!!busy}
          style={({ pressed }) => ({ minHeight: 56, borderRadius: 999, backgroundColor: acc, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: busy && busy !== "plata" ? 0.5 : pressed ? 0.85 : 1 })}
        >
          {busy === "plata" ? <ActivityIndicator color={C.onLime} /> : null}
          <T weight="bold" style={{ fontSize: 17, color: C.onLime }}>
            {busy === "plata" ? "Se deschide plata…" : plan === "pro" ? `Ia Fulger Pro · ${pret.pro} / lună` : `Ia Fulger · ${pret.fulger} / lună`}
          </T>
        </Pressable>
        <T style={{ marginTop: -6, marginHorizontal: 4, textAlign: "center", fontSize: 12, lineHeight: 17, color: C.dim }}>
          {arePlataApple
            ? "Plătești prin contul tău Apple. Abonamentul se reînnoiește singur în fiecare lună, dacă nu îl oprești cu cel puțin 24 de ore înainte de final. Îl oprești oricând din Setările iPhone-ului."
            : "Plătești cu cardul, în browser. Abonamentul se reînnoiește singur în fiecare lună, până îl oprești."}
        </T>

        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}>
          {arePlataApple ? (
            <>
              <Link onPress={() => void reface()} disabled={!!busy}>
                {busy === "restaurare" ? "Caut abonamentul…" : "Restaurează cumpărăturile"}
              </Link>
              <T style={{ color: "#4A4A46" }}>·</T>
            </>
          ) : null}
          <Link onPress={() => (arePlataApple ? deschide(TERMENI) : setLegal("termeni"))}>Termeni</Link>
          <T style={{ color: "#4A4A46" }}>·</T>
          <Link onPress={() => setLegal("confidentialitate")}>Confidențialitate</Link>
        </View>

        {/* din chat, doar cine n-a pornit încă proba (ex. cont făcut înainte să existe pe Android) */}
        {!dinSetari || (din === "chat" && !arePlataApple && proba === null) ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: C.edge }} />
              <T style={{ fontSize: 12, color: "#76766F" }}>sau</T>
              <View style={{ flex: 1, height: 1, backgroundColor: C.edge }} />
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => void demo()}
              disabled={!!busy}
              style={({ pressed }) => ({ minHeight: 50, borderRadius: 999, borderWidth: 1.5, borderColor: "#3A3A37", alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: busy && busy !== "demo" ? 0.5 : pressed ? 0.7 : 1 })}
            >
              {busy === "demo" ? (
                <ActivityIndicator color={C.text} />
              ) : (
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path d={BOLT} fill={acc} />
                </Svg>
              )}
              <T weight="semibold" style={{ fontSize: 15 }}>
                Încearcă gratis
              </T>
            </Pressable>
            <T style={{ marginTop: -10, textAlign: "center", fontSize: 13, color: C.dim }}>3 mesaje și două apeluri, fără plată. Vezi tot ce face.</T>
          </>
        ) : null}

        {/* Înapoi / Ieși din cont: o pastilă cu chenar, la vedere, dar mai discretă decât butoanele de deasupra. */}
        <Pressable
          accessibilityRole="button"
          onPress={() => (dinSetari ? router.back() : void iesi())}
          disabled={!!busy}
          hitSlop={4}
          style={({ pressed }) => ({
            alignSelf: "center",
            minWidth: 160,
            minHeight: 48,
            paddingLeft: dinSetari ? 16 : 22,
            paddingRight: 22,
            borderRadius: 999,
            borderWidth: 1.5,
            borderColor: "#3A3A37",
            backgroundColor: pressed ? "#1C1C1B" : "transparent",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            opacity: busy ? 0.5 : 1,
          })}
        >
          {dinSetari ? <Icon d={ICONS.back} size={18} color={C.soft} width={2.4} /> : null}
          <T weight="semibold" style={{ fontSize: 15, color: C.soft }}>
            {dinSetari ? "Înapoi" : "Ieși din cont"}
          </T>
        </Pressable>
      </ScrollView>
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </View>
  );
}
