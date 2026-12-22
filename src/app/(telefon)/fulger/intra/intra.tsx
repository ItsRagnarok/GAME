"use client";

import { useEffect, useState } from "react";
import type { FulgerMode } from "@/lib/auth";

const ERRORS: Record<string, string> = {
  nepermis: "Contul ăsta nu are acces la Fulger.",
  anulat: "Intrarea a fost anulată. Mai încearcă.",
  google: "Google n-a confirmat contul. Mai încearcă.",
  config: "Intrarea cu Google nu e configurată încă.",
  apple: "Apple n-a confirmat contul. Mai încearcă.",
  "config-apple": "Intrarea cu Apple nu e pornită încă.",
};

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const input =
  "min-h-12 w-full rounded-3xl border border-[#2A2A28] bg-[#171716] px-5 text-base text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[#C6FF4A] focus:outline-none";

export function Intra({ mode, accounts, google, apple = false }: { mode: FulgerMode; accounts: boolean; google: boolean; apple?: boolean }) {
  /** Intrare dintr-o apăsare: cu Apple și/sau Google. */
  const rapid = google || apple;
  const [error, setError] = useState<string | null>(null);
  /** Cu Google pornit: doar butonul Google; parola rămâne doar pentru conturile vechi, după un clic. */
  const [parola, setParola] = useState(false);
  const [tab, setTab] = useState<"intra" | "nou">("intra");
  const [code] = useState(!accounts);
  const [invitat, setInvitat] = useState(false);

  useEffect(() => {
    if (mode === "open" && !accounts) return location.replace("/fulger");
    const q = new URLSearchParams(location.search);
    if (q.get("cont") === "nou") setTab("nou");
    if (q.get("inv") === "1") setInvitat(true);
    const e = q.get("eroare");
    if (e) setError(e === "nepermis" && q.get("email") ? `${q.get("email")} nu are acces la Fulger.` : (ERRORS[e] ?? ERRORS.google));
  }, [mode, accounts]);

  return (
    <div className="fg-app fixed inset-0 overflow-y-auto bg-[#0B0B0A]">
      <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <PanouCalculator />
      <div className="lg:bg-[#0E0E0D]">
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-6 bg-[#0E0E0D] px-7 py-10 font-sans text-[#F4F4F1] lg:max-w-[420px]">
        <a href="/" aria-label="Fulger, înapoi la prezentare" className="grid size-20 place-items-center rounded-[24px] border-[1.5px] border-[#2A2A28] bg-[#141413] text-[#C6FF4A]">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d={BOLT} />
          </svg>
        </a>
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">{code ? "Cod de acces" : rapid && !parola ? "Intră în Fulger" : tab === "nou" ? "Fă-ți cont" : "Intră în Fulger"}</h1>
          <p className="mt-1.5 text-[15px] text-[#A3A39C]">
            {code
              ? "Scrie codul de acces."
              : rapid && !parola
                ? `${apple && google ? "Cu Apple sau Google." : apple ? "Cu contul tău Apple." : "Cu contul tău Google."} Dacă e prima dată, contul se face singur.`
                : tab === "nou"
                  ? "Email și parolă. Apoi plătești și intri."
                  : "Cu emailul și parola contului tău."}
          </p>
        </div>

        {invitat && !code && (
          <p className="w-full rounded-2xl border border-[#3a4a14] bg-[#171A12] px-4 py-3 text-center text-[14.5px] leading-snug text-[#E6F7C8]">
            Un prieten te-a invitat: primești <b className="text-[#C6FF4A]">7 zile de Fulger</b> pe noi, fără card.
          </p>
        )}
        {code ? (
          <CodeForm />
        ) : rapid && !parola ? (
          <>
            <IntrareRapida error={error} google={google} apple={apple} />
            <button onClick={() => setParola(true)} className="min-h-11 px-3 text-[14px] font-medium text-[#8A8A83] hover:text-[#F4F4F1]">
              Am cont vechi, cu parolă
            </button>
          </>
        ) : rapid ? (
          <>
            <AccountForm tab="intra" />
            <button onClick={() => setParola(false)} className="min-h-11 px-3 text-[14px] font-medium text-[#8A8A83] hover:text-[#F4F4F1]">
              {apple ? "Înapoi" : "Înapoi la Google"}
            </button>
          </>
        ) : (
          <>
            <div role="tablist" aria-label="Cont" className="flex w-full gap-1 rounded-3xl border border-[#222220] bg-[#121211] p-1">
              {(["intra", "nou"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`min-h-11 flex-1 rounded-[20px] text-[15px] font-semibold transition-colors ${tab === t ? "bg-[#C6FF4A] text-[#0E0E0D]" : "text-[#A3A39C] hover:text-[#F4F4F1]"}`}
                >
                  {t === "intra" ? "Am cont" : "Cont nou"}
                </button>
              ))}
            </div>
            <AccountForm key={tab} tab={tab} />
          </>
        )}

      </main>
      </div>
      </div>
    </div>
  );
}

