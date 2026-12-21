// Examenul lui Fulger, în admin (ca pe site): trece situațiile pe bucăți, arată nota, categoriile, ce a ieșit prost și istoricul.
import { router } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, View } from "react-native";
import { cereJson } from "@/lib/cont";
import { C, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Chevron, lin, useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { CARD, Mica, ora, zi } from "@/admin/parti";

// Aceleași categorii ca în src/lib/examen-situatii.ts (serverul nu se poate importa în aplicație).
type Categorie = "sms" | "trist" | "reteta" | "plan" | "sanatate" | "mail" | "functii" | "ton" | "engleza" | "note";
const CATEGORII: Record<Categorie, string> = {
  sms: "SMS în stilul omului",
  trist: "Om trist sau supărat",
  reteta: "Rețete din ce are",
  plan: "Planul zilei",
  sanatate: "Sănătate, legi, bani",
  mail: "Mailuri și mesaje",
  functii: "Ce știe Fulger să facă",
  ton: "Ton, scurt, sincer",
  engleza: "În engleză",
  note: "Din notele oamenilor",
};

type Sit = { id: string; cat: Categorie; m: string; c: string };
type Rez = { id: string; cat: Categorie; scor: number; raspuns: string; greseli: string[]; motiv: string; ms: number };
type Runda = { at: number; model: string; pro: boolean; scor: number; n: number; pe: Partial<Record<Categorie, number>> };
type Ultim = { runda: Runda; rez: Rez[] } | null;
type Date_ = { situatii: Sit[]; istoric: Runda[]; ultim: Ultim; ultimPro: Ultim };

const BUCATA = 5;
const DEODATA = 3;
const cand = (ms: number) => `${zi(ms)}, ${ora(ms)}`;
const nr = (x: number) => x.toLocaleString("ro-RO", { maximumFractionDigits: 1 });
const ROSU = "#FF6B5A";
const GALBEN = "#FFB547";

/** Bara de progres: se umple lin, pe firul nativ (fără redesenări din JS la fiecare cadru). */
function Progres({ cat, acc }: { cat: number; acc: string }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(cat)).current;
  useEffect(() => {
    if (still) return v.setValue(cat);
    const a = Animated.timing(v, { toValue: cat, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [cat, still, v]);
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: "#262624", overflow: "hidden" }}>
      <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: acc, transformOrigin: "left", transform: [{ scaleX: v }] }} />
    </View>
  );
}

