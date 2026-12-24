"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

/** Filele adminului (Oameni, Bani, Consum, Unelte). Toate rămân încărcate; se vede doar cea aleasă. */
export function FileTab({ labels, children }: { labels: string[]; children: ReactNode }) {
  const [ales, setAles] = useState(0);
  useEffect(() => {
    try {
      const v = Number(sessionStorage.getItem("fulger-admin-fila"));
      if (v > 0 && v < labels.length) setAles(v);
    } catch {}
  }, [labels.length]);
  const alege = (i: number) => {
    setAles(i);
    try {
      sessionStorage.setItem("fulger-admin-fila", String(i));
    } catch {}
  };
  const panouri = Children.toArray(children);
  return (
    <>
      <div role="tablist" aria-label="Secțiuni" className="sticky top-0 z-10 -mx-1 mt-4 flex gap-1 overflow-x-auto rounded-2xl border border-[#222220] bg-[#141413]/95 p-1 backdrop-blur">
        {labels.map((l, i) => (
          <button
            key={l}
            role="tab"
            aria-selected={ales === i}
            onClick={() => alege(i)}
            className={`min-h-10 flex-1 rounded-xl px-1.5 text-[12.5px] font-semibold sm:text-[13.5px] transition-colors ${ales === i ? "bg-[#C6FF4A] text-[#0E0E0D]" : "text-[#CFCFC8] hover:bg-white/5"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {panouri.map((p, i) => (
        <div key={i} role="tabpanel" hidden={ales !== i} className="mt-3">
          {p}
        </div>
      ))}
    </>
  );
}
