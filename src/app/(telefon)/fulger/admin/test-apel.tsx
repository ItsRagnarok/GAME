"use client";

import { useState } from "react";

/** În admin: îți trimite un apel de probă, ca să vezi cum sună Fulger. */
export function TestApel() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function suna(intarziere: number) {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/fulger/apel/test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ intarziere }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setMsg(intarziere ? "Te sună peste un minut. Închide aplicația sau blochează telefonul." : "Gata, a plecat apelul. Ar trebui să apară acum.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-[22px] border border-[#2A2A28] bg-[#161615] p-4">
      <p className="font-semibold">Testează apelul</p>
      <p className="mt-1 text-[13px] text-[#A3A39C]">Te sună Fulger pe contul tău, oricât e ceasul. Nu se socotește la „o dată pe zi”.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => suna(0)} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
          Sună-mă acum
        </button>
        <button disabled={busy} onClick={() => suna(60)} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold hover:border-[#C6FF4A] disabled:opacity-50">
          Peste un minut
        </button>
        <a href={`/chat?apel=${encodeURIComponent("Test din admin: așa arată când te sun eu.")}&conv=main&at=${0}`} onClick={(e) => { e.preventDefault(); location.assign(`/chat?apel=${encodeURIComponent("Test din admin: așa arată când te sun eu.")}&conv=main&at=${Date.now()}`); }} className="flex min-h-11 items-center rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold hover:border-[#C6FF4A]">
          Doar ecranul
        </a>
      </div>
      {msg && <p className="mt-2.5 rounded-xl border border-[#C6FF4A]/35 bg-[#C6FF4A]/7 px-3 py-2 text-[13px] text-[#DFFFA0]">{msg}</p>}
    </section>
  );
}
