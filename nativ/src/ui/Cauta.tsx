// Caută în conversația deschisă (ca pe site): instant, în telefon. Atingi un rezultat și sari la mesaj.
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Msg } from "@/lib/store";
import { C, F, useAccent } from "@/lib/theme";
import { Icon, ICONS } from "./Bolt";
import { T } from "./kit";
import { tr } from "@/lib/limba";

/** Fără diacritice și litere mari, ca „sedinta” să găsească „ședința”. */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const zi = (ms: number) => {
  const d = new Date(ms);
  const LUNI = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sept", "oct", "nov", "dec"];
  return `${d.getDate()} ${LUNI[d.getMonth()]}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function Cauta({ visible, messages, onClose, onPick }: { visible: boolean; messages: Msg[]; onClose: () => void; onPick: (i: number) => void }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const needle = fold(q.trim());
  const hits = useMemo(
    () =>
      needle.length < 2
        ? []
        : messages
            .map((m, i) => ({ m, i }))
            .filter(({ m }) => !m.error && m.content && fold(m.content).includes(needle))
            .reverse()
            .slice(0, 40),
    [messages, needle],
  );
  const bucata = (text: string) => {
    // fold păstrează lungimea literelor (scoate doar semnele de deasupra), deci pozițiile se potrivesc.
    const at = fold(text).indexOf(needle);
    const from = Math.max(0, at - 40);
    const cut = text.slice(from, at + needle.length + 70);
    const k = at - from;
    return (
      <T brut style={{ fontSize: 14, lineHeight: 20, color: "#E4E4DF" }}>
        {from > 0 ? "…" : ""}
        {cut.slice(0, k)}
        <T brut weight="semibold" style={{ fontSize: 14, color: C.onLime, backgroundColor: acc }}>
          {cut.slice(k, k + needle.length)}
        </T>
        {cut.slice(k + needle.length)}
        {at + needle.length + 70 < text.length ? "…" : ""}
      </T>
    );
  };
  const inchide = () => {
    setQ("");
    onClose();
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={inchide}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: insets.top + 8, paddingBottom: 12, paddingLeft: 6, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Înapoi")} onPress={inchide} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon d={ICONS.back} size={22} />
          </Pressable>
          <TextInput
            value={q}
            onChangeText={setQ}
            autoFocus
            placeholder={tr("Caută în conversație")}
            placeholderTextColor={C.dim}
            returnKeyType="search"
            accessibilityLabel={tr("Caută în conversație")}
            autoCorrect={false}
            style={{ flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 16, color: C.text, fontFamily: F.regular, fontSize: 16 }}
          />
        </View>
        {needle.length < 2 ? (
          <T style={{ paddingHorizontal: 18, paddingTop: 16, fontSize: 14, lineHeight: 20, color: C.dim }}>Scrie un cuvânt și găsești pe loc unde ați vorbit despre el.</T>
        ) : hits.length === 0 ? (
          <T style={{ paddingHorizontal: 18, paddingTop: 16, fontSize: 14, lineHeight: 20, color: C.dim }}>{`Nimic despre „${q.trim()}” în conversația asta.`}</T>
        ) : (
          <FlatList
            data={hits}
            keyExtractor={(h) => String(h.i)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ padding: 14, gap: 8, paddingBottom: insets.bottom + 20 }}
            renderItem={({ item: { m, i } }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setQ("");
                  onPick(i);
                }}
                style={({ pressed }) => ({ borderRadius: 16, borderWidth: 1, borderColor: pressed ? acc : C.line, backgroundColor: "#141413", padding: 14 })}
              >
                <T weight="medium" style={{ fontSize: 12, color: "#8C8C85", marginBottom: 4 }}>
                  {`${m.role === "user" ? "Tu" : "Fulger"} · ${zi(m.at)}`}
                </T>
                {bucata(m.content)}
              </Pressable>
            )}
          />
        )}
      </View>
    </Modal>
  );
}
