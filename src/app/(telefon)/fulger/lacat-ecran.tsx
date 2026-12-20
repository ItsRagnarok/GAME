"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BLOCHEAZA_DUPA_MS, lacat, lacatPornit, numeLacat } from "@/lib/lacat";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

/**
 * E blocat Fulger? Da, la pornire (dacă omul a pornit blocarea) și când revine după 5 minute plecat.
 * useLayoutEffect: ecranul de blocare apare înainte ca telefonul să arate conversația.
 */
export function useLacat() {
  const [blocat, setBlocat] = useState(false);
  const plecat = useRef(0);
  useLayoutEffect(() => {
    if (lacatPornit()) setBlocat(true);
  }, []);
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState === "hidden") plecat.current = Date.now();
      else if (plecat.current && Date.now() - plecat.current > BLOCHEAZA_DUPA_MS && lacatPornit()) setBlocat(true);
    };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);
  return { blocat, deblocat: useCallback(() => setBlocat(false), []) };
}

/** Ecranul „Fulger e blocat”: cere singur fața, iar la reușită se deschide cu o animație. */
export function EcranLacat({ onGata }: { onGata: () => void }) {
  const [tip, setTip] = useState("faceid");
  const [stare, setStare] = useState<"astept" | "verific" | "gresit" | "deschis">("astept");
  const pornit = useRef(false);

  const cere = useCallback(async () => {
    const l = lacat();
    if (!l) return onGata();
    setStare("verific");
    const r = await l.deblocheaza({ motiv: "Deschide Fulger" }).catch(() => ({ ok: false, cod: 0 }));
    if (r.ok) {
      setStare("deschis");
      setTimeout(onGata, 420);
    } else {
      // -2: a apăsat Anulează; atunci doar așteptăm, fără „greșit”.
      setStare(r.cod === -2 || r.cod === -4 || r.cod === -9 ? "astept" : "gresit");
    }
  }, [onGata]);

  useEffect(() => {
    void lacat()
      ?.disponibil()
      .then((d) => setTip(d.tip))
      .catch(() => {});
    if (pornit.current) return;
    pornit.current = true;
    const t = setTimeout(() => void cere(), 350);
    return () => clearTimeout(t);
  }, [cere]);

  const nume = numeLacat(tip);
  const deschis = stare === "deschis";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fulger e blocat"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#0E0E0D] px-8 pt-[max(56px,env(safe-area-inset-top))] pb-[max(40px,env(safe-area-inset-bottom))] text-center text-[#F4F4F1] transition-[opacity,transform] duration-[400ms] ease-out ${deschis ? "pointer-events-none scale-[1.06] opacity-0" : ""}`}
    >
      <div />
      <div className="flex flex-col items-center gap-[18px]">
        <div className={`relative ${stare === "gresit" ? "fg-lacat-scutura" : ""}`}>
          <span aria-hidden className="fg-lacat-halou absolute opacity-20 inset-[-18px] rounded-[40px] bg-[color:var(--fg-acc)] blur-2xl" />
          <div className={`relative grid size-24 place-items-center rounded-[28px] bg-[color:var(--fg-acc)] text-[#0E0E0D] ${deschis ? "fg-lacat-deschis" : "fg-lacat-respira"}`}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={BOLT} />
            </svg>
          </div>
        </div>
        <h1 className="fg-in mt-1 text-[24px] font-bold tracking-tight">Fulger e blocat</h1>
        <p className="fg-in text-[15px] leading-relaxed text-[#A3A39C]" style={{ animationDelay: "80ms" }}>
          {stare === "gresit" ? "Nu te-am recunoscut. Mai încearcă." : "Conversațiile se deschid doar pentru tine."}
        </p>
      </div>
      <div className="fg-in flex w-full max-w-[360px] flex-col items-center gap-2.5" style={{ animationDelay: "160ms" }}>
        <button
          onClick={() => void cere()}
          disabled={stare === "verific"}
          className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[27px] bg-[#F4F4F1] text-[16.5px] font-semibold text-[#0E0E0D] transition-transform active:scale-[.97] disabled:opacity-80"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="overflow-hidden">
            <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
            {tip === "faceid" ? (
              <path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0" />
            ) : (
              <path d="M12 8a4 4 0 0 1 4 4v1M8 13v-1a4 4 0 0 1 2-3.5M12 12v4M9.5 16.5c.3-.8.5-1.6.5-2.5" />
            )}
            {stare === "verific" && <path className="fg-lacat-scan" d="M5 12h14" />}
          </svg>
          {tip === "cod" ? "Deschide cu codul telefonului" : `Deschide cu ${nume}`}
        </button>
      </div>
      <style>{`
        @keyframes fg-lacat-respira { 0%,100% { transform: scale(1); } 50% { transform: scale(1.045); } }
        @keyframes fg-lacat-halou { 0%,100% { opacity: .12; transform: scale(.92); } 50% { opacity: .3; transform: scale(1.04); } }
        @keyframes fg-lacat-scutura { 0%,100% { transform: none; } 20%,60% { transform: translateX(-9px); } 40%,80% { transform: translateX(9px); } }
        @keyframes fg-lacat-deschis { to { transform: scale(1.25) rotate(-8deg); } }
        @keyframes fg-lacat-scan { 0% { transform: translateY(-6px); opacity: 0; } 30%,70% { opacity: 1; } 100% { transform: translateY(6px); opacity: 0; } }
        .fg-lacat-respira { animation: fg-lacat-respira 2.6s ease-in-out infinite; }
        .fg-lacat-halou { animation: fg-lacat-halou 2.6s ease-in-out infinite; }
        .fg-lacat-scutura { animation: fg-lacat-scutura .45s ease-in-out; }
        .fg-lacat-deschis { animation: fg-lacat-deschis .4s cubic-bezier(.3,.7,.2,1) forwards; }
        .fg-lacat-scan { animation: fg-lacat-scan 1s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .fg-lacat-respira, .fg-lacat-halou, .fg-lacat-scutura, .fg-lacat-deschis, .fg-lacat-scan { animation: none; }
        }
      `}</style>
    </div>
  );
}
