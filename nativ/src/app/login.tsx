// Intrarea: aceleași conturi ca pe site. Apple și Google (în browserul din aplicație) sau email și parolă.
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { anuleazaLogin, deschide, FARA_ABONAMENT, loadSession, loginCu, loginEmail, type Rezultat } from "@/lib/api";
import { set, useStore } from "@/lib/store";
import { C, F } from "@/lib/theme";
import { Bolt } from "@/ui/Bolt";
import { Dust } from "@/ui/Dust";
import { Button, T } from "@/ui/kit";

// Semnul Apple pe butonul „Continuă cu Apple” (îl cere Apple pe acest buton).
const APPLE = "M16.37 1.43c0 1.14-.49 2.27-1.18 3.08-.74.9-1.99 1.57-2.99 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.57-2.27 1.21-2.98.8-.94 2.14-1.64 3.25-1.68.03.13.05.28.05.43zm4.56 15.71c-.03.07-.46 1.58-1.52 3.12-.94 1.34-1.94 2.71-3.43 2.71-1.52 0-1.9-.88-3.63-.88-1.7 0-2.3.91-3.67.91-1.38 0-2.33-1.26-3.43-2.8-1.29-1.82-2.32-4.63-2.32-7.28 0-4.28 2.8-6.55 5.55-6.55 1.45 0 2.68.95 3.6.95.87 0 2.22-1.01 3.9-1.01.61 0 2.89.06 4.37 2.19-.13.09-2.38 1.37-2.38 4.19 0 3.26 2.85 4.42 2.96 4.45z";

