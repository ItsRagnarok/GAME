"use client";

// Nucleu memorie › „Ce știe despre tine”: ca în aplicație (nativ/src/ui/Fisa.tsx).
import { useEffect, useRef, useState } from "react";

type Fisa = { on: boolean; list: { id: string; text: string; at: number; cerut: boolean }[] };
const API = "/api/fulger/fisa";
async function cere(cale: string, init?: RequestInit): Promise<{ d?: Fisa; error?: string }> {
  try {
    const r = await fetch(cale, { cache: "no-store", ...init });
    const d = await r.json().catch(() => null);
    return r.ok && Array.isArray(d?.list) ? { d } : { error: d?.error || "Nu a mers acum. Mai încearcă." };
  } catch {
    return { error: "Nu mă pot conecta. Verifică internetul." };
  }
}

export function FisaButon() {
  const [f, setF] = useState<Fisa | null>(null);
  const [err, setErr] = useState("");
  const [sigur, setSigur] = useState(false);
  const foaie = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    void cere(API).then((r) => r.d && setF(r.d));
  }, []);
  /** Crește la fiecare schimbare făcută de om: un răspuns cerut înainte de ea nu o mai acoperă. */
  const schimbari = useRef(0);
  const ceasuri = useRef<ReturnType<typeof setTimeout>[]>([]);
  const opreste = () => ceasuri.current.forEach(clearTimeout);
  useEffect(() => () => ceasuri.current.forEach(clearTimeout), []);
  if (!f) return null;
  // La deschidere cere lista din nou, iar serverul notează și corectează după aceea, deci se mai uită de câteva ori cât stă deschisă.
  const deschide = () => {
    foaie.current?.showModal();
    opreste();
    ceasuri.current = [0, 6000, 14_000, 26_000].map((ms) =>
      setTimeout(() => {
        const v = schimbari.current;
        void cere(API).then((r) => r.d && v === schimbari.current && setF(r.d));
      }, ms),
    );
  };
  /** Se vede pe loc; dacă serverul n-a putut, vine înapoi cum era. */
  const schimba = async (nou: Fisa, cale: string, init: RequestInit) => {
    setErr("");
    setSigur(false);
    schimbari.current++;
    setF(nou);
    const r = await cere(cale, init);
    schimbari.current++;
    setF(r.d ?? f);
    if (r.error) setErr(r.error);
  };
  return (
    <>
      <button onClick={deschide} className="mb-2.5 flex min-h-[52px] w-full items-center gap-2.5 rounded-[18px] bg-[#1C1C1B] px-4 text-left">
        <span className="flex-1 text-[15px] font-semibold">Ce știe despre tine</span>
        <span className="text-[14px] text-[#A3A39C]">{f.list.length || (f.on ? "Încă nimic" : "Pornește")}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8C8C85" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
      <dialog
        ref={foaie}
        aria-label="Ce știe despre tine"
        onClose={opreste}
        onClick={(e) => e.target === e.currentTarget && foaie.current?.close()}
        onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
        className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-[520px] rounded-t-[26px] bg-[#141413] p-0 text-[#F4F4F1] backdrop:bg-black/65 sm:my-auto sm:rounded-[26px]"
      >
        <div className="px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          <div className="flex items-center">
            <h2 className="flex-1 text-[22px] font-bold tracking-tight">Ce știe despre tine</h2>
            <button onClick={() => foaie.current?.close()} aria-label="Închide" className="-mr-3 grid size-12 place-items-center text-[#A3A39C]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <p className="text-[14.5px] leading-normal text-[#CFCFC8]">Lucruri pe care i le-ai povestit, ca să nu le spui de două ori. Parolele și cardurile nu le notează niciodată, iar sănătatea doar dacă îi ceri tu.</p>
          <div className="mt-3.5 flex min-h-[60px] items-center gap-3 rounded-[18px] bg-[#0E0E0D] px-4">
            <span className="flex-1 text-[16px] font-medium">Învață singur din ce povestesc</span>
            <button
              role="switch"
              aria-checked={f.on}
              aria-label="Învață singur din ce povestesc"
              onClick={() => void schimba({ ...f, on: !f.on }, API, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ on: !f.on }) })}
              className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors ${f.on ? "bg-[color:var(--fg-acc)]" : "bg-[#3A3A37]"}`}
            >
              <span className={`absolute top-[3px] left-[3px] size-6 rounded-full transition-transform ${f.on ? "translate-x-5 bg-[#0E0E0D]" : "bg-[#CFCFC8]"}`} />
            </button>
          </div>
          {err && <p role="alert" className="mt-3 text-[14px] text-[#FFB4AB]">{err}</p>}
          {!f.on && <p className="mt-3.5 text-[14px] leading-snug text-[#A3A39C]">{f.list.length ? "Oprit: notează doar ce îi ceri. Ce e mai jos rămâne până apeși Uită." : "Oprit: notează doar când îi zici „ține minte că…”."}</p>}
          <ul className="mt-2.5">
            {f.list.map((r) => (
              <li key={r.id} className="flex min-h-[60px] items-center [&+&]:border-t [&+&]:border-[#242422]">
                <div className="min-w-0 flex-1 py-2.5">
                  <p translate="no" className="text-[16px] leading-snug break-words">{r.text}</p>
                  {r.cerut && <p className="text-[13px] text-[color:var(--fg-acc)]">I-ai cerut să țină minte</p>}
                </div>
                <button aria-label={`Uită: ${r.text}`} onClick={() => void schimba({ ...f, list: f.list.filter((x) => x.id !== r.id) }, `${API}?id=${r.id}`, { method: "DELETE" })} className="min-h-12 min-w-[60px] text-right text-[15px] font-semibold text-[#FF9C8F]">
                  Uită
                </button>
              </li>
            ))}
          </ul>
          {!f.list.length && f.on && <p className="mt-3.5 text-[15.5px] leading-normal text-[#CFCFC8]">Încă nimic. Povestește-i ca de obicei sau spune-i în chat: „ține minte că pe soția mea o cheamă Ana”.</p>}
          {f.list.length > 1 && (
            <button onClick={() => (sigur ? void schimba({ ...f, list: [] }, API, { method: "DELETE" }) : setSigur(true))} className="mt-3 min-h-12 text-[15px] font-semibold text-[#FF9C8F]">
              {sigur ? "Sigur? Uită tot" : "Uită tot"}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
