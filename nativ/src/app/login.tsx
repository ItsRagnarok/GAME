// Intrarea, ca pe site (A.O.): aceleași conturi. Cu Apple sau Google pornite, doar butoanele lor
// (parola e după un clic, pentru conturile vechi); altfel „Am cont / Cont nou” cu email și parolă.
import * as AppleAuthentication from "expo-apple-authentication";
import { router } from "expo-router";
import { FoaieLegala, type Pagina } from "@/ui/Legal";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { incarcaAcord } from "@/lib/acord";
import { anuleazaLogin, emailSesiune, loginAppleNativ, FARA_ABONAMENT, loadSession, loginCu, loginEmail, loginNou, type Rezultat } from "@/lib/api";
import { aleContului } from "@/lib/conv";
import { set, useStore } from "@/lib/store";
import { C, F } from "@/lib/theme";
import { BOLT } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { vibreaza } from "@/lib/vibratii";
import { tr } from "@/lib/limba";

// Semnul Apple pe butonul „Continuă cu Apple” (îl cere Apple pe acest buton).
const APPLE = "M16.37 1.43c0 1.14-.49 2.27-1.18 3.08-.74.9-1.99 1.57-2.99 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.57-2.27 1.21-2.98.8-.94 2.14-1.64 3.25-1.68.03.13.05.28.05.43zm4.56 15.71c-.03.07-.46 1.58-1.52 3.12-.94 1.34-1.94 2.71-3.43 2.71-1.52 0-1.9-.88-3.63-.88-1.7 0-2.3.91-3.67.91-1.38 0-2.33-1.26-3.43-2.8-1.29-1.82-2.32-4.63-2.32-7.28 0-4.28 2.8-6.55 5.55-6.55 1.45 0 2.68.95 3.6.95.87 0 2.22-1.01 3.9-1.01.61 0 2.89.06 4.37 2.19-.13.09-2.38 1.37-2.38 4.19 0 3.26 2.85 4.42 2.96 4.45z";
/** Intrarea are culorile ei fixe, ca pe site (nu tema din aplicație). */
const LIME = "#C6FF4A";
const PE_LIME = "#0E0E0D";
const EROARE = "#FF9C8F";

/** Ca „fg-in” de pe site: 300 ms, de jos (10 px), cu o mică întârziere. */
function Apare({ delay, children }: { delay: number; children: React.ReactNode }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: still ? 0 : 300, delay: still ? 0 : delay, easing: Easing.bezier(0.2, 0.85, 0.2, 1), useNativeDriver: true }).start();
  }, [v, delay, still]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>;
}

/** Semnul lui Fulger: pătratul închis cu fulgerul verde (același cu cel de pe ecranul de pornire). */
function Logo() {
  return (
    <View style={{ width: 80, height: 80, borderRadius: 24, borderWidth: 1.5, borderColor: "#2A2A28", backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
      <Svg width={40} height={40} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
        <Path d={BOLT} fill={LIME} />
      </Svg>
    </View>
  );
}

function Rapid({ cu, plin, onPress, disabled }: { cu: "apple" | "google"; plin: boolean; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 56,
        borderRadius: 24,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: cu === "apple" ? 10 : 12,
        backgroundColor: plin ? "#FFFFFF" : "transparent",
        borderWidth: plin ? 0 : 1,
        borderColor: "#3A3A37",
        opacity: disabled ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {cu === "apple" ? (
        <Svg width={19} height={19} viewBox="0 0 24 24" style={{ marginTop: -2 }}>
          <Path d={APPLE} fill={plin ? "#000" : C.text} />
        </Svg>
      ) : (
        <Svg width={20} height={20} viewBox="0 0 48 48">
          <Path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <Path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <Path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <Path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </Svg>
      )}
      <T weight="semibold" style={{ fontSize: 17, color: plin ? (cu === "apple" ? "#000" : "#1F1F1F") : C.text }}>
        {cu === "apple" ? "Continuă cu Apple" : "Continuă cu Google"}
      </T>
    </Pressable>
  );
}

/** Comutatorul „Ține-mă minte”: 48×28, bila alunecă în 200 ms. */
function Tine({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: still ? 0 : 200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
  }, [on, still, v]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={tr("Ține-mă minte")}
      onPress={() => onChange(!on)}
      style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 8 }}
    >
      <T style={{ fontSize: 15, color: "#CFCFC8" }}>Ține-mă minte</T>
      <View style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: "#3A3A38", overflow: "hidden" }}>
        <Animated.View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: LIME, opacity: v }} />
        <Animated.View style={{ position: "absolute", top: 3, left: 3, width: 22, height: 22, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }}>
          <View style={{ position: "absolute", width: 22, height: 22, borderRadius: 11, backgroundColor: "#CFCFC8" }} />
          <Animated.View style={{ position: "absolute", width: 22, height: 22, borderRadius: 11, backgroundColor: PE_LIME, opacity: v }} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

