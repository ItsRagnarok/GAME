import { router } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { FOCUS, LENGTH, TONE, type Profile } from "@/lib/profil";
import { get, set } from "@/lib/store";
import { C, F, useAccent } from "@/lib/theme";
import { Label, Page } from "@/ui/Page";
import { Button, Segments, T } from "@/ui/kit";

const field = { minHeight: 96, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", padding: 14, color: C.text, fontFamily: F.regular, fontSize: 15, textAlignVertical: "top" as const };

export default function Personalizare() {
  useAccent();
  const [p, setP] = useState<Profile>(get().profile);
  const changed = JSON.stringify(p) !== JSON.stringify(get().profile);
  const upd = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));

  return (
    <Page
      title="Personalizează"
      footer={
        <Button
          disabled={!changed}
          onPress={() => {
            set({ profile: p, ahead: null });
            router.back();
          }}
        >
          {changed ? "Salvează" : "Salvat"}
        </Button>
      }
    >
      <Label>PE CE E BUN</Label>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {FOCUS.map((f) => {
          const on = p.focus === f.id;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityHint={f.hint}
              onPress={() => upd({ focus: f.id })}
              style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: "center", borderWidth: 1, borderColor: on ? C.lime : C.edge, backgroundColor: on ? C.lime : "transparent" }}
            >
              <T weight="medium" style={{ fontSize: 14, color: on ? C.onLime : C.soft }}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      <T style={{ color: C.dim, fontSize: 13, marginTop: 10 }}>{FOCUS.find((f) => f.id === p.focus)?.hint}</T>

      <Label>DESPRE TINE</Label>
      <TextInput
        value={p.about}
        onChangeText={(about) => upd({ about })}
        multiline
        placeholder="Cum te cheamă, ce faci, ce te interesează…"
        placeholderTextColor={C.dim}
        accessibilityLabel="Despre tine"
        style={field}
      />

      <Label>CÂT DE LUNG RĂSPUNDE</Label>
      <Segments label="Lungime" options={LENGTH.map((l) => ({ v: l.id as string, label: l.label }))} value={p.length} onChange={(length) => upd({ length })} />

      <Label>CUM ÎȚI VORBEȘTE</Label>
      <Segments label="Ton" options={TONE.map((t) => ({ v: t.id as string, label: t.label }))} value={p.tone} onChange={(tone) => upd({ tone })} />

      <Label>ALTCEVA</Label>
      <TextInput
        value={p.extra}
        onChangeText={(extra) => upd({ extra })}
        multiline
        placeholder="Orice vrei să știe sau să facă altfel."
        placeholderTextColor={C.dim}
        accessibilityLabel="Altceva"
        style={field}
      />
    </Page>
  );
}
