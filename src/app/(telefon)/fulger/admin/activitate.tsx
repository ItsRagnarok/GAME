"use client";

import { useEffect, useRef, useState } from "react";
import type { Activitate } from "@/lib/activitate";
import { durata, oraRo, ziua } from "@/lib/activitate-text";

const CATE = 5;

/** Fișa clientului: online acum, când a intrat, cât a stat și ce emailuri i-au plecat. Se citește când deschizi rândul, apoi din minut în minut. */
export function ActivitateClient({ email }: { email: string }) {
  const el = useRef<HTMLDivElement>(null);
  const [d, setD] = useState<Activitate | null>(null);
  const [acum, setAcum] = useState(0);
  const [err, setErr] = useState("");
  const [toate, setToate] = useState(false);
  const [toateM, setToateM] = useState(false);

  useEffect(() => {
    const det = el.current?.closest("details");
    if (!det) return;
    let viu = true;
    const ia = () => {
      if (!det.open || document.hidden) return;
      fetch(`/api/cont/activitate?email=${encodeURIComponent(email)}`, { cache: "no-store" })
        .then(async (r) => {
          const x = await r.json();
          if (!r.ok) throw new Error(x.error);
          if (!viu) return;
          setErr("");
          setD(x);
          setAcum(Date.now());
        })
        .catch((e) => viu && setErr(e instanceof Error && e.message ? e.message : "Nu am putut citi acum."));
    };
    ia();
    det.addEventListener("toggle", ia);
    const t = setInterval(ia, 60_000);
    return () => {
      viu = false;
      det.removeEventListener("toggle", ia);
      clearInterval(t);
    };
  }, [email]);

  const rand = "flex items-baseline justify-between gap-3 border-[#222220] py-2 text-[13.5px] [&+&]:border-t";
  const buton = "mt-1 min-h-11 text-[13px] font-medium text-[#C6FF4A] hover:underline";
  return (
    <div ref={el} className="mt-4 border-t border-[#222220] pt-3">
      {!d ? (
        <p className="text-[13px] text-[#A3A39C]">{err || "Se încarcă activitatea…"}</p>
      ) : (
        <>
          <p className="flex items-center gap-2 text-[14.5px] font-semibold">
            <span aria-hidden className={`size-2.5 rounded-full ${d.acum ? "bg-[#C6FF4A]" : "bg-[#4A4A46]"}`} />
            {d.acum ? `Online acum, de ${durata(acum - d.acum.deLa)} · ${d.acum.unde}` : d.ultima ? `Nu e online · ultima dată ${ziua(d.ultima, acum).toLowerCase()} la ${oraRo(d.ultima)}` : "Nu a intrat încă"}
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
            {[
              ["Azi", d.azi || d.acum ? durata(d.azi) : "nimic"],
              ["Ultimele 7 zile", d.sapt.ms || d.sapt.intrari ? durata(d.sapt.ms) : "nimic"],
              ["Intrări în 7 zile", String(d.sapt.intrari)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[#8C8C85]">{k}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <h4 className="mt-4 text-[13px] font-semibold text-[#CFCFC8]">Când a intrat</h4>
          {d.intrari.length === 0 && <p className="mt-1 text-[13px] text-[#8C8C85]">Nicio intrare notată încă.</p>}
          {d.intrari.slice(0, toate ? 60 : CATE).map((x) => (
            <p key={`${x.de}${x.unde}`} className={rand}>
              <span className="tabular-nums">
                {ziua(x.de, acum)}, {oraRo(x.de)} – {x.viu ? "acum" : oraRo(x.pana)}
              </span>
              <span className="shrink-0 text-[#A3A39C] tabular-nums">
                {durata((x.viu ? acum : x.pana) - x.de)} · {x.unde}
              </span>
            </p>
          ))}
          {d.intrari.length > CATE && (
            <button onClick={() => setToate(!toate)} className={buton}>
              {toate ? "Arată mai puține" : `Vezi toate (${d.intrari.length})`}
            </button>
          )}
          <h4 className="mt-4 text-[13px] font-semibold text-[#CFCFC8]">Emailuri trimise lui</h4>
          {d.mailuri.length === 0 && <p className="mt-1 text-[13px] text-[#8C8C85]">Niciun email notat încă.</p>}
          {d.mailuri.slice(0, toateM ? 100 : CATE).map((x) => (
            <p key={`${x.cand}${x.titlu}`} className={rand}>
              <span className="min-w-0">{x.titlu}</span>
              <span className={`shrink-0 tabular-nums ${x.ok ? "text-[#A3A39C]" : "text-[#FFB547]"}`}>{x.ok ? `${ziua(x.cand, acum)}, ${oraRo(x.cand)}` : "nu a plecat"}</span>
            </p>
          ))}
          {d.mailuri.length > CATE && (
            <button onClick={() => setToateM(!toateM)} className={buton}>
              {toateM ? "Arată mai puține" : `Vezi toate (${d.mailuri.length})`}
            </button>
          )}
          {err && <p className="mt-2 text-[13px] text-[#FFB547]">{err}</p>}
        </>
      )}
    </div>
  );
}
