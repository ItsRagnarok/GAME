// Chogni: comutatorul mare pentru tot ce-ți scrie Fulger singur. Ca pe site: se salvează singur, la o clipă după ultima schimbare.
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, TextInput, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { CHOGNI_DEFAULT, FEL, ORE, TACERE, incarcaChogni, incearcaAcum, salveazaChogni, type ChogniForm } from "@/lib/chogni";
import { titleOf } from "@/lib/conv";
import { get, useStore, type ConvId } from "@/lib/store";
import { C, F, useAccent } from "@/lib/theme";
import { Bolt, Icon } from "@/ui/Bolt";
import { CHEV, Chip, Sectiune, lin, useReduceMotion } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { Button, T, Toggle } from "@/ui/kit";

type Citeste = "tot" | "subiect" | "conv";
type Rand = "" | "cand" | "cit" | "fel" | "tac";

const pad = (n: number) => String(n).padStart(2, "0");
const oreText = (n: number) => (n === 1 ? "oră" : "ore");

/** Ora fixă, cu plus și minus (ore și minute din 5 în 5). */
function OraFixa({ ora, onChange }: { ora: string; onChange: (o: string) => void }) {
  const [h, m] = ora.split(":").map(Number);
  const pune = (nh: number, nm: number) => onChange(`${pad((nh + 24) % 24)}:${pad((nm + 60) % 60)}`);
  const pas = (label: string, plus: boolean, fn: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        fn();
      }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "#2A2A28" : "#1C1C1B", borderWidth: 1, borderColor: C.edge })}
    >
      <Icon d={plus ? "M12 6v12M6 12h12" : "M6 12h12"} size={18} color={C.soft} />
    </Pressable>
  );
  const coloana = (val: string, eticheta: string, minus: () => void, plus: () => void, cat: number, alege: (v: number) => void) => (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={eticheta}
      accessibilityValue={{ text: val }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === "increment" ? alege(cat + 1) : alege(cat - 1))}
      style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
    >
      {pas(`Scade ${eticheta.toLowerCase()}`, false, minus)}
      <T weight="semibold" style={{ fontSize: 26, minWidth: 40, textAlign: "center", fontVariant: ["tabular-nums"] }}>
        {val}
      </T>
      {pas(`Crește ${eticheta.toLowerCase()}`, true, plus)}
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 10, borderRadius: 18, borderWidth: 1, borderColor: C.edge, backgroundColor: "#1C1C1B" }}>
      {coloana(pad(h), "Ora", () => pune(h - 1, m), () => pune(h + 1, m), h, (v) => pune(v, m))}
      <T weight="semibold" style={{ fontSize: 26, color: C.dim }}>
        :
      </T>
      {coloana(pad(m), "Minutul", () => pune(h, m % 5 ? m - (m % 5) : m - 5), () => pune(h, m % 5 ? m + 5 - (m % 5) : m + 5), m, (v) => pune(h, v))}
    </View>
  );
}

