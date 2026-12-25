"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Rezultat, Runda } from "@/lib/examen";
import { CATEGORII, type Categorie } from "@/lib/examen-situatii";
import type { Fel } from "@/lib/fulger";
import type { Cui, Pornit } from "@/lib/variante";

type Sit = { id: string; cat: Categorie; m: string; c: string };
type Ultim = { runda: Runda; rez: Rezultat[] };
type PeFel = Partial<Record<Fel, Ultim | null>>;
/** Un examen în lucru: ce s-a notat până acum rămâne în telefon, ca să poată continua dacă se întrerupe. */
type Lucru = { fel: Fel; scurt: boolean; ids: string[]; rez: Rezultat[]; at: number };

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

const CUI: { v: Cui; nume: string }[] = [
  { v: "nimeni", nume: "Nimeni" },
  { v: "eu", nume: "Doar eu" },
  { v: "toti", nume: "Toți" },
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

const zi = (ms: number) =>
  new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ziScurt = (ms: number) => new Date(ms).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short" });
const nr = (x: number, zecimale = 1) => x.toLocaleString("ro-RO", { maximumFractionDigits: zecimale });
const culoare = (x: number) => (x >= 85 ? "var(--fg-acc)" : x >= 65 ? "#FFB547" : "#FF6B5A");
const baniDin = (usd: number) => usd * 100 * LEI_PE_USD;
/** Când modelul sau evaluatorul n-a răspuns, serverul trimite 0 cu unul din motivele astea: nu e o notă, se mai încearcă. */
const areNota = (r: Rezultat) => r.motiv !== "Eroare." && r.motiv !== "Fără notă.";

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
  const runda = { at: Date.now(), model: "", pro: !l.fel.startsWith("fulger"), fel: l.fel, scor: media(l.rez.map((r) => r.scor)) ?? 0, n: l.rez.length, pe, prim: media(l.rez.map((r) => r.prim || undefined)), usd: media(l.rez.map((r) => r.usd || undefined)) };
  return { runda, rez: [...l.rez].sort((a, b) => a.scor - b.scor) };
}

const citeste = <T,>(cheie: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(cheie) || "null") as T | null;
  } catch {
    return null;
  }
};
const scrie = (cheie: string, v: unknown) => {
  try {
    if (v) localStorage.setItem(cheie, JSON.stringify(v));
    else localStorage.removeItem(cheie);
  } catch {}
};

