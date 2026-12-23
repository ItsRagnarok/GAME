"use client";

// Pro sau Pro V3.2, în chat: inelul din jurul fulgerului, butonul de lângă nume, foaia în care alegi și cardul de la 90%.
// Tot aici, bara mică din Setări. Ce știe telefonul despre consum: consum-stare.ts.

import { useEffect, useRef, type KeyboardEvent as Tasta } from "react";
import { vibreaza } from "@/lib/vibratii";
import { NUME_VARIANTA, alegeVarianta, gataCard90, type ConsumScurt, type Varianta } from "./consum-stare";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
/** Pro e aceeași culoare, mai stinsă; Pro V3.2 e aprins. */
const STINS = "color-mix(in srgb, var(--fg-acc) 55%, #0E0E0D)";
const APRINS = "var(--fg-acc)";
const culoare = (v: Varianta) => (v === "v32" ? APRINS : STINS);

function Fulgerul({ size, color = APRINS }: { size: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <path d={BOLT} style={{ fill: color }} />
    </svg>
  );
}

function Linie({ d, size, w, className = "" }: { d: string; size: number; w: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d={d} />
    </svg>
  );
}

/** Fulgerul cu inelul lui: cât s-a folosit din lună. */
function Inel({ folosit, v, size = 44, bolt = 22 }: { folosit: number; v: Varianta; size?: number; bolt?: number }) {
  const c = size / 2, r = c - 1.5, C = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0">
        <circle cx={c} cy={c} r={r} fill="#141413" stroke="#2F2F2C" strokeWidth="2.5" />
        {folosit > 0 && (
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={`${((C * Math.min(100, folosit)) / 100).toFixed(1)} ${C.toFixed(1)}`}
            transform={`rotate(-90 ${c} ${c})`}
            className="motion-safe:transition-[stroke,stroke-dasharray] motion-safe:duration-500"
            style={{ stroke: culoare(v) }}
          />
        )}
      </svg>
      <span className="relative grid">
        <Fulgerul size={bolt} />
      </span>
    </span>
  );
}