/** Intră cu o mică întârziere, de jos în sus (fiecare bucată a ecranului pe rând). */
function Apare({ delay, children }: { delay: number; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let calm = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      calm = r;
      Animated.timing(v, { toValue: 1, duration: calm ? 0 : 520, delay: calm ? 0 : delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  }, [v, delay]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}

/** Fulgerul care respiră, cu un halou care pulsează. */
function Logo({ lucreaza }: { lucreaza: boolean }) {
  const r = useRef(new Animated.Value(0)).current;
  const h = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ms = lucreaza ? 700 : 1800;
    const a = Animated.loop(Animated.sequence([Animated.timing(r, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(r, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    const b = Animated.loop(Animated.timing(h, { toValue: 1, duration: lucreaza ? 1100 : 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      if (calm) return;
      a.start();
      b.start();
    });
    return () => {
      a.stop();
      b.stop();
    };
  }, [r, h, lucreaza]);
  return (
    <View style={{ width: 120, height: 120, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 84,
          height: 84,
          borderRadius: 42,
          borderWidth: 1.5,
          borderColor: C.lime,
          opacity: h.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: h.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
        }}
      />
      <Animated.View
        style={{
          width: 84,
          height: 84,
          borderRadius: 42,
          borderWidth: 1,
          borderColor: C.edge,
          backgroundColor: "#141413",
          alignItems: "center",
          justifyContent: "center",
          transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }],
        }}
      >
        <Animated.View style={{ opacity: r.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }}>
          <Bolt size={40} />
        </Animated.View>
      </Animated.View>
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
        minHeight: 54,
        borderRadius: 27,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        backgroundColor: plin ? "#FFFFFF" : "transparent",
        borderWidth: plin ? 0 : 1,
        borderColor: "#3A3A37",
        opacity: disabled ? 0.5 : 1,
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

const camp = (rau: boolean) =>
  ({ height: 52, borderRadius: 26, borderWidth: 1, borderColor: rau ? C.red : C.edge, backgroundColor: "#171716", paddingHorizontal: 20, color: C.text, fontFamily: F.regular, fontSize: 16 }) as const;

export default function Login() {
  const insets = useSafeAreaInsets();
  const metode = useStore((a) => a.metode);
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google" | "apple">(null);
  const [error, setError] = useState<string | null>(null);
  const parolaRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const tremura = useRef(new Animated.Value(0)).current;

  // Dacă serverul n-a răspuns la pornire, aflăm acum ce metode de intrare sunt.
  useEffect(() => {
    if (metode) return;
    void loadSession().then((s) => s.metode && set({ metode: s.metode }));
  }, [metode]);

  function scutura() {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    tremura.setValue(0);
    Animated.sequence([10, -10, 7, -7, 0].map((x) => Animated.timing(tremura, { toValue: x, duration: 55, useNativeDriver: true }))).start();
  }

  async function gata(r: Rezultat | null) {
    if (!r) return; // a închis browserul
    if (!r.ok) {
      setError(r.error);
      return scutura();
    }
    if (r.plata) setError(FARA_ABONAMENT);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const s = await loadSession();
    set({ authed: true, email: s.email, metode: s.metode ?? metode });
    router.replace("/chat");
  }

  async function cuEmail() {
    if (busy) return;
    if (!email.trim() || !parola) {
      setError("Scrie emailul și parola.");
      return scutura();
    }
    setBusy("email");
    setError(null);
    try {
      await gata(await loginEmail(email.trim(), parola));
    } finally {
      setBusy(null);
    }
  }

  async function cu(x: "google" | "apple") {
    if (busy) return;
    setBusy(x);
    setError(null);
    try {
      await gata(await loginCu(x));
    } finally {
      setBusy(null);
    }
  }

  const apple = metode?.apple ?? false;
  const google = metode?.google ?? false;
  const asteapta = busy === "google" || busy === "apple";

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Dust />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: 28, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
        <View style={{ alignItems: "center", marginBottom: 28 }}>
          <Apare delay={0}>
            <Logo lucreaza={!!busy} />
          </Apare>
          <Apare delay={90}>
            <T weight="semibold" style={{ fontSize: 30, marginTop: 6, letterSpacing: -0.5, textAlign: "center" }}>
              Fulger
            </T>
          </Apare>
          <Apare delay={160}>
            <T style={{ color: C.muted, marginTop: 6, textAlign: "center" }}>{asteapta ? "Termină în fereastra deschisă. Te aștept." : "Intră în contul tău."}</T>
          </Apare>
        </View>

        <Animated.View style={{ gap: 12, transform: [{ translateX: tremura }] }}>
          {asteapta ? (
            <Apare delay={0}>
              <View style={{ alignItems: "center", gap: 16 }}>
                <ActivityIndicator color={C.lime} />
                <Button kind="ghost" onPress={() => anuleazaLogin()}>
                  Renunță
                </Button>
              </View>
            </Apare>
          ) : (
            <>
              {apple ? (
                <Apare delay={240}>
                  <Rapid cu="apple" plin onPress={() => void cu("apple")} disabled={!!busy} />
                </Apare>
              ) : null}
              {google ? (
                <Apare delay={apple ? 310 : 240}>
                  <Rapid cu="google" plin={!apple} onPress={() => void cu("google")} disabled={!!busy} />
                </Apare>
              ) : null}
              {apple || google ? (
                <Apare delay={380}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
                    <T style={{ fontSize: 13, color: C.dim }}>sau cu email</T>
                    <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
                  </View>
                </Apare>
              ) : null}
              <Apare delay={440}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  onSubmitEditing={() => parolaRef.current?.focus()}
                  placeholder="Emailul tău"
                  placeholderTextColor={C.dim}
                  keyboardType="email-address"
                  textContentType="username"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  accessibilityLabel="Email"
                  style={camp(!!error && !email.trim())}
                />
              </Apare>
              <Apare delay={500}>
                <TextInput
                  ref={parolaRef}
                  value={parola}
                  onChangeText={setParola}
                  onSubmitEditing={() => void cuEmail()}
                  placeholder="Parola"
                  placeholderTextColor={C.dim}
                  secureTextEntry
                  textContentType="password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  accessibilityLabel="Parola"
                  style={camp(!!error && !parola)}
                />
              </Apare>
              {error ? (
                <T accessibilityLiveRegion="polite" style={{ color: C.red, marginLeft: 8, fontSize: 13 }}>
                  {error}
                </T>
              ) : null}
              <Apare delay={560}>
                <Button onPress={() => void cuEmail()} disabled={!!busy} style={{ marginTop: 4, minHeight: 52, borderRadius: 26 }}>
                  {busy === "email" ? "Verific…" : "Intră"}
                </Button>
              </Apare>
              <Apare delay={620}>
                <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 6 }}>
                  <T style={{ fontSize: 14, color: C.muted }}>N-ai cont?</T>
                  <Pressable accessibilityRole="link" hitSlop={10} onPress={() => deschide("/login?cont=nou")}>
                    <T weight="medium" style={{ fontSize: 14, color: C.lime }}>
                      Fă-ți unul
                    </T>
                  </Pressable>
                </View>
              </Apare>
            </>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
