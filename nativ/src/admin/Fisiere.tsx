// Fila „Fișiere” din admin, nativ: un drive doar pentru tine. Urci orice (poze, video, documente), le pui în dosare,
// le deschizi, le salvezi pe telefon, le redenumești, le muți sau le ștergi. Totul stă în baza noastră de date, în bucăți.
import * as DocumentPicker from "expo-document-picker";
import { File as FsFile } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, Image, Pressable, ScrollView, TextInput, View } from "react-native";
import { CARD, Mic, Mica } from "@/admin/parti";
import { cuSesiune } from "@/lib/api";
import { C, F, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon } from "@/ui/Bolt";
import { Chip, lin, useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import {
  BIFA,
  DOWN,
  ICON,
  UP,
  adaugaDosar,
  cand,
  curataDosar,
  descarcaMulte,
  deschide,
  fel,
  fisiereText,
  inchideUrcarea,
  incarca,
  leg,
  marime,
  mic,
  mutaMulte,
  peTelefon,
  redenumesteDosar,
  schimba,
  schimbaDosarNou,
  seVedeAici,
  setNota,
  sterge,
  stergeMulte,
  urca,
  useFisiere,
  type DeUrcat,
  type Fisier,
  type Urcare,
} from "@/admin/FisiereDate";
import { FoaieGazda, alege, scrie } from "@/admin/FisiereFoaie";
import { Vezi } from "@/admin/FisiereVezi";
import { Miniatura } from "@/admin/Miniatura";

/** Câte rânduri se arată deodată (lista poate avea până la 2000). */
const PAS = 60;
type Actiune = "deschide" | "descarca" | "redenumeste" | "muta" | "sterge";

const numeDinUri = (uri: string) => decodeURIComponent(uri.split("/").pop() || "fișier");
const marimeLocala = (uri: string, stiut?: number | null) => {
  try {
    const s = new FsFile(uri).size;
    if (s > 0) return s;
  } catch {}
  return stiut ?? 0;
};

/** Poze și video din galerie, în calitatea originală (fără conversie HEIC → JPEG, video neatins). */
async function dinPoze(): Promise<DeUrcat[]> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: 0,
    orderedSelection: true,
    quality: 1,
    exif: false,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    shouldDownloadFromNetwork: true,
  });
  if (r.canceled || !r.assets?.length) return [];
  return r.assets.map((a) => ({
    uri: a.uri,
    nume: (a.fileName || numeDinUri(a.uri)).trim(),
    tip: a.mimeType || (a.type === "video" ? "video/mp4" : "image/jpeg"),
    marime: marimeLocala(a.uri, a.fileSize),
  }));
}

/** Documente, arhive, orice din aplicația Fișiere (copiate întâi în cache). */
async function dinFisiere(): Promise<DeUrcat[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.length) return [];
  return r.assets.map((a) => ({ uri: a.uri, nume: (a.name || numeDinUri(a.uri)).trim(), tip: a.mimeType || "", marime: marimeLocala(a.uri, a.size) }));
}

// ---------- O urcare (bara se mișcă pe firul nativ) ----------

