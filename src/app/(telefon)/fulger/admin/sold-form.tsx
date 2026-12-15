"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Scrii soldul din consolă; de aici Fulger numără singur cât mai rămâne. */
export function SoldForm({ gol }: { gol: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [usd, setUsd] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function save() {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/cont/sold", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ usd }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setOpen(false);
      setUsd("");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {open ? (
        <>
          <label className="flex min-h-11 items-center gap-1 rounded-full border border-[#2A2A28] bg-[#0E0E0D] px-4 focus-within:border-[#C6FF4A]">
            <span className="text-[#8C8C85]">$</span>
            <input
              autoFocus
              inputMode="decimal"
              value={usd}
              onChange={(e) => setUsd(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && usd && save()}
              placeholder="ex. 50"
              className="w-24 bg-transparent text-[15px] outline-none tabular-nums"
            />
          </label>
          <button disabled={busy || !usd} onClick={save} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
            Salvează
          </button>
          <button onClick={() => setOpen(false)} className="min-h-11 rounded-full px-3 text-[14px] text-[#A3A39C]">
            Renunță
          </button>
        </>
      ) : (
        <button onClick={() => setOpen(true)} className={`min-h-11 rounded-full px-4 text-[14px] font-semibold ${gol ? "bg-[#C6FF4A] text-[#0E0E0D]" : "border border-[#2A2A28] hover:border-[#C6FF4A]"}`}>
          Am încărcat · scrie soldul
        </button>
      )}
      <a href="https://platform.claude.com/settings/billing" target="_blank" rel="noreferrer" className="flex min-h-11 items-center px-2 text-[14px] text-[#A3A39C] underline-offset-4 hover:text-[#F4F4F1] hover:underline">
        Deschide consola
      </a>
      {msg && <p className="w-full text-[13px] text-[#FFB547]">{msg}</p>}
    </div>
  );
}
