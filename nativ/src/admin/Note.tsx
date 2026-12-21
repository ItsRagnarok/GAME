// Notele din admin (ca pagina „Note” de pe site): răspunsurile notate cu text, din care faci exemple sau situații de examen.
// Ecran întreg cu listă (FlatList): nu se pune într-un ScrollView.
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cereJson } from "@/lib/cont";
import { C, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { lin } from "@/ui/Grup";
import { Button, T } from "@/ui/kit";

type Filtru = "toate" | "slabe" | "bune";
type Rand = { id: number; nota: number; intrebare: string; raspuns: string; model: string | null; pro: boolean; eExemplu: boolean; inExamen: boolean };
type Exemplu = { id: number; intrebare: string; raspuns: string };
type Date_ = { exemple: Exemplu[]; randuri: Rand[] };
type Fel = "exemplu" | "examen" | "scoate-exemplu";

const FILTRE: { k: Filtru; t: string }[] = [
  { k: "toate", t: "Toate" },
  { k: "slabe", t: "Doar slabe" },
  { k: "bune", t: "Doar bune" },
];

const trimite = (id: number, fel: Fel) => cereJson("/api/fulger/antrenare/note", { method: "POST", body: { id, fel } });

/** Un buton rotunjit; „facut” = deja făcut (verde, nu se mai apasă). */
function Buton({ children, onPress, facut, disabled, label }: { children: string; onPress: () => void; facut: boolean; disabled: boolean; label: string }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: facut || disabled, checked: facut }}
      disabled={facut || disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 20,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: facut ? amesteca(acc, 0.32) : C.edge,
        backgroundColor: pressed ? "#1F1F1D" : "transparent",
        opacity: disabled && !facut ? 0.6 : 1,
      })}
    >
      <T weight="medium" style={{ fontSize: 13, color: facut ? acc : C.soft }}>
        {children}
      </T>
    </Pressable>
  );
}

const Linie = memo(function Linie({ r, eExemplu, inExamen, fa }: { r: Rand; eExemplu: boolean; inExamen: boolean; fa: (r: Rand, fel: Fel) => Promise<string | null> }) {
  const acc = useAccent();
  const [busy, setBusy] = useState<"" | Fel>("");
  const [err, setErr] = useState("");
  const bun = r.nota === 1;
  const apasa = async (fel: "exemplu" | "examen") => {
    setBusy(fel);
    setErr("");
    const e = await fa(r, fel);
    setBusy("");
    if (e) setErr(e);
  };
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, borderColor: "#222220", backgroundColor: "#141413", padding: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: bun ? acc : "#3A1A14" }}>
          <T weight="semibold" style={{ fontSize: 12, color: bun ? C.onLime : "#FF8A7A" }}>
            {bun ? "Bun" : "Slab"}
          </T>
        </View>
        <T style={{ fontSize: 12, color: "#8C8C85" }}>
          {r.pro ? "Fulger Pro" : "Fulger"}
          {r.model ? ` · ${r.model}` : ""}
        </T>
      </View>
      <T brut selectable style={{ marginTop: 8, fontSize: 14, lineHeight: 19, color: C.muted }}>
        {r.intrebare}
      </T>
      <T brut selectable style={{ marginTop: 6, fontSize: 14.5, lineHeight: 20, color: C.text }}>
        {r.raspuns}
      </T>
      <View style={{ marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {bun ? (
          <Buton facut={eExemplu} disabled={!!busy} onPress={() => void apasa("exemplu")} label={eExemplu ? "E exemplu" : "Fă-l exemplu"}>
            {eExemplu ? "E exemplu" : busy === "exemplu" ? "Se salvează…" : "Fă-l exemplu"}
          </Buton>
        ) : null}
        <Buton facut={inExamen} disabled={!!busy} onPress={() => void apasa("examen")} label={inExamen ? "E în examen" : "Pune-l în examen"}>
          {inExamen ? "E în examen" : busy === "examen" ? "Se salvează…" : "Pune-l în examen"}
        </Buton>
      </View>
      {err ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, fontSize: 13, color: "#FFB39A" }}>
          {err}
        </T>
      ) : null}
    </View>
  );
});

