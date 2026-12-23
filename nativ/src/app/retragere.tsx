// Setări › „Retrageți-vă din contract aici”: retragerea în primele 14 zile de la prima plată (abonamentele luate de pe site).
// Cuvintele de pe rând și de pe butonul de confirmare sunt cele din lege (OUG 34/2014, articolul 11^1): nu se schimbă.
import { router, Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, BackHandler, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { stop } from "@/lib/brain";
import { planul } from "@/lib/cont";
import { tr, useLimbaUi } from "@/lib/limba";
import { opresteCitirea } from "@/lib/media";
import { generatiePlan, stiut, tinePlan } from "@/lib/profil";
import { baniText, citesteRetragerea, dataText, numeAbonament, oraText, trimiteRetragerea, zileText, type Bani, type Facut, type Nu } from "@/lib/retragere";
import { set, useStore } from "@/lib/store";
import { amesteca, C, F, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon, ICONS } from "@/ui/Bolt";
import { T } from "@/ui/kit";

const BIFA = "M20 6 9 17l-5-5";
const EROARE = "#FF9C8F";

const Card = ({ children }: { children: ReactNode }) => (
  <View style={{ borderRadius: 20, borderWidth: 1, borderColor: "#1F1F1E", backgroundColor: "#141413", padding: 16, gap: 14 }}>{children}</View>
);
const Linie = () => <View style={{ height: 1, backgroundColor: "#262624" }} />;

/** Un rând „ce / cât”. `brut`: textul e deja în limba omului. */
function Rand({ k, v, brut }: { k: string; v: string; brut?: boolean }) {
  return (
    <View accessible style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
      <T brut={brut} style={{ flexShrink: 1, fontSize: 14, color: C.muted }}>
        {k}
      </T>
      <T brut weight="medium" style={{ flexShrink: 1, fontSize: 14.5, textAlign: "right", fontVariant: ["tabular-nums"] }}>
        {v}
      </T>
    </View>
  );
}

function Inapoi({ suma }: { suma: string }) {
  const acc = useAccent();
  return (
    <View accessible style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
      <T weight="semibold" style={{ flexShrink: 1, fontSize: 15 }}>
        Primești înapoi
      </T>
      <T brut weight="bold" style={{ fontSize: 24, letterSpacing: -0.5, color: acc, textAlign: "right", fontVariant: ["tabular-nums"] }}>
        {suma}
      </T>
    </View>
  );
}

function Buton({ children, onPress, fel, disabled, busy, brut }: { children: string; onPress: () => void; fel: "alb" | "contur" | "accent"; disabled?: boolean; busy?: boolean; brut?: boolean }) {
  const acc = useAccent();
  const text = fel === "contur" ? C.text : fel === "alb" ? C.bg : C.onLime;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54,
        borderRadius: 27,
        flexDirection: "row",
        gap: 10,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
        backgroundColor: fel === "alb" ? C.text : fel === "accent" ? acc : "transparent",
        borderWidth: fel === "contur" ? 1 : 0,
        borderColor: "#3A3A37",
        opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
      })}
    >
      {busy ? <ActivityIndicator size="small" color={text} /> : null}
      <T brut={brut} weight="semibold" style={{ fontSize: 16.5, color: text }}>
        {children}
      </T>
    </Pressable>
  );
}

/** Cititorul de ecran al iPhone-ului nu spune singur o eroare apărută; pe Android o spune zona „live” a textului. */
const spune = (text: string) => {
  if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(tr(text), { queue: true });
};

/** Ce ținea minte telefonul despre abonament, după retragere: Setările arată din prima clipă că nu mai e, și fără internet. */
function planRetras(oprit: boolean) {
  const p = stiut.plan;
  if (!p) return;
  const gata = oprit && !p.apple;
  tinePlan({ ...p, retragere: 0, ...(gata ? { paidUntil: 0, pro: p.pro && (p.admin || p.giftUntil > Date.now()) } : {}) }, generatiePlan());
}

