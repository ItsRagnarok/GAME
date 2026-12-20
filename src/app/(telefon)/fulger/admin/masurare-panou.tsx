"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Rezumat } from "@/lib/masurare";

const usd = (n: number, d = 4) => `$${n.toFixed(d)}`;
const cand = (ms: number) =>
  new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));

/** Măsurare totală: Start / Stop, cifrele de până acum și exportul complet (se reface singur din oră în oră). */
export function MasurarePanou({ r }: { r: Rezumat | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const ruleaza = !!r && !r.s.stop;

  async function trimite(actiune: "start" | "stop") {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/cont/masurare", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ actiune }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Nu a mers.");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#2A2A28] bg-[#151514] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">Măsurare totală</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${ruleaza ? "bg-[#C6FF4A] text-[#0E0E0D]" : "border border-[#2A2A28] text-[#8C8C85]"}`}>
          {ruleaza ? "rulează" : r ? "oprită" : "nepornită"}
        </span>
      </div>
      <p className="mt-1 text-[13px] text-[#8C8C85]">
        Strânge tot ce consumă Fulger: cine, pe ce, ce model, tokeni, cache, durate, poze, căutări, apeluri vocale. Documentul se reface singur în baza de date în fiecare oră; Export îl descarcă acum, complet.
      </p>

      {r && (
        <>
          <p className="mt-3 text-[13px] text-[#C9C9C2]">
            De la {cand(r.s.start)}
            {r.s.stop ? ` până la ${cand(r.s.stop)}` : ""}
            {r.s.actualizat ? ` · document actualizat la ${cand(r.s.actualizat)}` : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Cost AI", usd(r.usd, 3)],
              ["Apeluri AI", String(r.apeluri)],
              ["Mesaje în chat", String(r.mesaje)],
              ["Cost / mesaj", r.mesaje ? usd(r.perMesaj) : "-"],
              ["Din cache", `${(r.cache * 100).toFixed(0)}%`],
              ["Apeluri vocale", String(r.vocale)],
              ["Voce (credite)", r.voce != null ? r.voce.toLocaleString("ro-RO") : "-"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-[#2A2A28] bg-[#0E0E0D] px-3 py-2">
                <div className="text-[11px] text-[#8C8C85]">{k}</div>
                <div className="mt-0.5 font-mono text-[16px] font-semibold">{v}</div>
              </div>
            ))}
          </div>
          {r.perPlan.length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {r.perPlan.map((p) => (
                <div key={p.plan} className={`rounded-xl border bg-[#0E0E0D] px-3 py-2.5 ${p.plan === "pro" ? "border-[#C6FF4A]/50" : "border-[#2A2A28]"}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`text-[14px] font-semibold ${p.plan === "pro" ? "text-[#C6FF4A]" : ""}`}>
                      {p.plan === "pro" ? "Fulger Pro" : p.plan === "standard" ? "Fulger" : "Altele"}
                    </span>
                    <span className="font-mono text-[15px] font-semibold">{usd(p.usd, 3)}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8C8C85]">
                    {p.conturi} {p.conturi === 1 ? "cont" : "conturi"} · {p.mesaje} mesaje · {p.mesaje ? `${usd(p.perMesaj)} / mesaj` : "fără chat"}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
                    {p.ce.map((x) => (
                      <span key={x.k} className="rounded-full border border-[#2A2A28] px-2 py-0.5">
                        <span className="text-[#C9C9C2]">{x.k}</span> <span className="text-[#8C8C85]">{x.n} ·</span> {usd(x.usd, 3)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {r.perCe.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 text-[12px]">
              {r.perCe.map((x) => (
                <span key={x.k} className="rounded-full border border-[#2A2A28] px-2.5 py-1">
                  <span className="text-[#C9C9C2]">{x.k}</span> <span className="text-[#8C8C85]">{x.n} ·</span> {usd(Number(x.usd), 3)}
                </span>
              ))}
            </div>
          )}
          {r.perCine.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
              {r.perCine.map((x) => (
                <span key={x.k} className="rounded-full border border-[#2A2A28] px-2.5 py-1">
                  <span className="text-[#C9C9C2]">{x.k === "eu" ? "Tu (admin)" : x.k}</span> {usd(Number(x.usd), 3)}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {ruleaza ? (
          <button disabled={busy} onClick={() => trimite("stop")} className="min-h-11 rounded-full border border-[#2A2A28] px-5 font-semibold disabled:opacity-50">
            Stop
          </button>
        ) : (
          <button disabled={busy} onClick={() => trimite("start")} className="min-h-11 rounded-full bg-[#C6FF4A] px-5 font-semibold text-[#0E0E0D] disabled:opacity-50">
            {r ? "Start din nou" : "Start"}
          </button>
        )}
        {r && (
          <a href="/api/cont/masurare" download className="flex min-h-11 items-center rounded-full border border-[#C6FF4A] px-5 font-semibold text-[#C6FF4A]">
            Export
          </a>
        )}
        {msg && <span className="text-[13px] text-[#FF6B6B]">{msg}</span>}
      </div>
    </section>
  );
}
