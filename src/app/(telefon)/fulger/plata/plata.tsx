"use client";

import { useEffect, useState } from "react";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const WHAT = ["Răspunde pe loc, ca un om", "Îl suni și vorbești cu el", "Îți scrie primul când e ceva de spus", "Ține minte ce v-ați spus"];

export function Plata({ email, price, note, ready }: { email: string | null; price: string; note?: string; ready: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("anulat")) setMsg("Plata a fost anulată. Poți încerca oricând.");
    if (q.get("eroare")) setMsg("Nu am putut confirma plata. Dacă ți s-au luat banii, scrie-ne și rezolvăm.");
  }, []);

  async function pay() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/plata/start", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) return location.assign(data.url);
      setMsg(data?.error ?? "Nu am putut deschide plata. Mai încearcă.");
    } catch {
      setMsg("Nu m-am putut conecta. Mai încearcă.");
    }
    setBusy(false);
  }

  return (
    <div className="fg-app fixed inset-0 overflow-y-auto bg-[#0B0B0A]">
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-6 bg-[#0E0E0D] px-7 py-10 font-sans text-[#F4F4F1]">
        <div className="fg-up relative overflow-hidden rounded-[32px] bg-[#C6FF4A] p-7 text-[#0E0E0D]">
          <svg width="220" height="220" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="absolute -right-10 -bottom-14 rotate-12 opacity-[.08]">
            <path d={BOLT} />
          </svg>
          <p className="text-sm font-semibold opacity-70">Fulger</p>
          <p className="mt-3 text-[56px] leading-none font-bold tracking-tight">
            {price}
            <span className="text-xl font-semibold opacity-70"> / lună</span>
          </p>
          {note && <p className="relative mt-3 text-[14px] leading-snug font-semibold opacity-75">{note}</p>}
          <ul className="relative mt-5 flex flex-col gap-2 text-[15px] font-medium">
            {WHAT.map((w) => (
              <li key={w} className="flex items-center gap-2.5">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5 10 17 19 7" />
                </svg>
                {w}
              </li>
            ))}
          </ul>
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Mai e un pas</h1>
          <p className="mt-1.5 text-[15px] leading-snug text-[#A3A39C]">
            Contul tău{email ? ` (${email})` : ""} se deschide imediat după plată. Te oprești oricând, din Setări.
          </p>
        </div>

        <p role="alert" className="min-h-5 text-center text-sm text-[#FF9C8F]">
          {ready ? msg : "Plata nu e pornită încă. Revino puțin mai târziu."}
        </p>

        <button
          onClick={pay}
          disabled={busy || !ready}
          className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#C6FF4A] text-[17px] font-bold text-[#0E0E0D] disabled:opacity-50"
        >
          {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#0E0E0D]/30 border-t-[#0E0E0D]" />}
          {busy ? "Deschid plata…" : `Plătește ${price}`}
        </button>
        <p className="-mt-2 text-center text-[13px] text-[#8A8A83]">Plata e făcută prin Stripe. Noi nu vedem datele cardului.</p>

        <button
          onClick={async () => {
            await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
            location.replace("/");
          }}
          className="min-h-11 text-sm text-[#8A8A83] hover:text-[#CFCFC8]"
        >
          Ieși din cont
        </button>
      </main>
    </div>
  );
}
