"use client";

// Acordul pentru furnizorii externi de inteligență artificială (Apple, regula 5.1.2(i)), ca în aplicația nativă.
// Pe site apare doar în aplicația de telefon (cea care deschide site-ul în ea, „FulgerApp/” în user agent):
// înainte de primul mesaj, omul află că mesajele, pozele și mesajele vocale pleacă la ei ca să-i poată răspunde.
// În browser apare doar dacă și-a retras acordul din aplicația nativă (Setări › Datele tale): până nu îl dă din nou,
// nu pleacă nimic nici de aici.
// Alegerea se ține pe cont (/api/fulger/acord), deci se cere o singură dată, pe orice telefon.

import { useCallback, useEffect, useState } from "react";

/** „?” = încă nu știm; true = de acord; false = n-a fost de acord (încă). */
export type AcordAI = "?" | boolean;
const cheie = (cont: string) => `fulger-acord-ai:${cont.toLowerCase()}`;

/** În aplicația de telefon, sau oriunde dacă și-a retras acordul; altfel nu se cere (întoarce mereu true). */
export function useAcordAI(cont: string | null) {
  const [inApp, setInApp] = useState(false);
  const [acord, setAcord] = useState<AcordAI>("?");
  const [amanat, setAmanat] = useState(false);
  const [retras, setRetras] = useState(false);

  useEffect(() => {
    setInApp(/FulgerApp\//.test(navigator.userAgent));
  }, []);

  useEffect(() => {
    if (!cont) return;
    let viu = true;
    if (!inApp) {
      setRetras(false);
      fetch("/api/fulger/acord", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { acord?: boolean | null } | null) => {
          if (!viu || d?.acord !== false) return;
          // Doar rândul de sub chat; ecranul se deschide din el.
          setRetras(true);
          setAcord(false);
          setAmanat(true);
        })
        .catch(() => {});
      return () => {
        viu = false;
      };
    }
    let local = false;
    try {
      local = localStorage.getItem(cheie(cont)) === "1";
    } catch {}
    setAcord(local ? true : "?");
    setAmanat(false);
    fetch("/api/fulger/acord", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { acord?: boolean | null; salvat?: boolean } | null) => {
        if (!viu) return;
        if (!d) return setAcord(local);
        if (d.acord === true) {
          try {
            localStorage.setItem(cheie(cont), "1");
          } catch {}
          return setAcord(true);
        }
        if (d.acord === false) {
          try {
            localStorage.removeItem(cheie(cont));
          } catch {}
          return setAcord(false);
        }
        // serverul nu știe încă: dacă a fost de acord pe telefonul ăsta, îl trecem și pe cont
        if (local && d.salvat) void fetch("/api/fulger/acord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: true }) }).catch(() => {});
        setAcord(local);
      })
      .catch(() => viu && setAcord(local));
    return () => {
      viu = false;
    };
  }, [inApp, cont]);

  const da = useCallback(() => {
    setAcord(true);
    setAmanat(false);
    try {
      if (cont) localStorage.setItem(cheie(cont), "1");
    } catch {}
    void fetch("/api/fulger/acord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: true }) }).catch(() => {});
  }, [cont]);

  const cere = inApp || retras;
  return {
    /** Se cere acordul aici (aplicația de telefon sau un cont care și l-a retras). */
    cere,
    /** Poate trimite: pe site mereu, cât nu și-a retras acordul; în aplicație doar după „Sunt de acord”. */
    poate: !cere || acord === true,
    acord: cere ? acord : true,
    /** Ecranul e deschis acum. */
    deschis: cere && !!cont && acord === false && !amanat,
    da,
    nuAcum: () => setAmanat(true),
    dinNou: () => setAmanat(false),
  };
}

const PUNCTE = [
  { d: "M4 5h16v11H9l-5 4z", titlu: "Mesajele", text: "Ce îi scrii și conversația de până acum, ca să înțeleagă despre ce vorbiți." },
  {
    d: "M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM4 18l5.5-5.5 3.5 3.5 2.5-2.5L20 18M9 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6z",
    titlu: "Pozele",
    text: "Pozele pe care i le trimiți, ca să le poată vedea și explica.",
  },
  { d: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3", titlu: "Vocea", text: "Mesajele vocale și ce spui în apeluri, ca să fie transformate în text și să-ți răspundă." },
];

const CSS = `
@keyframes acord-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes acord-glow{0%,100%{opacity:.08;transform:scale(1)}50%{opacity:.2;transform:scale(1.18)}}
.acord-a{animation:acord-in .38s cubic-bezier(.2,.7,.2,1) both}
.acord-glow{animation:acord-glow 2.8s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){.acord-a{animation:none}.acord-glow{animation:none;opacity:.14;transform:scale(1.1)}}
`;

/** Ecranul „Înainte să vorbim”: peste tot, până alege. */
export function EcranAcordAI({ onDa, onNuAcum }: { onDa: () => void; onNuAcum: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onNuAcum();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onNuAcum]);
  const pe = (i: number) => ({ className: "acord-a", style: { animationDelay: `${90 + i * 70}ms` } });
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="acord-titlu" className="fixed inset-0 z-[80] flex flex-col bg-[#0E0E0D] font-sans text-[#F4F4F1]">
      <style>{CSS}</style>
      <div className="flex-1 overflow-y-auto px-6 pt-[max(40px,calc(env(safe-area-inset-top)+28px))] pb-4">
        <div {...pe(0)}>
          <div className="relative grid size-16 place-items-center">
            <span className="acord-glow absolute inset-0 rounded-[20px] bg-[color:var(--fg-acc)]" aria-hidden />
            <span className="relative grid size-16 place-items-center rounded-[20px] border border-[color:var(--fg-acc)]/30 bg-[color:var(--fg-acc)]/[.06]">
              <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden>
                <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" fill="var(--fg-acc)" />
              </svg>
            </span>
          </div>
        </div>
        <h2 id="acord-titlu" {...pe(1)} className="acord-a mt-[22px] text-[27px] font-bold tracking-tight">
          Înainte să vorbim
        </h2>
        <p {...pe(2)} className="acord-a mt-2.5 text-[16px] leading-[1.45] text-[#CFCFC8]">
          Ca să-ți poată răspunde, Fulger trimite mesajele, pozele și mesajele vocale unor furnizori externi de inteligență artificială. Ei îl ajută să înțeleagă și să scrie răspunsul.
        </p>
        <div className="mt-[22px] flex flex-col gap-2.5">
          {PUNCTE.map((p, k) => (
            <div key={p.titlu} {...pe(3 + k)} className="acord-a flex items-start gap-3 rounded-[18px] border border-[#1F1F1E] bg-[#141413] p-3.5">
              <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[color:var(--fg-acc)]/[.12] text-[color:var(--fg-acc)]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={p.d} />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-semibold">{p.titlu}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-[#A3A39C]">{p.text}</span>
              </span>
            </div>
          ))}
        </div>
        <p {...pe(6)} className="acord-a mt-5 text-[14.5px] leading-[1.45] text-[#CFCFC8]">
          Le folosim doar ca să-ți răspundem și pentru funcțiile pe care le pornești tu, cum sunt Chogni, memoria sau conexiunile. Furnizorii le primesc doar pentru asta, nu în alt scop.
        </p>
        <a {...pe(7)} href="/confidentialitate" className="acord-a mt-1.5 inline-flex min-h-11 items-center text-[14.5px] font-semibold text-[color:var(--fg-acc)]">
          Citește politica de confidențialitate
        </a>
      </div>
      <div {...pe(8)} className="acord-a flex flex-col gap-2.5 border-t border-[#222220] px-6 pt-3 pb-[max(18px,env(safe-area-inset-bottom))]">
        <button type="button" autoFocus onClick={onDa} className="min-h-[52px] rounded-full bg-[color:var(--fg-acc)] text-[15px] font-semibold text-[#0E0E0D]">
          Sunt de acord
        </button>
        <button type="button" onClick={onNuAcum} className="min-h-[50px] rounded-full border border-[#2A2A28] text-[15px] font-semibold text-[#F4F4F1]">
          Nu acum
        </button>
      </div>
    </div>
  );
}

/** Sub chat, după „Nu acum”: o frază blândă și butonul care redeschide ecranul. */
export function FaraAcordAI({ onDinNou }: { onDinNou: () => void }) {
  return (
    <div className="relative z-10 flex flex-col items-center gap-2.5 border-t border-[#222220] bg-[#0E0E0D] px-4 pt-3 pb-[max(14px,calc(env(safe-area-inset-bottom)-6px))] text-center">
      <p className="text-[14px] leading-snug text-[#A3A39C]">Ca să-i scrii lui Fulger, e nevoie de acordul tău pentru trimiterea mesajelor.</p>
      <button type="button" onClick={onDinNou} className="min-h-[46px] rounded-full bg-[color:var(--fg-acc)]/[.14] px-6 text-[15px] font-semibold text-[color:var(--fg-acc)]">
        Vezi din nou
      </button>
    </div>
  );
}