/** Pe calculator (ecran lat), în stânga intrării: ce e Fulger, pe scurt. Pe telefon nu apare. */
function PanouCalculator() {
  return (
    <aside
      className="relative hidden min-h-dvh flex-col justify-between gap-8 overflow-hidden border-r border-[#2A2A28] p-[clamp(28px,4vw,64px)] font-sans text-[#F4F4F1] lg:flex"
      style={{ background: "radial-gradient(90% 70% at 15% 0%, #1E2A12 0, #11130F 50%, #0B0B0A 100%)" }}
    >
      <a href="/" className="flex items-center gap-2.5 self-start text-xl font-bold tracking-tight text-[#F4F4F1]">
        <span className="grid size-[38px] place-items-center rounded-xl border border-[#2A2A28] bg-[#1A1A19] text-[#C6FF4A]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d={BOLT} />
          </svg>
        </span>
        Fulger
      </a>
      <div className="grid gap-5">
        <p className="text-[clamp(40px,4.6vw,68px)] font-bold leading-[.98] tracking-[-0.045em]">
          Vorbește ca tine.
          <br />
          <span className="text-[#C6FF4A]">Scrie primul.</span>
        </p>
        <p className="max-w-[440px] text-lg leading-relaxed text-[#A3A39C]">Îi scrii, îl suni sau îl lași să revină el când e ceva de spus. Pe telefon și pe calculator, cu aceleași conversații.</p>
      </div>
      <div className="grid max-w-[440px] gap-2.5" aria-hidden>
        <p className="max-w-[85%] justify-self-start rounded-[18px_18px_18px_6px] bg-[#262624] px-4 py-2.5 text-[15px] leading-snug">Ai aflat ceva la interviu? Ziceai că te sună azi.</p>
        <p className="max-w-[85%] justify-self-end rounded-[18px_18px_6px_18px] bg-[#C6FF4A] px-4 py-2.5 text-[15px] font-medium leading-snug text-[#0E0E0D]">Da, m-au chemat la a doua discuție</p>
        <p className="max-w-[85%] justify-self-start rounded-[18px_18px_18px_6px] bg-[#262624] px-4 py-2.5 text-[15px] leading-snug">Bravo. Vrei să le pregătim întrebările în seara asta?</p>
        <div className="flex items-center gap-3 justify-self-start rounded-[18px_18px_18px_6px] border border-[#2A2A28] bg-[#1A1A19] px-4 py-2.5 text-[15px]">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#22301A] text-[#C6FF4A]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
            </svg>
          </span>
          <span>
            <b className="font-semibold">Apel vocal</b>
            <br />
            <span className="text-sm text-[#8A8A83]">20:47 · 1 min 38 s</span>
          </span>
        </div>
      </div>
      <ul className="flex flex-wrap gap-2.5" aria-label="Ce face">
        {["Te sună", "Îți scrie primul", "Ține minte", "Mementouri", "Gmail și Calendar"].map((f) => (
          <li key={f} className="rounded-full border border-[#2A2A28] bg-[#121211] px-3 py-1.5 text-sm text-[#CFCFC8]">
            {f}
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Remember({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-2 text-[15px] text-[#CFCFC8]">
      Ține-mă minte 2 zile
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[#C6FF4A] ${on ? "bg-[#C6FF4A]" : "bg-[#3A3A38]"}`}
      >
        <span className={`absolute top-[3px] size-[22px] rounded-full transition-[left] duration-200 ${on ? "left-[23px] bg-[#0E0E0D]" : "left-[3px] bg-[#CFCFC8]"}`} />
      </span>
    </label>
  );
}

function AccountForm({ tab }: { tab: "intra" | "nou" }) {
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [tine, setTine] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const nou = tab === "nou";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(nou ? "/api/cont/nou" : "/api/cont/intra", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, parola, tine }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.next) return location.replace(data.next);
      setMsg(data?.error ?? "Ceva n-a mers. Mai încearcă.");
    } catch {
      setMsg("Nu m-am putut conecta. Mai încearcă.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3">
      <label className="sr-only" htmlFor="email">Email</label>
      <input id="email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={input} />
      <label className="sr-only" htmlFor="parola">Parola</label>
      <input
        id="parola"
        type="password"
        autoComplete={nou ? "new-password" : "current-password"}
        required
        minLength={nou ? 8 : undefined}
        value={parola}
        onChange={(e) => setParola(e.target.value)}
        placeholder={nou ? "Parolă (cel puțin 8 caractere)" : "Parolă"}
        aria-describedby="cont-eroare"
        className={input}
      />
      <Remember on={tine} onChange={setTine} />
      <p id="cont-eroare" role="alert" className="min-h-5 text-center text-sm text-[#FF9C8F]">
        {msg}
      </p>
      {nou && <Acord />}
      <button type="submit" disabled={busy} className="flex min-h-12 items-center justify-center gap-2 rounded-3xl bg-[#C6FF4A] text-base font-semibold text-[#0E0E0D] disabled:opacity-60">
        {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#0E0E0D]/30 border-t-[#0E0E0D]" />}
        {busy ? "O secundă…" : nou ? "Fă contul" : "Intră"}
      </button>
    </form>
  );
}

const APPLE = "M16.37 1.43c0 1.14-.49 2.27-1.18 3.08-.74.9-1.99 1.57-2.99 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.57-2.27 1.21-2.98.8-.94 2.14-1.64 3.25-1.68.03.13.05.28.05.43zm4.56 15.71c-.03.07-.46 1.58-1.52 3.12-.94 1.34-1.94 2.71-3.43 2.71-1.52 0-1.9-.88-3.63-.88-1.7 0-2.3.91-3.67.91-1.38 0-2.33-1.26-3.43-2.8-1.29-1.82-2.32-4.63-2.32-7.28 0-4.28 2.8-6.55 5.55-6.55 1.45 0 2.68.95 3.6.95.87 0 2.22-1.01 3.9-1.01.61 0 2.89.06 4.37 2.19-.13.09-2.38 1.37-2.38 4.19 0 3.26 2.85 4.42 2.96 4.45z";

/**
 * Intrarea dintr-o apăsare, cu Apple și/sau Google.
 * Pe telefon (aplicația): pagina lor se deschide în browser; aplicația întreabă din 2 în 2 secunde dacă s-a terminat.
 */
function IntrareRapida({ error, google, apple }: { error: string | null; google: boolean; apple: boolean }) {
  const [astept, setAstept] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!astept) return;
    const n = sessionStorage.getItem("fulger-intra-app");
    if (!n) return;
    let stop = false;
    const verifica = async () => {
      const r = await fetch(`/api/auth/google/asteapta?n=${n}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (!stop && r?.gata) {
        stop = true;
        sessionStorage.removeItem("fulger-intra-app");
        location.replace(r.next);
      }
    };
    const t = setInterval(verifica, 2000);
    const vis = () => document.visibilityState === "visible" && void verifica();
    document.addEventListener("visibilitychange", vis);
    const gata = setTimeout(() => {
      setAstept(false);
      setMsg("A durat prea mult. Mai încearcă.");
    }, 15 * 60_000);
    return () => {
      stop = true;
      clearInterval(t);
      clearTimeout(gata);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [astept]);

  async function porneste(e: React.MouseEvent, cu: "google" | "apple") {
    const inApp = /FulgerApp\//.test(navigator.userAgent);
    if (!inApp) return; // în browser: linkul normal
    e.preventDefault();
    const n = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "").slice(0, 40);
    sessionStorage.setItem("fulger-intra-app", n);
    const r = await fetch(`/api/auth/${cu}?app=${n}&json=1`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (!r?.url) return setMsg(cu === "apple" ? "Intrarea cu Apple nu e pornită încă." : "Intrarea cu Google nu e pornită încă.");
    setMsg(null);
    setAstept(true);
    location.href = r.url; // adresă Google/Apple: aplicația o deschide în browserul telefonului
  }

  const err = msg ?? error;
  return (
    <div className="flex w-full flex-col gap-3">
      {err && (
        <p role="alert" className="text-center text-sm text-[#FF9C8F]">
          {err}
        </p>
      )}
      {apple && (
        <a
          href="/api/auth/apple"
          onClick={(e) => porneste(e, "apple")}
          style={{ animationDelay: "60ms" }}
          className="fg-in flex min-h-14 items-center justify-center gap-2.5 rounded-3xl bg-white text-[17px] font-semibold text-black transition-transform active:scale-[.97]"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="-mt-0.5">
            <path d={APPLE} />
          </svg>
          Continuă cu Apple
        </a>
      )}
      {google && (
      <a
        href="/api/auth/google"
        onClick={(e) => porneste(e, "google")}
        style={{ animationDelay: apple ? "140ms" : "60ms" }}
        className={`fg-in flex min-h-14 items-center justify-center gap-3 rounded-3xl text-[17px] font-semibold transition-transform active:scale-[.97] ${apple ? "border border-[#3A3A37] text-[#F4F4F1]" : "bg-white text-[#1F1F1F]"}`}
      >
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continuă cu Google
      </a>
      )}
      {astept && <p className="fg-in text-center text-[14px] leading-snug text-[#A3A39C]">Alege contul în browser, apoi întoarce-te aici. Intri singur.</p>}
      {apple && <p className="text-center text-[12.5px] leading-snug text-[#77776F]">Cu Apple poți ascunde emailul tău real.</p>}
      <Acord />
    </div>
  );
}

/** La ce se angajează omul când își face contul (și de fiecare dată când intră). */
function Acord() {
  return (
    <p className="text-center text-[12.5px] leading-snug text-[#8A8A83]">
      Continuând, ești de acord cu{" "}
      <a href="/termeni" className="underline underline-offset-2 hover:text-[#C6FF4A]">Termenii</a> și{" "}
      <a href="/confidentialitate" className="underline underline-offset-2 hover:text-[#C6FF4A]">Confidențialitatea</a>.
      {" "}
      <span>Abonamentul îl oprești oricând; luna deja plătită nu se rambursează, în afară de cazurile prevăzute de lege.</span>
    </p>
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
        className={input}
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
