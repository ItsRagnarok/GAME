import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BLOCKED, login } from "@/lib/api";
import { set } from "@/lib/store";
import { C, F } from "@/lib/theme";
import { Bolt } from "@/ui/Bolt";
import { Dust } from "@/ui/Dust";
import { Button, T } from "@/ui/kit";

export default function Login() {
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await login(code.trim());
      if (r === "ok") {
        set({ authed: true });
        router.replace("/chat");
      } else setError(r === "blocked" ? BLOCKED : "Cod greșit. Mai încearcă.");
    } catch {
      setError("Nu mă pot conecta. Verifică internetul.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Dust />
      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 28, paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}>
        <View style={{ alignItems: "center", marginBottom: 36 }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
            <Bolt size={40} />
          </View>
          <T weight="semibold" style={{ fontSize: 30, marginTop: 18, letterSpacing: -0.5 }}>
            Fulger
          </T>
          <T style={{ color: C.muted, marginTop: 6 }}>Scrie codul tău ca să intri.</T>
        </View>
        <TextInput
          value={code}
          onChangeText={setCode}
          onSubmitEditing={go}
          placeholder="Codul tău"
          placeholderTextColor={C.dim}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          accessibilityLabel="Codul de acces"
          style={{ height: 52, borderRadius: 26, borderWidth: 1, borderColor: error ? C.red : C.edge, backgroundColor: "#171716", paddingHorizontal: 20, color: C.text, fontFamily: F.regular, fontSize: 16 }}
        />
        {error ? <T style={{ color: C.red, marginTop: 10, marginLeft: 8, fontSize: 13 }}>{error}</T> : null}
        <Button onPress={go} disabled={busy || !code.trim()} style={{ marginTop: 16 }}>
          {busy ? "Verific…" : "Intră"}
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}
