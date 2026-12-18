"use client";

import { useState, type ReactNode } from "react";

/** Lista de oameni din admin, cu „Toți” și „Noi” (înscriși în ultimele 2 zile). Rândurile noi au data-nou. */
export function FiltruOameni({ total, noi, children }: { total: number; noi: number; children: ReactNode }) {
  const [f, setF] = useState<"toti" | "noi">("toti");
  const chip = (on: boolean, acc: boolean) =>
    `min-h-9 rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors ${
      on ? (acc ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]") : "border-[#3A3A37] text-[#CFCFC8] hover:bg-white/5"
    }`;
  return (
    <section className="overflow-hidden rounded-[18px] border border-[#222220] bg-[#141413]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#222220] px-3.5 py-2.5">
        <button type="button" aria-pressed={f === "toti"} onClick={() => setF("toti")} className={chip(f === "toti", false)}>
          Toți · {total}
        </button>
        <button type="button" aria-pressed={f === "noi"} onClick={() => setF("noi")} className={chip(f === "noi", true)}>
          Noi · {noi}
        </button>
        <span className="flex-1" />
        <span className="text-[12.5px] text-[#A3A39C]">
          Ordonați după: <span className="text-[#F4F4F1]">înscriere, cei noi sus</span>
        </span>
      </div>
      <div data-filtru={f} className="[&[data-filtru=noi]>details:not([data-nou])]:hidden">
        {children}
        {f === "noi" && noi === 0 && <p className="p-5 text-[14px] text-[#A3A39C]">Niciun om nou pe care să nu-l fi văzut.</p>}
      </div>
      <p className="border-t border-[#222220] px-4 py-2.5 text-[12px] text-[#8C8C85]">„Nou” = înscris în ultimele 2 zile și încă nevăzut de tine. După ce îl vezi, mai rămâne „Nou” 10 minute.</p>
    </section>
  );
}
