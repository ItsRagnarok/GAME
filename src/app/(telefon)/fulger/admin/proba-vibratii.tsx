"use client";

import { useEffect, useState } from "react";
import { undeVibreaza, vibreaza, type FelVibratie, type Intensitate } from "@/lib/vibratii";

const LISTA: { t: string; d: string; b: [string, FelVibratie][] }[] = [
  { t: "Test: merge vibrația?", d: "O vibrație lungă, cât să fie sigur că o simți.", b: [["Simte", "lung"]] },
  { t: "1. Trimiți un mesaj", d: "O atingere scurtă, ca o confirmare.", b: [["Simte", "trimite"]] },
  { t: "2. Fulger începe să răspundă", d: "O atingere mică la primul cuvânt.", b: [["Simte", "raspuns"]] },
  { t: "3. Îți scrie singur / Chogni", d: "Două atingeri, cât ești în aplicație.", b: [["Simte", "singur"]] },
  { t: "4. Gesturi", d: "Schimbi conversația, ții apăsat, glisezi.", b: [["Simte", "gest"]] },
  { t: "5. Apelul", d: "Când răspunzi și când închizi.", b: [["Răspunzi", "apelDa"], ["Închizi", "apelNu"]] },
  { t: "6. Ceva n-a mers", d: "Ca să-ți dai seama fără să citești.", b: [["Simte", "eroare"]] },
];

/** În admin: probă pentru vibrații, ca să le alegi înainte să intre în chat. */
export function ProbaVibratii() {
  const [unde, setUnde] = useState<"aplicatie" | "site" | "nu" | null>(null);
  const [i, setI] = useState<Intensitate>("medie");
  useEffect(() => setUnde(undeVibreaza()), []);

  const pill = (on: boolean) =>
    `min-h-10 flex-1 rounded-full border text-[13px] font-medium ${on ? "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8]"}`;

  return (
    <div className="mt-4 rounded-2xl border border-[#262624] bg-[#171716] p-4">
      <p className="font-semibold">Probă vibrații</p>
      <p className="mt-1 text-[13px] text-[#A3A39C]">
        {unde === "aplicatie"
          ? "Ești în aplicație: vibrațiile sunt cele native ale telefonului."
          : unde === "site"
            ? "Ești pe site, pe Android: merg, dar în aplicație sunt mai fine."
            : unde === "nu"
              ? "Aici nu vibrează. Deschide adminul din aplicația Fulger, după ce instalezi versiunea nouă."
              : " "}
      </p>
      <div className="mt-3 flex gap-2">
        {(
          [
            ["fina", "Fină"],
            ["medie", "Medie"],
            ["puternica", "Puternică"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            className={pill(i === k)}
            onClick={() => {
              setI(k);
              void vibreaza("gest", k);
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {LISTA.map((r) => (
          <div key={r.t} className="flex items-center justify-between gap-3 rounded-xl border border-[#262624] bg-[#121211] px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[14px] font-medium">{r.t}</p>
              <p className="text-[12px] text-[#8E8E87]">{r.d}</p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              {r.b.map(([l, f]) => (
                <button key={f} onClick={() => void vibreaza(f, i)} className="min-h-10 rounded-full bg-[#222220] px-3.5 text-[13px] font-semibold text-[#C6FF4A] active:scale-95">
                  {l}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
