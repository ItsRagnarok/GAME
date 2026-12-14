"use client";

import { useState } from "react";

export function Intra() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "wrong" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setState("busy");
    try {
      const res = await fetch("/api/fulger/intra", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) return location.replace("/fulger");
      setState(res.status === 401 ? "wrong" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="fixed inset-0 flex justify-center bg-[#0B0B0A]">
      <main className="flex h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-6 bg-[#0E0E0D] px-8 font-sans text-[#F4F4F1]">
        <div role="img" aria-label="Fulger" className="grid size-24 place-items-center rounded-[28px] bg-[#C6FF4A] text-[#0E0E0D]">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M13.2 2 4.6 13.4h6.1L9.8 22l8.6-11.6h-6.1L13.2 2z" />
          </svg>
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Fulger</h1>
          <p className="mt-1.5 text-[15px] text-[#A3A39C]">Scrie codul de acces. Îl cerem o singură dată.</p>
        </div>
        <form onSubmit={submit} className="flex w-full flex-col gap-3">
          <label className="sr-only" htmlFor="cod">
            Cod de acces
          </label>
          <input
            id="cod"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (state !== "busy") setState("idle");
            }}
            autoFocus
            aria-invalid={state === "wrong"}
            aria-describedby="cod-eroare"
            placeholder="Cod de acces"
            className="min-h-12 rounded-3xl border border-[#2A2A28] bg-[#171716] px-5 text-base text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[#C6FF4A] focus:outline-none"
          />
          <p id="cod-eroare" role="alert" className="min-h-5 text-center text-sm text-[#FF9C8F]">
            {state === "wrong" ? "Codul nu e bun. Mai încearcă." : state === "error" ? "Nu m-am putut conecta. Mai încearcă." : ""}
          </p>
          <button
            type="submit"
            disabled={state === "busy" || !code.trim()}
            className="min-h-12 rounded-3xl bg-[#C6FF4A] text-base font-semibold text-[#0E0E0D] disabled:opacity-50"
          >
            {state === "busy" ? "Verific…" : "Intră"}
          </button>
        </form>
      </main>
    </div>
  );
}
