// Examenul lui Fulger, în admin (ca pe site): alegi cine îl dă, trece situațiile pe bucăți și compari nota, costul și viteza.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Pressable, View } from "react-native";
import { cereJson } from "@/lib/cont";
import { tr, useLimbaUi } from "@/lib/limba";
import { C, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Chevron, lin, useReduceMotion } from "@/ui/Grup";
import { Button, Segments, T } from "@/ui/kit";
import { CARD, ora, zi } from "@/admin/parti";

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

type Fel = "fulger" | "fulger-nou" | "fulger-mic" | "pro" | "v32" | "helium" | "helium-atent";
type Cui = "nimeni" | "eu" | "toti";
type Pornit = { alegere: Cui; standard: Cui };
type Sit = { id: string; cat: Categorie; m: string; c: string };
type Rez = { id: string; cat: Categorie; scor: number; raspuns: string; greseli: string[]; motiv: string; ms: number; prim?: number; usd?: number };
/** prim (ms până la primul cuvânt) și usd (cât a costat un răspuns) lipsesc la examenele vechi. */
type Runda = { at: number; model: string; fel: Fel; scor: number; n: number; pe: Partial<Record<Categorie, number>>; prim?: number; usd?: number };
type Ultim = { runda: Runda; rez: Rez[] };
type PeFel = Partial<Record<Fel, Ultim | null>>;
type Date_ = { situatii: Sit[]; istoric: Runda[]; ultime: PeFel; pornit: Pornit | null };
/** Un examen în lucru: ce s-a notat până acum rămâne în telefon, ca să poată continua dacă se întrerupe. */
type Lucru = { fel: Fel; scurt: boolean; ids: string[]; rez: Rez[]; at: number };

const FELURI: { fel: Fel; nume: string; ce: string }[] = [
  { fel: "fulger", nume: "Fulger", ce: "Cum merge azi la clienți" },
  { fel: "fulger-nou", nume: "Fulger nou", ce: "Mesajele simple pe modelul mic, restul pe cel nou" },
  { fel: "fulger-mic", nume: "Fulger mic", ce: "Tot pe modelul mic, cel mai ieftin" },
  { fel: "pro", nume: "Pro", ce: "Fulger Pro pentru zi cu zi" },
  { fel: "v32", nume: "Pro V3.2", ce: "Cel mai puternic, pentru lucruri grele" },
  { fel: "helium", nume: "Helium rapid", ce: "Modelul nou de la Google, gândire puțină. Doar probă" },
  { fel: "helium-atent", nume: "Helium atent", ce: "Același, gândește mai mult. Doar probă" },
];
const NUME = Object.fromEntries(FELURI.map((f) => [f.fel, f.nume])) as Record<Fel, string>;

const CUI: { v: Cui; label: string }[] = [
  { v: "nimeni", label: "Nimeni" },
  { v: "eu", label: "Doar eu" },
  { v: "toti", label: "Toți" },
];
const COMUTATOARE: { care: keyof Pornit; nume: string; acum: Record<Cui, string>; intreb: string }[] = [
  {
    care: "alegere",
    nume: "Alegerea Pro / Pro V3.2 o au",
    acum: {
      nimeni: "Nimeni nu alege: Fulger Pro răspunde mereu cu Pro V3.2, ca până acum.",
      eu: "Doar tu alegi, din chat. Clienții cu Fulger Pro rămân pe Pro V3.2, ca până acum.",
      toti: "Toți cei cu Fulger Pro aleg din chat între Pro și Pro V3.2.",
    },
    intreb: "Toți clienții cu Fulger Pro vor primi răspunsuri de la Pro și vor putea trece singuri pe Pro V3.2, din chat.",
  },
  {
    care: "standard",
    nume: "Fulger nou îl au",
    acum: {
      nimeni: "Toți cei cu Fulger rămân pe cel de azi.",
      eu: "Doar tu îl ai, cât timp contul tău nu e pe Pro. Clienții rămân pe cel de azi.",
      toti: "Toți cei cu Fulger îl au.",
    },
    intreb: "Toți clienții cu Fulger vor primi răspunsuri de la Fulger nou: modelul mic la mesajele simple, cel nou la restul.",
  },
];