export default function Login() {
  const insets = useSafeAreaInsets();
  const metode = useStore((a) => a.metode);
  /** Încă nu știm ce metode sunt (prima pornire, serverul n-a răspuns încă). */
  const [legal, setLegal] = useState<Pagina | null>(null);
  const [aflu, setAflu] = useState(!metode);
  /** Telefonul poate face „Continuă cu Apple” cu fereastra de sistem (iOS 13+, nu în simulatoarele fără cont). */
  const [appleDisponibil, setAppleDisponibil] = useState(Platform.OS === "ios");
  useEffect(() => {
    if (Platform.OS === "ios") void AppleAuthentication.isAvailableAsync().then(setAppleDisponibil).catch(() => setAppleDisponibil(false));
  }, []);
  /** Cu Apple/Google pornite: formularul cu parolă e deschis (pentru conturile vechi). */
  const [cuParola, setCuParola] = useState(false);
  const [tab, setTab] = useState<"intra" | "nou">("intra");
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [minte, setMinte] = useState(true);
  const [focus, setFocus] = useState<null | "email" | "parola">(null);
  const [busy, setBusy] = useState<null | "email" | "google" | "apple">(null);
  const [error, setError] = useState<string | null>(null);
  /** A câta încercare de intrare e: una nouă sau „Renunță” o lasă fără efect pe cea veche. */
  const tura = useRef(0);
  const parolaRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const tremura = useRef(new Animated.Value(0)).current;

  // Metodele de intrare: dacă nu le aveam (nici salvate), le cerem acum.
  useEffect(() => {
    if (metode) return setAflu(false);
    let viu = true;
    void loadSession(8000).then((s) => {
      if (!viu) return;
      if (s.metode) set({ metode: s.metode });
      setAflu(false);
    });
    return () => {
      viu = false;
    };
  }, [metode]);

  function scutura() {
    void vibreaza("eroare");
    tremura.setValue(0);
    Animated.sequence([10, -10, 7, -7, 0].map((x) => Animated.timing(tremura, { toValue: x, duration: 55, useNativeDriver: true }))).start();
  }

  async function gata(r: Rezultat | null) {
    if (!r) return; // a închis browserul
    if (!r.ok) {
      setError(r.error);
      return scutura();
    }
    if (r.plata && Platform.OS !== "ios") setError(FARA_ABONAMENT);
    void vibreaza("succes");
    // Acordurile contului se află odată cu sesiunea: dacă e nou, ecranul lor apare imediat, peste primul ecran.
    const [s] = await Promise.all([loadSession(), incarcaAcord(null, 2500)]);
    // Alt cont pe același telefon: conversațiile celui de dinainte dispar înainte să se deschidă chatul.
    const al = emailSesiune() ?? s.email?.toLowerCase();
    if (al) await aleContului(al);
    set({ authed: true, email: s.email, metode: s.metode ?? metode });
    // Pe iPhone, contul fără abonament alege abonamentul (prin App Store) sau încearcă demo-ul.
    router.replace(r.plata && Platform.OS === "ios" ? "/plata" : "/chat");
  }

  async function trimite() {
    if (busy) return;
    if (!email.trim() || !parola) {
      setError("Scrie emailul și parola.");
      return scutura();
    }
    if (nou && parola.length < 8) {
      setError("Parola trebuie să aibă cel puțin 8 caractere.");
      return scutura();
    }
    anuleazaLogin();
    tura.current++;
    setBusy("email");
    setError(null);
    try {
      await gata(await (nou ? loginNou : loginEmail)(email.trim(), parola, minte));
    } finally {
      setBusy(null);
    }
  }

  async function cu(x: "google" | "apple") {
    if (busy) return;
    anuleazaLogin();
    const eu = ++tura.current;
    // Doar încercarea de acum mai schimbă ecranul: una închisă poate să se termine mai târziu, pe tăcute.
    const elibereaza = () => {
      if (eu === tura.current) setBusy(null);
    };
    setBusy(x);
    setError(null);
    try {
      // Pe iPhone, Apple merge cu fereastra de sistem (Face ID), nu cu pagina web.
      const rez = await (x === "apple" && appleNativ ? loginAppleNativ() : loginCu(x, elibereaza));
      if (eu === tura.current) await gata(rez);
    } finally {
      elibereaza();
    }
  }

  function renunta() {
    anuleazaLogin();
    tura.current++;
    setBusy(null);
  }

  // Pe iPhone: fereastra de sistem a lui Apple (merge și fără cheile pentru site).
  const appleNativ = Platform.OS === "ios" && (metode?.appleNativ ?? false) && appleDisponibil;
  const apple = appleNativ || (metode?.apple ?? false);
  // Pe iPhone, Google apare doar lângă „Continuă cu Apple” (regula Apple pentru intrările cu alte conturi).
  const google = (metode?.google ?? false) && (Platform.OS !== "ios" || apple);
  const rapid = apple || google;
  const asteapta = busy === "google" || busy === "apple";
  const formular = !rapid || cuParola;
  const nou = formular && !rapid && tab === "nou";

  const titlu = nou ? "Fă-ți cont" : "Intră în Fulger";
  const sub = !formular
    ? apple && google
      ? "Cu Apple sau Google. Dacă e prima dată, contul se face singur."
      : apple
        ? "Cu contul tău Apple. Dacă e prima dată, contul se face singur."
        : "Cu contul tău Google. Dacă e prima dată, contul se face singur."
    : nou
      ? "Email și parolă."
      : "Cu emailul și parola contului tău.";

  const camp = (f: "email" | "parola") =>
    ({
      minHeight: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: focus === f ? LIME : "#2A2A28",
      backgroundColor: "#171716",
      paddingHorizontal: 20,
      paddingVertical: 12,
      color: C.text,
      fontFamily: F.regular,
      fontSize: 16,
    }) as const;

  const schimba = (fn: () => void) => {
    setError(null);
    fn();
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 24, paddingHorizontal: 28, paddingTop: Math.max(40, insets.top + 16), paddingBottom: Math.max(40, insets.bottom + 16) }}
      >
        <Logo />
        <View style={{ alignItems: "center" }}>
          <T weight="bold" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 32, letterSpacing: -0.6, textAlign: "center" }}>
            {titlu}
          </T>
          {aflu ? null : <T style={{ fontSize: 15, lineHeight: 22, color: C.muted, marginTop: 6, textAlign: "center" }}>{sub}</T>}
        </View>

        {aflu ? (
          <ActivityIndicator color={C.dim} />
        ) : !formular ? (
          <>
            <Animated.View style={{ width: "100%", maxWidth: 424, gap: 12, transform: [{ translateX: tremura }] }}>
              {error ? (
                <T accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 20, color: EROARE, textAlign: "center" }}>
                  {error}
                </T>
              ) : null}
              {apple ? (
                <Apare delay={60}>
                  <Rapid cu="apple" plin onPress={() => void cu("apple")} disabled={!!busy} />
                </Apare>
              ) : null}
              {google ? (
                <Apare delay={apple ? 140 : 60}>
                  <Rapid cu="google" plin={!apple} onPress={() => void cu("google")} disabled={!!busy} />
                </Apare>
              ) : null}
              {asteapta ? (
                <Apare delay={0}>
                  <View style={{ alignItems: "center" }}>
                    <T accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 19, color: C.muted, textAlign: "center" }}>
                      Alege contul în browser, apoi întoarce-te aici. Intri singur.
                    </T>
                    <Pressable accessibilityRole="button" onPress={renunta} hitSlop={6} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
                      <T weight="medium" style={{ fontSize: 14, color: C.dim }}>
                        Renunță
                      </T>
                    </Pressable>
                  </View>
                </Apare>
              ) : null}
              {apple ? <T style={{ fontSize: 12.5, lineHeight: 17, color: "#77776F", textAlign: "center" }}>Cu Apple poți ascunde emailul tău real.</T> : null}
              <T style={{ fontSize: 12.5, lineHeight: 17, color: "#6E6E68", textAlign: "center" }}>
                {tr("La contul nou îți cerem acordul pentru")}{" "}
                <T accessibilityRole="link" onPress={() => setLegal("termeni")} style={{ fontSize: 12.5, lineHeight: 17, color: "#6E6E68", textDecorationLine: "underline" }}>
                  Termeni
                </T>{" "}
                {tr("și pentru")}{" "}
                <T accessibilityRole="link" onPress={() => setLegal("confidentialitate")} style={{ fontSize: 12.5, lineHeight: 17, color: "#6E6E68", textDecorationLine: "underline" }}>
                  datele tale
                </T>
                .
              </T>
            </Animated.View>
            {metode?.email !== false ? (
              <Pressable accessibilityRole="button" onPress={() => schimba(() => setCuParola(true))} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
                <T weight="medium" style={{ fontSize: 14, color: C.dim }}>
                  Am cont vechi, cu parolă
                </T>
              </Pressable>
            ) : null}
          </>
        ) : (
          <>
            {!rapid ? (
              <View accessibilityRole="tablist" accessibilityLabel={tr("Cont")} style={{ width: "100%", maxWidth: 424, flexDirection: "row", gap: 4, padding: 4, borderRadius: 24, borderWidth: 1, borderColor: "#222220", backgroundColor: "#121211" }}>
                {(["intra", "nou"] as const).map((t) => (
                  <Pressable
                    key={t}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: tab === t }}
                    onPress={() => schimba(() => setTab(t))}
                    style={{ flex: 1, minHeight: 44, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: tab === t ? LIME : "transparent" }}
                  >
                    <T weight="semibold" style={{ fontSize: 15, color: tab === t ? PE_LIME : C.muted }}>
                      {t === "intra" ? "Am cont" : "Cont nou"}
                    </T>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Animated.View style={{ width: "100%", maxWidth: 424, gap: 12, transform: [{ translateX: tremura }] }}>
              <TextInput
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocus("email")}
                onBlur={() => setFocus((f) => (f === "email" ? null : f))}
                onSubmitEditing={() => parolaRef.current?.focus()}
                placeholder={tr("Email")}
                placeholderTextColor={C.dim}
                keyboardType="email-address"
                textContentType={nou ? "emailAddress" : "username"}
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                submitBehavior="submit"
                accessibilityLabel={tr("Email")}
                style={camp("email")}
              />
              <TextInput
                ref={parolaRef}
                value={parola}
                onChangeText={setParola}
                onFocus={() => setFocus("parola")}
                onBlur={() => setFocus((f) => (f === "parola" ? null : f))}
                onSubmitEditing={() => void trimite()}
                placeholder={tr(nou ? "Parolă (cel puțin 8 caractere)" : "Parolă")}
                placeholderTextColor={C.dim}
                secureTextEntry
                textContentType={nou ? "newPassword" : "password"}
                autoComplete={nou ? "new-password" : "current-password"}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                accessibilityLabel={tr("Parola")}
                style={camp("parola")}
              />
              <Tine on={minte} onChange={setMinte} />
              <View style={{ minHeight: 20, justifyContent: "center" }}>
                <T accessibilityLiveRegion="polite" style={{ fontSize: 14, lineHeight: 20, color: EROARE, textAlign: "center" }}>
                  {error ?? ""}
                </T>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: busy === "email", busy: busy === "email" }}
                onPress={() => void trimite()}
                disabled={!!busy}
                style={{ minHeight: 48, borderRadius: 24, backgroundColor: LIME, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: busy === "email" ? 0.6 : 1 }}
              >
                {busy === "email" ? <ActivityIndicator size="small" color={PE_LIME} style={{ transform: [{ scale: 0.8 }] }} /> : null}
                <T weight="semibold" style={{ fontSize: 16, color: PE_LIME }}>
                  {busy === "email" ? "O secundă…" : nou ? "Fă contul" : "Intră"}
                </T>
              </Pressable>
            </Animated.View>
            {rapid ? (
              <Pressable accessibilityRole="button" onPress={() => schimba(() => setCuParola(false))} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}>
                <T weight="medium" style={{ fontSize: 14, color: C.dim }}>
                  {apple ? "Înapoi" : "Înapoi la Google"}
                </T>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </KeyboardAvoidingView>
  );
}