const UrcareRand = memo(function UrcareRand({ u }: { u: Urcare }) {
  const acc = useAccent();
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(u.procent / 100)).current;
  useEffect(() => {
    if (still) return v.setValue(u.procent / 100);
    const a = Animated.timing(v, { toValue: u.procent / 100, duration: 250, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [u.procent, still, v]);
  return (
    <View style={{ borderRadius: 14, backgroundColor: C.bg, paddingHorizontal: 12, paddingVertical: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T numberOfLines={1} brut style={{ flex: 1, fontSize: 13.5 }}>
          {u.nume}
        </T>
        {u.eroare ? null : <T style={{ fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>{`${Math.round(u.procent)}%`}</T>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={u.eroare ? `Închide ${u.nume}` : `Oprește urcarea ${u.nume}`}
          hitSlop={8}
          onPress={() => (u.eroare ? inchideUrcarea(u.cheie) : u.opreste.abort())}
          style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 6, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <T weight="medium" style={{ fontSize: 13.5, color: C.muted }}>
            {u.eroare ? "Închide" : "Oprește"}
          </T>
        </Pressable>
      </View>
      {u.eroare ? (
        <T accessibilityRole="alert" style={{ marginTop: 2, fontSize: 12.5, color: C.red }}>
          {u.eroare}
        </T>
      ) : (
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(u.procent) }}
          style={{ marginTop: 6, height: 6, borderRadius: 3, overflow: "hidden", backgroundColor: "#262624" }}
        >
          <Animated.View style={{ height: 6, width: "100%", backgroundColor: acc, transformOrigin: "left", transform: [{ scaleX: v }] }} />
        </View>
      )}
    </View>
  );
});

// ---------- Un rând din listă ----------

const FisierRand = memo(function FisierRand({
  f,
  deschis,
  ales,
  arataDosar,
  onApasa,
  onActiune,
  onActiuni,
}: {
  f: Fisier;
  deschis: boolean;
  /** null = nu alegi acum. */
  ales: boolean | null;
  arataDosar: boolean;
  onApasa: (id: string) => void;
  onActiune: (f: Fisier, ce: Actiune) => void;
  onActiuni: (f: Fisier) => void;
}) {
  const acc = useAccent();
  const k = fel(f);
  const poza = useMemo(() => mic(f), [f]);
  const mare = useMemo(() => (k === "poza" && deschis ? cuSesiune(leg(f)) : null), [f, k, deschis]);
  const [stricat, setStricat] = useState(false);
  const sub = `${marime(f.marime)} · ${cand(f.creat)}${arataDosar && f.dosar ? ` · ${f.dosar}` : ""}`;
  const alegi = ales !== null;
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 64, paddingRight: 6 }}>
        <Pressable
          accessibilityRole={alegi ? "checkbox" : "button"}
          accessibilityLabel={`${f.nume}, ${sub}`}
          accessibilityState={alegi ? { checked: !!ales } : { expanded: deschis }}
          accessibilityActions={alegi ? undefined : [{ name: "longpress", label: "Mai multe" }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === "longpress" && onActiuni(f)}
          onPress={() => onApasa(f.id)}
          onLongPress={alegi ? undefined : () => onActiuni(f)}
          delayLongPress={350}
          style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingLeft: 14, opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ width: 44, height: 44, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#1E1E1D" }}>
            {k === "video" ? (
              <Miniatura id={f.id} w={44} h={44} raza={12} />
            ) : poza && !stricat ? (
              <Image source={poza} onError={() => setStricat(true)} resizeMode="cover" style={{ width: 44, height: 44 }} accessibilityIgnoresInvertColors />
            ) : (
              <Icon d={ICON[k]} size={22} width={1.8} color={acc} />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semibold" numberOfLines={1} brut style={{ fontSize: 15 }}>
              {f.nume}
            </T>
            <T numberOfLines={1} brut style={{ marginTop: 2, fontSize: 12.5, color: C.muted }}>
              {sub}
            </T>
          </View>
        </Pressable>
        {alegi ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`${ales ? "Scoate" : "Alege"} ${f.nume}`}
            accessibilityState={{ checked: !!ales }}
            onPress={() => onApasa(f.id)}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center", borderColor: ales ? acc : "#4A4A46", backgroundColor: ales ? acc : "transparent" }}>
              {ales ? <Icon d={BIFA} size={14} width={2.4} color={C.onLime} /> : null}
            </View>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Descarcă ${f.nume}`}
            onPress={() => onActiune(f, "descarca")}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "#1E1E1D" : "transparent" })}
          >
            <Icon d={DOWN} size={20} width={1.8} color={C.soft} />
          </Pressable>
        )}
      </View>
      {deschis && !alegi ? (
        <View style={{ borderTopWidth: 1, borderTopColor: C.line, backgroundColor: "#111110", paddingHorizontal: 14, paddingVertical: 12, gap: 12 }}>
          {mare ? (
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Deschide ${f.nume}`} onPress={() => onActiune(f, "deschide")}>
              <Image source={mare} resizeMode="contain" style={{ width: "100%", height: 300, borderRadius: 14, backgroundColor: C.bg }} accessibilityIgnoresInvertColors />
            </Pressable>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Mica onPress={() => onActiune(f, "deschide")}>Deschide</Mica>
            <Mica onPress={() => onActiune(f, "descarca")}>Descarcă</Mica>
            <Mica onPress={() => onActiune(f, "redenumeste")}>Redenumește</Mica>
            <Mica onPress={() => onActiune(f, "muta")}>{f.dosar ? `Dosar: ${f.dosar}` : "Mută în…"}</Mica>
            <Mica danger onPress={() => onActiune(f, "sterge")}>
              Șterge
            </Mica>
          </View>
        </View>
      ) : null}
    </View>
  );
});

// ---------- Fila ----------

export function Fisiere() {
  const acc = useAccent();
  const { lista, loc, eroare, urcari, nota, dosareNoi } = useFisiere();
  const [dosar, setDosar] = useState(""); // "" = toate
  const [cauta, setCauta] = useState("");
  const [deschis, setDeschis] = useState<string | null>(null);
  const [vad, setVad] = useState<string | null>(null); // ce se vede pe tot ecranul
  const [alese, setAlese] = useState<Set<string> | null>(null); // null = nu alegi acum
  const [arata, setArata] = useState(PAS);

  // Lista ținută de data trecută apare pe loc; se aduce din nou de fiecare dată când ajungi la filă.
  useEffect(() => {
    void incarca();
  }, []);

  const dosare = useMemo(() => {
    const s = new Set<string>(dosareNoi);
    for (const f of lista ?? []) if (f.dosar) s.add(f.dosar);
    return [...s].sort((a, b) => a.localeCompare(b, "ro"));
  }, [lista, dosareNoi]);
  const vizibile = useMemo(() => {
    const c = cauta.trim().toLowerCase();
    return (lista ?? []).filter((f) => (!dosar || f.dosar === dosar) && (!c || f.nume.toLowerCase().includes(c)));
  }, [lista, dosar, cauta]);
  const total = useMemo(() => (lista ?? []).reduce((a, f) => a + f.marime, 0), [lista]);
  const inDosar = useMemo(() => (dosar ? (lista ?? []).filter((f) => f.dosar === dosar) : []), [lista, dosar]);

  // Rândurile primesc funcții care nu se schimbă; ce le trebuie din stare citesc de aici.
  const deVazut = useMemo(() => vizibile.filter(seVedeAici), [vizibile]);
  const deVazutRef = useRef(deVazut);
  deVazutRef.current = deVazut;
  const dosareRef = useRef(dosare);
  dosareRef.current = dosare;
  const alegiRef = useRef(false);
  alegiRef.current = !!alese;

  const mergiLa = (d: string) => {
    setDosar(d);
    setArata(PAS);
    setDeschis(null);
  };

  /** Alege un dosar (sau unul nou). undefined = a renunțat. */
  const alegeDosar = useCallback(async (titlu: string): Promise<string | undefined> => {
    const ds = dosareRef.current;
    const i = await alege(titlu, [{ text: "Fără dosar" }, ...ds.map((d) => ({ text: d })), { text: "Dosar nou…" }]);
    if (i === null) return undefined;
    if (i === 0) return "";
    if (i <= ds.length) return ds[i - 1];
    const n = curataDosar((await scrie("Dosar nou", { placeholder: "Nume dosar", buton: "Gata" })) ?? "");
    if (!n) return undefined;
    adaugaDosar(n);
    return n;
  }, []);

  const onActiune = useCallback(
    async (f: Fisier, ce: Actiune) => {
      if (ce === "deschide") return seVedeAici(f) ? setVad(f.id) : void deschide(f);
      if (ce === "descarca") return void peTelefon(f);
      if (ce === "redenumeste") {
        const n = (await scrie("Nume nou", { valoare: f.nume, placeholder: "Nume", buton: "Gata" }))?.trim();
        if (n && n !== f.nume) void schimba(f, { nume: n });
        return;
      }
      if (ce === "muta") {
        const d = await alegeDosar("Mută în dosar");
        if (d !== undefined && d !== f.dosar) void schimba(f, { dosar: d });
        return;
      }
      Alert.alert(`Ștergi de tot „${f.nume}”?`, undefined, [
        { text: "Nu", style: "cancel" },
        {
          text: "Da, șterge de tot",
          style: "destructive",
          onPress: () => {
            void vibreaza("sterge");
            lin();
            setDeschis((x) => (x === f.id ? null : x));
            void sterge(f);
          },
        },
      ]);
    },
    [alegeDosar],
  );

  const onActiuni = useCallback(
    async (f: Fisier) => {
      const ce: Actiune[] = ["deschide", "descarca", "redenumeste", "muta", "sterge"];
      const i = await alege(
        f.nume,
        [{ text: "Deschide" }, { text: "Descarcă" }, { text: "Redenumește" }, { text: "Mută în…" }, { text: "Șterge", distruge: true }],
        `${marime(f.marime)} · ${cand(f.creat)}${f.dosar ? ` · ${f.dosar}` : ""}`,
      );
      if (i !== null) void onActiune(f, ce[i]);
    },
    [onActiune],
  );

  const onApasa = useCallback((id: string) => {
    if (alegiRef.current)
      return setAlese((a) => {
        const n = new Set(a ?? []);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      });
    // Pozele, clipurile și sunetele se văd pe loc; la restul se deschide rândul cu ce poți face.
    if (deVazutRef.current.some((f) => f.id === id)) return setVad(id);
    lin();
    setDeschis((x) => (x === id ? null : id));
  }, []);

  const incarcaDe = async () => {
    const i = await alege("Încarcă", [{ text: "Poze și video" }, { text: "Alte fișiere" }], "Poze și video: calitate originală. Alte fișiere: documente, arhive.");
    if (i === null) return;
    try {
      const f = i === 0 ? await dinPoze() : await dinFisiere();
      if (f.length) void urca(f, dosar);
    } catch {
      setNota(i === 0 ? "Nu am putut deschide Poze. Mai încearcă o dată." : "Nu am putut deschide Fișiere. Mai încearcă o dată.");
    }
  };

  const faDosar = async () => {
    const n = curataDosar((await scrie("Dosar nou", { placeholder: "Nume dosar", buton: "Gata" })) ?? "");
    if (!n) return;
    adaugaDosar(n);
    mergiLa(n);
  };

  const redenumesteDosarul = async () => {
    const d = dosar;
    const n = curataDosar((await scrie("Nume nou pentru dosar", { valoare: d, placeholder: "Nume dosar", buton: "Gata" })) ?? "");
    if (!n || n === d) return;
    setDosar(n);
    if (!(await redenumesteDosar(d, n))) setDosar(d);
  };

  const stergeDosarul = (cuFisiere: boolean) => {
    const d = dosar;
    const ids = inDosar.map((f) => f.id);
    schimbaDosarNou(d, "");
    mergiLa("");
    if (!ids.length) return setNota(`Am șters dosarul „${d}”.`);
    if (cuFisiere) void stergeMulte(ids, `Am șters dosarul „${d}” și ${ids.length === 1 ? "fișierul din el" : `cele ${ids.length} fișiere din el`}.`);
    else void mutaMulte(ids, "", `Am șters dosarul „${d}”. Fișierele au rămas, la Toate.`);
  };
  const intreabaDosarul = () => {
    if (!inDosar.length) return stergeDosarul(false);
    Alert.alert(`Ce faci cu ${inDosar.length === 1 ? "fișierul" : `cele ${inDosar.length} fișiere`} din „${dosar}”?`, undefined, [
      { text: "Nu", style: "cancel" },
      { text: "Le păstrez, șterg doar dosarul", onPress: () => stergeDosarul(false) },
      { text: "Le șterg și pe ele", style: "destructive", onPress: () => stergeDosarul(true) },
    ]);
  };

  const toateAlese = !!alese && vizibile.length > 0 && vizibile.every((f) => alese.has(f.id));
  const mutaAlese = async () => {
    if (!alese) return;
    const d = await alegeDosar("Mută în dosar");
    if (d === undefined) return;
    const ids = [...alese];
    setAlese(null);
    void mutaMulte(ids, d, `Am mutat ${ids.length === 1 ? "fișierul" : `${ids.length} fișiere`} ${d ? `în „${d}”` : "la Fără dosar"}.`);
  };
  const stergeAlese = () => {
    if (!alese) return;
    const ids = [...alese];
    Alert.alert(`Ștergi de tot ${ids.length === 1 ? "fișierul ales" : `${ids.length} fișiere`}?`, undefined, [
      { text: "Nu", style: "cancel" },
      {
        text: "Da, șterge",
        style: "destructive",
        onPress: () => {
          void vibreaza("sterge");
          lin();
          setAlese(null);
          void stergeMulte(ids, ids.length === 1 ? "Am șters fișierul." : `Am șters ${ids.length} fișiere.`);
        },
      },
    ]);
  };

  const rest = vizibile.length - arata;

  return (
    <View style={{ gap: 10 }}>
      <FoaieGazda />
      {vad ? <Vezi lista={deVazut} id={vad} onId={setVad} onMaiMulte={(f) => void onActiuni(f)} /> : null}

      <View style={[CARD, { gap: 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semibold" accessibilityRole="header" style={{ fontSize: 17 }}>
              Fișierele tale
            </T>
            <T style={{ marginTop: 2, fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>
              {`${lista ? `${fisiereText(lista.length)} · ${marime(loc?.ocupat ?? total)}${loc ? ` din ${marime(loc.limita)}` : ""}` : "Se încarcă…"} · le vezi doar tu`}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Încarcă"
            accessibilityHint={dosar ? `Ce urci intră în dosarul ${dosar}` : undefined}
            onPress={() => void incarcaDe()}
            style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, borderRadius: 22, backgroundColor: acc, opacity: pressed ? 0.85 : 1 })}
          >
            <Icon d={UP} size={18} width={1.9} color={C.onLime} />
            <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
              Încarcă
            </T>
          </Pressable>
        </View>
        <Mic>{`Orice fel: documente, poze, video, arhive.${dosar ? ` Ce urci acum intră în dosarul „${dosar}”.` : ""}`}</Mic>
        {urcari.length ? (
          <View style={{ gap: 8 }}>
            {urcari.map((u) => (
              <UrcareRand key={u.cheie} u={u} />
            ))}
          </View>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }} accessibilityRole="radiogroup" accessibilityLabel="Dosare">
        <Chip on={!dosar} label="Toate" onPress={() => mergiLa("")} />
        {dosare.map((d) => (
          <Chip key={d} on={dosar === d} label={d} onPress={() => mergiLa(d)} />
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => void faDosar()}
          style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 15, borderRadius: 22, justifyContent: "center", borderWidth: 1, borderColor: C.edge, backgroundColor: pressed ? "#242422" : "#1C1C1B" })}
        >
          <T weight="medium" style={{ fontSize: 14, color: C.soft }}>
            + Dosar nou
          </T>
        </Pressable>
      </ScrollView>

      {dosar ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4 }}>
          <T numberOfLines={1} style={{ flex: 1, fontSize: 13, color: C.muted }}>{`Dosarul „${dosar}” · ${fisiereText(inDosar.length)}`}</T>
          <Mica onPress={() => void redenumesteDosarul()}>Redenumește</Mica>
          <Mica danger onPress={intreabaDosarul}>
            Șterge dosarul
          </Mica>
        </View>
      ) : null}

      {(lista?.length ?? 0) > 6 ? (
        <TextInput
          value={cauta}
          onChangeText={(s) => {
            setCauta(s);
            setArata(PAS);
          }}
          placeholder="Caută după nume"
          placeholderTextColor="#6E6E68"
          accessibilityLabel="Caută după nume"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
          style={{ minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, color: C.text, paddingHorizontal: 14, fontSize: 16, fontFamily: F.regular }}
        />
      ) : null}

      {nota ? (
        <T accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4, fontSize: 13, lineHeight: 18, color: C.muted }}>
          {nota}
        </T>
      ) : null}
      {eroare ? (
        <View accessibilityRole="alert" style={{ borderRadius: 14, borderWidth: 1, borderColor: "#4A2A28", backgroundColor: "#1A1110", padding: 12, gap: 8 }}>
          <T style={{ fontSize: 14, color: "#FFB4AB" }}>{eroare}</T>
          <View style={{ flexDirection: "row" }}>
            <Mica onPress={() => void incarca()}>Mai încearcă</Mica>
          </View>
        </View>
      ) : null}

      {lista?.length ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 40, paddingHorizontal: 2 }}>
          {alese === null ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                lin();
                setAlese(new Set());
                setDeschis(null);
              }}
              style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 10, borderRadius: 20, justifyContent: "center", backgroundColor: pressed ? "#1E1E1D" : "transparent" })}
            >
              <T weight="semibold" style={{ fontSize: 13.5, color: C.soft }}>
                Selectează
              </T>
            </Pressable>
          ) : (
            <>
              <T weight="semibold" accessibilityLiveRegion="polite" style={{ flex: 1, paddingHorizontal: 8, fontSize: 13.5, fontVariant: ["tabular-nums"] }}>
                {alese.size === 0 ? "Alege fișierele" : alese.size === 1 ? "1 selectat" : `${alese.size} selectate`}
              </T>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  setAlese((a) => {
                    const n = new Set(a ?? []);
                    for (const f of vizibile)
                      if (toateAlese) n.delete(f.id);
                      else n.add(f.id);
                    return n;
                  })
                }
                style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 10, borderRadius: 20, justifyContent: "center", backgroundColor: pressed ? "#1E1E1D" : "transparent" })}
              >
                <T weight="semibold" style={{ fontSize: 13.5, color: C.soft }}>
                  {toateAlese ? "Niciunul" : "Toate"}
                </T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  lin();
                  setAlese(null);
                }}
                style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 10, borderRadius: 20, justifyContent: "center", backgroundColor: pressed ? "#1E1E1D" : "transparent" })}
              >
                <T weight="semibold" style={{ fontSize: 13.5, color: acc }}>
                  Gata
                </T>
              </Pressable>
            </>
          )}
        </View>
      ) : null}

      {alese && alese.size > 0 ? (
        <View style={[CARD, { padding: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 }]}>
          <Mica onPress={() => void mutaAlese()}>Mută în…</Mica>
          <Mica onPress={() => void descarcaMulte((lista ?? []).filter((f) => alese.has(f.id)))}>Descarcă</Mica>
          <Mica danger onPress={stergeAlese}>
            Șterge
          </Mica>
        </View>
      ) : null}

      <View style={[CARD, { padding: 0, overflow: "hidden" }]}>
        {lista === null ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 16 }}>
            <ActivityIndicator color={acc} />
            <T style={{ fontSize: 14, color: C.muted }}>Se încarcă fișierele…</T>
          </View>
        ) : vizibile.length === 0 ? (
          <T style={{ padding: 16, fontSize: 14, color: C.muted }}>{lista.length === 0 ? "Încă nimic aici. Apasă Încarcă." : cauta ? "Nimic cu numele ăsta." : "Dosarul e gol."}</T>
        ) : (
          vizibile.slice(0, arata).map((f, i) => (
            <View key={f.id} style={i ? { borderTopWidth: 1, borderTopColor: C.line } : undefined}>
              <FisierRand f={f} deschis={deschis === f.id} ales={alese ? alese.has(f.id) : null} arataDosar={!dosar} onApasa={onApasa} onActiune={onActiune} onActiuni={onActiuni} />
            </View>
          ))
        )}
        {rest > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setArata((a) => a + PAS)}
            style={({ pressed }) => ({ minHeight: 50, alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderTopColor: C.line, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
          >
            <T weight="semibold" style={{ fontSize: 14, color: C.soft }}>{`Arată încă ${Math.min(PAS, rest)}`}</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
