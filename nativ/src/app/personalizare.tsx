import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { stilInvatat, uitaStilul } from "@/lib/legatura";
import { FOCUS, LENGTH, STYLE, TONE, type Profile } from "@/lib/profil";
import { get, set } from "@/lib/store";
import { C, F, alfa, useAccent } from "@/lib/theme";
import { Icon } from "@/ui/Bolt";
import { CHEV, lin } from "@/ui/Grup";
import { Label, Page } from "@/ui/Page";
import { Button, Segments, T, Toggle } from "@/ui/kit";
import { tr } from "@/lib/limba";

const field = { minHeight: 96, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", padding: 14, color: C.text, fontFamily: F.regular, fontSize: 15, textAlignVertical: "top" as const };

/** Ce a prins Fulger din felul tău de a vorbi (ca pe site): lista și „Uită tot ce a învățat”. */
function Invatat() {
  const acc = useAccent();
  const [list, setList] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    void stilInvatat().then(setList);
  }, []);
  if (!list) return null;
  if (!list.length) return <T style={{ marginTop: 12, fontSize: 13, lineHeight: 18, color: "#8C8C85" }}>Încă n-a prins nimic. Vorbiți puțin și începe să sune ca tine.</T>;
  return (
    <View style={{ marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          lin();
          setOpen(!open);
        }}
        style={{ minHeight: 50, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 }}
      >
        <T weight="semibold" style={{ flex: 1, fontSize: 13.5, color: C.soft }}>
          Ce a prins până acum
        </T>
        <View style={{ borderRadius: 999, backgroundColor: "#1C1C1B", paddingHorizontal: 8, paddingVertical: 2 }}>
          <T weight="semibold" style={{ fontSize: 12, color: acc, fontVariant: ["tabular-nums"] }}>
            {list.length}
          </T>
        </View>
        <View style={{ transform: [{ rotate: open ? "90deg" : "0deg" }] }}>
          <Icon d={CHEV} size={18} color="#6E6E68" />
        </View>
      </Pressable>
      {open && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 6 }}>
          <View style={{ gap: 6 }}>
            {list.map((t) => (
              <View key={t} style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ marginTop: 8, width: 4, height: 4, borderRadius: 2, backgroundColor: acc }} />
                <T style={{ flex: 1, fontSize: 13, lineHeight: 18, color: C.muted }}>{t}</T>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              if (!sure) return setSure(true);
              if (await uitaStilul()) setList([]);
              setSure(false);
            }}
            style={{ minHeight: 44, justifyContent: "center", marginTop: 4 }}
          >
            <T weight="medium" style={{ fontSize: 13, color: "#FF8A7A" }}>
              {sure ? "Sigur? Atinge din nou" : "Uită tot ce a învățat"}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function Personalizare() {
  const acc = useAccent();
  const [p, setP] = useState<Profile>(get().profile);
  const changed = JSON.stringify(p) !== JSON.stringify(get().profile);
  const upd = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const invata = p.invata !== false;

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
      <View style={{ marginTop: 8, borderRadius: 18, borderWidth: 1, borderColor: alfa(acc, 0.3), backgroundColor: "#141413", padding: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T weight="semibold" style={{ fontSize: 16 }}>
              Învață cum vorbești
            </T>
            <T style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: C.muted }}>
              Fulger se personalizează singur după cum vorbești cu el: preia tonul tău, cuvintele tale, cât de scurt scrii și felul în care reacționezi. Cu cât vorbiți mai mult, cu atât sună mai mult ca tine.
            </T>
          </View>
          <Toggle
            on={invata}
            label="Învață cum vorbești"
            onChange={() => {
              lin();
              upd({ invata: !invata });
            }}
          />
        </View>
        {invata ? <Invatat /> : <T style={{ marginTop: 12, fontSize: 13, color: "#8C8C85" }}>Oprit: nu mai învață și nu folosește ce a prins.</T>}
      </View>

      <Label>PE CE E SPECIALIZAT</Label>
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
              style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: "center", borderWidth: 1, borderColor: on ? C.lime : C.edge, backgroundColor: on ? C.lime : "transparent" }}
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
      <T style={{ color: C.dim, fontSize: 13, marginTop: -4, marginBottom: 10 }}>Ce vrei să știe despre tine, ca să nu-i explici de fiecare dată.</T>
      <TextInput
        value={p.about}
        onChangeText={(about) => upd({ about })}
        multiline
        maxLength={1500}
        placeholder={tr("Ex: Mă numesc Andrei, am o firmă de instalații electrice și lucrez mult pe teren.")}
        placeholderTextColor={C.dim}
        accessibilityLabel={tr("Despre tine")}
        style={field}
      />

      <Label>CÂT DE LUNG RĂSPUNDE</Label>
      <Segments label="Lungime" options={LENGTH.map((l) => ({ v: l.id as string, label: l.label }))} value={p.length} onChange={(length) => upd({ length })} />

      <Label>CUM ÎȚI VORBEȘTE</Label>
      <Segments label="Ton" options={TONE.map((t) => ({ v: t.id as string, label: t.label }))} value={p.tone} onChange={(tone) => upd({ tone })} />

      <Label>STILUL MEU</Label>
      <T style={{ color: C.dim, fontSize: 13, marginTop: -4, marginBottom: 6 }}>Scrie cum ai zice tu. Fulger o să vorbească exact așa, ca tine.</T>
      <View style={{ gap: 16 }}>
        {STYLE.map((st) => (
          <View key={st.id}>
            <T weight="medium" style={{ fontSize: 14, marginTop: 8 }}>
              {st.label}
            </T>
            <T style={{ fontSize: 12, color: "#8C8C85", marginTop: 2, marginBottom: 8 }}>{st.hint}</T>
            <TextInput
              value={p.style?.[st.id] ?? ""}
              onChangeText={(v) => upd({ style: { ...p.style, [st.id]: v } })}
              multiline
              maxLength={600}
              placeholder={tr(st.ex)}
              placeholderTextColor={C.dim}
              accessibilityLabel={tr(st.label)}
              style={{ ...field, minHeight: 72 }}
            />
          </View>
        ))}
      </View>

      <Label>ALTCEVA</Label>
      <T style={{ color: C.dim, fontSize: 13, marginTop: -4, marginBottom: 10 }}>Orice regulă a ta, cu vorbele tale.</T>
      <TextInput
        value={p.extra}
        onChangeText={(extra) => upd({ extra })}
        multiline
        maxLength={1500}
        placeholder={tr("Ex: Spune-mi pe nume. Când îți cer o ofertă, dă-mi direct prețul.")}
        placeholderTextColor={C.dim}
        accessibilityLabel={tr("Altceva")}
        style={field}
      />
    </Page>
  );
}
