// Nucleu memorie › „Ce știe despre tine”: fiecare lucru pe care îl ține minte Fulger, cu ștergere pe loc și comutatorul de oprit.
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cereJson } from "@/lib/cont";
import { tr } from "@/lib/limba";
import { C, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon } from "@/ui/Bolt";
import { Chevron, lin } from "@/ui/Grup";
import { T, Toggle } from "@/ui/kit";

type Rand = { id: string; text: string; at: number; cerut: boolean };
type Fisa = { on: boolean; list: Rand[] };
const API = "/api/fulger/fisa";
const X = "M6 6l12 12M18 6L6 18";

export function FisaButon() {
  const [f, setF] = useState<Fisa | null>(null);
  const [deschis, setDeschis] = useState(false);
  useEffect(() => {
    void cereJson<Fisa>(API).then((r) => r.ok && setF(r.d));
  }, []);
  /** Crește la fiecare schimbare făcută de om: un răspuns cerut înainte de ea nu o mai acoperă. */
  const schimbari = useRef(0);
  // Deschisă: cere lista din nou, iar serverul notează și corectează după aceea, deci se mai uită de câteva ori cât stă deschisă.
  useEffect(() => {
    if (!deschis) return;
    const t = [0, 6000, 14_000, 26_000].map((ms) =>
      setTimeout(() => {
        const v = schimbari.current;
        void cereJson<Fisa>(API).then((r) => r.ok && v === schimbari.current && setF(r.d));
      }, ms),
    );
    return () => t.forEach(clearTimeout);
  }, [deschis]);
  if (!f) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setDeschis(true)}
        style={({ pressed }) => ({ minHeight: 52, marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, backgroundColor: "#1C1C1B", paddingHorizontal: 16, opacity: pressed ? 0.8 : 1 })}
      >
        <T weight="semibold" style={{ flex: 1, fontSize: 15 }}>
          Ce știe despre tine
        </T>
        <T style={{ fontSize: 14, color: C.muted }}>{f.list.length ? String(f.list.length) : f.on ? "Încă nimic" : "Pornește"}</T>
        <Chevron open={false} />
      </Pressable>
      {deschis ? <Foaie f={f} setF={(x) => (schimbari.current++, setF(x))} onInchide={() => setDeschis(false)} /> : null}
    </>
  );
}

function Foaie({ f, setF, onInchide }: { f: Fisa; setF: (f: Fisa) => void; onInchide: () => void }) {
  const acc = useAccent();
  const ins = useSafeAreaInsets();
  const [err, setErr] = useState("");
  const [lucrez, setLucrez] = useState(false);
  /** Se vede pe loc; dacă serverul n-a putut, vine înapoi cum era. */
  const schimba = async (nou: Fisa, cale: string, init: { method: "PATCH" | "DELETE"; body?: object }) => {
    lin();
    setErr("");
    setF(nou);
    setLucrez(true);
    const r = await cereJson<Fisa>(cale, init);
    setLucrez(false);
    lin();
    if (r.ok) return setF(r.d);
    setF(f);
    setErr(r.error);
  };
  const uitaTot = () =>
    Alert.alert(tr("Uită tot ce știe despre tine?"), tr("Conversațiile rămân."), [
      { text: tr("Nu"), style: "cancel" },
      { text: tr("Uită tot"), style: "destructive", onPress: () => (void vibreaza("sterge"), void schimba({ ...f, list: [] }, API, { method: "DELETE" })) },
    ]);
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onInchide}>
      <View style={{ flex: 1, backgroundColor: "#141413" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 10, paddingTop: Platform.OS === "ios" ? 14 : ins.top + 8 }}>
          <T weight="bold" accessibilityRole="header" style={{ flex: 1, fontSize: 22, letterSpacing: -0.5 }}>
            Ce știe despre tine
          </T>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide")} onPress={onInchide} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
            <Icon d={X} size={22} width={2} color={C.muted} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(ins.bottom, 20) }}>
          <T style={{ fontSize: 14.5, lineHeight: 21, color: C.soft }}>Lucruri pe care i le-ai povestit, ca să nu le spui de două ori. Parolele și cardurile nu le notează niciodată, iar sănătatea doar dacă îi ceri tu.</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, marginTop: 14, borderRadius: 18, backgroundColor: C.bg, paddingHorizontal: 16 }}>
            <T weight="medium" style={{ flex: 1, fontSize: 16 }}>
              Învață singur din ce povestesc
            </T>
            {lucrez ? <ActivityIndicator size="small" color={C.dim} /> : null}
            <Toggle on={f.on} onChange={() => void schimba({ ...f, on: !f.on }, API, { method: "PATCH", body: { on: !f.on } })} label="Învață singur din ce povestesc" />
          </View>
          {err ? <T accessibilityRole="alert" style={{ marginTop: 12, fontSize: 14, color: "#FFB4AB" }}>{err}</T> : null}
          {!f.on ? <T style={{ marginTop: 14, fontSize: 14, lineHeight: 20, color: C.muted }}>{f.list.length ? "Oprit: notează doar ce îi ceri. Ce e mai jos rămâne până apeși Uită." : "Oprit: notează doar când îi zici „ține minte că…”."}</T> : null}
          <View style={{ marginTop: 10 }}>
            {f.list.map((r, i) => (
              <View key={r.id} style={{ flexDirection: "row", alignItems: "center", minHeight: 60, borderTopWidth: i ? 1 : 0, borderTopColor: "#242422" }}>
                <View style={{ flex: 1, paddingVertical: 10 }}>
                  <T brut style={{ fontSize: 16, lineHeight: 22 }}>
                    {r.text}
                  </T>
                  {r.cerut ? <T style={{ marginTop: 1, fontSize: 13, color: acc }}>I-ai cerut să țină minte</T> : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${tr("Uită")}: ${r.text}`}
                  onPress={() => (void vibreaza("atingere"), void schimba({ ...f, list: f.list.filter((x) => x.id !== r.id) }, `${API}?id=${r.id}`, { method: "DELETE" }))}
                  style={({ pressed }) => ({ minWidth: 60, minHeight: 48, alignItems: "flex-end", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}
                >
                  <T weight="semibold" style={{ fontSize: 15, color: "#FF9C8F" }}>
                    Uită
                  </T>
                </Pressable>
              </View>
            ))}
          </View>
          {!f.list.length && f.on ? <T style={{ marginTop: 14, fontSize: 15.5, lineHeight: 23, color: C.soft }}>Încă nimic. Povestește-i ca de obicei sau spune-i în chat: „ține minte că pe soția mea o cheamă Ana”.</T> : null}
          {f.list.length > 1 ? (
            <Pressable accessibilityRole="button" onPress={uitaTot} style={{ minHeight: 48, marginTop: 12, justifyContent: "center", alignSelf: "flex-start" }}>
              <T weight="semibold" style={{ fontSize: 15, color: "#FF9C8F" }}>
                Uită tot
              </T>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