const API = "/api/fulger/examen";
const NETERMINAT = "fulger-examen-neterminat";
const STIUT = "fulger-examen-stiut";
const BUCATA = 6;
const DEODATA = 3;
const SCURT = 30;
/** Atâtea bucăți la rând fără niciun răspuns notat: ne oprim, nu mai are rost. */
const ESECURI = 6;
/** Cursul cu care arătăm costul în bani (aproximativ). */
const LEI_PE_USD = 4.4;

const cand = (ms: number) => `${zi(ms)}, ${ora(ms)}`;
const nr = (x: number, zecimale = 1) => x.toLocaleString("ro-RO", { maximumFractionDigits: zecimale });
const baniDin = (usd: number) => usd * 100 * LEI_PE_USD;
const ROSU = "#FF6B5A";
const GALBEN = "#FFB547";
/** Când modelul sau evaluatorul n-a răspuns, serverul trimite 0 cu unul din motivele astea: nu e o notă, se mai încearcă. */
const areNota = (r: Rez) => r.motiv !== "Eroare." && r.motiv !== "Fără notă.";

/** 30 de situații, câte puțin din fiecare categorie, mereu aceleași, ca probele scurte să se poată compara între ele. */
function alegeScurt(sit: Sit[]): string[] {
  const grupe = (Object.keys(CATEGORII) as Categorie[]).map((c) => {
    const l = sit.filter((s) => s.cat === c);
    return [0, 1, 2].flatMap((k) => l.filter((_, i) => i % 3 === k));
  });
  const ids: string[] = [];
  for (let i = 0; ids.length < SCURT && grupe.some((g) => g[i]); i++) for (const g of grupe) if (g[i] && ids.length < SCURT) ids.push(g[i].id);
  return ids;
}

/** Rezultatul unei probe scurte, socotit aici (pe server ajung doar examenele întregi). */
function rezumat(l: Lucru): Ultim {
  const media = (xs: (number | undefined)[]) => {
    const ok = xs.filter((x): x is number => typeof x === "number");
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : undefined;
  };
  const pe: Runda["pe"] = {};
  for (const c of Object.keys(CATEGORII) as Categorie[]) pe[c] = media(l.rez.filter((r) => r.cat === c).map((r) => r.scor));
  const runda: Runda = { at: Date.now(), model: "", fel: l.fel, scor: media(l.rez.map((r) => r.scor)) ?? 0, n: l.rez.length, pe, prim: media(l.rez.map((r) => r.prim || undefined)), usd: media(l.rez.map((r) => r.usd || undefined)) };
  return { runda, rez: [...l.rez].sort((a, b) => a.scor - b.scor) };
}

const citeste = async <T,>(cheie: string): Promise<T | null> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(cheie)) || "null") as T | null;
  } catch {
    return null;
  }
};
const scrie = (cheie: string, v: unknown) => void (v ? AsyncStorage.setItem(cheie, JSON.stringify(v)) : AsyncStorage.removeItem(cheie)).catch(() => {});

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
  useLimbaUi(); // tradus înainte de majuscule: în dicționar cheia e textul scris normal
  return (
    <T weight="semibold" accessibilityRole="header" style={{ marginTop: 24, fontSize: 12, letterSpacing: 0.6, color: "#8C8C85" }}>
      {tr(children).toUpperCase()}
    </T>
  );
}

const Mic = ({ children, sus = 4 }: { children: string; sus?: number }) => <T style={{ marginTop: sus, fontSize: 13, lineHeight: 18, color: C.muted }}>{children}</T>;