/** Cardul mare: e treaz sau doarme. Lumina din colț apare lin când îl pornești. */
function Card({ f, next, onToggle }: { f: ChogniForm; next: string; onToggle: () => void }) {
  const acc = useAccent();
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(f.on ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) v.setValue(f.on ? 1 : 0);
    else Animated.timing(v, { toValue: f.on ? 1 : 0, duration: 320, useNativeDriver: true }).start();
  }, [f.on, reduce, v]);
  return (
    <View style={{ borderRadius: 24, borderWidth: 1, borderColor: "#23231F", backgroundColor: "#151514", padding: 18, overflow: "hidden" }}>
      <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: v }}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="g" cx="100%" cy="0%" rx="120%" ry="90%" fx="100%" fy="0%">
              <Stop offset="0" stopColor={acc} stopOpacity={0.2} />
              <Stop offset="0.6" stopColor={acc} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#g)" />
        </Svg>
      </Animated.View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14 }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: f.on ? acc : "#242422" }}>
          <Bolt size={24} color={f.on ? C.onLime : C.dim} />
        </View>
        <View style={{ flex: 1 }}>
          <T weight="semibold" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 27 }}>
            {f.on ? "E treaz" : "Doarme"}
          </T>
          <T style={{ marginTop: 4, fontSize: 13.5, lineHeight: 19, color: C.muted }}>
            {f.on ? "Îți scrie singur când are ceva util de spus." : "Nu-ți scrie și nu te sună singur. Îți răspunde doar când îi scrii tu."}
          </T>
        </View>
        <Toggle on={f.on} onChange={onToggle} label="Chogni pornit" />
      </View>
      {f.on && (
        <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
          {[
            ["Următoarea", next],
            ["Ritmul", f.mod === "ora" ? "o dată pe zi" : `la ${f.ore} ${oreText(f.ore)}`],
          ].map(([k, val]) => (
            <View key={k} style={{ flex: 1, borderRadius: 16, backgroundColor: "rgba(0,0,0,.3)", padding: 14 }}>
              <T style={{ fontSize: 12, color: C.dim }}>{k}</T>
              <T weight="semibold" style={{ marginTop: 2, fontSize: 16, fontVariant: ["tabular-nums"] }}>
                {val}
              </T>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function Chogni() {
  const salvat = useStore((a) => a.chogni);
  const convs = useStore((a) => a.convs);
  const activeConv = useStore((a) => a.conv);
  const titluri = useStore((a) => a.convs.map((c) => (c === a.conv ? titleOf(a.chat.messages) : titleOf(a.others[c]?.messages ?? []))).join("\u0000"));
  const nextCheckAt = useStore((a) => a.chat.nextCheckAt);
  const note0 = useStore((a) => a.chat.note);
  const hasMsgs = useStore((a) => a.chat.messages.length > 0);
  const [saved, setSaved] = useState<ChogniForm>(salvat ?? CHOGNI_DEFAULT);
  const [f, setF] = useState<ChogniForm>(salvat ?? CHOGNI_DEFAULT);
  const [gata, setGata] = useState(!!salvat);
  const two = convs.length > 1;
  const [cit, setCit] = useState<Citeste>(f.conv && two ? "conv" : f.subiect ? "subiect" : "tot");
  const [busy, setBusy] = useState<"" | "save" | "try">("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<Rand>("");
  const set = (patch: Partial<ChogniForm>) => setF((x) => ({ ...x, ...patch }));
  const nume = titluri.split("\u0000");
  const titlu = (c: ConvId) => nume[convs.indexOf(c)] || "Conversație";

  useEffect(() => {
    void incarcaChogni().then((r) => {
      if (!r.ok) {
        setErr(r.error);
        if (!get().chogni) return;
      } else {
        const v = { ...r.d };
        if (v.conv && !get().convs.includes(v.conv)) v.conv = "";
        setF(v);
        setSaved(v);
        setCit(v.conv && get().convs.length > 1 ? "conv" : v.subiect ? "subiect" : "tot");
      }
      setGata(true);
    });
  }, []);

  const pickedConv: "" | ConvId = cit === "conv" && two ? f.conv || activeConv : "";
  const form: ChogniForm = {
    ...f,
    subiect: cit === "subiect" ? f.subiect.trim() : "",
    conv: pickedConv,
    scrieIn: pickedConv || (f.conv === "" ? f.scrieIn : activeConv),
  };
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const when = form.mod === "interval" ? `din ${form.ore} în ${form.ore} ${oreText(form.ore)}` : `zilnic la ${form.ora}`;

  async function save() {
    setBusy("save");
    setErr("");
    setNote("");
    const v = { ...form, scrieIn: form.conv || activeConv };
    const starting = v.on && (!saved.on || v.mod !== saved.mod || v.ora !== saved.ora || v.ore !== saved.ore);
    const r = await salveazaChogni(v);
    if (!r.ok) {
      setErr(r.error);
      setBusy("");
      return;
    }
    setSaved(v);
    setF(v);
    if (!v.on) {
      setNote("Chogni e oprit. Fulger nu-ți mai scrie singur.");
      setBusy("");
      return;
    }
    // pornește de acum: prima privire o face pe loc, nu de mâine
    if (starting) {
      setBusy("try");
      setNote("Pornit. Se uită acum prima dată…");
      const first = await incearcaAcum(v);
      setNote(`Pornit, ${when}. ${first.ok ? first.d : ""}`.trim());
    }
    setBusy("");
  }

  async function tryNow() {
    setBusy("try");
    setErr("");
    setNote("");
    const r = await incearcaAcum({ ...form, scrieIn: form.conv || activeConv });
    if (r.ok) {
      setNote(r.d);
      if (r.d === "Ți-a scris în chat.") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else setErr(r.error);
    setBusy("");
  }

  // se salvează singur, la o clipă după ultima schimbare
  const key = JSON.stringify(form);
  useEffect(() => {
    if (!gata || !changed || busy || (cit === "subiect" && !f.subiect.trim())) return;
    const t = setTimeout(() => void save(), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, busy, changed, gata]);

  const next = (() => {
    const now = new Date();
    if (form.mod === "ora") {
      const [h, m] = form.ora.split(":").map(Number);
      const today = now.getHours() * 60 + now.getMinutes() < h * 60 + m;
      return `${today ? "azi" : "mâine"}, ${form.ora}`;
    }
    if (form.ore !== 1) return `peste cel mult ${form.ore} ore`;
    const h = now.getHours() + 1;
    return h >= 8 && h <= 22 ? `${pad(h)}:00` : "mâine, 08:00";
  })();
  const citLabel = cit === "subiect" ? f.subiect.trim() || "un subiect" : cit === "conv" && two ? titlu(f.conv || activeConv) : "tot ce ați vorbit";
  const tacLabel = f.tacere ? `după ${TACERE.find((x) => x.v === f.tacere)?.label}` : "nu scrie";
  // Ce face „când taci” chiar acum, în telefon (ca în Setări înainte).
  const status = !f.on || !f.tacere
    ? null
    : [
        note0,
        nextCheckAt ? `Următoarea verificare: ${nextCheckAt <= Date.now() ? "acum" : `la ${new Date(nextCheckAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}`}.` : hasMsgs ? "Nu mai verifică până îi scrii tu." : "Începe după primul tău mesaj.",
      ]
        .filter(Boolean)
        .join(" ");

  const comuta = (k: Rand) => {
    lin();
    setOpen((o) => (o === k ? "" : k));
  };
  const row = (k: Rand, title: string, value: string, body: ReactNode) => (
    <View key={k} style={k !== "cand" ? { borderTopWidth: 1, borderTopColor: C.line } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open === k }}
        accessibilityLabel={`${title}: ${value}`}
        onPress={() => comuta(k)}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: 16, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
      >
        <T style={{ flex: 1, fontSize: 15.5 }}>{title}</T>
        <T numberOfLines={1} style={{ maxWidth: "48%", fontSize: 14, color: C.muted }}>
          {value}
        </T>
        <View style={{ transform: [{ rotate: open === k ? "90deg" : "0deg" }] }}>
          <Icon d={CHEV} size={17} color="#6E6E68" />
        </View>
      </Pressable>
      {open === k && <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>{body}</View>}
    </View>
  );
  const chips = (label: string, children: ReactNode) => (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
  const mic = (t: string) => <T style={{ fontSize: 12.5, lineHeight: 18, color: C.dim }}>{t}</T>;

  return (
    <Page
      title="Chogni"
      footer={
        <View style={{ gap: 10 }}>
          {(note || err) && (
            <T accessibilityLiveRegion="polite" style={{ textAlign: "center", fontSize: 13, lineHeight: 18, color: err ? "#FF8A7A" : C.lime }}>
              {err || note}
            </T>
          )}
          {f.on && (
            <Button kind="ghost" disabled={!!busy || !gata} onPress={() => void tryNow()} style={{ minHeight: 52, borderRadius: 16, backgroundColor: "#171716" }}>
              {busy === "try" ? "Se gândește…" : "Încearcă acum"}
            </Button>
          )}
        </View>
      }
    >
      <View style={{ marginTop: 8 }}>
        <Card f={f} next={next} onToggle={() => set({ on: !f.on })} />
      </View>

      {f.on && (
        <>
          <Sectiune>Cum lucrează</Sectiune>
          <View style={{ borderRadius: 20, borderWidth: 1, borderColor: "#1F1F1E", backgroundColor: "#151514", overflow: "hidden" }}>
            {row(
              "cand",
              "Se trezește",
              form.mod === "ora" ? `la ${form.ora}` : `la ${form.ore} ${oreText(form.ore)}`,
              <>
                {chips(
                  "Când se trezește",
                  <>
                    {ORE.filter((h) => h <= 8).map((h) => (
                      <Chip key={h} on={f.mod === "interval" && f.ore === h} label={h === 1 ? "1 oră" : `${h} ore`} onPress={() => set({ mod: "interval", ore: h })} />
                    ))}
                    <Chip on={f.mod === "ora"} label="La o oră fixă" onPress={() => set({ mod: "ora" })} />
                  </>,
                )}
                {f.mod === "ora" && <OraFixa ora={f.ora} onChange={(ora) => set({ ora })} />}
                {mic(f.mod === "ora" ? "O dată pe zi, la ora României." : "Noaptea (22–8) doarme.")}
              </>,
            )}
            {row(
              "cit",
              "Citește",
              citLabel,
              <>
                {chips(
                  "Ce citește",
                  <>
                    <Chip on={cit === "tot"} label="Tot" onPress={() => setCit("tot")} />
                    <Chip on={cit === "subiect"} label="Un subiect" onPress={() => setCit("subiect")} />
                    {two && <Chip on={cit === "conv"} label="O conversație" onPress={() => setCit("conv")} />}
                  </>,
                )}
                {cit === "subiect" && (
                  <TextInput
                    value={f.subiect}
                    onChangeText={(t) => set({ subiect: t.slice(0, 120) })}
                    placeholder="ex: sala, banii, mutarea"
                    placeholderTextColor="#6E6E68"
                    accessibilityLabel="Subiectul"
                    returnKeyType="done"
                    style={{ minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#1C1C1B", paddingHorizontal: 16, color: C.text, fontFamily: F.regular, fontSize: 16 }}
                  />
                )}
                {cit === "conv" &&
                  two &&
                  chips(
                    "Conversația",
                    convs.map((c) => <Chip key={c} on={(f.conv || activeConv) === c} label={titlu(c)} onPress={() => set({ conv: c })} />),
                  )}
              </>,
            )}
            {row(
              "fel",
              "Vine cu",
              FEL.find((x) => x.id === f.fel)?.label ?? "",
              chips(
                "Cu ce vine",
                FEL.map((x) => <Chip key={x.id} on={f.fel === x.id} label={x.label} onPress={() => set({ fel: x.id })} />),
              ),
            )}
            {row(
              "tac",
              "Când taci",
              tacLabel,
              <>
                {chips(
                  "Când taci",
                  TACERE.map((x) => <Chip key={x.v} on={f.tacere === x.v} label={x.label} onPress={() => set({ tacere: x.v })} />),
                )}
                {mic("Dacă nu-i mai răspunzi atâta timp, decide singur dacă merită să-ți scrie.")}
                {status ? mic(status) : null}
              </>,
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 15.5 }}>Te poate suna</T>
                <T style={{ marginTop: 2, fontSize: 12.5, lineHeight: 17, color: C.dim }}>Doar când chiar contează, între 9 și 21, cel mult o dată pe zi.</T>
              </View>
              <Toggle on={f.suna} onChange={() => set({ suna: !f.suna })} label="Te poate suna" />
            </View>
          </View>
          <T style={{ marginTop: 12, paddingHorizontal: 4, fontSize: 12.5, color: "#6E6E68" }}>{!gata ? "Se încarcă…" : busy === "save" ? "Se salvează…" : "Se salvează singur."}</T>
        </>
      )}
    </Page>
  );
}
