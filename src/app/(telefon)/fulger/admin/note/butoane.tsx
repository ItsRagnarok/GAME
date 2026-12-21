"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function trimite(id: number, fel: "exemplu" | "examen" | "scoate-exemplu") {
  const r = await fetch("/api/fulger/antrenare/note", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, fel }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Nu a mers.");
}

/** Sub un răspuns notat: îl faci exemplu (doar cele bune) sau îl pui în examen. */
export function NotaButoane({ id, bun, eExemplu, inExamen }: { id: number; bun: boolean; eExemplu: boolean; inExamen: boolean }) {
  const [ex, setEx] = useState(eExemplu);
  const [exam, setExam] = useState(inExamen);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();

  async function fa(fel: "exemplu" | "examen") {
    setBusy(fel);
    setErr("");
    try {
      await trimite(id, fel);
      if (fel === "exemplu") setEx(true);
      else setExam(true);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy("");
    }
  }

  const btn = "min-h-10 rounded-full border px-3.5 text-[13px] font-medium disabled:opacity-60";
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {bun && (
          <button disabled={ex || !!busy} onClick={() => fa("exemplu")} className={`${btn} ${ex ? "border-[#3A4A1C] text-[#C6FF4A]" : "border-[#2A2A28] text-[#CFCFC8]"}`}>
            {ex ? "E exemplu" : busy === "exemplu" ? "Se salvează…" : "Fă-l exemplu"}
          </button>
        )}
        <button disabled={exam || !!busy} onClick={() => fa("examen")} className={`${btn} ${exam ? "border-[#3A4A1C] text-[#C6FF4A]" : "border-[#2A2A28] text-[#CFCFC8]"}`}>
          {exam ? "E în examen" : busy === "examen" ? "Se salvează…" : "Pune-l în examen"}
        </button>
      </div>
      {err && <p className="mt-2 text-[13px] text-[#FFB39A]">{err}</p>}
    </div>
  );
}

export function ScoateExemplu({ id }: { id: number }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await trimite(id, "scoate-exemplu").catch(() => {});
        router.refresh();
      }}
      className="mt-2 min-h-10 rounded-full px-1 text-[13px] font-medium text-[#FF8A7A] hover:underline disabled:opacity-60"
    >
      {busy ? "Se scoate…" : "Scoate din exemple"}
    </button>
  );
}
