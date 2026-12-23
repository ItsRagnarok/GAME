"use client";

// „Consumul tău”: cât a folosit omul din luna asta, în procente. La Fulger Pro, fulgerul e o sticlă care se golește
// (fulger-lichid.tsx); la Fulger simplu, un singur procent și o bară.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { dataText } from "@/lib/retragere-text";
import { consumLung, consumLungStiut, useConsum, type Categorie, type ConsumLung, type ConsumScurt } from "./consum-stare";
import { FulgerLichid } from "./fulger-lichid";
import { FULGER } from "./lichid";

const GRUP = "overflow-hidden rounded-[20px] border border-[#1F1F1E] bg-[#141413]";
/** Pro e culoarea temei, stinsă; Pro V3.2 e aprins. */
const STINS = "color-mix(in srgb, var(--fg-acc) 55%, #0E0E0D)";
const APRINS = "var(--fg-acc)";
const ALB = "#CFCFC8";

const ICOANE = {
  conversatii: <path d="M4 5h16v11H9l-5 4z" />,
  cautari: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  chogni: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" />,
  memorie: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="5" cy="7" r="1.6" />
      <circle cx="19" cy="6" r="1.6" />
      <circle cx="6" cy="18" r="1.6" />
      <circle cx="18" cy="17" r="1.6" />
      <path d="M6.3 7.9l3.8 2.7M17.6 7l-3.8 3.6M7 16.9l3.4-3.3M16.8 16l-3-2.6" />
    </>
  ),
  altele: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  apel: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  poza: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m4 18 5.5-5.5L13 16l2.5-2.5L20 18" />
    </>
  ),
};
const NUME: Record<Categorie, string> = { conversatii: "Conversații", cautari: "Căutări pe internet", chogni: "Chogni", memorie: "Memorie și mail", altele: "Altele" };

