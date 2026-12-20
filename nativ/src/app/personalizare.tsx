// Personalizează (ca pe site): învață cum vorbești, pe ce e specializat, despre tine, cum îți răspunde, stilul tău și alte reguli.
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { stilInvatat, uitaStilul } from "@/lib/legatura";
import { FOCUS, LENGTH, STYLE, TONE, cleanProfile, type Profile, type StyleKey } from "@/lib/profil";
import { get, set } from "@/lib/store";
import { C, F, alfa, useAccent } from "@/lib/theme";
import { Chevron, lin } from "@/ui/Grup";
import { Page, Titlu } from "@/ui/Page";
import { Segments, T, Toggle } from "@/ui/kit";
import { tr } from "@/lib/limba";

/** Un câmp de scris (ca pe site): 16px, marginea în culoarea temei cât scrii în el. Se redesenează doar când i se schimbă textul. */
const Camp = memo(function Camp({ id, value, onChange, placeholder, label, max, mic }: { id: string; value: string; onChange: (id: string, v: string) => void; placeholder: string; label: string; max: number; mic?: boolean }) {
  const acc = useAccent();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(id, v)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      multiline
      maxLength={max}
      placeholder={tr(placeholder)}
      placeholderTextColor={C.dim}
      accessibilityLabel={tr(label)}
      selectionColor={acc}
      style={{
        minHeight: mic ? 72 : 96,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: focus ? acc : C.edge,
        backgroundColor: C.card,
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 12,
        color: C.text,
        fontFamily: F.regular,
        fontSize: 16,
        lineHeight: 23,
        textAlignVertical: "top",
      }}
    />
  );
});

