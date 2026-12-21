// Alegerile și întrebările din fila „Fișiere”: pe iPhone foaia de acțiuni și caseta cu text ale sistemului;
// pe Android (unde Alert are cel mult trei butoane și nu are casetă cu text) o foaie de jos și o casetă a noastră.
import { useEffect, useState, useSyncExternalStore } from "react";
import { ActionSheetIOS, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F, useAccent } from "@/lib/theme";
import { T } from "@/ui/kit";

export type Optiune = { text: string; distruge?: boolean };
type Cerere =
  | { fel: "alege"; titlu: string; mesaj?: string; optiuni: Optiune[]; da: (i: number | null) => void }
  | { fel: "scrie"; titlu: string; mesaj?: string; valoare: string; placeholder: string; buton: string; da: (s: string | null) => void };

let acum: Cerere | null = null;
const asculta = new Set<() => void>();
const pune = (c: Cerere | null) => {
  acum = c;
  asculta.forEach((l) => l());
};

/** O listă de variante; întoarce numărul celei alese sau null (Renunță). */
export function alege(titlu: string, optiuni: Optiune[], mesaj?: string): Promise<number | null> {
  return new Promise((da) => {
    if (Platform.OS === "ios") {
      const dist = optiuni.map((o, i) => (o.distruge ? i : -1)).filter((i) => i >= 0);
      ActionSheetIOS.showActionSheetWithOptions(
        { title: titlu, message: mesaj, options: [...optiuni.map((o) => o.text), "Renunță"], cancelButtonIndex: optiuni.length, destructiveButtonIndex: dist, userInterfaceStyle: "dark", tintColor: C.text },
        (i) => da(i === optiuni.length ? null : i),
      );
      return;
    }
    acum?.da(null as never);
    pune({ fel: "alege", titlu, mesaj, optiuni, da });
  });
}

/** O întrebare cu un rând de text (nume nou, dosar nou); null = Renunță. */
export function scrie(titlu: string, o: { valoare?: string; placeholder: string; buton: string; mesaj?: string }): Promise<string | null> {
  return new Promise((da) => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        titlu,
        o.mesaj,
        [
          { text: "Renunță", style: "cancel", onPress: () => da(null) },
          { text: o.buton, isPreferred: true, onPress: (s?: string) => da(s ?? "") },
        ],
        "plain-text",
        o.valoare ?? "",
        "default",
        { userInterfaceStyle: "dark" },
      );
      return;
    }
    acum?.da(null as never);
    pune({ fel: "scrie", titlu, mesaj: o.mesaj, valoare: o.valoare ?? "", placeholder: o.placeholder, buton: o.buton, da });
  });
}

/** Locul în care apar foaia și caseta pe Android. Se pune o dată, în ecran. */
export function FoaieGazda() {
  const c = useSyncExternalStore(
    (l) => {
      asculta.add(l);
      return () => asculta.delete(l);
    },
    () => acum,
  );
  const inchide = (v: number | string | null) => {
    const x = acum;
    pune(null);
    x?.da(v as never);
  };
  useEffect(() => () => inchide(null), []);
  if (Platform.OS === "ios") return null;
  return (
    <Modal visible={!!c} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => inchide(null)}>
      {c?.fel === "alege" ? <Foaie c={c} inchide={inchide} /> : c?.fel === "scrie" ? <Caseta c={c} inchide={inchide} /> : null}
    </Modal>
  );
}

function Foaie({ c, inchide }: { c: Extract<Cerere, { fel: "alege" }>; inchide: (v: number | null) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Renunță" onPress={() => inchide(null)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" }} />
      <View style={{ maxHeight: "80%", marginHorizontal: 8, marginBottom: Math.max(8, insets.bottom), gap: 8 }}>
        <View style={{ borderRadius: 20, backgroundColor: "#1C1C1B", overflow: "hidden" }}>
          <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10, alignItems: "center", gap: 2 }}>
            <T weight="semibold" accessibilityRole="header" numberOfLines={2} style={{ fontSize: 14, color: C.muted, textAlign: "center" }}>
              {c.titlu}
            </T>
            {c.mesaj ? <T style={{ fontSize: 12.5, color: C.dim, textAlign: "center" }}>{c.mesaj}</T> : null}
          </View>
          <ScrollView bounces={false}>
            {c.optiuni.map((o, i) => (
              <Pressable
                key={o.text + i}
                accessibilityRole="button"
                onPress={() => inchide(i)}
                style={({ pressed }) => ({ minHeight: 54, justifyContent: "center", alignItems: "center", paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: pressed ? "#262624" : "transparent" })}
              >
                <T weight="medium" numberOfLines={1} style={{ fontSize: 17, color: o.distruge ? "#FF453A" : C.text }}>
                  {o.text}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => inchide(null)}
          style={({ pressed }) => ({ minHeight: 54, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "#262624" : "#1C1C1B" })}
        >
          <T weight="semibold" style={{ fontSize: 17 }}>
            Renunță
          </T>
        </Pressable>
      </View>
    </View>
  );
}

function Caseta({ c, inchide }: { c: Extract<Cerere, { fel: "scrie" }>; inchide: (v: string | null) => void }) {
  const acc = useAccent();
  const [v, setV] = useState(c.valoare);
  return (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1, justifyContent: "center", padding: 28, backgroundColor: "rgba(0,0,0,0.55)" }}>
      <View accessibilityViewIsModal style={{ borderRadius: 22, backgroundColor: "#1C1C1B", padding: 18, gap: 12 }}>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 17 }}>
          {c.titlu}
        </T>
        {c.mesaj ? <T style={{ fontSize: 13, color: C.muted }}>{c.mesaj}</T> : null}
        <TextInput
          autoFocus
          value={v}
          onChangeText={setV}
          placeholder={c.placeholder}
          placeholderTextColor="#6E6E68"
          selectTextOnFocus
          returnKeyType="done"
          onSubmitEditing={() => inchide(v)}
          accessibilityLabel={c.titlu}
          style={{ minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.bg, color: C.text, paddingHorizontal: 14, fontSize: 16, fontFamily: F.regular }}
        />
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 6 }}>
          <Pressable accessibilityRole="button" onPress={() => inchide(null)} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: "center", backgroundColor: pressed ? "#262624" : "transparent" })}>
            <T weight="semibold" style={{ fontSize: 15, color: C.muted }}>
              Renunță
            </T>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => inchide(v)} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: "center", backgroundColor: acc, opacity: pressed ? 0.85 : 1 })}>
            <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
              {c.buton}
            </T>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