const Slab = memo(function Slab({ r, s, deschis, onToggle, culoare }: { r: Rez; s: Sit | undefined; deschis: boolean; onToggle: (id: string) => void; culoare: (x: number) => string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: deschis }}
      accessibilityLabel={`${s?.m ?? r.id}, nota ${r.scor}`}
      onPress={() => {
        lin();
        onToggle(r.id);
      }}
      style={({ pressed }) => ({ borderRadius: 16, borderWidth: 1, borderColor: "#222220", backgroundColor: pressed ? "#171716" : "#121211", padding: 12 })}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <T style={{ flex: 1, fontSize: 14, lineHeight: 19 }} brut>
          {s?.m ?? r.id}
        </T>
        <T weight="semibold" style={{ fontSize: 15, color: culoare(r.scor), fontVariant: ["tabular-nums"] }}>
          {r.scor}
        </T>
        <Chevron open={deschis} size={15} color="#4A4A46" />
      </View>
      {r.greseli[0] ? (
        <T brut style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: "#FFB39A" }}>
          {r.greseli[0]}
        </T>
      ) : null}
      {deschis ? (
        <View style={{ marginTop: 10, gap: 8 }}>
          <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>
            Ce trebuia: <T brut style={{ fontSize: 13, color: C.muted }}>{s?.c ?? ""}</T>
          </T>
          <View style={{ borderRadius: 12, backgroundColor: "#1C1C1A", padding: 10 }}>
            <T brut selectable style={{ fontSize: 13, lineHeight: 18, color: "#E8E8E3" }}>
              {r.raspuns || "(fără răspuns)"}
            </T>
          </View>
          {r.greseli.slice(1).map((g, i) => (
            <T key={i} brut style={{ fontSize: 13, lineHeight: 18, color: "#FFB39A" }}>
              {g}
            </T>
          ))}
          {r.motiv ? (
            <T brut style={{ fontSize: 13, lineHeight: 18, color: "#8C8C85" }}>
              {r.motiv}
            </T>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
});

function Titlu({ children }: { children: string }) {
  return (
    <T weight="semibold" accessibilityRole="header" style={{ marginTop: 18, fontSize: 12, letterSpacing: 0.6, color: "#8C8C85" }}>
      {children.toUpperCase()}
    </T>
  );
}

/** În admin: examenul lui Fulger. Trece situațiile pe bucăți, arată nota și ce a ieșit prost. */
export function Examen() {
  const acc = useAccent();
  const culoare = useCallback((x: number) => (x >= 85 ? acc : x >= 65 ? GALBEN : ROSU), [acc]);
  const [d, setD] = useState<Date_ | null>(null);
  const [pro, setPro] = useState(false);
  const [gata, setGata] = useState(0);
  const [merge, setMerge] = useState(false);
  const [err, setErr] = useState("");
  const [deschis, setDeschis] = useState<string | null>(null);
  const oprit = useRef(false);
  const toggle = useCallback((id: string) => setDeschis((x) => (x === id ? null : id)), []);

  const incarca = useCallback(async () => {
    const r = await cereJson<Date_>("/api/fulger/examen");
    if (!r.ok) return setErr(r.error || "Nu am putut citi examenul.");
    setD(r.d);
  }, []);
  useEffect(() => {
    void incarca();
    // Ieși din ecran în timpul examenului: se oprește (nu mai pleacă bucăți noi).
    return () => {
      oprit.current = true;
    };
  }, [incarca]);

  const sit = d?.situatii ?? [];

  const porneste = async () => {
    if (!sit.length) return;
    lin();
    setMerge(true);
    setErr("");
    setGata(0);
    oprit.current = false;
    const bucati: string[][] = [];
    for (let i = 0; i < sit.length; i += BUCATA) bucati.push(sit.slice(i, i + BUCATA).map((s) => s.id));
    const rez: Rez[] = [];
    let urm = 0;
    const lucreaza = async () => {
      while (urm < bucati.length && !oprit.current) {
        const ids = bucati[urm++];
        for (let incercare = 0; incercare < 2; incercare++) {
          const r = await cereJson<{ rez?: Rez[] }>("/api/fulger/examen", { method: "POST", body: { ids, pro } });
          if (r.ok && r.d.rez) {
            rez.push(...r.d.rez);
            setGata(rez.length);
            break;
          }
        }
      }
    };
    await Promise.all(Array.from({ length: DEODATA }, lucreaza));
    if (oprit.current) {
      lin();
      setMerge(false);
      return;
    }
    if (rez.length < sit.length * 0.9) {
      setErr(`Au mers doar ${rez.length} din ${sit.length}. Nu salvez un examen pe jumătate; mai încearcă.`);
      lin();
      setMerge(false);
      return;
    }
    const r = await cereJson("/api/fulger/examen", { method: "PUT", body: { rez, pro } });
    if (!r.ok) setErr("Examenul a mers, dar nu am putut salva rezultatul.");
    else void vibreaza("succes");
    await incarca();
    lin();
    setMerge(false);
  };

  const u = pro ? (d?.ultimPro ?? null) : (d?.ultim ?? null);
  const aceleasi = (d?.istoric ?? []).filter((x) => x.pro === pro);
  const inainte = aceleasi.length > 1 ? aceleasi[aceleasi.length - 2] : null;
  const dif = u && inainte ? u.runda.scor - inainte.scor : null;
  const text = new Map(sit.map((s) => [s.id, s]));
  const slabe = (u?.rez ?? []).filter((r) => r.raspuns || r.greseli.length).slice(0, 12);

  return (
    <View style={[CARD, { gap: 0 }]}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T weight="semibold" accessibilityRole="header">
            Examenul lui Fulger
          </T>
          <T style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: C.muted }}>
            {sit.length || 150} de situații scrise de noi, fără nimic de la oameni. Un evaluator notează fiecare răspuns de la 0 la 100. O versiune nouă a modelului pleacă doar dacă nu iese mai slab decât data trecută.
          </T>
        </View>
        <Mica onPress={() => router.push("/admin-note")}>Note</Mica>
      </View>

      <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }} accessibilityRole="radiogroup">
        {[
          { v: false, t: "Fulger" },
          { v: true, t: "Fulger Pro" },
        ].map((o) => {
          const on = pro === o.v;
          return (
            <Pressable
              key={o.t}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: merge }}
              disabled={merge}
              onPress={() => {
                lin();
                setDeschis(null);
                setPro(o.v);
              }}
              style={({ pressed }) => ({
                minHeight: 40,
                paddingHorizontal: 14,
                borderRadius: 20,
                justifyContent: "center",
                borderWidth: 1,
                borderColor: on ? C.text : C.edge,
                backgroundColor: on ? C.text : pressed ? "#1F1F1D" : "transparent",
                opacity: merge ? 0.6 : 1,
              })}
            >
              <T weight="medium" style={{ fontSize: 13, color: on ? C.bg : C.soft }}>
                {o.t}
              </T>
            </Pressable>
          );
        })}
      </View>

      {!d && !err ? (
        <ActivityIndicator color={acc} style={{ marginTop: 16, alignSelf: "flex-start" }} />
      ) : merge ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Fulger răspunde, evaluatorul notează. ${gata} din ${sit.length}`}>
            <T style={{ fontSize: 13, color: C.muted }}>Fulger răspunde, evaluatorul notează…</T>
            <T style={{ fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>
              {gata} / {sit.length}
            </T>
          </View>
          <Progres cat={gata / Math.max(1, sit.length)} acc={acc} />
          <View style={{ flexDirection: "row", marginTop: 4 }}>
            <Mica onPress={() => (oprit.current = true)}>Oprește</Mica>
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", marginTop: 16 }}>
          <Mica plin disabled={!sit.length} onPress={() => void porneste()}>
            Pornește examenul
          </Mica>
        </View>
      )}
      <T style={{ marginTop: 8, fontSize: 12, color: "#6E6E68" }}>Durează câteva minute. Costul apare la Consum, la „examen”.</T>
      {err ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, fontSize: 13, color: "#FFB39A" }}>
          {err}
        </T>
      ) : null}

      {u ? (
        <View style={{ marginTop: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }} accessible accessibilityLabel={`Nota ${nr(u.runda.scor)} din 100, ${u.runda.model}, ${cand(u.runda.at)}`}>
            <T weight="bold" style={{ fontSize: 44, lineHeight: 48, color: culoare(u.runda.scor), fontVariant: ["tabular-nums"] }}>
              {nr(u.runda.scor)}
            </T>
            <T style={{ flex: 1, paddingBottom: 6, fontSize: 13, color: C.muted }}>
              din 100 · {u.runda.model} · {cand(u.runda.at)}
            </T>
          </View>
          {dif !== null && inainte ? (
            <T weight="medium" style={{ marginTop: 8, fontSize: 14, lineHeight: 19, color: dif >= 0 ? acc : "#FF8A7A" }}>
              {dif >= 0 ? `${dif > 0 ? "+" : ""}${nr(dif)} față de data trecută (${nr(inainte.scor)}). Poate pleca.` : `${nr(dif)} față de data trecută (${nr(inainte.scor)}). Mai slab: nu pleacă așa.`}
            </T>
          ) : null}

          <View style={{ marginTop: 16, gap: 10 }}>
            {(Object.keys(CATEGORII) as Categorie[])
              .filter((c) => u.runda.pe[c] != null)
              .map((c) => {
                const x = u.runda.pe[c]!;
                return (
                  <View key={c} accessible accessibilityLabel={`${CATEGORII[c]}: ${nr(x)}`}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <T style={{ fontSize: 13, color: C.soft }}>{CATEGORII[c]}</T>
                      <T style={{ fontSize: 13, color: culoare(x), fontVariant: ["tabular-nums"] }}>{nr(x)}</T>
                    </View>
                    <View style={{ marginTop: 4, height: 6, borderRadius: 3, backgroundColor: "#262624", overflow: "hidden" }}>
                      <View style={{ height: 6, borderRadius: 3, width: `${Math.max(0, Math.min(100, x))}%`, backgroundColor: culoare(x) }} />
                    </View>
                  </View>
                );
              })}
          </View>

          {slabe.length ? (
            <>
              <Titlu>Cele mai slabe răspunsuri</Titlu>
              <View style={{ marginTop: 8, gap: 8 }}>
                {slabe.map((r) => (
                  <Slab key={r.id} r={r} s={text.get(r.id)} deschis={deschis === r.id} onToggle={toggle} culoare={culoare} />
                ))}
              </View>
            </>
          ) : null}
        </View>
      ) : null}

      {aceleasi.length > 1 ? (
        <>
          <Titlu>Examene de până acum</Titlu>
          <View style={{ marginTop: 8, gap: 6 }}>
            {[...aceleasi]
              .reverse()
              .slice(0, 8)
              .map((x) => (
                <View key={x.at} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }} accessible accessibilityLabel={`${cand(x.at)}, ${x.model}: ${nr(x.scor)}`}>
                  <T numberOfLines={1} style={{ flex: 1, fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>
                    {cand(x.at)} · {x.model}
                  </T>
                  <T style={{ fontSize: 13, color: culoare(x.scor), fontVariant: ["tabular-nums"] }}>{nr(x.scor)}</T>
                </View>
              ))}
          </View>
        </>
      ) : null}
      {!d && err ? (
        <View style={{ flexDirection: "row", marginTop: 10 }}>
          <Mica onPress={() => void incarca()}>Mai încearcă</Mica>
        </View>
      ) : null}
    </View>
  );
}
