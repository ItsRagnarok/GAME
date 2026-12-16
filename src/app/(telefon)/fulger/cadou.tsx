"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Accesul cadou de 30 de minute (dat din panoul de admin): cronometrul din chat,
// anunțul de la început, avertizarea din ultimul minut și ecranul de final.

const TOTAL = 30 * 60_000;
const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function Cadou({ until: start }: { until: number }) {
  const [until, setUntil] = useState(start);
  const [now, setNow] = useState(() => Date.now());
  const [hello, setHello] = useState(false);
  const left = until - now;
  const ended = left <= 0;
  const low = !ended && left <= 60_000;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    // adminul îl poate opri mai devreme: verificăm din când în când
    const p = setInterval(() => {
      fetch("/api/auth/eu")
        .then((r) => r.json())
        .then((d) => setUntil(typeof d.giftUntil === "number" && d.giftUntil > 0 ? d.giftUntil : 0))
        .catch(() => {});
    }, 60_000);
    return () => {
      clearInterval(t);
      clearInterval(p);
    };
  }, []);

  useEffect(() => {
    const key = `fulger-cadou-${start}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    setHello(true);
    const t = setTimeout(() => setHello(false), 7000);
    return () => clearTimeout(t);
  }, [start]);

  const frac = ended ? 0 : Math.min(1, left / TOTAL);
  const color = low ? "#FF8A5C" : "var(--fg-acc)";

  return (
    <>
      <div
        className={`ml-auto flex shrink-0 items-center gap-1.5 rounded-full border bg-[#161615] py-1 pr-2.5 pl-1 text-[13px] font-semibold tabular-nums ${low || ended ? "border-[#FF8A5C]/50 text-[#FFB39A]" : "border-[#2A2A28] text-[#F4F4F1]"}`}
        aria-label={`Acces cadou: mai ai ${mmss(left)}`}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
          <circle cx="11" cy="11" r="9" fill="none" stroke="#2A2A28" strokeWidth="3" />
          <circle
            cx="11"
            cy="11"
            r="9"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="56.5"
            strokeDashoffset={56.5 * (1 - frac)}
            transform="rotate(-90 11 11)"
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        {mmss(left)}
      </div>
      {typeof document !== "undefined" &&
        createPortal(
          <>
            {hello && !ended && (
              <div className="fg-cadou-in fixed inset-x-3 top-[calc(max(12px,env(safe-area-inset-top))+64px)] z-40 mx-auto max-w-[460px] overflow-hidden rounded-[18px] border border-[color:var(--fg-acc)]/30 bg-[linear-gradient(135deg,color-mix(in_srgb,var(--fg-acc)_8%,#0E0E0D),#141413_60%)] p-3.5 shadow-2xl">
                <p className="font-semibold text-[#F4F4F1]">Ai 30 de minute cadou.</p>
                <p className="text-[13px] text-[#C9C9C1]">Tot ce are Fulger e deschis pentru tine. Cronometrul e sus, în dreapta.</p>
                <span className="fg-cadou-shine pointer-events-none absolute inset-0" aria-hidden />
              </div>
            )}
            {low && (
              <div className="fixed inset-x-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+76px)] z-40 mx-auto max-w-[460px] rounded-2xl border border-[#FF8A5C]/40 bg-[#1A1A19] px-3.5 py-2.5 text-[14px] text-[#F4F4F1]" role="status">
                Mai ai un minut cu mine. Dacă vrei să rămânem, activezi contul la final.
              </div>
            )}
            {ended && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0E0E0D]/95 px-7 text-center backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Accesul cadou s-a terminat">
                <div className="fg-cadou-pulse relative grid size-[110px] place-items-center rounded-full border-[6px] border-[#232321]">
                  <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden>
                    <path d={BOLT} style={{ fill: "var(--fg-acc)" }} />
                  </svg>
                </div>
                <h2 className="mt-5 text-[26px] leading-tight font-bold text-[#F4F4F1]">Cele 30 de minute s-au terminat.</h2>
                <p className="mt-2 max-w-[340px] text-[15px] text-[#C9C9C1]">Conversația rămâne salvată. Activezi contul și continui exact de unde ai rămas.</p>
                <a href="/api/plata/verifica" className="mt-6 flex min-h-12 w-full max-w-[340px] items-center justify-center rounded-2xl bg-[color:var(--fg-acc)] font-bold text-[#0E0E0D]">
                  Activează contul
                </a>
                <a href="/" className="mt-3 flex min-h-11 items-center text-[14px] text-[#9A9A92]">
                  Poate mai târziu
                </a>
              </div>
            )}
          </>,
          document.body,
        )}
    </>
  );
}
