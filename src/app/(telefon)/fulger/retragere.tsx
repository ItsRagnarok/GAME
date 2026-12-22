"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { baniText, dataText, numeAbonament, oraText, zileText, type Abonament } from "@/lib/retragere-text";

// Setări › „Retrageți-vă din contract aici”: retragerea în primele 14 zile de la prima plată (abonamentele de pe site).
// Cuvintele de pe rând și de pe butonul de confirmare sunt cele din lege (OUG 34/2014, articolul 11^1): nu se schimbă.

type Bani = { abonament: Abonament; pornit: number; moneda: string; platit: number; folosit: number; inapoi: number; zile: number; din: number; email: string };
type Facut = { email: string; abonament: Abonament; cand: number; oprit: boolean; trimis: boolean; inapoi: number; moneda: string; termen: number };
type Nu = { motiv: "fara" | "apple" | "oprit" | "trecut"; pana: number };

/** Text cu date sau sume: româna pe ecran, engleza pentru conturile în engleză (vezi traducere.tsx). */
const T = ({ ro, en }: { ro: string; en: string }) => <span data-en={en}>{ro}</span>;
const Zi = ({ ms, an = true }: { ms: number; an?: boolean }) => <T ro={dataText(ms, false, an)} en={dataText(ms, true, an)} />;
const Suma = ({ bani, moneda, minus }: { bani: number; moneda: string; minus?: boolean }) => <T ro={`${minus ? "− " : ""}${baniText(bani, moneda)}`} en={`${minus ? "− " : ""}${baniText(bani, moneda, true)}`} />;

const CARD = "flex flex-col gap-3.5 rounded-[20px] border border-[#1F1F1E] bg-[#141413] p-4";
const INPUT = "min-h-12 w-full rounded-[14px] border bg-[#0E0E0D] px-3.5 text-base text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[color:var(--fg-acc)] focus:outline-none";
const BTN = "grid min-h-[54px] w-full place-items-center rounded-full px-5 text-[16.5px] font-semibold disabled:opacity-60";
const LINIE = <div className="h-px bg-[#262624]" />;