/** Ce a prins Fulger din felul tău de a vorbi (ca pe site): lista și „Uită tot ce a învățat”. */
const Invatat = memo(function Invatat() {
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
        <Chevron open={open} size={18} color="#6E6E68" />
      </Pressable>
      {open && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}>
          <View style={{ gap: 6 }}>
            {list.map((t) => (
              <View key={t} style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ marginTop: 7, width: 4, height: 4, borderRadius: 2, backgroundColor: acc }} />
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
            style={{ minHeight: 44, justifyContent: "center", marginTop: 8 }}
          >
            <T weight="medium" style={{ fontSize: 13, color: "#FF8A7A" }}>
              {sure ? "Sigur? Atinge din nou" : "Uită tot ce a învățat"}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
});

/** „Pe ce e specializat”: explicația alegerii sus, alegerile dedesubt (ca pe site). */
const Specializare = memo(function Specializare({ focus, onPick }: { focus: string; onPick: (id: string) => void }) {
  useAccent();
  const ales = FOCUS.find((f) => f.id === focus) ?? FOCUS[0];
  return (
    <View>
      <Titlu title="Pe ce e specializat" hint={ales.hint} />
      <View accessibilityRole="radiogroup" accessibilityLabel={tr("Pe ce e specializat")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {FOCUS.map((f) => {
          const on = focus === f.id;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityHint={tr(f.hint)}
              onPress={() => onPick(f.id)}
              style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: "center", borderWidth: 1, borderColor: on ? C.lime : C.edge, backgroundColor: on ? C.lime : pressed ? "#1E1E1D" : C.card })}
            >
              <T weight="medium" style={{ fontSize: 14, color: on ? C.onLime : C.text }}>
                {f.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

/** „Cum îți răspunde”: lungimea, apoi tonul (ca pe site). */
const Raspuns = memo(function Raspuns({ length, tone, onLength, onTone }: { length: string; tone: string; onLength: (v: string) => void; onTone: (v: string) => void }) {
  return (
    <View>
      <Titlu title="Cum îți răspunde" hint="Lungime" />
      <Segments label="Lungime" options={LENGTH.map((l) => ({ v: l.id as string, label: l.label }))} value={length} onChange={onLength} />
      <T style={{ marginTop: 16, marginBottom: 12, fontSize: 13, color: C.muted }}>Ton</T>
      <Segments label="Ton" options={TONE.map((t) => ({ v: t.id as string, label: t.label }))} value={tone} onChange={onTone} />
    </View>
  );
});

export default function Personalizare() {
  const acc = useAccent();
  const [salvat] = useState(() => JSON.stringify(get().profile));
  const [p, setP] = useState<Profile>(get().profile);
  const changed = useMemo(() => JSON.stringify(p) !== salvat, [p, salvat]);
  const invata = p.invata !== false;

  // Funcțiile de schimbare rămân aceleași de la o literă la alta, ca bucățile care nu s-au schimbat să nu se redeseneze.
  const camp = useCallback((id: string, v: string) => setP((x) => ({ ...x, [id]: v })), []);
  const stil = useCallback((id: string, v: string) => setP((x) => ({ ...x, style: { ...x.style, [id as StyleKey]: v } })), []);
  const alegeFocus = useCallback((focus: string) => setP((x) => ({ ...x, focus })), []);
  const alegeLungime = useCallback((length: string) => setP((x) => ({ ...x, length })), []);
  const alegeTon = useCallback((tone: string) => setP((x) => ({ ...x, tone })), []);

  return (
    <Page
      title="Personalizează"
      footer={
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !changed }}
          disabled={!changed}
          onPress={() => {
            set({ profile: cleanProfile(p), ahead: null });
            router.back();
          }}
          style={({ pressed }) => ({ minHeight: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: changed ? acc : "#242422", opacity: pressed ? 0.85 : 1 })}
        >
          <T weight="semibold" style={{ fontSize: 16, color: changed ? C.onLime : C.dim }}>
            {changed ? "Salvează" : "Salvat"}
          </T>
        </Pressable>
      }
    >
      <View style={{ gap: 28 }}>
        <View style={{ borderRadius: 18, borderWidth: 1, borderColor: alfa(acc, 0.3), backgroundColor: "#141413", padding: 16 }}>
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
                setP((x) => ({ ...x, invata: x.invata === false }));
              }}
            />
          </View>
          {invata ? <Invatat /> : <T style={{ marginTop: 12, fontSize: 13, color: "#8C8C85" }}>Oprit: nu mai învață și nu folosește ce a prins.</T>}
        </View>

        <Specializare focus={p.focus} onPick={alegeFocus} />

        <View>
          <Titlu title="Despre tine" hint="Ce vrei să știe despre tine, ca să nu-i explici de fiecare dată." />
          <Camp id="about" value={p.about} onChange={camp} max={1500} label="Despre tine" placeholder="Ex: Mă numesc Andrei, am o firmă de instalații electrice și lucrez mult pe teren." />
        </View>

        <Raspuns length={p.length} tone={p.tone} onLength={alegeLungime} onTone={alegeTon} />

        <View>
          <Titlu title="Stilul meu" hint="Scrie cum ai zice tu. Fulger o să vorbească exact așa, ca tine." />
          <View style={{ gap: 16 }}>
            {STYLE.map((st) => (
              <View key={st.id}>
                <T weight="medium" style={{ fontSize: 14, marginBottom: 6 }}>
                  {st.label}
                </T>
                <T style={{ fontSize: 12, color: "#8C8C85", marginBottom: 8 }}>{st.hint}</T>
                <Camp id={st.id} value={p.style?.[st.id] ?? ""} onChange={stil} max={600} label={st.label} placeholder={st.ex} mic />
              </View>
            ))}
          </View>
        </View>

        <View>
          <Titlu title="Altceva" hint="Orice regulă a ta, cu vorbele tale." />
          <Camp id="extra" value={p.extra} onChange={camp} max={1500} label="Altceva" placeholder="Ex: Spune-mi pe nume. Când îți cer o ofertă, dă-mi direct prețul." />
        </View>
      </View>
    </Page>
  );
}
