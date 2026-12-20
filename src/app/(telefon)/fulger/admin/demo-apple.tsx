"use client";

import { useState } from "react";

/** În admin: contul de test pentru App Store (demo@fulger.app). Faci contul sau îi schimbi parola, cu acces 90 de zile. */
export function DemoApple() {
  const [parola, setParola] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function fa() {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/cont/demo-apple", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ parola, zile: 90 }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setParola("");
      setMsg(`Gata: ${d.email} intră cu parola aleasă, până pe ${new Date(d.until).toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" })}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-[18px] border border-[#222220] bg-[#141413] p-4">
      <p className="font-semibold">Cont de test pentru App Store</p>
      <p className="mt-1 text-[14px] leading-snug text-[#A3A39C]">
        demo@fulger.app, cu parola scrisă aici și acces 90 de zile. Apasă din nou ca să schimbi parola sau să prelungești. Parola o scrii apoi în App Store Connect, la Sign-In Information.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="password"
          autoComplete="new-password"
          value={parola}
          onChange={(e) => setParola(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && parola.length >= 10 && !busy && fa()}
          placeholder="Parola (cel puțin 10 caractere)"
          aria-label="Parola contului de test"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-[#2A2A28] bg-[#0E0E0D] px-4 text-[15px] outline-none focus:border-[#C6FF4A]"
        />
        <button disabled={busy || parola.length < 10} onClick={fa} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
          {busy ? "Se face…" : "Fă contul"}
        </button>
      </div>
      {msg && <p className="mt-2 text-[13px] text-[#CFCFC8]">{msg}</p>}
    </div>
  );
}