const Rand = ({ k, children }: { k: ReactNode; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4">
    <span className="text-[14px] text-[#A3A39C]">{k}</span>
    <span className="text-right text-[14.5px] font-medium tabular-nums">{children}</span>
  </div>
);
const Inapoi = ({ bani, moneda }: { bani: number; moneda: string }) => (
  <div className="flex items-baseline justify-between gap-4">
    <span className="text-[15px] font-semibold">Primești înapoi</span>
    <span className="text-right text-[24px] font-bold tracking-tight text-[color:var(--fg-acc)] tabular-nums">
      <Suma bani={bani} moneda={moneda} />
    </span>
  </div>
);

/** Unde a ajuns retragerea, pentru butonul Înapoi al telefonului: cât se trimite nu pleacă de aici, iar după aceea reîncarcă aplicația. */
export type PasRetragere = "" | "trimite" | "gata";

/** `onBack` duce înapoi în Setări. După retragere, „Gata” reîncarcă aplicația: accesul s-a schimbat. */
export function Retragere({ onBack, pas }: { onBack: () => void; pas: RefObject<PasRetragere> }) {
  const [bani, setBani] = useState<Bani | null>(null);
  const [nu, setNu] = useState<Nu | null>(null);
  const [facut, setFacut] = useState<Facut | null>(null);
  const [nume, setNume] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<{ text: string; camp?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const cutie = useRef<HTMLElement>(null);

  const ia = useCallback(async () => {
    setErr(null);
    const r = await fetch("/api/plata/retragere", { cache: "no-store" }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (r?.ok && d) {
      setBani(d);
      setEmail((e) => e || d.email);
    } else if (d?.motiv) setNu(d);
    else setErr({ text: d?.error ?? "Nu m-am putut conecta. Mai încearcă." });
  }, []);
  useEffect(() => void ia(), [ia]);

  const inchide = useCallback(() => (facut ? location.assign("/chat") : busy ? undefined : onBack()), [facut, busy, onBack]);
  useEffect(() => cutie.current?.focus(), [facut]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && inchide();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inchide]);

  async function confirma() {
    if (busy) return;
    if (nume.trim().length < 2) return setErr({ text: "Scrie-ți numele, doar cu litere.", camp: "nume" });
    setBusy(true);
    setErr(null);
    pas.current = "trimite";
    const r = await fetch("/api/plata/retragere", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nume, email }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    pas.current = r?.ok && d?.ok ? "gata" : "";
    if (r?.ok && d?.ok) setFacut(d);
    else if (d?.motiv) setNu(d);
    // fără răspuns nu știm dacă a ajuns: a doua apăsare nu face nimic de două ori
    else setErr({ text: d?.error ?? "Nu m-am putut conecta. Mai încearcă.", camp: d?.camp });
    setBusy(false);
  }

  const shell = (inner: ReactNode, titlu: string) => (
    <section ref={cutie} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titlu} className="fg-page absolute inset-0 z-30 flex flex-col overflow-y-auto overscroll-contain bg-[#0E0E0D] outline-none">
      {inner}
    </section>
  );

  if (facut) {
    const plan = numeAbonament(facut.abonament);
    return shell(
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-6 px-4 pt-[max(88px,calc(env(safe-area-inset-top)+56px))] pb-[max(28px,env(safe-area-inset-bottom))]">
        <div className="flex flex-col items-center gap-[18px] px-3 text-center" role="status">
          <span className="grid size-[72px] place-items-center rounded-full bg-[color:color-mix(in_srgb,var(--fg-acc)_17%,#0E0E0D)] text-[color:var(--fg-acc)]">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <h2 className="text-[27px] leading-[1.12] font-bold tracking-tight">Te-ai retras din contract</h2>
          <p className="w-full text-[15.5px] leading-[1.45] break-words text-[#CFCFC8]">
            {facut.trimis ? (
              <T ro={`Ți-am trimis confirmarea pe ${facut.email}. Păstreaz-o.`} en={`We've sent the confirmation to ${facut.email}. Keep it.`} />
            ) : (
              <T ro={`Am primit retragerea. Confirmarea ajunge puțin mai târziu pe ${facut.email}.`} en={`We've got your withdrawal. The confirmation will reach ${facut.email} a little later.`} />
            )}
          </p>
        </div>
        <div className={CARD}>
          <Rand k="Trimisă pe">
            <T ro={`${dataText(facut.cand)}, ${oraText(facut.cand)}`} en={`${dataText(facut.cand, true)}, ${oraText(facut.cand, true)}`} />
          </Rand>
          <Rand k="Abonament">{facut.oprit ? <T ro={`${plan}, oprit`} en={`${plan}, stopped`} /> : <T ro={`${plan}, se oprește`} en={`${plan}, stopping`} />}</Rand>
          {facut.inapoi > 0 && (
            <>
              {LINIE}
              <Inapoi bani={facut.inapoi} moneda={facut.moneda} />
              <p className="text-[13px] leading-[1.4] text-[#A3A39C]">
                <T ro={`Pe același card, cel târziu pe ${dataText(facut.termen, false, false)}.`} en={`To the same card, by ${dataText(facut.termen, true, false)} at the latest.`} />
              </p>
            </>
          )}
        </div>
        <button onClick={inchide} className={`${BTN} mt-auto bg-[color:var(--fg-acc)] text-[#0E0E0D]`}>
          Gata
        </button>
      </div>,
      "Te-ai retras din contract",
    );
  }

  const plan = bani && numeAbonament(bani.abonament);
  const camp = (nume: string) => (err?.camp === nume ? { "aria-invalid": true, "aria-describedby": "rt-err" } : {});
  const chenar = (nume: string) => (err?.camp === nume ? "border-[#FF9C8F]" : "border-[#3A3A37]");
  return shell(
    <>
      <div className="flex items-center gap-1.5 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-2">
        <button onClick={inchide} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <h2 className="text-[20px] font-semibold tracking-tight">Retragere din contract</h2>
      </div>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-[18px] px-4 pt-1 pb-[max(28px,env(safe-area-inset-bottom))]">
        {nu ? (
          <>
            <div className={CARD} role="status">
              <p className="text-[15px] leading-[1.45]">
                {nu.motiv === "apple" ? (
                  <>
                    <span>Abonamentul tău e luat din App Store. Banii înapoi îi dă Apple, la</span>{" "}
                    <a href="https://reportaproblem.apple.com" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">reportaproblem.apple.com</a>
                  </>
                ) : nu.motiv === "trecut" ? (
                  <T
                    ro={`Te puteai retrage până pe ${dataText(nu.pana)}. Poți opri abonamentul oricând din Abonament și îl ai până la sfârșitul lunii plătite.`}
                    en={`You could withdraw until ${dataText(nu.pana, true)}. You can cancel anytime from Subscription and keep it until the end of the paid month.`}
                  />
                ) : nu.motiv === "oprit" ? (
                  "Abonamentul tău e deja oprit."
                ) : (
                  "Nu ai un abonament luat de pe site."
                )}
              </p>
            </div>
            <button onClick={inchide} className={`${BTN} mt-auto border border-[#3A3A37]`}>
              Înapoi la Setări
            </button>
          </>
        ) : !bani ? (
          <div className="grid flex-1 place-items-center pb-24 text-center">
            {err ? (
              <div className="flex flex-col items-center gap-4">
                <p role="alert" className="text-[15px] text-[#CFCFC8]">{err.text}</p>
                <button onClick={() => void ia()} className="min-h-11 rounded-full border border-[#3A3A37] px-5 text-[15px] font-semibold">
                  Mai încearcă
                </button>
              </div>
            ) : (
              <span role="status" aria-label="Se încarcă" className="size-6 animate-spin rounded-full border-2 border-[#2A2A28] border-t-[color:var(--fg-acc)]" />
            )}
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void confirma();
            }}
            className="flex flex-1 flex-col gap-[18px]"
          >
            <p className="mx-1.5 text-[15px] leading-[1.45] text-[#CFCFC8]">Ai 14 zile de la prima plată să te retragi. Nu trebuie să spui de ce.</p>
            <div className={CARD}>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] text-[#A3A39C]">Numele tău</span>
                <input value={nume} onChange={(e) => setNume(e.target.value)} autoComplete="name" maxLength={80} placeholder="Prenume și nume" {...camp("nume")} className={`${INPUT} ${chenar("nume")}`} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] text-[#A3A39C]">Emailul pe care primești confirmarea</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={200} {...camp("email")} className={`${INPUT} ${chenar("email")}`} />
              </label>
              {LINIE}
              <Rand k="Abonament">{plan}</Rand>
              <Rand k="Pornit pe">
                <Zi ms={bani.pornit} />
              </Rand>
            </div>
            <div className={CARD}>
              <Rand k="Ai plătit">
                <Suma bani={bani.platit} moneda={bani.moneda} />
              </Rand>
              <Rand k={<T ro={zileText(bani.zile, bani.din)} en={zileText(bani.zile, bani.din, true)} />}>
                <Suma bani={bani.folosit} moneda={bani.moneda} minus />
              </Rand>
              {LINIE}
              <Inapoi bani={bani.inapoi} moneda={bani.moneda} />
              <p className="text-[13px] leading-[1.4] text-[#A3A39C]">Pe același card, în cel mult 14 zile.</p>
            </div>
            <p className="mx-1.5 text-[14px] leading-[1.45] text-[#CFCFC8]">
              <T ro={`${plan} se oprește imediat. Contul și conversațiile tale rămân.`} en={`${plan} stops right away. Your account and conversations stay.`} />
            </p>
            <div className="mt-auto flex flex-col gap-2.5">
              {err && (
                <p id="rt-err" role="alert" className="px-1.5 text-center text-[14px] leading-snug text-[#FF9C8F]">
                  {err.text}
                </p>
              )}
              <button type="submit" disabled={busy} className={`${BTN} bg-[#F4F4F1] text-[#0E0E0D]`}>
                <span className="flex items-center gap-2.5">
                  {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#0E0E0D]/30 border-t-[#0E0E0D]" />}
                  <span>{busy ? "Se trimite…" : "Confirmați retragerea"}</span>
                </span>
              </button>
              <button type="button" onClick={inchide} disabled={busy} className={`${BTN} border border-[#3A3A37]`}>
                <T ro={`Rămân cu ${plan}`} en={`I'm staying with ${plan}`} />
              </button>
            </div>
          </form>
        )}
      </div>
    </>,
    "Retragere din contract",
  );
}
