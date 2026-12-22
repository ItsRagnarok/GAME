"use client";

// Acordul pentru furnizorii externi de inteligență artificială (Apple, regula 5.1.2(i)), ca în aplicația nativă.
// Pe site apare doar în aplicația de telefon (cea care deschide site-ul în ea, „FulgerApp/” în user agent):
// înainte de primul mesaj, omul află că mesajele, pozele și mesajele vocale pleacă la ei ca să-i poată răspunde.
// În browser apare doar dacă și-a retras acordul (Setări › Datele tale, aici sau în aplicația nativă): până nu îl dă
// din nou, nu pleacă nimic nici de aici.
// Alegerea se ține pe cont (/api/fulger/acord), deci se cere o singură dată, pe orice telefon.

import { useCallback, useEffect, useRef, useState } from "react";

/** „?” = încă nu știm; true = de acord; false = n-a fost de acord (încă). */
export type AcordAI = "?" | boolean;
/** În telefon: „1” = de acord; „0” = și l-a retras aici, dar încă n-a ajuns pe cont (se mai trimite). */
export const cheieAcord = (cont: string) => `fulger-acord-ai:${cont.toLowerCase()}`;
const citeste = (cont: string) => {
  try {
    return localStorage.getItem(cheieAcord(cont));
  } catch {
    return null;
  }
};
const scrie = (cont: string, v: "1" | "0" | null) => {
  try {
    if (v) localStorage.setItem(cheieAcord(cont), v);
    else localStorage.removeItem(cheieAcord(cont));
  } catch {}
};

/** În aplicația de telefon, sau oriunde dacă și-a retras acordul; altfel nu se cere (`poate` e mereu true). */
export function useAcordAI(cont: string | null) {
  const [inApp, setInApp] = useState(false);
  const [acord, setAcord] = useState<AcordAI>("?");
  const [amanat, setAmanat] = useState(false);
  const [retras, setRetras] = useState(false);
  /** Ce a ales contul; null = n-a fost întrebat (sau încă nu știm). */
  const [raspuns, setRaspuns] = useState<boolean | null>(null);
  /** Retras aici, dar serverul n-a putut salva încă. */
  const [nesalvat, setNesalvat] = useState(false);
  /** Crește la fiecare alegere făcută aici: un răspuns mai vechi al serverului nu o mai schimbă. */
  const alegeri = useRef(0);
  const sir = useRef<Promise<unknown>>(Promise.resolve());
  /** Câte alegeri sunt pe drum. */
  const peDrum = useRef(0);

  useEffect(() => {
    setInApp(/FulgerApp\//.test(navigator.userAgent));
  }, []);

  /** Trimite alegerea pe cont, pe rând (dacă schimbă repede, ultima rămâne ultima). */
  const trimite = useCallback(
    (da: boolean) => {
      if (!cont) return;
      peDrum.current++;
      sir.current = sir.current
        .then(async () => {
          // Fără răspuns în 15 secunde: o cerere moartă nu le ține pe loc pe celelalte.
          const stop = new AbortController();
          const t = setTimeout(() => stop.abort(), 15_000);
          try {
            const r = await fetch("/api/fulger/acord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: da }), keepalive: true, signal: stop.signal });
            return r.ok ? ((await r.json()) as { salvat?: boolean }) : null;
          } finally {
            clearTimeout(t);
          }
        })
        .catch(() => null)
        .then((d) => {
          peDrum.current--;
          if (da || citeste(cont) !== "0") return setNesalvat(false);
          if (d?.salvat) scrie(cont, null);
          setNesalvat(!d?.salvat);
        });
    },
    [cont],
  );

  /** Fără acord de acum: rămâne rândul de sub chat; ecranul se deschide din el. */
  const opreste = useCallback(() => {
    alegeri.current++;
    setRetras(true);
    setAcord(false);
    setRaspuns(false);
    setAmanat(true);
  }, []);

  useEffect(() => {
    if (!cont) return;
    setRaspuns(null);
    const tinut = citeste(cont);
    if (tinut === "0") {
      opreste();
      trimite(false);
      return;
    }
    const local = tinut === "1";
    if (inApp) {
      setAcord(local ? true : "?");
      setAmanat(false);
    } else setRetras(false);
    let viu = true;
    const n = alegeri.current;
    fetch("/api/fulger/acord", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d: { acord?: boolean | null; salvat?: boolean } | null) => {
        if (!viu || n !== alegeri.current) return;
        setRaspuns(d?.acord ?? null);
        if (!inApp) return d?.acord === false ? opreste() : undefined;
        if (!d) return setAcord(local);
        if (typeof d.acord === "boolean") {
          scrie(cont, d.acord ? "1" : null);
          return setAcord(d.acord);
        }
        // serverul nu știe încă: dacă a fost de acord pe telefonul ăsta, îl trecem și pe cont
        if (local && d.salvat) trimite(true);
        setAcord(local);
      });
    return () => {
      viu = false;
    };
  }, [inApp, cont, opreste, trimite]);

  // Retragerea care n-a ajuns pe server (fără internet sau cu serverul căzut) se trimite din nou până ajunge.
  useEffect(() => {
    if (!cont) return;
    const iar = () => {
      if (!peDrum.current && document.visibilityState === "visible" && citeste(cont) === "0") trimite(false);
    };
    window.addEventListener("online", iar);
    document.addEventListener("visibilitychange", iar);
    const t = setInterval(iar, 15_000);
    return () => {
      window.removeEventListener("online", iar);
      document.removeEventListener("visibilitychange", iar);
      clearInterval(t);
    };
  }, [cont, trimite]);

  /** Acordul abia dat mai are puțin până ajunge pe server: mesajul îl așteaptă (cel mult 5 secunde), altfel ar fi refuzat. */
  const ajuns = useCallback(async () => {
    if (peDrum.current) await Promise.race([sir.current, new Promise((r) => setTimeout(r, 5000))]);
  }, []);

  const da = useCallback(() => {
    alegeri.current++;
    setAcord(true);
    setRaspuns(true);
    setAmanat(false);
    if (cont) scrie(cont, "1");
    trimite(true);
  }, [cont, trimite]);

  const retrage = useCallback(() => {
    opreste();
    if (cont) scrie(cont, "0");
    trimite(false);
  }, [cont, opreste, trimite]);

  const cere = inApp || retras;
  return {
    /** Se cere acordul aici (aplicația de telefon sau un cont care și l-a retras). */
    cere,
    /** Poate trimite: pe site mereu, cât nu și-a retras acordul; în aplicație doar după „Sunt de acord”. */
    poate: !cere || acord === true,
    acord: cere ? acord : true,
    /** Rândul din Setări: în aplicație mereu, în browser doar la conturile care au răspuns deja. */
    inSetari: inApp || raspuns !== null,
    /** Ecranul e deschis acum. */
    deschis: cere && !!cont && acord === false && !amanat,
    da,
    /** Din Setări: de acum nu mai pleacă nimic. */
    retrage,
    /** Retragerea încă nu s-a salvat pe server (se mai încearcă). */
    nesalvat,
    ajuns,
    /** Serverul a refuzat: și l-a retras de pe alt telefon. */
    refuzat: opreste,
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
        <p {...pe(6)} className="acord-a mt-2.5 text-[14.5px] leading-[1.45] text-[#CFCFC8]">
          Îți retragi acordul oricând din Setări, la Datele tale.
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
