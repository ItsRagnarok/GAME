"use client";

import { useState } from "react";

/** În admin: șterge definitiv contul, după o confirmare. */
export function StergeButon({ email, platit }: { email: string; platit: boolean }) {
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "gone">("idle");
  const [err, setErr] = useState("");

  async function sterge() {
    setStep("busy");
    setErr("");
    try {
      const r = await fetch("/api/cont/sterge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setStep("gone");
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nu a mers.");
      setStep("confirm");
    }
  }

  if (step === "gone") return <p className="mt-3 text-[13px] text-[#A3A39C]">Cont șters.</p>;
  return (
    <div className="mt-3">
      {step === "idle" ? (
        <button onClick={() => setStep("confirm")} className="min-h-11 rounded-full px-1 text-[13px] font-medium text-[#FF8A7A] hover:underline">
          Șterge contul
        </button>
      ) : (
        <div className="fg-cadou-in rounded-2xl border border-[#FF6B5A]/40 bg-[#FF6B5A]/8 p-3">
          <p className="text-[14px] text-[#F4F4F1]">
            Ștergi definitiv <b className="break-all">{email}</b>, cu toate mesajele și memoria lui.
            {platit && " Abonamentul din Stripe se oprește pe loc."} Nu se mai poate recupera.
          </p>
          {err && <p className="mt-2 text-[13px] text-[#FFB39A]">{err}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={step === "busy"} onClick={sterge} className="min-h-11 rounded-full bg-[#FF6B5A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
              {step === "busy" ? "Se șterge…" : "Da, șterge definitiv"}
            </button>
            <button disabled={step === "busy"} onClick={() => setStep("idle")} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold">
              Renunță
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