function Pastila({ v }: { v: Varianta }) {
  return (
    <span
      translate="no"
      className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full border pr-[7px] pl-2.5 text-[13px] @max-[98px]:pr-2.5 font-semibold whitespace-nowrap motion-safe:transition-colors ${
        v === "v32" ? "border-[color:var(--fg-acc)] bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border-[#3A3A37] bg-[#1E1E1D] text-[#F4F4F1]"
      }`}
    >
      {NUME_VARIANTA[v]}
      <Linie d="M6 9l6 6 6-6" size={14} w={2.2} className="@max-[98px]:hidden" />
    </span>
  );
}

const eticheta = (d: ConsumScurt, v: Varianta) => `Alege între Pro și Pro V3.2. Acum: ${NUME_VARIANTA[v]}, ${d.folosit}% folosit luna asta.`;

/** Antetul chatului când ai ce alege: toată zona cu numele e un singur buton. */
export function AntetVarianta({ d, v, scrie, deschis, onOpen }: { d: ConsumScurt; v: Varianta; scrie: boolean; deschis: boolean; onOpen: () => void }) {
  return (
    <div className="relative flex min-w-0 flex-1 items-center gap-1.5 rounded-full">
      <Inel folosit={d.folosit} v={v} />
      {/* Pe ecrane înguste (sau cu ceasul de la cadou) numele lasă locul butonului: fulgerul e oricum lângă. */}
      <div className="@container min-w-0 flex-1">
        <div className="flex items-center gap-2 pl-1.5">
          <p className="hidden text-[17px] leading-tight font-semibold @min-[156px]:block">Fulger</p>
          <Pastila v={v} />
        </div>
        <p className="truncate pl-1.5 text-[13px] leading-[18px] text-[#A3A39C]" aria-live="polite">
          {scrie ? "scrie…" : "activ acum"}
        </p>
      </div>
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-expanded={deschis}
        aria-label={eticheta(d, v)}
        className="absolute inset-0 rounded-[24px] active:bg-white/5 focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)]"
      />
    </div>
  );
}

/** Chatul gol n-are nume sus, dar alegerea trebuie să fie la îndemână: doar butonul. */
export function ButonVarianta({ d, v, deschis, onOpen }: { d: ConsumScurt; v: Varianta; deschis: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-expanded={deschis}
      aria-label={eticheta(d, v)}
      className="grid min-h-11 shrink-0 place-items-center rounded-full px-1 focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)]"
    >
      <Pastila v={v} />
    </button>
  );
}

const OPTIUNI: { v: Varianta; pentru: string; consum: string; n: number }[] = [
  { v: "pro", pentru: "Pentru zi cu zi: mesaje, idei, căutări, mail.", consum: "Consumă puțin", n: 1 },
  { v: "v32", pentru: "Pentru lucruri grele: planuri, analize, comparații.", consum: "Consumă mai repede din lună", n: 3 },
];

/** Foaia de jos în care alegi. Se închide singură la o clipă după ce ai ales. */
export function AlegeVarianta({ d, v, onClose, onConsum }: { d: ConsumScurt; v: Varianta; onClose: () => void; onConsum: () => void }) {
  const foaie = useRef<HTMLElement>(null);
  const gata = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inchide = useRef(onClose);
  inchide.current = onClose;
  useEffect(() => {
    const inainte = document.activeElement as HTMLElement | null;
    foaie.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return inchide.current();
      if (e.key !== "Tab") return;
      // Tab rămâne în foaie
      const b = [...foaie.current!.querySelectorAll<HTMLElement>("button")].filter((x) => x.tabIndex >= 0 || x === document.activeElement);
      const k = b.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1);
      e.preventDefault();
      b[(k + b.length) % b.length]?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(gata.current);
      window.removeEventListener("keydown", onKey);
      // tastatura nu se redeschide singură peste chat
      if (inainte?.isConnected && inainte.tagName !== "TEXTAREA") inainte.focus({ preventScroll: true });
    };
  }, []);
  const alege = (x: Varianta) => {
    void vibreaza("atingere");
    if (x !== v) alegeVarianta(x);
    clearTimeout(gata.current);
    gata.current = setTimeout(() => inchide.current(), 280);
  };
  // Săgețile doar mută; alege Enter sau spațiu (alegerea închide foaia).
  const sageti = (e: Tasta<HTMLElement>) => {
    if (!/^Arrow/.test(e.key)) return;
    e.preventDefault();
    const b = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    b[(b.indexOf(document.activeElement as HTMLElement) + 1) % b.length]?.focus();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center">
      <button type="button" tabIndex={-1} aria-label="Închide" onClick={onClose} className="absolute inset-0 bg-black/60 motion-safe:animate-[fg-fade_.2s_both]" />
      <section
        ref={foaie}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fg-alege"
        className="fg-sheet relative flex max-h-full w-full max-w-[480px] flex-col gap-3 overflow-y-auto rounded-t-[28px] border-t border-[#2A2A28] bg-[#171716] px-4 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] lg:rounded-[28px] lg:border"
      >
        <span aria-hidden className="h-[5px] w-10 shrink-0 self-center rounded-full bg-[#4A4A46] lg:hidden" />
        <div className="px-1 pt-1.5 pb-0.5">
          <h2 id="fg-alege" className="text-[22px] leading-7 font-bold tracking-[-0.02em]">
            Pe care îl folosești?
          </h2>
          <p className="mt-1 text-[14.5px] leading-5 text-[#A3A39C]">Schimbi oricând, în aceeași conversație.</p>
        </div>
        <div role="radiogroup" aria-labelledby="fg-alege" onKeyDown={sageti} className="flex flex-col gap-3">
          {OPTIUNI.map((o) => {
            const on = o.v === v;
            return (
              <button
                key={o.v}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => alege(o.v)}
                className={`flex w-full flex-col gap-2.5 rounded-[20px] border-[1.5px] p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--fg-acc)] motion-safe:transition-colors ${
                  on ? "border-[color:var(--fg-acc)] bg-[color:color-mix(in_srgb,var(--fg-acc)_8%,#141413)]" : "border-[#2F2F2C] bg-[#1B1B19]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Fulgerul size={20} color={culoare(o.v)} />
                  <span translate="no" className="flex-1 text-[17px] leading-6 font-semibold">
                    {NUME_VARIANTA[o.v]}
                  </span>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full ${on ? "bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border-[1.5px] border-[#6E6E68]"}`}>
                    {on && <Linie d="M5 12.5l4.5 4.5L19 7.5" size={15} w={2.8} />}
                  </span>
                </span>
                <span className="text-[14.5px] leading-5 text-[#CFCFC8]">{o.pentru}</span>
                <span className="flex items-center gap-2.5 text-[13px] leading-[18px] text-[#A3A39C]">
                  <span aria-hidden className="flex shrink-0 gap-[3px]">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className={`h-[5px] w-[18px] rounded-full ${i < o.n ? "bg-[color:var(--fg-acc)]" : "bg-[#34342F]"}`} />
                    ))}
                  </span>
                  <span>{o.consum}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onConsum}
          className="flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-[14.5px] font-medium text-[#CFCFC8] hover:text-[#F4F4F1] focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)]"
        >
          <span>{`Luna asta ai folosit ${d.folosit}%`}</span>
          <Linie d="M9 6l6 6-6 6" size={16} w={2} />
        </button>
      </section>
    </div>
  );
}

/** O dată pe lună, la 90% pe Pro V3.2: îi propunem Pro, ca să-i ajungă ce a rămas. */
export function Card90({ d, v }: { d: ConsumScurt; v: Varianta }) {
  return (
    <section
      aria-labelledby="fg-card90"
      className="fg-in relative z-10 mx-3 mb-2.5 flex shrink-0 flex-col gap-3 rounded-[20px] border border-[#3A3A37] bg-[#141413] p-3.5 lg:mx-[max(12px,calc((100%-780px)/2))]"
    >
      <div className="flex items-center gap-3">
        <Inel folosit={d.folosit} v={v} size={40} bolt={18} />
        <div className="min-w-0 flex-1 text-[14.5px] leading-5">
          <p id="fg-card90" className="font-semibold">{`Luna asta ai folosit ${d.folosit}%`}</p>
          <p className="text-[#CFCFC8]">Pe Pro, ce a rămas ține mai mult.</p>
        </div>
      </div>
      <div className="flex gap-2 text-[14.5px] font-semibold">
        <button
          type="button"
          onClick={() => {
            void vibreaza("atingere");
            alegeVarianta("pro");
            gataCard90();
          }}
          className="min-h-11 flex-1 rounded-full bg-[color:var(--fg-acc)] px-2 text-[#0E0E0D]"
        >
          Treci pe Pro
        </button>
        <button type="button" onClick={gataCard90} className="min-h-11 flex-1 rounded-full border border-[#3A3A37] px-2">
          Rămân pe V3.2
        </button>
      </div>
    </section>
  );
}

/** Rândul din Setări: bara lunii, împărțită pe Pro și Pro V3.2 la cine are de ales. */
export function BaraConsum({ d }: { d: ConsumScurt }) {
  const v32 = d.pro && d.alegere ? Math.min(d.v32, d.folosit) : 0;
  const parti = d.pro && d.alegere ? ([[d.folosit - v32, STINS], [v32, APRINS]] as const) : ([[d.folosit, APRINS]] as const);
  return (
    <span aria-hidden className="mt-1.5 flex h-[5px] gap-0.5">
      {parti.map(([p, c]) => p > 0 && <span key={c} className="min-w-[3px] rounded-full" style={{ width: `${p}%`, background: c }} />)}
      {d.folosit < 100 && <span className="flex-1 rounded-full bg-[#2A2A28]" />}
    </span>
  );
}
