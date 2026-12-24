// Fila „Postări” din admin: clipurile din Fișiere, puse la rând pe Instagram. Pleacă singure, la ora lor, doar cele aprobate.
// Serverul le trimite (src/lib/postari.ts), deci pleacă și cu telefonul închis.
import DateTimePicker from "@react-native-community/datetimepicker";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Animated, AppState, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { incarca as incarcaFisiere, fel, leg, useFisiere } from "@/admin/FisiereDate";
import { Miniatura } from "@/admin/Miniatura";
import { cuSesiune } from "@/lib/api";
import { cereJson } from "@/lib/cont";
import type { Post, StarePost as Stare } from "@/lib/insta";
import { C, F, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon } from "@/ui/Bolt";
import { Chip, lin, useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";

type Cont = { legat: boolean; nume?: string; eroare?: string };

const API = "/api/fulger/postari";
const BIFA = "M5 12.5l4.5 4.5L19 7.5";
const X = "M6 6l12 12M18 6L6 18";
const ZI = 86_400_000;
let tinut: { postari: Post[]; cont: Cont } | null = null;

const zero = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const ora = (t: number) => `${String(new Date(t).getHours()).padStart(2, "0")}:${String(new Date(t).getMinutes()).padStart(2, "0")}`;
export const cand = (t: number) => {
  const z = Math.round((zero(t) - zero(Date.now())) / ZI);
  const d = new Date(t);
  const zile = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"], luni = ["ian.", "feb.", "mar.", "apr.", "mai", "iun.", "iul.", "aug.", "sept.", "oct.", "nov.", "dec."];
  return `${z === 0 ? "azi" : z === 1 ? "mâine" : z === -1 ? "ieri" : `${z > 1 && z < 7 ? `${zile[d.getDay()]}, ` : ""}${d.getDate()} ${luni[d.getMonth()]}`}, ${ora(t)}`;
};
const ramas = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), z = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return z ? `${z} ${z === 1 ? "zi" : "zile"} și ${h} h` : h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m}:${String(s % 60).padStart(2, "0")}`;
};
const STARI: Record<Stare, { t: string; fel: "da" | "atentie" | "rau" | "mut" }> = {
  ciorna: { t: "De aprobat", fel: "atentie" },
  aprobat: { t: "Aprobată", fel: "da" },
  urca: { t: "Pleacă acum", fel: "da" },
  publica: { t: "Pleacă acum", fel: "da" },
  postat: { t: "Postată", fel: "mut" },
  eroare: { t: "N-a plecat", fel: "rau" },
};

/** Eticheta; când se schimbă starea, „ștampila” se așază cu un mic salt. */
export function Stampila({ stare }: { stare: Stare }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(1)).current;
  const vechi = useRef(stare);
  useEffect(() => {
    if (vechi.current === stare) return;
    vechi.current = stare;
    if (still) return;
    v.setValue(1.7);
    Animated.spring(v, { toValue: 1, friction: 5, tension: 190, useNativeDriver: true }).start();
  }, [stare, still, v]);
  const s = STARI[stare];
  const [c, bg] = s.fel === "da" ? [acc, amesteca(acc, 0.16)] : s.fel === "atentie" ? ["#FFC876", "#3A2E12"] : s.fel === "rau" ? ["#FFB4AB", "#3A1714"] : [C.muted, "#22221F"];
  return (
    <Animated.View style={{ transform: [{ scale: v }], borderRadius: 13, backgroundColor: bg, paddingHorizontal: 11, paddingVertical: 5 }}>
      <T weight="semibold" style={{ fontSize: 13, color: c }}>
        {s.t}
      </T>
    </Animated.View>
  );
}

const urlPoza = (id: string, k: number) => cuSesiune(`${API}/poza?id=${id}&k=${k}`);
/** Miniatura unei postări: cadrul din clip sau prima poză. */
export function MiniPost({ p, w, h }: { p: Post; w: number; h: number }) {
  if (p.fisier) return <Miniatura id={p.fisier} w={w} h={h} />;
  return <Image source={urlPoza(p.id, 0)} resizeMode="cover" fadeDuration={150} style={{ width: w, height: h, borderRadius: 10, backgroundColor: "#1E1E1D" }} accessibilityIgnoresInvertColors />;
}
/** Pozele postării, una lângă alta. */
function Poze({ p, h }: { p: Post; h: number }) {
  const w = Math.round(h * (p.raport ?? 1));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, flexGrow: 1, justifyContent: "center" }}>
      {Array.from({ length: p.poze ?? 0 }, (_, k) => (
        <Image key={k} source={urlPoza(p.id, k)} resizeMode="cover" style={{ width: w, height: h, borderRadius: 18, backgroundColor: "#1E1E1D" }} accessibilityIgnoresInvertColors />
      ))}
    </ScrollView>
  );
}

/** Ziua și ora la care pleacă. 0 = acum. */
export function CandPleaca({ la, onSchimba, fundal = C.bg }: { la: number; onSchimba: (t: number) => void; fundal?: string }) {
  const acc = useAccent();
  const [alege, setAlege] = useState<"date" | "time" | null>(null);
  const [desc, setDesc] = useState(la > 0);
  const v = new Date(la || Date.now() + 3600_000);
  const text = (t: string, f: () => void) => (
    <Pressable accessibilityRole="button" onPress={f} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 10 }}>
      <T weight="semibold" style={{ fontSize: 16, color: acc }}>
        {t}
      </T>
    </Pressable>
  );
  return (
    <View style={{ minHeight: 56, borderRadius: 18, backgroundColor: fundal, paddingLeft: 14, paddingRight: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <T style={{ fontSize: 16 }}>Când pleacă</T>
      {!desc && !la ? (
        text("Acum", () => {
          setDesc(true);
          onSchimba(v.getTime());
        })
      ) : Platform.OS === "ios" ? (
        <DateTimePicker value={v} mode="datetime" display="compact" minimumDate={new Date()} themeVariant="dark" accentColor={acc} locale="ro-RO" onChange={(_, d) => d && onSchimba(d.getTime())} />
      ) : (
        text(cand(v.getTime()), () => setAlege("date"))
      )}
      {alege ? (
        <DateTimePicker
          value={v}
          mode={alege}
          is24Hour
          minimumDate={alege === "date" ? new Date() : undefined}
          onChange={(e, d) => {
            const era = alege;
            setAlege(null);
            if (e.type !== "set" || !d) return;
            onSchimba(d.getTime());
            if (era === "date") setTimeout(() => setAlege("time"), 50);
          }}
        />
      ) : null}
    </View>
  );
}

/** Clipul, mut și în buclă. */
function Clip({ fisier, w, h, raza, butoane }: { fisier: string; w: number; h: number; raza: number; butoane?: boolean }) {
  const p = useVideoPlayer(useMemo(() => cuSesiune(leg({ id: fisier })), [fisier]), (x) => {
    x.loop = true;
    x.muted = !butoane;
    if (!butoane) {
      x.audioMixingMode = "mixWithOthers";
      x.play();
    }
  });
  const [gata, setGata] = useState(false);
  return (
    <View style={{ width: w, height: h, borderRadius: raza, overflow: "hidden", backgroundColor: "#000" }}>
      <VideoView player={p} nativeControls={!!butoane} allowsPictureInPicture={false} contentFit="cover" onFirstFrameRender={() => setGata(true)} style={{ width: w, height: h }} />
      {gata ? null : (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <Miniatura id={fisier} w={w} h={h} raza={raza} />
        </View>
      )}
    </View>
  );
}

function Urmatoarea({ p, onPress }: { p: Post; onPress: () => void }) {
  const acc = useAccent();
  const [acum, setAcum] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAcum(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const pleaca = p.stare !== "aprobat" || p.la <= acum;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Următoarea: ${p.titlu}, ${cand(p.la)}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", gap: 16, borderRadius: 26, padding: 14, backgroundColor: C.card, opacity: pressed ? 0.85 : 1 })}>
      {p.fisier ? <Clip key={p.fisier} fisier={p.fisier} w={124} h={220} raza={16} /> : <MiniPost p={p} w={124} h={155} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="semibold" style={{ fontSize: 13.5, color: acc }}>
          {pleaca ? "Pleacă acum" : "Pleacă singură în"}
        </T>
        {pleaca ? (
          <ActivityIndicator color={acc} style={{ alignSelf: "flex-start", marginVertical: 8 }} />
        ) : (
          <T weight="bold" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.8, fontVariant: ["tabular-nums"] }}>
            {ramas(p.la - acum)}
          </T>
        )}
        <T weight="semibold" numberOfLines={1} brut style={{ marginTop: 6, fontSize: 16 }}>
          {p.titlu}
        </T>
        <T numberOfLines={4} brut style={{ marginTop: 3, fontSize: 13.5, lineHeight: 19, color: C.soft }}>
          {p.text || "Fără text"}
        </T>
        <View style={{ flex: 1 }} />
        <T style={{ fontSize: 13.5, color: C.muted, fontVariant: ["tabular-nums"] }}>{cand(p.la)}</T>
      </View>
    </Pressable>
  );
}

export const Mare = ({ children, onPress, gol, disabled }: { children: string; onPress: () => void; gol?: boolean; disabled?: boolean }) => {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ flex: gol ? undefined : 1, minHeight: 52, borderRadius: 26, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", backgroundColor: gol ? "#2A2A28" : acc, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 })}
    >
      <T weight="bold" style={{ fontSize: 16, color: gol ? C.text : C.onLime }}>
        {children}
      </T>
    </Pressable>
  );
};

/** Foaia de jos, trasă peste ecran. */
function Foaie({ titlu, onInchide, children, jos }: { titlu: string; onInchide: () => void; children: ReactNode; jos: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onInchide}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1, backgroundColor: "#141413" }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 10, paddingTop: Platform.OS === "ios" ? 14 : ins.top + 8, paddingBottom: 8 }}>
          <T weight="bold" accessibilityRole="header" numberOfLines={1} brut style={{ flex: 1, fontSize: 22, letterSpacing: -0.5 }}>
            {titlu}
          </T>
          <Pressable accessibilityRole="button" accessibilityLabel="Închide" onPress={onInchide} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
            <Icon d={X} size={22} width={2} color={C.muted} />
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 14 }}>
          {children}
        </ScrollView>
        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(ins.bottom, 14) }}>{jos}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Editeaza({ p, legat, onInchide, onGata }: { p: Post; legat: boolean; onInchide: () => void; onGata: (l: Post[]) => void }) {
  const [text, setText] = useState(p.text);
  const [la, setLa] = useState(p.la > Date.now() ? p.la : Date.now() + 3600_000);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const sePoate = p.stare === "ciorna" || p.stare === "aprobat" || p.stare === "eroare";
  const trimite = async (metoda: "PATCH" | "DELETE", body?: object) => {
    setBusy(true);
    setErr("");
    const r = await cereJson<{ postari: Post[] }>(metoda === "DELETE" ? `${API}?id=${p.id}` : API, { method: metoda, ...(body ? { body: { id: p.id, ...body } } : {}) });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    void vibreaza(metoda === "DELETE" ? "sterge" : "pocnet");
    onGata(r.d.postari);
  };
  const scoate = () =>
    Alert.alert(p.stare === "postat" ? "O scoți din listă?" : "Scoți postarea de la rând?", p.stare === "postat" ? "Pe Instagram rămâne." : p.fisier ? "Clipul rămâne în Fișiere." : "Pozele rămân la tine în telefon.", [
      { text: "Nu", style: "cancel" },
      { text: "Scoate", style: "destructive", onPress: () => void trimite("DELETE") },
    ]);
  const acum = () =>
    Alert.alert("O postezi acum pe Instagram?", "Apare pe contul tău în câteva minute.", [
      { text: "Nu", style: "cancel" },
      { text: "Postează acum", onPress: () => void trimite("PATCH", { text, la, aproba: true, acum: true }) },
    ]);
  return (
    <Foaie
      titlu={p.titlu}
      onInchide={onInchide}
      jos={
        <>
          <Mare gol disabled={busy} onPress={scoate}>
            Scoate
          </Mare>
          {sePoate ? (
            <Mare disabled={busy} onPress={() => void trimite("PATCH", { text, la, aproba: true })}>
              {busy ? "Un moment…" : p.stare === "aprobat" ? "Salvează" : "Aprob"}
            </Mare>
          ) : p.link ? (
            <Mare onPress={() => void Linking.openURL(p.link!)}>Vezi pe Instagram</Mare>
          ) : null}
        </>
      }
    >
      {p.fisier ? (
        <View style={{ alignItems: "center" }}>
          <Clip fisier={p.fisier} w={180} h={320} raza={20} butoane />
        </View>
      ) : (
        <Poze p={p} h={260} />
      )}
      {p.eroare || err ? (
        <T accessibilityRole="alert" style={{ borderRadius: 14, overflow: "hidden", backgroundColor: "#3A1714", color: "#FFB4AB", padding: 12, fontSize: 14, lineHeight: 20 }}>
          {err || p.eroare}
        </T>
      ) : null}
      <View>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={sePoate}
          multiline
          scrollEnabled={false}
          maxLength={2200}
          placeholder="Textul postării"
          placeholderTextColor="#8A8A83"
          accessibilityLabel="Textul postării"
          style={{ minHeight: 150, borderRadius: 18, backgroundColor: C.bg, color: C.text, padding: 14, fontSize: 16, lineHeight: 22, fontFamily: F.regular, textAlignVertical: "top" }}
        />
        <T style={{ alignSelf: "flex-end", marginTop: 4, marginRight: 6, fontSize: 12.5, color: C.dim, fontVariant: ["tabular-nums"] }}>{`${text.length} din 2200`}</T>
      </View>
      {sePoate ? (
        <>
          <CandPleaca la={la} onSchimba={setLa} />
          {legat ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={acum} style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <T weight="semibold" style={{ fontSize: 15, color: C.soft }}>
                Postează acum
              </T>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Foaie>
  );
}

const RITM = [
  { t: "Unul pe zi, 18:00", ore: [18] },
  { t: "Două, 12:00 și 19:00", ore: [12, 19] },
];

function Adauga({ postari, onInchide, onGata }: { postari: Post[]; onInchide: () => void; onGata: (l: Post[]) => void }) {
  const acc = useAccent();
  const { width } = useWindowDimensions();
  const { lista } = useFisiere();
  const clipuri = useMemo(() => (lista ?? []).filter((f) => fel(f) === "video"), [lista]);
  const folosite = useMemo(() => new Set(postari.map((p) => p.fisier)), [postari]);
  const [alese, setAlese] = useState<string[]>([]);
  const [ritm, setRitm] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    void incarcaFisiere();
  }, []);
  const lat = Math.floor((Math.min(width, 600) - 32 - 16) / 3);
  const pune = async () => {
    const ore = RITM[ritm].ore;
    // Prima zi liberă după ce e deja la rând.
    const ultima = Math.max(zero(Date.now()), ...postari.filter((p) => p.stare === "ciorna" || p.stare === "aprobat").map((p) => zero(p.la)));
    const l = alese.map((fisier, i) => {
      const d = new Date(ultima);
      d.setDate(d.getDate() + 1 + Math.floor(i / ore.length));
      d.setHours(ore[i % ore.length], 0, 0, 0);
      return { fisier, la: d.getTime() };
    });
    setBusy(true);
    const r = await cereJson<{ postari: Post[] }>(API, { method: "POST", body: { clipuri: l } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    void vibreaza("pocnet");
    onGata(r.d.postari);
  };
  return (
    <Foaie
      titlu="Alege din Fișiere"
      onInchide={onInchide}
      jos={
        <Mare disabled={!alese.length || busy} onPress={() => void pune()}>
          {busy ? "Un moment…" : alese.length ? `Pune la rând ${alese.length}` : "Alege clipuri"}
        </Mare>
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {RITM.map((r, i) => (
          <Chip key={r.t} on={ritm === i} label={r.t} onPress={() => setRitm(i)} />
        ))}
      </View>
      {err ? <T style={{ color: "#FFB4AB", fontSize: 14 }}>{err}</T> : null}
      {lista === null ? <ActivityIndicator color={acc} /> : clipuri.length ? null : <T style={{ fontSize: 15, color: C.muted }}>Încă niciun clip. Urcă-le în fila Fișiere.</T>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {clipuri.map((f) => {
          const k = alese.indexOf(f.id);
          return (
            <Pressable
              key={f.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: k >= 0 }}
              accessibilityLabel={f.nume}
              onPress={() => {
                void vibreaza("atingere");
                setAlese((a) => (k >= 0 ? a.filter((x) => x !== f.id) : [...a, f.id]));
              }}
              style={{ width: lat, height: Math.round(lat * 1.6), borderRadius: 14, borderWidth: 3, borderColor: k >= 0 ? acc : "transparent", overflow: "hidden" }}
            >
              <Miniatura id={f.id} plin raza={10} />
              {folosite.has(f.id) && k < 0 ? (
                <View style={{ position: "absolute", left: 5, bottom: 5, borderRadius: 9, backgroundColor: "#0E0E0DD9", paddingHorizontal: 8, paddingVertical: 3 }}>
                  <T style={{ fontSize: 12 }}>e la rând</T>
                </View>
              ) : null}
              {k >= 0 ? (
                <View style={{ position: "absolute", right: 5, top: 5, width: 26, height: 26, borderRadius: 13, backgroundColor: acc, alignItems: "center", justifyContent: "center" }}>
                  <T weight="bold" style={{ fontSize: 14, color: C.onLime }}>
                    {String(k + 1)}
                  </T>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Foaie>
  );
}

/** Punctele care unesc postările: la stânga e linia timpului, plină până unde s-a postat. */
function Rand({ p, ultim, onPress }: { p: Post; ultim: boolean; onPress: () => void }) {
  const acc = useAccent();
  const gata = p.stare === "postat";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${p.titlu}, ${cand(p.la)}, ${STARI[p.stare].t}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 86, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 16, alignSelf: "stretch", alignItems: "center" }}>
        <View style={{ position: "absolute", top: 0, bottom: ultim ? "50%" : 0, width: 2, backgroundColor: gata ? acc : "#2A2A28" }} />
        <View style={{ marginTop: 35, width: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: gata ? acc : C.bg, borderWidth: gata ? 0 : 2, borderColor: p.stare === "aprobat" ? acc : p.stare === "eroare" ? "#FF6B5A" : "#4A4A46" }}>{gata ? <Icon d={BIFA} size={10} width={3.4} color={C.onLime} /> : null}</View>
      </View>
      <MiniPost p={p} w={44} h={66} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="medium" numberOfLines={1} brut style={{ fontSize: 16 }}>
          {p.titlu}
        </T>
        <T numberOfLines={1} style={{ marginTop: 2, fontSize: 13.5, color: C.muted, fontVariant: ["tabular-nums"] }}>
          {cand(p.la)}
        </T>
      </View>
      <Stampila stare={p.stare} />
    </Pressable>
  );
}

export function Postari() {
  const [d, setD] = useState(tinut);
  const [eroare, setEroare] = useState("");
  const [editez, setEditez] = useState<string | null>(null);
  const [adaug, setAdaug] = useState(false);
  const pune = useCallback((postari: Post[], cont?: Cont) => {
    lin();
    setD((x) => (tinut = { postari, cont: cont ?? x?.cont ?? { legat: false } }));
  }, []);
  const incarca = useCallback(async () => {
    const r = await cereJson<{ postari: Post[]; cont: Cont }>(API);
    if (r.ok) {
      setEroare("");
      pune(r.d.postari, r.d.cont);
    } else setEroare(r.error);
  }, [pune]);
  useEffect(() => {
    void incarca();
    const s = AppState.addEventListener("change", (x) => x === "active" && void incarca());
    return () => s.remove();
  }, [incarca]);
  // Cât pleacă una, ne uităm din când în când dacă a ajuns.
  const pleaca = !!d?.postari.some((p) => p.stare === "urca" || p.stare === "publica" || (p.stare === "aprobat" && p.la - Date.now() < 60_000));
  useEffect(() => {
    if (!pleaca) return;
    const t = setInterval(() => void incarca(), 12_000);
    return () => clearInterval(t);
  }, [pleaca, incarca]);

  const l = d?.postari ?? [];
  const urm = l.find((p) => p.stare === "urca" || p.stare === "publica") ?? l.find((p) => p.stare === "aprobat");
  const rand = l.filter((p) => p !== urm && p.stare !== "postat");
  const gata = l.filter((p) => p.stare === "postat").reverse().slice(0, 12);
  const deAprobat = l.filter((p) => p.stare === "ciorna").length;
  const e = l.find((p) => p.id === editez);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ paddingHorizontal: 4 }}>
        <T weight="bold" accessibilityRole="header" style={{ fontSize: 24, letterSpacing: -0.6 }}>
          Postări
        </T>
        <T style={{ marginTop: 2, fontSize: 14, lineHeight: 20, color: C.muted }}>{d?.cont.legat ? `Instagram, @${d.cont.nume}. Pleacă singure doar cele aprobate.` : "Instagram. Pleacă singure doar cele aprobate."}</T>
      </View>
      {eroare ? <T style={{ paddingHorizontal: 4, fontSize: 14, color: "#FFB4AB" }}>{eroare}</T> : null}
      {d && !d.cont.legat ? (
        <View style={{ borderRadius: 20, backgroundColor: "#2A2413", padding: 16, gap: 4 }}>
          <T weight="semibold" style={{ fontSize: 16, color: "#FFC876" }}>
            {d.cont.eroare ? "Instagram nu răspunde cum trebuie" : "Contul de Instagram nu e legat încă"}
          </T>
          <T style={{ fontSize: 14, lineHeight: 20, color: C.soft }}>{d.cont.eroare ?? "Poți pregăti deja clipurile și textele. Contul îl legi din meniu, la Conexiuni, Instagram."}</T>
        </View>
      ) : null}
      {!d && !eroare ? <ActivityIndicator color={C.soft} style={{ marginVertical: 30 }} /> : null}
      {urm ? <Urmatoarea p={urm} onPress={() => setEditez(urm.id)} /> : null}
      {d ? (
        <View style={{ flexDirection: "row" }}>
          <Mare onPress={() => setAdaug(true)}>Adaugă clipuri</Mare>
        </View>
      ) : null}
      {rand.length ? (
        <View>
          <T weight="semibold" style={{ marginLeft: 4, fontSize: 16 }}>
            {deAprobat ? `La rând, ${deAprobat} de aprobat` : "La rând"}
          </T>
          {rand.map((p, i) => (
            <Rand key={p.id} p={p} ultim={i === rand.length - 1} onPress={() => setEditez(p.id)} />
          ))}
        </View>
      ) : null}
      {gata.length ? (
        <View>
          <T weight="semibold" style={{ marginLeft: 4, fontSize: 16 }}>
            Postate
          </T>
          {gata.map((p, i) => (
            <Rand key={p.id} p={p} ultim={i === gata.length - 1} onPress={() => setEditez(p.id)} />
          ))}
        </View>
      ) : null}
      {e ? (
        <Editeaza
          key={e.id}
          p={e}
          legat={!!d?.cont.legat}
          onInchide={() => setEditez(null)}
          onGata={(x) => {
            setEditez(null);
            pune(x);
          }}
        />
      ) : null}
      {adaug ? (
        <Adauga
          postari={l}
          onInchide={() => setAdaug(false)}
          onGata={(x) => {
            setAdaug(false);
            pune(x);
          }}
        />
      ) : null}
    </View>
  );
}
