"use client";

// În admin: toate animațiile lui Fulger, de probat fără să aștepți momentul lor. Nimic de aici nu se ține minte și nu ajunge la oameni.

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { dataText } from "@/lib/retragere-text";
import { Avertizare } from "../avertizare";
import { avertizare, type Avertizare as Date3D, type Pragul } from "../avertizari";
import type { Leg } from "../legatura";

const Trasnet = dynamic(() => import("../logo").then((m) => m.Trasnet), { ssr: false });
const FulgerLichid = dynamic(() => import("../fulger-lichid").then((m) => m.FulgerLichid), { ssr: false });
const NivelNou = dynamic(() => import("../legatura").then((m) => m.NivelNou), { ssr: false });
const Scanteie = dynamic(() => import("../plata/scanteie").then((m) => m.Scanteie), { ssr: false });
const TeSuna = dynamic(() => import("../te-suna").then((m) => m.TeSuna), { ssr: false });

const PRAGURI: { t: string; d: string; b: [string, Pragul, number][] }[] = [
  { t: "Limita, pe zi", d: "Sticla, neonul, patul", b: [["50%", "zi50", 52], ["90%", "zi90", 91], ["Gata", "zi100", 100]] },
  { t: "Limita, pe lună", d: "Luna care scade, hamacul", b: [["50%", "luna50", 50], ["90%", "luna90", 90], ["Gata", "luna100", 100]] },
];
type Alta = "trasnet" | "lichid" | "pro" | "suna";
const LEG = (nivel: number): Leg => ({ pct: [0, 18, 45, 70, 96][nivel], nivel, niveluri: ["Străin", "Cunoștință", "Prieten", "Frate", "Ca tine"], urmator: null, serie: 3, azi: null, puncte: 0, nestiute: [], nivelVazut: nivel - 1, ceUrmeaza: [], ceAsteapta: null, rezumat: null });

function Rand({ t, d, children }: { t: string; d: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-[#222220] px-3.5 py-3 [&+&]:border-t">
      <span className="min-w-[120px] flex-1 leading-tight">
        <span className="block text-[14.5px] font-medium">{t}</span>
        <span className="text-[12.5px] text-[#8E8E87]">{d}</span>
      </span>
      <span className="flex gap-1.5">{children}</span>
    </div>
  );
}
const Buton = ({ children, onClick, eticheta }: { children: ReactNode; onClick: () => void; eticheta: string }) => (
  <button aria-label={eticheta} onClick={onClick} className="min-h-10 min-w-[54px] rounded-full bg-[#222220] px-3.5 text-[13.5px] font-semibold text-[color:var(--fg-acc,#C6FF4A)] hover:bg-[#2A2A28]">
    {children}
  </button>
);

export function Animatii() {
  const [avert, setAvert] = useState<Date3D | null>(null);
  const [alta, setAlta] = useState<Alta | null>(null);
  const [nivel, setNivel] = useState<Leg | null>(null);
  const gata = useCallback(() => setAvert(null), []);
  const arata = (id: Pragul, n: number) => {
    const l = new Date();
    setAvert(avertizare(id, { luna: n, azi: n, revine: dataText(new Date(l.getFullYear(), l.getMonth() + 1, 1, 12).getTime(), false, false) }, false));
  };
  return (
    <div>
      <div className="rounded-2xl border border-[#262624] bg-[#171716] p-4">
        <p className="font-semibold">Animații</p>
        <p className="mt-1 text-[13px] text-[#A3A39C]">Doar aici le poți porni când vrei. La oameni apar singure, la momentul lor.</p>
        <div className="mt-3 overflow-hidden rounded-[18px] border border-[#222220] bg-[#141413]">
          {PRAGURI.map((r) => (
            <Rand key={r.t} t={r.t} d={r.d}>
              {r.b.map(([l, id, n]) => (
                <Buton key={id} eticheta={`${r.t}, ${l}`} onClick={() => arata(id, n)}>
                  {l}
                </Buton>
              ))}
            </Rand>
          ))}
          <Rand t="Trăsnetul din chatul gol" d="Atinge fulgerul de 3 ori">
            <Buton eticheta="Trăsnetul din chatul gol" onClick={() => setAlta("trasnet")}>Vezi</Buton>
          </Rand>
          <Rand t="Fulgerul cu lichid" d="Din „Consumul tău”">
            <Buton eticheta="Fulgerul cu lichid" onClick={() => setAlta("lichid")}>Vezi</Buton>
          </Rand>
          <Rand t="Nivel nou" d="Când te știe mai bine">
            {[1, 2, 4].map((n) => (
              <Buton key={n} eticheta={`Nivel nou, ${n}`} onClick={() => setNivel(LEG(n))}>
                {n}
              </Buton>
            ))}
          </Rand>
          <Rand t="Cardul Fulger Pro" d="Scânteile de la plată">
            <Buton eticheta="Cardul Fulger Pro" onClick={() => setAlta("pro")}>Vezi</Buton>
          </Rand>
          <Rand t="Fulger te sună" d="Ecranul de apel primit, cu sunet">
            <Buton eticheta="Fulger te sună" onClick={() => setAlta("suna")}>Vezi</Buton>
          </Rand>
        </div>
      </div>
      {avert && <Avertizare key={avert.id} a={avert} onGata={gata} />}
      {nivel && (
        <div className="fixed inset-0 z-[60]">
          <NivelNou leg={nivel} onGata={() => setNivel(null)} />
        </div>
      )}
      {alta && <Ecran fel={alta} onClose={() => setAlta(null)} />}
    </div>
  );
}

function Ecran({ fel, onClose }: { fel: Alta; onClose: () => void }) {
  const semn = useRef<HTMLDivElement>(null), zona = useRef<HTMLDivElement>(null);
  const [plin, setPlin] = useState(0.62);
  const [on, setOn] = useState(false);
  if (fel === "suna")
    return (
      <div className="fixed inset-0 z-[60]">
        <TeSuna motiv="Probă din admin." onAnswer={onClose} onDecline={onClose} onLater={onClose} onText={onClose} onMissed={onClose} />
      </div>
    );
  return (
    <div ref={zona} role="dialog" aria-label="Probă animație" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-7 bg-[#0E0E0D] p-5">
      <button aria-label="Închide" onClick={onClose} className="absolute top-3 right-3 z-30 grid size-12 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      {fel === "trasnet" ? (
        <>
          <div ref={semn} className="size-28" />
          <Trasnet anchor={semn} zona={zona} />
          <p className="text-[#A3A39C]">Atinge-l.</p>
        </>
      ) : fel === "lichid" ? (
        <>
          <FulgerLichid plin={plin} className="w-[220px]" />
          <div className="flex gap-2">
            {[1, 0.62, 0.25, 0.04].map((x) => (
              <Buton key={x} eticheta={`Rămas ${Math.round(x * 100)}%`} onClick={() => setPlin(x)}>
                {Math.round(x * 100)}%
              </Buton>
            ))}
          </div>
        </>
      ) : (
        <button onClick={() => setOn((x) => !x)} className={`relative h-[230px] w-full max-w-[360px] overflow-hidden rounded-[28px] border-2 bg-[#171716] p-5 text-left ${on ? "border-[#C6FF4A]" : "border-[#2A2A28]"}`}>
          <Scanteie on={on} />
          <span className="relative block text-[22px] font-bold">Fulger Pro</span>
          <span className="relative mt-1.5 block text-[#A3A39C]">{on ? "Ales. Atinge ca să-l lași." : "Atinge ca să-l alegi."}</span>
        </button>
      )}
    </div>
  );
}
