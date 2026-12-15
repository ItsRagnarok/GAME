"use client";

import { useState } from "react";

/** În admin: pornește sau oprește Fulger Pro (Opus 5.5) pentru un cont, fără plată. */
export function ProButon({ email, pro: start }: { email: string; pro: boolean }) {
  const [pro, setPro] = useState(start);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#222220] pt-3">
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          const r = await fetch("/api/cont/pro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, on: !pro }) }).catch(() => null);
          const d = await r?.json().catch(() => null);
          if (r?.ok) {
            setPro(!!d?.pro);
            setMsg(d?.pro ? "Pornit. Vorbește cu modelul Pro." : "Oprit. Înapoi pe modelul obișnuit.");
          } else setMsg(d?.error ?? "Nu a mers.");
          setBusy(false);
        }}
        className={`min-h-11 rounded-full px-4 text-[14px] font-semibold disabled:opacity-50 ${pro ? "border border-[#2A2A28] text-[#F4F4F1]" : "border border-[#C6FF4A] text-[#C6FF4A]"}`}
      >
        {busy ? "…" : pro ? "Oprește Pro" : "Pornește Pro"}
      </button>
      {msg && <span className="text-[13px] text-[#A3A39C]">{msg}</span>}
    </div>
  );
}