async function cere<T>(metoda?: string, body?: unknown): Promise<{ d: T; error?: undefined } | { d?: undefined; error: string }> {
  try {
    const r = await fetch(API, metoda ? { method: metoda, headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
    const d = await r.json().catch(() => null);
    return r.ok && d ? { d } : { error: d?.error || "Nu a mers acum. Mai încearcă." };
  } catch {
    return { error: "Nu mă pot conecta. Verifică internetul." };
  }
}

function Titlu({ children }: { children: string }) {
  return <h3 className="mt-6 text-[12px] font-semibold tracking-wide text-[#8C8C85] uppercase">{children}</h3>;
}

/** O alegere dintre mai multe: e un buton radio adevărat, ascuns, ca să meargă și din tastatură. */
function Radio({ grup, ales, onAles, disabled, className, children }: { grup: string; ales: boolean; onAles: () => void; disabled?: boolean; className: string; children: ReactNode }) {
  return (
    <label className={`relative cursor-pointer transition-colors has-disabled:cursor-default has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[color:var(--fg-acc)] ${className}`}>
      <input type="radio" name={grup} checked={ales} disabled={disabled} onChange={onAles} className="sr-only" />
      {children}
    </label>
  );
}

/** Cele cinci feluri unul lângă altul: nota, cât costă un răspuns, cât aștepți primul cuvânt. Cel mai bun din fiecare coloană iese în față. */
function Comparatie({ date, gol }: { date: PeFel; gol?: string }) {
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
  return (
    <>
      {cate > 1 && (
        <dl className="mt-3 grid grid-cols-3 gap-2">
          {["Cel mai bun", "Cel mai ieftin", "Cel mai rapid"].map((t, i) => (
            <div key={t} className="rounded-2xl bg-[#1C1C1A] px-2.5 py-2.5">
              <dt className="text-[11.5px] leading-tight text-[#A3A39C]">{t}</dt>
              <dd className={`mt-1 text-[14px] leading-tight font-semibold ${top[i] ? "text-[color:var(--fg-acc)]" : "text-[#6E6E68]"}`}>{top[i]?.cine ?? "–"}</dd>
            </div>
          ))}
        </dl>
      )}
      <table className="mt-3 w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="align-bottom text-[11.5px] leading-tight text-[#8C8C85]">
            <td className="w-[37%]" />
            {["Nota", "Un răspuns costă", "Primul cuvânt după"].map((t) => (
              <th key={t} scope="col" className="pb-2 pl-2 text-right font-medium">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {randuri.map((r) => (
            <tr key={r.fel} className="border-t border-[#222220]">
              <th scope="row" className="py-2.5 font-normal">
                <span className="block text-[14px] leading-tight font-semibold">{r.nume}</span>
                <span className="mt-0.5 block text-[11.5px] leading-tight text-[#8C8C85]">{r.at ? ziScurt(r.at) : gol}</span>
              </th>
              {r.v.map((x, i) => (
                <td key={i} className="py-2.5 pl-2 text-right tabular-nums">
                  <span className={`block text-[16px] leading-tight ${x == null ? "text-[#6E6E68]" : x === top[i]?.x ? "font-bold text-[color:var(--fg-acc)]" : "font-medium text-[#CFCFC8]"}`}>{text(x, i)}</span>
                  {x != null && <span className="mt-0.5 block text-[11px] leading-tight text-[#8C8C85]">{["din 100", "bani", "secunde"][i]}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** În admin: examenul lui Fulger. Alegi cine îl dă, trece situațiile pe bucăți și compari nota, costul și viteza. */
export function ExamenPanou() {
  const [sit, setSit] = useState<Sit[]>([]);
  const [istoric, setIstoric] = useState<(Runda & { fel: Fel })[]>([]);
  const [ultime, setUltime] = useState<PeFel>({});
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
  const [deschis, setDeschis] = useState<string | null>(null);
  const [intreb, setIntreb] = useState<keyof Pornit | null>(null);
  const [errCui, setErrCui] = useState("");
  const oprit = useRef(false);
  const salvez = useRef(false);
  const schimbari = useRef(0);

  async function incarca() {
    const s = schimbari.current;
    const r = await cere<{ situatii: Sit[]; istoric: (Runda & { fel: Fel })[]; ultime: PeFel; pornit: Pornit | null }>();
    if (!r.d) return setErr(r.error);
    setSit(r.d.situatii);
    setIstoric(r.d.istoric);
    setUltime(r.d.ultime);
    if (s === schimbari.current) setPornit(r.d.pornit);
    // data viitoare cifrele apar pe loc, fără răspunsuri (sunt mari)
    scrie(STIUT, { istoric: r.d.istoric, pornit: r.d.pornit, ultime: Object.fromEntries(FELURI.map((f) => [f.fel, r.d.ultime[f.fel] && { runda: r.d.ultime[f.fel]!.runda, rez: [] }])) });
  }
  useEffect(() => {
    const st = citeste<{ istoric: (Runda & { fel: Fel })[]; pornit: Pornit; ultime: PeFel }>(STIUT);
    if (st) {
      setIstoric(st.istoric);
      setPornit(st.pornit);
      setUltime(st.ultime);
    }
    const l = citeste<Lucru>(NETERMINAT);
    // mai vechi de o zi: între timp Fulger s-a putut schimba, nota ar fi amestecată
    if (l && Date.now() - l.at < 86_400_000) {
      setLucru(l);
      setFel(l.fel);
    } else if (l) scrie(NETERMINAT, null);
    void incarca();
    return () => {
      oprit.current = true;
    };
  }, []);

  const tine = (l: Lucru | null) => {
    setLucru(l);
    scrie(NETERMINAT, l);
  };

  async function ruleaza(start: Lucru) {
    let l = start;
    tine(l);
    setMerge(true);
    setOpresc(false);
    setErr("");
    setInfo("");
    oprit.current = false;
    // ecranul telefonului nu se stinge cât merge
    const treaz = await navigator.wakeLock?.request("screen").catch(() => null);
    const lipsesc = () => {
      const au = new Set(l.rez.map((r) => r.id));
      return l.ids.filter((id) => !au.has(id));
    };
    let esecuri = 0;
    let motiv = "";
    const stop = () => oprit.current || esecuri >= ESECURI;
    if (lipsesc().length) await cere("POST", { pregateste: true, fel: l.fel });
    // ce n-a primit notă se mai încearcă la tura următoare
    for (let tura = 0; tura < 3 && !stop(); tura++) {
      const ramase = lipsesc();
      let urm = 0;
      const lucreaza = async () => {
        while (urm < ramase.length && !stop()) {
          const ids = ramase.slice(urm, (urm += BUCATA));
          const r = await cere<{ rez?: Rezultat[] }>("POST", { ids, fel: l.fel });
          const bune = (r.d?.rez ?? []).filter(areNota).map((x) => ({ ...x, raspuns: x.raspuns.slice(0, 1200) }));
          if (bune.length) {
            esecuri = 0;
            l = { ...l, rez: [...l.rez, ...bune] };
            tine(l);
          } else {
            motiv = r.error ?? "Fulger nu răspunde. Vezi dacă mai e credit, apoi mai încearcă.";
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
      const r = l.scurt ? null : await cere("PUT", { rez: l.rez, fel: l.fel, at: l.at });
      if (r?.error) setErr("Examenul e gata, dar nu am putut salva rezultatul. Apasă „Continuă” ca să mai încerc.");
      else {
        if (l.scurt) setProbe((p) => ({ ...p, [l.fel]: rezumat(l) }));
        else await incarca();
        tine(null);
        if (lipsa) setInfo(lipsa === 1 ? "O situație n-a primit notă și nu intră în medie." : `${lipsa} situații n-au primit notă și nu intră în medie.`);
      }
    }
    void treaz?.release().catch(() => {});
    setMerge(false);
  }

  async function schimba(care: keyof Pornit, cui: Cui) {
    if (!pornit || salvez.current) return;
    const inainte = pornit;
    schimbari.current++;
    setIntreb(null);
    setErrCui("");
    setPornit({ ...pornit, [care]: cui });
    salvez.current = true;
    const r = await cere<{ pornit: Pornit | null }>("PATCH", { care, cui });
    if (r.d) {
      const nou = r.d.pornit;
      setPornit((p) => nou ?? p);
    } else {
      setPornit(inainte);
      setErrCui(r.error);
    }
    salvez.current = false;
  }

  const cate = sit.length || 150;
  const proba = probe[fel];
  const intregul = ultime[fel];
  const u = proba && (!intregul || proba.runda.at > intregul.runda.at) ? proba : intregul;
  const aceleasi = istoric.filter((x) => x.fel === fel);
  const inainte = u !== proba && aceleasi.length > 1 ? aceleasi[aceleasi.length - 2] : null;
  const dif = u && inainte ? u.runda.scor - inainte.scor : null;
  const text = new Map(sit.map((s) => [s.id, s]));
  const slabe = (u?.rez ?? []).filter((r) => r.scor < 85 && (r.raspuns || r.greseli.length)).slice(0, 12);
  const necunoscut = FELURI.some((f) => !ultime[f.fel]?.runda.usd);
  const plin = "min-h-11 rounded-full bg-[color:var(--fg-acc)] px-5 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50";
  const contur = "min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold";

  return (
    <section className="mt-3 rounded-[22px] border border-[#2A2A28] bg-[#161615] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Examenul lui Fulger</h2>
          <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">{`${cate} de situații scrise de noi. Fulger răspunde la fiecare, iar răspunsul primește o notă de la 0 la 100.`}</p>
        </div>
        <Link href="/fulger/admin/note" className="flex min-h-11 shrink-0 items-center rounded-full border border-[#2A2A28] px-3.5 text-[13px] font-medium text-[#CFCFC8]">
          Note
        </Link>
      </div>

      <Titlu>Cine dă examenul</Titlu>
      <div role="radiogroup" aria-label="Cine dă examenul" className="mt-2 overflow-hidden rounded-2xl border border-[#222220] bg-[#121211]">
        {FELURI.map((f) => {
          const on = fel === f.fel;
          return (
            <Radio
              key={f.fel}
              grup="examen-fel"
              ales={on}
              disabled={merge}
              onAles={() => {
                setFel(f.fel);
                setDeschis(null);
              }}
              className={`flex min-h-14 items-center gap-3 px-3.5 py-2.5 [&+&]:border-t [&+&]:border-[#222220] ${on ? "bg-[#1E1E1C]" : "has-disabled:text-[#8C8C85]"}`}
            >
              <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-[color:var(--fg-acc)]" : "border-[#4A4A46]"}`}>
                {on && <span className="size-2.5 rounded-full bg-[color:var(--fg-acc)]" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] leading-tight font-semibold">{f.nume}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[#A3A39C]">{f.fel === "fulger" && pornit?.standard === "toti" ? "Cum mergea înainte de Fulger nou" : f.ce}</span>
              </span>
            </Radio>
          );
        })}
      </div>

      {merge && lucru ? (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3 text-[13px] text-[#CFCFC8] tabular-nums">
            <span>{`${NUME[lucru.fel]} dă examenul…`}</span>
            <span>{`${lucru.rez.length} din ${lucru.ids.length}`}</span>
          </div>
          <div role="progressbar" aria-label="Cât s-a făcut" aria-valuemin={0} aria-valuemax={lucru.ids.length} aria-valuenow={lucru.rez.length} className="mt-2 h-2 overflow-hidden rounded-full bg-[#262624]">
            <i className="block h-full rounded-full bg-[color:var(--fg-acc)] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(lucru.rez.length / Math.max(1, lucru.ids.length)) * 100}%` }} />
          </div>
          <p className="mt-2 text-[13px] leading-snug text-[#A3A39C]">Ține pagina deschisă. Dacă se întrerupe, continui de unde ai rămas.</p>
          {/* răspunsurile începute sunt deja plătite: le așteptăm și le păstrăm */}
          <button
            disabled={opresc}
            onClick={() => {
              oprit.current = true;
              setOpresc(true);
            }}
            className={`mt-3 disabled:text-[#A3A39C] ${contur}`}
          >
            {opresc ? "Se oprește, aștept răspunsurile începute…" : "Oprește"}
          </button>
        </div>
      ) : lucru ? (
        <div className="mt-4 rounded-2xl border border-[#3A3A38] bg-[#1C1C1A] p-3.5">
          <p className="text-[15px] font-semibold">{`${lucru.scurt ? "Probă scurtă neterminată" : "Examen neterminat"}: ${NUME[lucru.fel]}`}</p>
          <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">{`S-au făcut ${lucru.rez.length} din ${lucru.ids.length}. Ce s-a făcut e păstrat, nu plătești de două ori.`}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => ruleaza(lucru)} className={plin}>
              Continuă
            </button>
            <button
              onClick={() => {
                tine(null);
                setErr("");
              }}
              className={contur}
            >
              Renunță
            </button>
          </div>
        </div>
      ) : (
        <>
          <div role="radiogroup" aria-label="Cât de lung" className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-[#0E0E0D] p-1">
            {[false, true].map((v) => (
              <Radio key={String(v)} grup="examen-lung" ales={scurt === v} onAles={() => setScurt(v)} className={`flex min-h-12 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-center ${scurt === v ? "bg-[#2A2A28] text-[#F4F4F1]" : "text-[#A3A39C]"}`}>
                <span className="text-[14px] leading-tight font-semibold">{v ? "Scurt" : "Întreg"}</span>
                <span className="text-[12px] leading-tight">{`${v ? SCURT : cate} de situații`}</span>
              </Radio>
            ))}
          </div>
          <p className="mt-3 text-[13px] leading-snug text-[#CFCFC8]">
            {scurt
              ? "Costă cam 2–3 lei. Vezi rezultatul aici, dar nu se salvează: 30 de situații sunt prea puține ca să le compari cu un examen întreg."
              : "Costă cam 5–25 lei, după cine îl dă (cel mai scump e Pro V3.2); vreo 4 lei din ei sunt notarea. Durează câteva minute."}
          </p>
          <button onClick={() => ruleaza({ fel, scurt, ids: scurt ? alegeScurt(sit) : sit.map((s) => s.id), rez: [], at: Date.now() })} disabled={!sit.length} className={`mt-3 ${plin}`}>
            {`${scurt ? "Pornește proba scurtă" : "Pornește examenul"}: ${NUME[fel]}`}
          </button>
        </>
      )}
      {info && <p role="status" className="mt-2 text-[13px] text-[#A3A39C]">{info}</p>}
      {err && <p role="alert" className="mt-2 text-[13px] text-[#FFB39A]">{err}</p>}
      {err && !sit.length && (
        <button
          onClick={() => {
            setErr("");
            void incarca();
          }}
          className={`mt-2 ${contur}`}
        >
          Mai încearcă
        </button>
      )}

      {Object.keys(probe).length > 0 && (
        <>
          <Titlu>Probele scurte de acum</Titlu>
          <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">Nu se salvează: dispar când ieși de aici.</p>
          <Comparatie date={probe} />
        </>
      )}

      <Titlu>Care e mai bun</Titlu>
      <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">Ultimul examen întreg al fiecăruia. O diferență de 1 sau 2 puncte la notă nu spune mult.</p>
      <Comparatie date={ultime} gol="nu l-a dat încă" />
      {necunoscut && <p className="mt-1 text-[12px] leading-snug text-[#8C8C85]">Unde vezi „–” nu știm încă: dă examenul și acolo.</p>}

      <Titlu>Ce primesc oamenii</Titlu>
      {COMUTATOARE.map((c) => (
        <div key={c.care} className="mt-3">
          <p className="text-[14px] font-medium">{c.nume}</p>
          <div role="radiogroup" aria-label={c.nume} className="mt-2 grid grid-cols-3 gap-1 rounded-2xl bg-[#0E0E0D] p-1">
            {CUI.map((o) => {
              const on = pornit?.[c.care] === o.v;
              return (
                <Radio
                  key={o.v}
                  grup={`examen-${c.care}`}
                  ales={on}
                  disabled={!pornit}
                  onAles={() => {
                    if (o.v === "toti") setIntreb(c.care);
                    else void schimba(c.care, o.v);
                  }}
                  className={`grid min-h-11 place-items-center rounded-xl px-1 text-center text-[14px] font-medium ${on ? "bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "text-[#CFCFC8]"}`}
                >
                  {o.nume}
                </Radio>
              );
            })}
          </div>
          {intreb === c.care ? (
            <div className="fg-cadou-in mt-2 rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/8 p-3">
              <p role="alert" className="text-[14px] leading-snug">{c.intreb}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => schimba(c.care, "toti")} className={plin}>
                  Da, la toți
                </button>
                <button onClick={() => setIntreb(null)} className={contur}>
                  Renunță
                </button>
              </div>
            </div>
          ) : (
            pornit && <p className="mt-1.5 text-[13px] leading-snug text-[#A3A39C]">{c.acum[pornit[c.care]]}</p>
          )}
        </div>
      ))}
      {errCui && <p role="alert" className="mt-2 text-[13px] text-[#FFB39A]">{errCui}</p>}

      {u && (
        <>
          <Titlu>{`${u === proba ? "Proba scurtă" : "Ultimul examen"}: ${NUME[fel]}`}</Titlu>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-[44px] leading-none font-bold tabular-nums" style={{ color: culoare(u.runda.scor) }}>
              {nr(u.runda.scor)}
            </span>
            <span className="pb-1 text-[13px] text-[#A3A39C]">{["din 100", u.runda.model, zi(u.runda.at)].filter(Boolean).join(" · ")}</span>
          </div>
          {dif !== null && inainte && (
            <p className={`mt-2 text-[14px] font-medium ${dif >= 0 ? "text-[color:var(--fg-acc)]" : dif > -2 ? "text-[#CFCFC8]" : "text-[#FF8A7A]"}`}>
              {`${dif > 0 ? "+" : ""}${nr(dif)} față de data trecută (${nr(inainte.scor)}). ${dif >= 0 ? "Poate pleca." : dif > -2 ? "Aproape la fel." : "Mai slab: nu pleacă așa."}`}
            </p>
          )}

          <div className="mt-4 grid gap-2">
            {(Object.keys(CATEGORII) as Categorie[])
              .filter((c) => u.runda.pe[c] != null)
              .map((c) => (
                <div key={c}>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[#CFCFC8]">{CATEGORII[c]}</span>
                    <span className="tabular-nums" style={{ color: culoare(u.runda.pe[c]!) }}>
                      {nr(u.runda.pe[c]!)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#262624]">
                    <i className="block h-full rounded-full" style={{ width: `${u.runda.pe[c]}%`, background: culoare(u.runda.pe[c]!) }} />
                  </div>
                </div>
              ))}
          </div>

          {slabe.length > 0 && (
            <>
              <Titlu>Cele mai slabe răspunsuri</Titlu>
              <div className="mt-2 grid gap-2">
                {slabe.map((r) => {
                  const s = text.get(r.id);
                  const on = deschis === r.id;
                  return (
                    <button key={r.id} aria-expanded={on} onClick={() => setDeschis(on ? null : r.id)} className="rounded-2xl border border-[#222220] bg-[#121211] p-3 text-left">
                      <span className="flex items-start justify-between gap-3">
                        <span className="text-[14px] text-[#F4F4F1]">{s?.m ?? r.id}</span>
                        <span className="shrink-0 font-semibold tabular-nums" style={{ color: culoare(r.scor) }}>
                          {r.scor}
                        </span>
                      </span>
                      {r.greseli[0] && <span className="mt-1 block text-[13px] text-[#FFB39A]">{r.greseli[0]}</span>}
                      {on && (
                        <span className="mt-3 block space-y-2 text-[13px] leading-snug">
                          <span className="block text-[#A3A39C]">Ce trebuia: {s?.c}</span>
                          <span className="block whitespace-pre-wrap rounded-xl bg-[#1C1C1A] p-2.5 text-[#E8E8E3]">{r.raspuns || "(fără răspuns)"}</span>
                          {r.greseli.slice(1).map((g, i) => (
                            <span key={i} className="block text-[#FFB39A]">{g}</span>
                          ))}
                          <span className="block text-[#8C8C85]">{r.motiv}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {istoric.length > 0 && (
        <>
          <Titlu>Examene de până acum</Titlu>
          <ul className="mt-2 grid gap-2">
            {[...istoric].reverse().slice(0, 10).map((x) => (
              <li key={x.at} className="flex items-baseline justify-between gap-3 text-[13px] tabular-nums">
                <span className="min-w-0">
                  <span className="font-medium text-[#CFCFC8]">{NUME[x.fel]}</span> <span className="text-[#8C8C85]">{`· ${zi(x.at)} · ${x.model}`}</span>
                </span>
                <span className="font-semibold" style={{ color: culoare(x.scor) }}>{nr(x.scor)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