/** Cele cinci feluri unul lângă altul: nota, cât costă un răspuns, cât aștepți primul cuvânt. Cel mai bun din fiecare coloană iese în față. */
const Comparatie = memo(function Comparatie({ date, gol }: { date: PeFel; gol?: string }) {
  const acc = useAccent();
  const randuri = FELURI.map((f) => {
    const r = date[f.fel]?.runda;
    return { ...f, at: r?.at, v: [r?.scor, r?.usd ? baniDin(r.usd) : undefined, r?.prim ? r.prim / 1000 : undefined] };
  }).filter((r) => gol || r.at);
  const cate = randuri.filter((r) => r.at).length;
  const top = [0, 1, 2].map((i) => {
    const xs = randuri.map((r) => r.v[i]).filter((x): x is number => x != null);
    if (xs.length < 2) return null;
    const x = i === 0 ? Math.max(...xs) : Math.min(...xs);
    return { x, cine: randuri.filter((r) => r.v[i] === x).map((r) => r.nume).join(", ") };
  });
  const text = (x: number | undefined, i: number) => (x == null ? "–" : nr(x, i === 1 && x >= 10 ? 0 : 1));
  const celula = { flex: 1, paddingLeft: 8, textAlign: "right" } as const;
  return (
    <>
      {cate > 1 ? (
        <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
          {["Cel mai bun", "Cel mai ieftin", "Cel mai rapid"].map((t, i) => (
            <View key={t} accessible style={{ flex: 1, borderRadius: 16, backgroundColor: "#1C1C1A", padding: 10 }}>
              <T style={{ fontSize: 11.5, lineHeight: 15, color: C.muted }}>{t}</T>
              <T weight="semibold" style={{ marginTop: 3, fontSize: 14, lineHeight: 18, color: top[i] ? acc : "#6E6E68" }}>
                {top[i]?.cine ?? "–"}
              </T>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ marginTop: 12, paddingBottom: 8, flexDirection: "row", alignItems: "flex-end" }}>
        <View style={{ width: "37%" }} />
        {["Nota", "Un răspuns costă", "Primul cuvânt după"].map((t) => (
          <T key={t} weight="medium" style={[celula, { fontSize: 11.5, lineHeight: 14.5, color: "#8C8C85" }]}>
            {t}
          </T>
        ))}
      </View>
      {randuri.map((r) => (
        <View key={r.fel} accessible style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
          <View style={{ width: "37%" }}>
            <T weight="semibold" style={{ fontSize: 14, lineHeight: 18 }}>
              {r.nume}
            </T>
            <T style={{ fontSize: 11.5, lineHeight: 16, color: "#8C8C85" }}>{r.at ? zi(r.at) : (gol ?? "")}</T>
          </View>
          {r.v.map((x, i) => {
            const prim = x != null && x === top[i]?.x;
            return (
              <View key={i} style={{ flex: 1, paddingLeft: 8, alignItems: "flex-end" }}>
                <T weight={prim ? "bold" : "medium"} style={{ fontSize: 16, lineHeight: 20, color: x == null ? "#6E6E68" : prim ? acc : C.soft, fontVariant: ["tabular-nums"] }}>
                  {text(x, i)}
                </T>
                {x != null ? <T style={{ fontSize: 11, lineHeight: 14, color: "#8C8C85" }}>{["din 100", "bani", "secunde"][i]}</T> : null}
              </View>
            );
          })}
        </View>
      ))}
    </>
  );
});

/** În admin: examenul lui Fulger. Alegi cine îl dă, trece situațiile pe bucăți și compari nota, costul și viteza. */
export function Examen() {
  const acc = useAccent();
  const culoare = useCallback((x: number) => (x >= 85 ? acc : x >= 65 ? GALBEN : ROSU), [acc]);
  const [d, setD] = useState<Omit<Date_, "pornit"> | null>(null);
  const [pornit, setPornit] = useState<Pornit | null>(null);
  const [fel, setFel] = useState<Fel>("fulger");
  const [scurt, setScurt] = useState(false);
  /** Probele scurte de acum (nu se salvează nicăieri). */
  const [probe, setProbe] = useState<PeFel>({});
  const [lucru, setLucru] = useState<Lucru | null>(null);
  const [merge, setMerge] = useState(false);
  const [opresc, setOpresc] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [errCui, setErrCui] = useState("");
  const [deschis, setDeschis] = useState<string | null>(null);
  const oprit = useRef(false);
  const salvez = useRef(false);
  const schimbari = useRef(0);
  const toggle = useCallback((id: string) => setDeschis((x) => (x === id ? null : id)), []);

  const incarca = useCallback(async () => {
    const s = schimbari.current;
    const r = await cereJson<Date_>(API);
    if (!r.ok) return setErr(r.error);
    setD(r.d);
    if (s === schimbari.current) setPornit(r.d.pornit);
    // data viitoare cifrele apar pe loc, fără răspunsuri (sunt mari)
    const { istoric, ultime, pornit: p } = r.d;
    scrie(STIUT, { situatii: [], istoric, pornit: p, ultime: Object.fromEntries(FELURI.map((f) => [f.fel, ultime[f.fel] && { runda: ultime[f.fel]!.runda, rez: [] }])) });
  }, []);
  useEffect(() => {
    void citeste<Date_>(STIUT).then((st) => {
      if (!st) return;
      setD((x) => x ?? st);
      setPornit((x) => x ?? st.pornit);
    });
    void citeste<Lucru>(NETERMINAT).then((l) => {
      // mai vechi de o zi: între timp Fulger s-a putut schimba, nota ar fi amestecată
      if (l && Date.now() - l.at < 86_400_000) {
        setLucru((x) => x ?? l);
        setFel(l.fel);
      } else if (l) scrie(NETERMINAT, null);
    });
    void incarca();
    // Ieși din ecran în timpul examenului: nu mai pleacă bucăți noi, iar ce s-a făcut rămâne păstrat.
    return () => {
      oprit.current = true;
    };
  }, [incarca]);

  const tine = (l: Lucru | null) => {
    setLucru(l);
    scrie(NETERMINAT, l);
  };

  const ruleaza = async (start: Lucru) => {
    let l = start;
    lin();
    tine(l);
    setMerge(true);
    setOpresc(false);
    setErr("");
    setInfo("");
    oprit.current = false;
    const lipsesc = () => {
      const au = new Set(l.rez.map((r) => r.id));
      return l.ids.filter((id) => !au.has(id));
    };
    let esecuri = 0;
    let motiv = "";
    const stop = () => oprit.current || esecuri >= ESECURI;
    if (lipsesc().length) await cereJson(API, { method: "POST", body: { pregateste: true, fel: l.fel } });
    // ce n-a primit notă se mai încearcă la tura următoare
    for (let tura = 0; tura < 3 && !stop(); tura++) {
      const ramase = lipsesc();
      let urm = 0;
      const lucreaza = async () => {
        while (urm < ramase.length && !stop()) {
          const ids = ramase.slice(urm, (urm += BUCATA));
          const r = await cereJson<{ rez?: Rez[] }>(API, { method: "POST", body: { ids, fel: l.fel } });
          const bune = (r.ok ? (r.d.rez ?? []) : []).filter(areNota).map((x) => ({ ...x, raspuns: x.raspuns.slice(0, 1200) }));
          if (bune.length) {
            esecuri = 0;
            l = { ...l, rez: [...l.rez, ...bune] };
            tine(l);
          } else {
            motiv = r.ok ? "Fulger nu răspunde. Vezi dacă mai e credit, apoi mai încearcă." : r.error;
            if (++esecuri < ESECURI) await new Promise((gata) => setTimeout(gata, 2000));
          }
        }
      };
      await Promise.all(Array.from({ length: DEODATA }, lucreaza));
    }
    const lipsa = l.ids.length - l.rez.length;
    if (oprit.current || lipsa > l.ids.length * 0.1) {
      if (!oprit.current) setErr(motiv);
      if (!l.rez.length) tine(null);
    } else {
      const r = l.scurt ? null : await cereJson(API, { method: "PUT", body: { rez: l.rez, fel: l.fel, at: l.at } });
      if (r && !r.ok) setErr("Examenul e gata, dar nu am putut salva rezultatul. Apasă „Continuă” ca să mai încerc.");
      else {
        void vibreaza("succes");
        if (l.scurt) setProbe((p) => ({ ...p, [l.fel]: rezumat(l) }));
        else await incarca();
        tine(null);
        if (lipsa) setInfo(lipsa === 1 ? "O situație n-a primit notă și nu intră în medie." : `${lipsa} situații n-au primit notă și nu intră în medie.`);
      }
    }
    lin();
    setMerge(false);
  };

  const schimba = async (care: keyof Pornit, cui: Cui) => {
    if (!pornit || salvez.current) return;
    const inainte = pornit;
    schimbari.current++;
    salvez.current = true;
    setErrCui("");
    setPornit({ ...pornit, [care]: cui });
    const r = await cereJson<{ pornit: Pornit | null }>(API, { method: "PATCH", body: { care, cui } });
    if (r.ok) {
      const nou = r.d.pornit;
      setPornit((p) => nou ?? p);
    } else {
      setPornit(inainte);
      setErrCui(r.error);
    }
    salvez.current = false;
  };

  const sit = d?.situatii ?? [];
  const ultime = d?.ultime ?? {};
  const istoric = d?.istoric ?? [];
  const cate = sit.length || 150;
  const proba = probe[fel];
  const intregul = ultime[fel];
  const u = proba && (!intregul || proba.runda.at > intregul.runda.at) ? proba : intregul;
  const aceleasi = istoric.filter((x) => x.fel === fel);
  const inainte = u !== proba && aceleasi.length > 1 ? aceleasi[aceleasi.length - 2] : null;
  const dif = u && inainte ? u.runda.scor - inainte.scor : null;
  const text = new Map(sit.map((s) => [s.id, s]));
  const slabe = (u?.rez ?? []).filter((r) => r.scor < 85 && (r.raspuns || r.greseli.length)).slice(0, 12);
  const buton = { minHeight: 44, alignSelf: "flex-start" } as const;

  return (
    <View style={CARD}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T weight="semibold" accessibilityRole="header">
            Examenul lui Fulger
          </T>
          <Mic>{`${cate} de situații scrise de noi. Fulger răspunde la fiecare, iar răspunsul primește o notă de la 0 la 100.`}</Mic>
        </View>
        <Button kind="ghost" style={{ minHeight: 44, paddingHorizontal: 16 }} onPress={() => router.push("/admin-note")}>
          Note
        </Button>
      </View>

      <Titlu>Cine dă examenul</Titlu>
      <View accessibilityRole="radiogroup" style={{ marginTop: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: "#121211", overflow: "hidden" }}>
        {FELURI.map((f, i) => {
          const on = fel === f.fel;
          const stins = merge && !on;
          return (
            <Pressable
              key={f.fel}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: merge }}
              disabled={merge}
              onPress={() => {
                lin();
                setDeschis(null);
                setFel(f.fel);
              }}
              style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, backgroundColor: on ? "#1E1E1C" : pressed ? "#171716" : "transparent" })}
            >
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? acc : "#4A4A46", alignItems: "center", justifyContent: "center" }}>
                {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: acc }} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <T weight="semibold" style={{ lineHeight: 19, color: stins ? "#8C8C85" : C.text }}>
                  {f.nume}
                </T>
                <T style={{ marginTop: 1, fontSize: 13, lineHeight: 18, color: stins ? "#8C8C85" : C.muted }}>{f.fel === "fulger" && pornit?.standard === "toti" ? "Cum mergea înainte de Fulger nou" : f.ce}</T>
              </View>
            </Pressable>
          );
        })}
      </View>

      {merge && lucru ? (
        <View style={{ marginTop: 16 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, marginBottom: 8 }} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: lucru.ids.length, now: lucru.rez.length }}>
            <T style={{ fontSize: 13, color: C.soft }}>{`${NUME[lucru.fel]} dă examenul…`}</T>
            <T style={{ fontSize: 13, color: C.soft, fontVariant: ["tabular-nums"] }}>{`${lucru.rez.length} din ${lucru.ids.length}`}</T>
          </View>
          <Progres cat={lucru.rez.length / Math.max(1, lucru.ids.length)} acc={acc} />
          <Mic sus={8}>Ține pagina deschisă. Dacă se întrerupe, continui de unde ai rămas.</Mic>
          {/* răspunsurile începute sunt deja plătite: le așteptăm și le păstrăm */}
          <Button
            kind="ghost"
            disabled={opresc}
            style={{ ...buton, marginTop: 12 }}
            onPress={() => {
              oprit.current = true;
              setOpresc(true);
            }}
          >
            {opresc ? "Se oprește, aștept răspunsurile începute…" : "Oprește"}
          </Button>
        </View>
      ) : lucru ? (
        <View style={{ marginTop: 16, borderRadius: 16, borderWidth: 1, borderColor: "#3A3A38", backgroundColor: "#1C1C1A", padding: 14 }}>
          <T weight="semibold">{`${lucru.scurt ? "Probă scurtă neterminată" : "Examen neterminat"}: ${NUME[lucru.fel]}`}</T>
          <Mic>{`S-au făcut ${lucru.rez.length} din ${lucru.ids.length}. Ce s-a făcut e păstrat, nu plătești de două ori.`}</Mic>
          <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
            <Button style={buton} onPress={() => void ruleaza(lucru)}>
              Continuă
            </Button>
            <Button
              kind="ghost"
              style={buton}
              onPress={() => {
                lin();
                tine(null);
                setErr("");
              }}
            >
              Renunță
            </Button>
          </View>
        </View>
      ) : (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr("Cât de lung")} style={{ marginTop: 12, flexDirection: "row", gap: 4, padding: 4, borderRadius: 16, backgroundColor: C.bg }}>
            {[false, true].map((v) => {
              const on = scurt === v;
              return (
                <Pressable
                  key={String(v)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    lin();
                    setScurt(v);
                  }}
                  style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 12, paddingVertical: 6, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.edge : pressed ? "#171716" : "transparent" })}
                >
                  <T weight="semibold" style={{ fontSize: 14, lineHeight: 18, color: on ? C.text : C.muted }}>
                    {v ? "Scurt" : "Întreg"}
                  </T>
                  <T style={{ fontSize: 12, lineHeight: 15, color: on ? C.text : C.muted }}>{`${v ? SCURT : cate} de situații`}</T>
                </Pressable>
              );
            })}
          </View>
          <T style={{ marginTop: 12, fontSize: 13, lineHeight: 18, color: C.soft }}>
            {scurt
              ? "Costă cam 2–3 lei. Vezi rezultatul aici, dar nu se salvează: 30 de situații sunt prea puține ca să le compari cu un examen întreg."
              : "Costă cam 5–25 lei, după cine îl dă (cel mai scump e Pro V3.2); vreo 4 lei din ei sunt notarea. Durează câteva minute."}
          </T>
          <Button disabled={!sit.length} style={{ ...buton, marginTop: 12 }} onPress={() => void ruleaza({ fel, scurt, ids: scurt ? alegeScurt(sit) : sit.map((s) => s.id), rez: [], at: Date.now() })}>
            {`${scurt ? "Pornește proba scurtă" : "Pornește examenul"}: ${NUME[fel]}`}
          </Button>
        </>
      )}
      {info ? <Mic sus={8}>{info}</Mic> : null}
      {err ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, fontSize: 13, lineHeight: 18, color: "#FFB39A" }}>
          {err}
        </T>
      ) : null}
      {err && !sit.length ? (
        <Button
          kind="ghost"
          style={{ ...buton, marginTop: 8 }}
          onPress={() => {
            setErr("");
            void incarca();
          }}
        >
          Mai încearcă
        </Button>
      ) : null}

      {Object.keys(probe).length ? (
        <>
          <Titlu>Probele scurte de acum</Titlu>
          <Mic>Nu se salvează: dispar când ieși de aici.</Mic>
          <Comparatie date={probe} />
        </>
      ) : null}

      <Titlu>Care e mai bun</Titlu>
      <Mic>Ultimul examen întreg al fiecăruia. O diferență de 1 sau 2 puncte la notă nu spune mult.</Mic>
      <Comparatie date={ultime} gol="nu l-a dat încă" />
      {FELURI.some((f) => !ultime[f.fel]?.runda.usd) ? <T style={{ marginTop: 4, fontSize: 12, lineHeight: 17, color: "#8C8C85" }}>Unde vezi „–” nu știm încă: dă examenul și acolo.</T> : null}

      <Titlu>Ce primesc oamenii</Titlu>
      {COMUTATOARE.map((c) => (
        <View key={c.care} style={{ marginTop: 12 }}>
          <T weight="medium" style={{ fontSize: 14, marginBottom: 8 }}>
            {c.nume}
          </T>
          <Segments
            label={c.nume}
            size="lg"
            options={CUI}
            value={pornit?.[c.care] ?? ("" as Cui)}
            disabled={!pornit}
            onChange={(cui) => {
              if (cui === pornit?.[c.care]) return;
              if (cui !== "toti") return void schimba(c.care, cui);
              Alert.alert("La toți clienții?", c.intreb, [
                { text: "Renunță", style: "cancel" },
                { text: "Da, la toți", onPress: () => void schimba(c.care, "toti") },
              ]);
            }}
          />
          {pornit ? <Mic sus={6}>{c.acum[pornit[c.care]]}</Mic> : null}
        </View>
      ))}
      {errCui ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, fontSize: 13, lineHeight: 18, color: "#FFB39A" }}>
          {errCui}
        </T>
      ) : null}

      {u ? (
        <>
          <Titlu>{`${u === proba ? "Proba scurtă" : "Ultimul examen"}: ${NUME[fel]}`}</Titlu>
          <View style={{ marginTop: 8, flexDirection: "row", alignItems: "flex-end", gap: 12 }} accessible>
            <T weight="bold" style={{ fontSize: 44, lineHeight: 48, color: culoare(u.runda.scor), fontVariant: ["tabular-nums"] }}>
              {nr(u.runda.scor)}
            </T>
            <T style={{ flex: 1, paddingBottom: 6, fontSize: 13, color: C.muted }}>{["din 100", u.runda.model, cand(u.runda.at)].filter(Boolean).join(" · ")}</T>
          </View>
          {dif !== null && inainte ? (
            <T weight="medium" style={{ marginTop: 8, fontSize: 14, lineHeight: 19, color: dif >= 0 ? acc : dif > -2 ? C.soft : "#FF8A7A" }}>
              {`${dif > 0 ? "+" : ""}${nr(dif)} față de data trecută (${nr(inainte.scor)}). ${dif >= 0 ? "Poate pleca." : dif > -2 ? "Aproape la fel." : "Mai slab: nu pleacă așa."}`}
            </T>
          ) : null}

          <View style={{ marginTop: 16, gap: 10 }}>
            {(Object.keys(CATEGORII) as Categorie[])
              .filter((c) => u.runda.pe[c] != null)
              .map((c) => {
                const x = u.runda.pe[c]!;
                return (
                  <View key={c} accessible>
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
        </>
      ) : null}

      {istoric.length ? (
        <>
          <Titlu>Examene de până acum</Titlu>
          <View style={{ marginTop: 8, gap: 8 }}>
            {[...istoric]
              .reverse()
              .slice(0, 10)
              .map((x) => (
                <View key={x.at} accessible style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <T style={{ flex: 1, fontSize: 13, lineHeight: 18, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>
                    <T weight="medium" style={{ fontSize: 13, color: C.soft }}>
                      {NUME[x.fel]}
                    </T>
                    {` · ${cand(x.at)} · ${x.model}`}
                  </T>
                  <T weight="semibold" style={{ fontSize: 13, color: culoare(x.scor), fontVariant: ["tabular-nums"] }}>
                    {nr(x.scor)}
                  </T>
                </View>
              ))}
          </View>
        </>
      ) : null}
    </View>
  );
}
