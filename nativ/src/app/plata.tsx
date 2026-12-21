// Alegerea abonamentului, ca pe site (A.O.), dar plata e prin App Store.
// Apare după intrare, când contul nu are abonament, și din Setări („Alege abonamentul”).
// Prețurile vin din App Store. Nimic despre alte locuri de plată (regula Apple).
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { FoaieLegala, type Pagina } from "@/ui/Legal";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { cere, logout, tineSesiune } from "@/lib/api";
import { stop } from "@/lib/brain";
import { opresteCitirea } from "@/lib/media";
import { PRET_IMPLICIT, cumpara, preturi, restaureaza, type Pachet } from "@/lib/plata";
import { set } from "@/lib/store";
import { C } from "@/lib/theme";
import { T } from "@/ui/kit";
import { vibreaza } from "@/lib/vibratii";

const LIME = "#C6FF4A";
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

function Card({ id, on, pret, onPress }: { id: Pachet; on: boolean; pret: string; onPress: () => void }) {
  const pro = id === "pro";
  const chenar = pro ? (on ? LIME : "rgba(198,255,74,0.4)") : on ? C.text : C.edge;
  return (
    <View style={{ marginTop: pro ? 12 : 0 }}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={onPress}
        style={{
          borderWidth: 2,
          borderColor: chenar,
          backgroundColor: pro ? (on ? "#1A2208" : "#151A0A") : on ? "#171716" : "#141413",
          borderRadius: 28,
          padding: 20,
          gap: 12,
          ...(pro && on ? { shadowColor: LIME, shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } } : null),
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? (pro ? LIME : C.text) : "#4A4A46", alignItems: "center", justifyContent: "center" }}>
            {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: pro ? LIME : C.text }} /> : null}
          </View>
          <T weight="bold" style={{ fontSize: 17 }}>
            Fulger
          </T>
          {pro ? (
            <View style={{ borderWidth: 1, borderColor: LIME, borderRadius: 6, paddingHorizontal: 6 }}>
              <T weight="bold" style={{ fontSize: 11, lineHeight: 18, color: LIME, letterSpacing: 0.5 }}>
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
          <T weight="semibold" style={{ fontSize: 13, color: LIME }}>
            Tot ce are Fulger, plus:
          </T>
        ) : null}
        <View style={{ gap: 6 }}>
          {PLANURI[id].map((w) => (
            <View key={w} style={{ flexDirection: "row", gap: 8 }}>
              <Bifa c={pro ? LIME : "#8C8C85"} />
              <T weight="medium" style={{ flex: 1, fontSize: 14, lineHeight: 19, color: pro ? C.text : C.soft }}>
                {w}
              </T>
            </View>
          ))}
        </View>
      </Pressable>
      {pro ? (
        <View pointerEvents="none" style={{ position: "absolute", top: -11, left: 20, backgroundColor: LIME, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 2 }}>
          <T weight="bold" style={{ fontSize: 12, color: "#0E0E0D" }}>
            Cel mai puternic
          </T>
        </View>
      ) : null}
    </View>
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
  const nav = useNavigation();
  // „din=setari”: se deschide din Setări (cu „Înapoi”); altfel e ecranul de după intrare (cu „Ieși din cont”).
  const { din } = useLocalSearchParams<{ din?: string }>();
  const dinSetari = din === "setari" || din === "chat";
  const [plan, setPlan] = useState<Pachet>("pro");
  const [pret, setPret] = useState(PRET_IMPLICIT);
  const [busy, setBusy] = useState<null | "plata" | "restaurare" | "demo">(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    void preturi().then(setPret);
  }, []);

  const intra = () => (dinSetari ? router.back() : nav.reset({ index: 0, routes: [{ name: "chat" as never }] }));

  async function plateste() {
    if (busy) return;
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
        setBusy(null);
        return nav.reset({ index: 0, routes: [{ name: "chat" as never }] });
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
    await logout();
    set({ authed: false });
    nav.reset({ index: 0, routes: [{ name: "login" as never }] });
  }

  const [legal, setLegal] = useState<Pagina | null>(null);
  const deschide = (url: string) => void WebBrowser.openBrowserAsync(url, { controlsColor: LIME, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {});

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
          <Card id="pro" on={plan === "pro"} pret={pret.pro} onPress={() => setPlan("pro")} />
          <Card id="fulger" on={plan === "fulger"} pret={pret.fulger} onPress={() => setPlan("fulger")} />
        </View>

        {msg ? (
          <T accessibilityRole="alert" style={{ textAlign: "center", fontSize: 14, color: "#FF9C8F" }}>
            {msg}
          </T>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void plateste()}
          disabled={!!busy}
          style={({ pressed }) => ({ minHeight: 56, borderRadius: 999, backgroundColor: LIME, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: busy && busy !== "plata" ? 0.5 : pressed ? 0.85 : 1 })}
        >
          {busy === "plata" ? <ActivityIndicator color="#0E0E0D" /> : null}
          <T weight="bold" style={{ fontSize: 17, color: "#0E0E0D" }}>
            {busy === "plata" ? "Se deschide plata…" : plan === "pro" ? `Ia Fulger Pro · ${pret.pro} / lună` : `Ia Fulger · ${pret.fulger} / lună`}
          </T>
        </Pressable>
        <T style={{ marginTop: -6, marginHorizontal: 4, textAlign: "center", fontSize: 12, lineHeight: 17, color: C.dim }}>
          Plătești prin contul tău Apple. Abonamentul se reînnoiește singur în fiecare lună, dacă nu îl oprești cu cel puțin 24 de ore înainte de final. Îl oprești oricând din Setările iPhone-ului.
        </T>

        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center" }}>
          <Link onPress={() => void reface()} disabled={!!busy}>
            {busy === "restaurare" ? "Caut abonamentul…" : "Restaurează cumpărăturile"}
          </Link>
          <T style={{ color: "#4A4A46" }}>·</T>
          <Link onPress={() => deschide(TERMENI)}>Termeni</Link>
          <T style={{ color: "#4A4A46" }}>·</T>
          <Link onPress={() => setLegal("confidentialitate")}>Confidențialitate</Link>
        </View>

        {!dinSetari ? (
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
                  <Path d={BOLT} fill={LIME} />
                </Svg>
              )}
              <T weight="semibold" style={{ fontSize: 15 }}>
                Încearcă gratis
              </T>
            </Pressable>
            <T style={{ marginTop: -10, textAlign: "center", fontSize: 13, color: C.dim }}>3 mesaje și două apeluri, fără plată. Vezi tot ce face.</T>
          </>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => (dinSetari ? router.back() : void iesi())}
          disabled={!!busy}
          style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <T style={{ fontSize: 14, color: C.dim }}>{dinSetari ? "Înapoi" : "Ieși din cont"}</T>
        </Pressable>
      </ScrollView>
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </View>
  );
}