export default function Retragere() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const en = useLimbaUi() === "en";
  const [bani, setBani] = useState<Bani | null>(null);
  const [nu, setNu] = useState<Nu | null>(null);
  const [facut, setFacut] = useState<Facut | null>(null);
  const [nume, setNume] = useState("");
  const [email, setEmail] = useState(useStore((a) => a.email) ?? "");
  const [err, setErr] = useState<{ text: string; camp?: "nume" | "email" } | null>(null);
  const [busy, setBusy] = useState(false);
  const busyAcum = useRef(false);
  const campEmail = useRef<ComponentRef<typeof TextInput>>(null);

  const ia = useCallback(async () => {
    setErr(null);
    const r = await citesteRetragerea();
    if (r.fel === "ok") {
      setBani(r.d);
      setEmail((e) => e || r.d.email);
    } else if (r.fel === "nu") setNu(r.nu);
    else {
      setErr({ text: r.text });
      spune(r.text);
    }
  }, []);
  useEffect(() => void ia(), [ia]);

  const inchide = useCallback(() => {
    // Cât se trimite nu se pleacă de aici: omul trebuie să vadă dacă a ajuns.
    if (busyAcum.current) return;
    // Mereu înapoi în Setări, și fără acces: de acolo își alege abonamentul sau își șterge contul.
    router.back();
  }, []);

  // Butonul „înapoi” al telefoanelor Android.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      inchide();
      return true;
    });
    return () => sub.remove();
  }, [inchide]);

  async function confirma() {
    if (busyAcum.current) return;
    const eroare = (text: string, camp?: "nume" | "email") => {
      void vibreaza("eroare");
      setErr({ text, camp });
      spune(text);
    };
    if (nume.trim().length < 2) return eroare("Scrie-ți numele, doar cu litere.", "nume");
    busyAcum.current = true;
    setBusy(true);
    setErr(null);
    const r = await trimiteRetragerea(nume.trim(), email.trim());
    busyAcum.current = false;
    setBusy(false);
    if (r.fel === "nu") return setNu(r.nu);
    if (r.fel === "eroare") return eroare(r.text, r.camp);
    void vibreaza("succes");
    stop();
    opresteCitirea();
    planRetras(r.d.oprit);
    setFacut(r.d);
    AccessibilityInfo.announceForAccessibility(en ? "You've withdrawn from the contract" : "Te-ai retras din contract");
    const p = await planul();
    if (p) set({ pro: p.pro });
  }

  const campStil = (c: "nume" | "email") => ({
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: err?.camp === c ? EROARE : "#3A3A37",
    backgroundColor: C.bg,
    color: C.text,
    paddingHorizontal: 14,
    fontSize: 16,
    fontFamily: F.regular,
  });

  if (facut) {
    const plan = numeAbonament(facut.abonament);
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack.Screen options={{ gestureEnabled: false }} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 24, width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 16, paddingTop: Math.max(88, insets.top + 56), paddingBottom: Math.max(28, insets.bottom) }}>
          <View style={{ alignItems: "center", gap: 18, paddingHorizontal: 12 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(acc, 0.17) }}>
              <Icon d={BIFA} size={34} width={2.4} color={acc} />
            </View>
            <T weight="bold" accessibilityRole="header" style={{ fontSize: 27, lineHeight: 31, letterSpacing: -0.5, textAlign: "center" }}>
              Te-ai retras din contract
            </T>
            <T brut style={{ fontSize: 15.5, lineHeight: 22, color: C.soft, textAlign: "center" }}>
              {facut.trimis
                ? en
                  ? `We've sent the confirmation to ${facut.email}. Keep it.`
                  : `Ți-am trimis confirmarea pe ${facut.email}. Păstreaz-o.`
                : en
                  ? `We've got your withdrawal. The confirmation will reach ${facut.email} a little later.`
                  : `Am primit retragerea. Confirmarea ajunge puțin mai târziu pe ${facut.email}.`}
            </T>
          </View>
          <Card>
            <Rand k="Trimisă pe" v={`${dataText(facut.cand, en)}, ${oraText(facut.cand)}`} />
            <Rand k="Abonament" v={facut.oprit ? (en ? `${plan}, stopped` : `${plan}, oprit`) : en ? `${plan}, stopping` : `${plan}, se oprește`} />
            {facut.inapoi > 0 ? (
              <>
                <Linie />
                <Inapoi suma={baniText(facut.inapoi, facut.moneda, en)} />
                <T brut style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>
                  {en ? `To the same card, by ${dataText(facut.termen, true, false)} at the latest.` : `Pe același card, cel târziu pe ${dataText(facut.termen, false, false)}.`}
                </T>
              </>
            ) : null}
          </Card>
          <View style={{ marginTop: "auto" }}>
            <Buton fel="accent" onPress={inchide}>
              Gata
            </Buton>
          </View>
        </ScrollView>
      </View>
    );
  }

  const plan = bani ? numeAbonament(bani.abonament) : "";
  return (
    // Pe Android tastatura stă peste ecran: îi facem loc aici. Pe iPhone o face lista singură.
    <KeyboardAvoidingView behavior={Platform.OS === "android" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingTop: Math.max(14, insets.top), paddingBottom: 8, paddingHorizontal: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en ? "Back" : "Înapoi"}
          disabled={busy}
          onPress={inchide}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", opacity: busy ? 0.4 : 1, backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
        >
          <Icon d={ICONS.back} size={22} width={2} color={C.soft} />
        </Pressable>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 20, letterSpacing: -0.5 }}>
          Retragere din contract
        </T>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, gap: 18, width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: Math.max(28, insets.bottom) }}
      >
        {nu ? (
          <>
            <Card>
              {nu.motiv === "apple" ? (
                <T style={{ fontSize: 15, lineHeight: 22 }}>
                  {en ? "Your subscription is from the App Store. Refunds are handled by Apple, at" : "Abonamentul tău e luat din App Store. Banii înapoi îi dă Apple, la"}{" "}
                  <T brut accessibilityRole="link" onPress={() => void Linking.openURL("https://reportaproblem.apple.com").catch(() => {})} style={{ fontSize: 15, lineHeight: 22, textDecorationLine: "underline" }}>
                    reportaproblem.apple.com
                  </T>
                </T>
              ) : nu.motiv === "trecut" ? (
                <T brut style={{ fontSize: 15, lineHeight: 22 }}>
                  {en ? `You could withdraw until ${dataText(nu.pana, true)}.` : `Te puteai retrage până pe ${dataText(nu.pana)}.`}
                </T>
              ) : (
                <T style={{ fontSize: 15, lineHeight: 22 }}>{nu.motiv === "oprit" ? "Abonamentul tău e deja oprit." : "Nu ai un abonament luat de pe site."}</T>
              )}
            </Card>
            <View style={{ marginTop: "auto" }}>
              <Buton fel="contur" onPress={inchide}>
                Înapoi la Setări
              </Buton>
            </View>
          </>
        ) : !bani ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingBottom: 96 }}>
            {err ? (
              <>
                <T accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ fontSize: 15, lineHeight: 22, color: C.soft, textAlign: "center" }}>
                  {err.text}
                </T>
                <Pressable accessibilityRole="button" onPress={() => void ia()} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 20, borderRadius: 22, borderWidth: 1, borderColor: "#3A3A37", opacity: pressed ? 0.7 : 1 })}>
                  <T weight="semibold">Mai încearcă</T>
                </Pressable>
              </>
            ) : (
              <ActivityIndicator color={acc} accessibilityLabel={en ? "Loading" : "Se încarcă"} />
            )}
          </View>
        ) : (
          <>
            <T style={{ marginHorizontal: 6, fontSize: 15, lineHeight: 22, color: C.soft }}>Ai 14 zile de la prima plată să te retragi. Nu trebuie să spui de ce.</T>
            <Card>
              <View style={{ gap: 6 }}>
                <T style={{ fontSize: 13, color: C.muted }}>Numele tău</T>
                <TextInput
                  value={nume}
                  onChangeText={setNume}
                  editable={!busy}
                  accessibilityLabel={en ? "Your name" : "Numele tău"}
                  placeholder={en ? "First and last name" : "Prenume și nume"}
                  placeholderTextColor={C.dim}
                  autoComplete="name"
                  textContentType="name"
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={80}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => campEmail.current?.focus()}
                  style={campStil("nume")}
                />
              </View>
              <View style={{ gap: 6 }}>
                <T style={{ fontSize: 13, color: C.muted }}>Emailul pe care primești confirmarea</T>
                <TextInput
                  ref={campEmail}
                  value={email}
                  onChangeText={setEmail}
                  editable={!busy}
                  accessibilityLabel={en ? "Email where you'll get the confirmation" : "Emailul pe care primești confirmarea"}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={200}
                  returnKeyType="done"
                  style={campStil("email")}
                />
              </View>
              <Linie />
              <Rand k="Abonament" v={plan} />
              <Rand k="Pornit pe" v={dataText(bani.pornit, en)} />
            </Card>
            <Card>
              <Rand k="Ai plătit" v={baniText(bani.platit, bani.moneda, en)} />
              <Rand brut k={zileText(bani.zile, bani.din, en)} v={`− ${baniText(bani.folosit, bani.moneda, en)}`} />
              <Linie />
              <Inapoi suma={baniText(bani.inapoi, bani.moneda, en)} />
              <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>Pe același card, în cel mult 14 zile.</T>
            </Card>
            <T brut style={{ marginHorizontal: 6, fontSize: 14, lineHeight: 20, color: C.soft }}>
              {en ? `${plan} stops right away. Your account and conversations stay.` : `${plan} se oprește imediat. Contul și conversațiile tale rămân.`}
            </T>
            <View style={{ marginTop: "auto", gap: 10 }}>
              {err ? (
                <T accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ paddingHorizontal: 6, fontSize: 14, lineHeight: 19, color: EROARE, textAlign: "center" }}>
                  {err.text}
                </T>
              ) : null}
              <Buton fel="alb" busy={busy} disabled={busy} onPress={() => void confirma()}>
                {busy ? "Se trimite…" : "Confirmați retragerea"}
              </Buton>
              <Buton fel="contur" brut disabled={busy} onPress={inchide}>
                {en ? `I'm staying with ${plan}` : `Rămân cu ${plan}`}
              </Buton>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
