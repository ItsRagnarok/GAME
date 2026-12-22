"use client";

import { useState } from "react";

export type DeRezolvat = { id: string; cont: string; nume: string; abonament: string; trimisa: string; termen: string; stare: string; gasit: boolean; blocata: boolean };

/** În admin: retragerile din contract care așteaptă ceva de la tine. Apare doar când e vreuna. */
export function Retrageri({ lista }: { lista: DeRezolvat[] }) {
  return (
    <section aria-label="Retrageri din contract" className="mt-2 mb-2.5 overflow-hidden rounded-[18px] border border-[#FFB84A]/40 bg-[#141413]">
      <h2 className="px-3.5 pt-3.5 text-[15px] font-semibold">Retrageri din contract de rezolvat</h2>
      {lista.map((r) => (
        <Una key={r.id} r={r} />
      ))}
    </section>
  );
}

function Una({ r }: { r: DeRezolvat }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [gata, setGata] = useState("");
  async function fa(ce: "confirma" | "inchide" | "reia") {
    setBusy(ce);
    setErr("");
    const res = await fetch("/api/plata/retragere/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id, ce }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) {
      setGata(ce === "inchide" ? "Închisă." : "Gata. Banii au plecat și omul a primit confirmarea.");
      setTimeout(() => location.reload(), 1200);
    } else setErr(d?.error ?? "Nu a mers. Mai încearcă.");
    setBusy("");
  }
  return (
    <div className="border-[#222220] px-3.5 py-3 text-[13.5px] leading-snug [&+&]:border-t">
      <p className="text-[14.5px] font-semibold break-all">{r.cont}</p>
      <p className="mt-0.5 text-[#A3A39C]">
        {r.nume} · {r.abonament} · trimisă pe {r.trimisa}
      </p>
      <p className={`mt-1.5 ${r.blocata || !r.gasit ? "text-[#FFB39A]" : "text-[#F4F4F1]"}`}>{r.stare}</p>
      <p className="mt-1 text-[#A3A39C]">Banii trebuie să ajungă până pe {r.termen}.</p>
      {r.gasit && !r.blocata && (
        <p className="mt-1 text-[#A3A39C]">
          Oricine poate scrie emailul altcuiva. Înainte să confirmi, scrie-i la{" "}
          <a href={`mailto:${r.cont}?subject=${encodeURIComponent("Retragerea ta din contractul Fulger")}`} className="break-all text-[#F4F4F1] underline underline-offset-2">{r.cont}</a>{" "}
          și așteaptă să-ți răspundă că el a cerut.
        </p>
      )}
      {err && <p role="alert" className="mt-2 text-[#FFB39A]">{err}</p>}
      {gata ? (
        <p role="status" className="mt-3 text-[#C6FF4A]">{gata}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.blocata ? (
            <button disabled={!!busy} onClick={() => fa("reia")} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
              {busy === "reia" ? "Se face…" : "Încearcă din nou"}
            </button>
          ) : (
            r.gasit && (
              <button disabled={!!busy} onClick={() => fa("confirma")} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
                {busy === "confirma" ? "Se face…" : "Confirmă și dă banii"}
              </button>
            )
          )}
          <button disabled={!!busy} onClick={() => fa("inchide")} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold disabled:opacity-50">
            {busy === "inchide" ? "Se închide…" : r.blocata || r.gasit ? "Am rezolvat altfel" : "I-am scris, închide"}
          </button>
        </div>
      )}
    </div>
  );
}
