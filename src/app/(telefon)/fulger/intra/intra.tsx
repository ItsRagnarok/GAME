"use client";

import { useEffect, useState } from "react";
import type { FulgerMode } from "@/lib/auth";

const ERRORS: Record<string, string> = {
  nepermis: "Contul ăsta nu are acces la Fulger.",
  anulat: "Intrarea a fost anulată. Mai încearcă.",
  google: "Google n-a confirmat contul. Mai încearcă.",
  config: "Intrarea cu Google nu e configurată încă.",
};

export function Intra({ mode }: { mode: FulgerMode }) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "open") return location.replace("/fulger");
    const q = new URLSearchParams(location.search);
    const e = q.get("eroare");
    if (e) setError(e === "nepermis" && q.get("email") ? `${q.get("email")} nu are acces la Fulger.` : (ERRORS[e] ?? ERRORS.google));
  }, [mode]);

  return (
    <div className="fg-app fixed inset-0 flex justify-center bg-[#0B0B0A]">
      <main className="flex h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-6 bg-[#0E0E0D] px-8 font-sans text-[#F4F4F1]">
        <div role="img" aria-label="Fulger" className="grid size-24 place-items-center rounded-[28px] border-[1.5px] border-[#2A2A28] bg-[#141413] text-[#C6FF4A]">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />
          </svg>
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Fulger</h1>
          <p className="mt-1.5 text-[15px] text-[#A3A39C]">
            {mode === "google" ? "Intră cu contul tău Google." : "Scrie codul de acces. Îl cerem o singură dată."}
          </p>
        </div>
        {mode === "google" ? (
          <div className="flex w-full flex-col gap-3">
            <p role="alert" className="min-h-5 text-center text-sm text-[#FF9C8F]">
              {error}
            </p>
            <a
              href="/api/auth/google"
              className="flex min-h-12 items-center justify-center gap-3 rounded-3xl bg-white text-base font-semibold text-[#1F1F1F]"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              Continuă cu Google
            </a>
          </div>
        ) : (
          <CodeForm />
        )}
      </main>
    </div>
  );
}

function CodeForm() {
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
  );
}