/** „1 ianuarie”, ținut pe un singur rând. */
const zi = (ms: number, en = false) => dataText(ms, en, false).replace(" ", "\u00a0");
const linistit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Un număr care urcă până la `n`, cât crește și bara lui. */
function useUrca(n: number) {
  const [x, setX] = useState(() => (linistit() ? n : 0));
  const acum = useRef(x);
  useEffect(() => {
    if (linistit()) return setX(n);
    const de = acum.current, t0 = performance.now();
    let raf = requestAnimationFrame(function pas(t) {
      const p = Math.min(1, Math.max(0, (t - t0 - 150) / 1100));
      acum.current = Math.round(de + (n - de) * (1 - (1 - p) ** 3));
      setX(acum.current);
      if (p < 1) raf = requestAnimationFrame(pas);
    });
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return x;
}

/** Bara cu una sau mai multe bucăți; cresc de la zero la intrare. */
function Bara({ parti, inalta, eticheta }: { parti: [procent: number, culoare: string][]; inalta?: number; eticheta?: string }) {
  const [gata, setGata] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setGata(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const h = inalta ?? 5;
  const bucati = parti.filter(([p]) => p > 0);
  return (
    <div {...(eticheta ? { role: "img", "aria-label": eticheta } : { "aria-hidden": true })} className="overflow-hidden bg-[#2A2A28]" style={{ height: h, borderRadius: h / 2 }}>
      <div className="flex h-full" style={{ gap: h > 5 ? 3 : 2 }}>
        {bucati.map(([p, culoare], i) => (
          <span
            key={i}
            className="h-full shrink-0 transition-[width] delay-150 duration-[1100ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
            style={{ width: `${gata ? Math.min(100, p) : 0}%`, minWidth: gata ? h : 0, background: culoare, borderRadius: bucati.length > 1 ? 3 : h / 2 }}
          />
        ))}
      </div>
    </div>
  );
}

function Rand({ icoana, nume, valoare, lipsa, children }: { icoana: ReactNode; nume: string; valoare: string; lipsa?: boolean; children?: ReactNode }) {
  return (
    <li className="flex flex-col gap-[9px] px-4 py-[13px]">
      <span className="flex items-center gap-3">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-[#CFCFC8]">
          {icoana}
        </svg>
        <span className={`min-w-0 text-[15px] font-medium ${lipsa ? "flex-auto" : "flex-1"}`}>{nume}</span>
        <span className={`text-right ${lipsa ? "text-[14px] text-[#A3A39C]" : "shrink-0 text-[15px] font-semibold tabular-nums"}`}>{valoare}</span>
      </span>
      {children && <span className="ml-[31px] block">{children}</span>}
    </li>
  );
}

function Sectiune({ titlu, children }: { titlu: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mx-1 mt-6 mb-2 text-[12px] leading-4 font-semibold tracking-[.06em] text-[#8A8A83] uppercase">{titlu}</h3>
      {children}
    </section>
  );
}

/** Sticla și procentul de lângă ea: scad împreună. */
function Sticla({ d, pauza }: { d: ConsumScurt; pauza?: boolean }) {
  const ramas = 100 - d.folosit;
  const [vazut, setVazut] = useState(() => (linistit() ? ramas : 100));
  const pana = d.folosit >= 100 && !d.faraLimita;
  return (
    <div className="flex items-center gap-2 pt-4 pb-3 pl-1">
      <FulgerLichid plin={ramas / 100} laProcent={setVazut} pauza={pauza} className="w-[min(186px,52%)] shrink-0" />
      <div className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-1">
        <p className="sr-only">{`${ramas}% rămas luna asta`}</p>
        <span aria-hidden className="text-[clamp(44px,14.8vw,58px)] leading-none font-bold tracking-[-.05em] tabular-nums">
          {`${vazut}%`}
        </span>
        <span aria-hidden className="text-[15px] leading-5 text-[#CFCFC8]">
          rămas luna asta
        </span>
        <p className="mt-3.5 text-[14px] leading-5 text-[#A3A39C]">
          <span className="block">{d.folosit === 0 ? "Încă n-ai folosit nimic." : pana ? "Ai folosit tot." : `Ai folosit ${d.folosit}%.`}</span>
          {pana ? (
            <span className="block text-[#F4F4F1]" data-en={`Fulger is back on ${zi(d.revine, true)}.`}>{`Fulger revine pe ${zi(d.revine)}.`}</span>
          ) : (
            <span className="block" data-en={`Recharges on ${zi(d.revine, true)}.`}>{`Se reîncarcă pe ${zi(d.revine)}.`}</span>
          )}
        </p>
      </div>
    </div>
  );
}

/** Câte puncte din lună s-au dus pe Pro și câte pe Pro V3.2, apoi unde ajunge luna în ritmul ăsta. */
function Impartire({ d, ritm }: { d: ConsumScurt; ritm: ConsumLung["ritm"] }) {
  const pro = d.folosit - d.v32;
  const cuV32 = d.alegere && d.varianta === "v32";
  // luna se reia oricum la „revine”: ziua în care se termină e cel târziu ultima dinainte
  const gata = ritm && "gata" in ritm ? Math.min(ritm.gata, d.revine - 60_000) : 0;
  return (
    <div className={`${GRUP} mt-3 flex flex-col gap-3 p-4`}>
      <Bara
        inalta={14}
        parti={d.alegere ? [[pro, STINS], [d.v32, APRINS]] : [[d.folosit, APRINS]]}
        eticheta={d.alegere ? `Pro ${pro}%, Pro V3.2 ${d.v32}%, rămas ${100 - d.folosit}%` : `Folosit ${d.folosit}%, rămas ${100 - d.folosit}%`}
      />
      {d.alegere && (
        <p className="flex gap-5 text-[14px] leading-5 text-[#CFCFC8]">
          {([["Pro", pro, STINS], ["Pro V3.2", d.v32, APRINS]] as const).map(([nume, p, culoare]) => (
            <span key={nume} className="flex items-center gap-[7px]">
              <span className="size-[9px] rounded-full" style={{ background: culoare }} />
              <span>{nume}</span>
              <b className="font-semibold text-[#F4F4F1] tabular-nums">{`${p}%`}</b>
            </span>
          ))}
        </p>
      )}
      {ritm && "final" in ritm && <p className="text-[14px] leading-5 text-[#A3A39C]">{`În ritmul ăsta ajungi pe la ${ritm.final}% până la final de lună.`}</p>}
      {gata > 0 && (
        <p
          className="text-[14px] leading-5 text-[#A3A39C]"
          data-en={`At this pace, what's left runs out around ${zi(gata, true)}.${cuV32 ? " On Pro, it lasts longer." : ""}`}
        >
          {`În ritmul ăsta, ce a rămas se termină cam pe ${zi(gata)}.${cuV32 ? " Pe Pro ține mai mult." : ""}`}
        </p>
      )}
    </div>
  );
}

/** Fulger simplu: un procent și o bară. */
function Simplu({ d }: { d: ConsumScurt }) {
  const n = useUrca(d.folosit);
  const pana = d.folosit >= 100 && !d.faraLimita;
  return (
    <div className={`${GRUP} flex flex-col gap-3.5 px-[18px] pt-5 pb-[18px]`}>
      <p className="sr-only">{`${d.folosit}% folosit luna asta`}</p>
      <div aria-hidden className="flex items-baseline gap-2.5">
        <span className="text-[52px] leading-none font-bold tracking-[-.04em] tabular-nums">{`${n}%`}</span>
        <span className="text-[15px] leading-5 text-[#CFCFC8]">folosit luna asta</span>
      </div>
      <Bara inalta={12} parti={[[d.folosit, APRINS]]} />
      {pana ? (
        <p className="text-[14px] leading-5 text-[#CFCFC8]" data-en={`You've used it all. Fulger is back on ${zi(d.revine, true)}.`}>{`Ai folosit tot. Fulger revine pe ${zi(d.revine)}.`}</p>
      ) : (
        <p className="text-[14px] leading-5 text-[#A3A39C]" data-en={`Starts again from zero on ${zi(d.revine, true)}.`}>{`Se reia de la zero pe ${zi(d.revine)}.`}</p>
      )}
    </div>
  );
}

/** Locul listelor, cât vin. */
const Asteapta = ({ randuri }: { randuri: number }) => (
  <div aria-hidden className={`${GRUP} mt-6 divide-y divide-[#222220]`}>
    {Array.from({ length: randuri }, (_, i) => (
      <div key={i} className="flex animate-pulse flex-col gap-3 px-4 py-4 motion-reduce:animate-none">
        <span className="h-3 w-2/5 rounded-full bg-[#242422]" />
        <span className="ml-[31px] h-[5px] rounded-full bg-[#1E1E1D]" />
      </div>
    ))}
  </div>
);

/** `pauza`: un apel acoperă ecranul, deci lichidul stă. */
export function ConsumulTau({ onBack, onPro, pauza }: { onBack: () => void; onPro: () => void; pauza?: boolean }) {
  const box = useRef<HTMLElement>(null);
  const d = useConsum();
  const [lung, setLung] = useState<ConsumLung | null>(() => {
    const l = consumLungStiut();
    // de luna trecută: s-a luat de la zero între timp
    return l && l.revine > Date.now() ? l : null;
  });
  const [stare, setStare] = useState<"vine" | "gata" | "nu">("vine");

  const adu = useCallback(() => {
    setStare("vine");
    consumLung().then(
      (l) => {
        setLung(l);
        setStare("gata");
      },
      () => setStare("nu"),
    );
  }, []);
  useEffect(adu, [adu]);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onBack();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  const pe = d?.pro && d.folosit > 0 ? (lung?.pe ?? []) : [];
  return (
    <section
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fg-consum"
      aria-busy={stare === "vine"}
      className="fg-page absolute inset-0 z-30 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain bg-[#0E0E0D] outline-none"
    >
      <div className="relative z-10 flex items-center gap-1.5 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-2">
        <button onClick={onBack} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <h2 id="fg-consum" className="text-[20px] font-semibold tracking-tight">
          Consumul tău
        </h2>
      </div>

      <div className="mx-auto w-full max-w-[480px] flex-1 px-4 pt-1 pb-[max(28px,env(safe-area-inset-bottom))]">
        {d && (d.pro ? <Sticla d={d} pauza={pauza} /> : <Simplu d={d} />)}
        {d?.pro && d.folosit > 0 && <Impartire d={d} ritm={lung?.ritm ?? null} />}
        {d?.faraLimita && <p className="mx-1 mt-3 text-[13px] leading-[18px] text-[#8A8A83]">Contul tău n-are limită. Procentul e ca la un cont obișnuit.</p>}

        {pe.length > 0 && (
          <Sectiune titlu="Pe ce s-a dus">
            <ul className={`${GRUP} divide-y divide-[#222220]`}>
              {pe.map((x) => (
                <Rand key={x.k} icoana={ICOANE[x.k]} nume={NUME[x.k]} valoare={`${x.p + x.v32}%`}>
                  <Bara parti={d?.alegere ? [[x.p, STINS], [x.v32, APRINS]] : [[x.p + x.v32, APRINS]]} />
                </Rand>
              ))}
            </ul>
          </Sectiune>
        )}

        {d && lung && (
          <Sectiune titlu="Alte limite">
            <ul className={`${GRUP} divide-y divide-[#222220]`}>
              {lung.apel.min === null ? (
                <Rand icoana={ICOANE.apel} nume="Apeluri luna asta" valoare="n-am putut citi acum" lipsa />
              ) : (
                <Rand icoana={ICOANE.apel} nume="Apeluri luna asta" valoare={`${lung.apel.min} din ${lung.apel.din} ${lung.apel.din >= 20 ? "de " : ""}minute`}>
                  <Bara parti={[[(lung.apel.min / lung.apel.din) * 100, ALB]]} />
                </Rand>
              )}
              <Rand icoana={ICOANE.poza} nume="Poze trimise azi" valoare={`${lung.poze.n} din ${lung.poze.din}`}>
                <Bara parti={[[(lung.poze.n / lung.poze.din) * 100, ALB]]} />
              </Rand>
            </ul>
          </Sectiune>
        )}

        {!lung && stare === "vine" && (
          <>
            {!d && <div aria-hidden className={`${GRUP} h-[150px] animate-pulse motion-reduce:animate-none`} />}
            <Asteapta randuri={d?.pro && d.folosit > 0 ? 4 : 2} />
          </>
        )}
        {!lung && stare === "nu" && (
          <div role="alert" className={`${GRUP} ${d ? "mt-6" : "mt-2"} flex flex-col items-center gap-3 px-5 py-6 text-center`}>
            <p className="text-[15px] leading-[21px] text-[#CFCFC8]">{d ? "Restul n-a venit acum." : "N-am putut citi consumul acum."}</p>
            <button onClick={adu} className="min-h-11 rounded-full border border-[#3A3A37] px-6 text-[14.5px] font-semibold hover:bg-white/5">
              Mai încearcă
            </button>
          </div>
        )}
        {!d && stare === "gata" && <p className="mx-1 mt-2 text-[15px] leading-[21px] text-[#CFCFC8]">Aici vezi cât ai folosit, după ce îți alegi abonamentul.</p>}

        {d && !d.pro && (
          <Sectiune titlu="Vrei mai mult?">
            <div className={`${GRUP} flex flex-col gap-3.5 p-4`}>
              <div className="flex items-start gap-3">
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="shrink-0">
                  <path d={FULGER} style={{ fill: APRINS }} />
                </svg>
                <div className="min-w-0 flex-1 text-[15px] leading-[21px] text-[#CFCFC8]">
                  <p className="text-[16px] font-semibold text-[#F4F4F1]">Fulger Pro</p>
                  <p>{d.alegere ? "Răspunsuri mai bune, 30 de minute de apel și Pro V3.2 pentru lucruri grele." : "Răspunsuri mai bune și 30 de minute de apel."}</p>
                </div>
              </div>
              <button onClick={onPro} className="min-h-12 rounded-full bg-[color:var(--fg-acc)] text-[15px] font-semibold text-[#0E0E0D] active:scale-[.99]">
                Vezi Fulger Pro
              </button>
            </div>
          </Sectiune>
        )}
      </div>
    </section>
  );
}
