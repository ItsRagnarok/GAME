"use client";

import { useEffect, useState } from "react";

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** În admin: „Dă acces 30 min” unui cont neplătit, cu cronometrul lui și oprirea. */
export function CadouButon({ email, until: start }: { email: string; until: number }) {
  const [until, setUntil] = useState(start > Date.now() ? start : 0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [total, setTotal] = useState(() => Math.max(1_800_000, start - Date.now()));
  const on = until > now;

  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);

  async function send(stop: boolean, extend = false) {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/cont/cadou", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, stop, extend }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setUntil(d.until);
      setNow(Date.now());
      setTotal(Math.max(1_800_000, d.until - Date.now()));
      if (!stop) {
        const ora = new Date(d.until).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
        if (extend) setMsg(`Prelungit. Are acces până la ${ora}. Fără email nou.`);
        else setMsg(d.mail ? `Gata. Are acces până la ${ora}. Emailul a plecat.` : `Gata. Are acces până la ${ora}. Emailul nu a putut pleca.`);
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 border-t border-[#222220] pt-3">
      {on && (
        <>
          <p className="text-[13px] font-semibold text-[#C6FF4A] tabular-nums">Acces cadou · {mmss(until - now)}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#232321]">
            <i className="block h-full origin-left bg-[#C6FF4A] transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${Math.max(0, Math.min(1, (until - now) / total))})` }} />
          </div>
        </>
      )}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {on ? (
          <>
          <button disabled={busy} onClick={() => send(false, true)} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
            {busy ? "…" : "+30 min"}
          </button>
          <button disabled={busy} onClick={() => send(true)} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold hover:border-[#FF8A5C] disabled:opacity-50">
            Oprește accesul
          </button>
          </>
        ) : (
          <button disabled={busy} onClick={() => send(false)} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
            {busy ? "Se trimite…" : "Dă acces 30 min"}
          </button>
        )}
      </div>
      {msg && <p className="fg-cadou-in mt-2.5 rounded-xl border border-[#C6FF4A]/35 bg-[#C6FF4A]/7 px-3 py-2 text-[13px] text-[#DFFFA0]">{msg}</p>}
    </div>
  );
}