function Exemple({ ex, scoate }: { ex: Exemplu[]; scoate: (id: number) => void }) {
  const acc = useAccent();
  if (!ex.length) return null;
  return (
    <View style={{ marginTop: 20, borderRadius: 22, borderWidth: 1, borderColor: amesteca(acc, 0.28), backgroundColor: "#141413", padding: 16 }}>
      <T weight="semibold" accessibilityRole="header">
        Exemple alese ({ex.length})
      </T>
      <T style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: C.muted }}>Răspunsuri bune după care va învăța Fulger cum să sune. Încă nu intră în chat.</T>
      <View style={{ marginTop: 12, gap: 8 }}>
        {ex.map((e) => (
          <View key={e.id} style={{ borderRadius: 16, borderWidth: 1, borderColor: "#222220", backgroundColor: "#121211", padding: 12 }}>
            <T brut selectable style={{ fontSize: 14, lineHeight: 19, color: C.muted }}>
              {e.intrebare}
            </T>
            <T brut selectable style={{ marginTop: 4, fontSize: 14, lineHeight: 19 }}>
              {e.raspuns}
            </T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scoate din exemple"
              onPress={() => scoate(e.id)}
              hitSlop={6}
              style={({ pressed }) => ({ marginTop: 6, minHeight: 40, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}
            >
              <T weight="medium" style={{ fontSize: 13, color: "#FF8A7A" }}>
                Scoate din exemple
              </T>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Răspunsurile notate de oameni, cu butoanele „Fă-l exemplu” / „Pune-l în examen” (se văd pe loc, apoi se salvează). */
export function Note() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [filtru, setFiltru] = useState<Filtru>("toate");
  // Fiecare filtru ținut minte: trecerea înapoi e pe loc.
  const [liste, setListe] = useState<Partial<Record<Filtru, Rand[]>>>({});
  const [exemple, setExemple] = useState<Exemplu[]>([]);
  // Ce e exemplu / în examen: comun tuturor filtrelor (se schimbă pe loc la apăsare).
  const [exSet, setExSet] = useState<Set<number>>(() => new Set());
  const [examSet, setExamSet] = useState<Set<number>>(() => new Set());
  const [err, setErr] = useState("");
  const [trage, setTrage] = useState(false);
  const cerut = useRef(0);

  const incarca = useCallback(async (f: Filtru) => {
    const nr = ++cerut.current;
    const r = await cereJson<Date_>(`/api/fulger/antrenare/note${f === "toate" ? "" : `?f=${f}`}`);
    if (nr !== cerut.current) return;
    if (!r.ok) return setErr(r.error);
    setErr("");
    setExemple(r.d.exemple);
    setExSet(new Set([...r.d.exemple.map((e) => e.id), ...r.d.randuri.filter((x) => x.eExemplu).map((x) => x.id)]));
    setExamSet((s) => {
      const n = new Set(s);
      for (const x of r.d.randuri) if (x.inExamen) n.add(x.id);
      return n;
    });
    setListe((l) => ({ ...l, [f]: r.d.randuri }));
  }, []);
  useEffect(() => {
    void incarca(filtru);
  }, [filtru, incarca]);

  const fa = useCallback(async (r: Rand, fel: Fel): Promise<string | null> => {
    const pune = fel === "exemplu" ? setExSet : setExamSet;
    pune((s) => new Set(s).add(r.id));
    if (fel === "exemplu") setExemple((e) => (e.some((x) => x.id === r.id) ? e : [...e, { id: r.id, intrebare: r.intrebare, raspuns: r.raspuns }]));
    const x = await trimite(r.id, fel);
    if (x.ok) {
      void vibreaza("succes");
      return null;
    }
    // Serverul a refuzat: înapoi cum era.
    pune((s) => {
      const n = new Set(s);
      n.delete(r.id);
      return n;
    });
    if (fel === "exemplu") setExemple((e) => e.filter((y) => y.id !== r.id));
    return x.error || "Nu a mers.";
  }, []);

  const scoate = useCallback(
    async (id: number) => {
      const era = exemple;
      lin();
      setExemple((e) => e.filter((x) => x.id !== id));
      setExSet((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      const x = await trimite(id, "scoate-exemplu");
      if (!x.ok) {
        lin();
        setExemple(era);
        setExSet((s) => new Set(s).add(id));
        setErr(x.error);
      }
    },
    [exemple],
  );

  const lista = liste[filtru];
  const renderItem = useCallback(({ item }: { item: Rand }) => <Linie r={item} eExemplu={exSet.has(item.id)} inExamen={examSet.has(item.id)} fa={fa} />, [exSet, examSet, fa]);

  return (
    <FlatList
      style={{ flex: 1 }}
      data={lista ?? []}
      keyExtractor={(r) => String(r.id)}
      renderItem={renderItem}
      extraData={[exSet, examSet]}
      ItemSeparatorComponent={Spatiu}
      initialNumToRender={8}
      windowSize={9}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(28, insets.bottom + 16) }}
      refreshControl={
        <RefreshControl
          refreshing={trage}
          tintColor={acc}
          onRefresh={async () => {
            setTrage(true);
            await incarca(filtru);
            setTrage(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={{ paddingBottom: 20 }}>
          <T style={{ fontSize: 13.5, lineHeight: 19, color: C.muted }}>Răspunsurile notate de oameni care au fost de acord să ajute. Textul e curățat de date personale și nu se știe cine l-a scris.</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Arată" style={{ marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {FILTRE.map((x) => {
              const on = filtru === x.k;
              return (
                <Pressable
                  key={x.k}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setFiltru(x.k)}
                  style={({ pressed }) => ({
                    minHeight: 40,
                    paddingHorizontal: 14,
                    borderRadius: 20,
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: on ? C.text : C.edge,
                    backgroundColor: on ? C.text : pressed ? "#1F1F1D" : "transparent",
                  })}
                >
                  <T weight="medium" style={{ fontSize: 13, color: on ? C.bg : C.soft }}>
                    {x.t}
                  </T>
                </Pressable>
              );
            })}
          </View>
          {err ? (
            <T accessibilityRole="alert" style={{ marginTop: 12, fontSize: 13, color: "#FFB39A" }}>
              {err}
            </T>
          ) : null}
          <Exemple ex={exemple} scoate={(id) => void scoate(id)} />
        </View>
      }
      ListEmptyComponent={
        !lista ? (
          err ? (
            <View style={{ alignItems: "flex-start" }}>
              <Button kind="ghost" onPress={() => void incarca(filtru)}>
                Mai încearcă
              </Button>
            </View>
          ) : (
            <ActivityIndicator color={acc} style={{ marginTop: 24 }} />
          )
        ) : (
          <T style={{ padding: 16, fontSize: 14, color: C.muted }}>Niciun răspuns notat cu text, încă.</T>
        )
      }
    />
  );
}

function Spatiu() {
  return <View style={{ height: 10 }} />;
}
