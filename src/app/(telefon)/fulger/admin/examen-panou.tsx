"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CATEGORII, type Categorie } from "@/lib/examen-situatii";

type Sit = { id: string; cat: Categorie; m: string; c: string };
type Rez = { id: string; cat: Categorie; scor: number; raspuns: string; greseli: string[]; motiv: string; ms: number };
type Runda = { at: number; model: string; pro: boolean; scor: number; n: number; pe: Partial<Record<Categorie, number>> };
type Ultim = { runda: Runda; rez: Rez[] } | null;

const BUCATA = 5;
const DEODATA = 3;
const zi = (ms: number) =>
  new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const nr = (x: number) => x.toLocaleString("ro-RO", { maximumFractionDigits: 1 });
const culoare = (x: number) => (x >= 85 ? "#C6FF4A" : x >= 65 ? "#FFB547" : "#FF6B5A");

/** În admin: examenul lui Fulger. Trece situațiile pe bucăți, arată nota și ce a ieșit prost. */
export function ExamenPanou() {
  const [sit, setSit] = useState<Sit[]>([]);
  const [istoric, setIstoric] = useState<Runda[]>([]);
  const [ultim, setUltim] = useState<{ fulger: Ultim; pro: Ultim }>({ fulger: null, pro: null });
  const [pro, setPro] = useState(false);
  const [gata, setGata] = useState(0);
  const [merge, setMerge] = useState(false);
  const [err, setErr] = useState("");
  const [deschis, setDeschis] = useState<string | null>(null);
  const oprit = useRef(false);

  async function incarca() {
    const r = await fetch("/api/fulger/examen");
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) return setErr(d?.error || "Nu am putut citi examenul.");
    setSit(d.situatii);
    setIstoric(d.istoric);
    setUltim({ fulger: d.ultim, pro: d.ultimPro });
  }
  useEffect(() => {
    void incarca();
  }, []);

  async function porneste() {
    if (!sit.length) return;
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
          const r = await fetch("/api/fulger/examen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids, pro }) }).catch(() => null);
          const d = r?.ok ? await r.json().catch(() => null) : null;
          if (d?.rez) {
            rez.push(...d.rez);
            setGata(rez.length);
            break;
          }
        }
      }
    };
    await Promise.all(Array.from({ length: DEODATA }, lucreaza));
    if (oprit.current) {
      setMerge(false);
      return;
    }
    if (rez.length < sit.length * 0.9) {
      setErr(`Au mers doar ${rez.length} din ${sit.length}. Nu salvez un examen pe jumătate; mai încearcă.`);
      setMerge(false);
      return;
    }
    const r = await fetch("/api/fulger/examen", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ rez, pro }) }).catch(() => null);
    if (!r?.ok) setErr("Examenul a mers, dar nu am putut salva rezultatul.");
    await incarca();
    setMerge(false);
  }

  const u = pro ? ultim.pro : ultim.fulger;
  const aceleasi = istoric.filter((x) => x.pro === pro);
  const inainte = aceleasi.length > 1 ? aceleasi[aceleasi.length - 2] : null;
  const dif = u && inainte ? u.runda.scor - inainte.scor : null;
  const text = new Map(sit.map((s) => [s.id, s]));
  const slabe = (u?.rez ?? []).filter((r) => r.raspuns || r.greseli.length).slice(0, 12);
  const pill = (on: boolean) =>
    `min-h-10 rounded-full border px-3.5 text-[13px] font-medium ${on ? "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8]"}`;

  return (
    <section className="mt-3 rounded-[22px] border border-[#2A2A28] bg-[#161615] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Examenul lui Fulger</p>
          <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">
            {sit.length || 150} de situații scrise de noi, fără nimic de la oameni. Un evaluator notează fiecare răspuns de la 0 la 100. O versiune nouă a modelului pleacă doar dacă nu iese mai slab decât data trecută.
          </p>
        </div>
        <Link href="/fulger/admin/note" className="min-h-10 shrink-0 rounded-full border border-[#2A2A28] px-3.5 py-2.5 text-[13px] font-medium text-[#CFCFC8]">
          Note
        </Link>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={merge} onClick={() => setPro(false)} aria-pressed={!pro} className={pill(!pro)}>Fulger</button>
        <button disabled={merge} onClick={() => setPro(true)} aria-pressed={pro} className={pill(pro)}>Fulger Pro</button>
      </div>

      {merge ? (
        <div className="mt-4">
          <div className="flex items-center justify-between text-[13px] text-[#A3A39C] tabular-nums">
            <span>Fulger răspunde, evaluatorul notează…</span>
            <span>
              {gata} / {sit.length}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#262624]">
            <i className="block h-full rounded-full bg-[#C6FF4A] transition-[width] duration-500" style={{ width: `${(gata / Math.max(1, sit.length)) * 100}%` }} />
          </div>
          <button onClick={() => (oprit.current = true)} className="mt-3 min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold">
            Oprește
          </button>
        </div>
      ) : (
        <button onClick={porneste} disabled={!sit.length} className="mt-4 min-h-11 rounded-full bg-[#C6FF4A] px-5 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
          Pornește examenul
        </button>
      )}
      <p className="mt-2 text-[12px] text-[#6E6E68]">Durează câteva minute. Costul apare la Consum, la „examen”.</p>
      {err && <p className="mt-2 text-[13px] text-[#FFB39A]">{err}</p>}

      {u && (
        <div className="mt-5">
          <div className="flex items-end gap-3">
            <span className="text-[44px] leading-none font-bold tabular-nums" style={{ color: culoare(u.runda.scor) }}>
              {nr(u.runda.scor)}
            </span>
            <span className="pb-1 text-[13px] text-[#A3A39C]">
              din 100 · {u.runda.model} · {zi(u.runda.at)}
            </span>
          </div>
          {dif !== null && inainte && (
            <p className={`mt-2 text-[14px] font-medium ${dif >= 0 ? "text-[#C6FF4A]" : "text-[#FF8A7A]"}`}>
              {dif >= 0 ? `${dif > 0 ? "+" : ""}${nr(dif)} față de data trecută (${nr(inainte.scor)}). Poate pleca.` : `${nr(dif)} față de data trecută (${nr(inainte.scor)}). Mai slab: nu pleacă așa.`}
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
              <p className="mt-5 text-[12px] font-semibold tracking-wide text-[#8C8C85] uppercase">Cele mai slabe răspunsuri</p>
              <div className="mt-2 grid gap-2">
                {slabe.map((r) => {
                  const s = text.get(r.id);
                  const on = deschis === r.id;
                  return (
                    <button key={r.id} onClick={() => setDeschis(on ? null : r.id)} className="rounded-2xl border border-[#222220] bg-[#121211] p-3 text-left">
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
        </div>
      )}

      {aceleasi.length > 1 && (
        <>
          <p className="mt-5 text-[12px] font-semibold tracking-wide text-[#8C8C85] uppercase">Examene de până acum</p>
          <div className="mt-2 grid gap-1">
            {[...aceleasi].reverse().slice(0, 8).map((x) => (
              <div key={x.at} className="flex justify-between text-[13px] tabular-nums">
                <span className="text-[#A3A39C]">
                  {zi(x.at)} · {x.model}
                </span>
                <span style={{ color: culoare(x.scor) }}>{nr(x.scor)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
