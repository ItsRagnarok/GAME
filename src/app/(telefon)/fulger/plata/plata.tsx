"use client";

import { useEffect, useState } from "react";
import { Scanteie } from "./scanteie";

const CHECK = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0">
    <path d="M5 12.5 10 17 19 7" />
  </svg>
);
const PLANS = {
  fulger: { name: "Fulger", what: ["Vorbește ca tine și ține minte", "Îl suni, îți scrie primul", "Mementouri, mail și calendar", "10 minute de apel pe lună"] },
  pro: {
    name: "Fulger Pro",
    what: ["Te înțelege mai adânc, din mai puține cuvinte", "Sfaturi mai bune când contează: decizii, bani, muncă, oameni", "Se gândește înainte să răspundă, greșește mai rar", "30 de minute de apel pe lună"],
  },
} as const;
type Plan = keyof typeof PLANS;

export function Plata({ email, price, proPrice, note, ready }: { email: string | null; price: string; proPrice: string; note?: string; ready: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [plan, setPlan] = useState<Plan>("pro");
  const [dinApp, setDinApp] = useState(false);
  /** A bifat acordul (Termeni, pornire imediată, luna nu se rambursează); fără el nu deschidem plata. */
  const [acord, setAcord] = useState(false);
  const [cereAcord, setCereAcord] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setDinApp(q.has("alege"));
    // abonamentul ales pe pagina de prezentare
    const ales = localStorage.getItem("fulger-plan");
    if (ales === "fulger" || ales === "pro") setPlan(ales);
    if (q.get("anulat")) setMsg("Plata a fost anulată. Poți încerca oricând.");
    if (q.get("eroare")) setMsg("Nu am putut confirma plata. Dacă ți s-au luat banii, scrie-ne și rezolvăm.");
  }, []);

  // Dacă primește acces între timp (plată sau acces cadou din admin), intră singur în chat.
  useEffect(() => {
    if (new URLSearchParams(location.search).has("alege")) return;
    let stop = false;
    const check = () => {
      if (document.hidden) return;
      fetch("/api/plata/acces", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && !stop) location.replace("/chat");
        })
        .catch(() => {});
    };
    check();
    const t = setInterval(check, 8000);
    document.addEventListener("visibilitychange", check);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  async function pay() {
    if (!acord) {
      setCereAcord(true);
      return setMsg("Bifează acordul, apoi deschidem plata.");
    }
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(plan === "pro" ? "/api/plata/pro" : "/api/plata/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bani: Math.round(parseFloat((plan === "pro" ? proPrice : price).replace(",", ".")) * 100) }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.url) return location.assign(data.url);
      if (res.ok && data?.pro) return location.assign("/chat");
      if (res.status === 409) setTimeout(() => location.reload(), 2500);
      setMsg(data?.error ?? "Nu am putut deschide plata. Mai încearcă.");
    } catch {
      setMsg("Nu m-am putut conecta. Mai încearcă.");
    }
    setBusy(false);
  }

  async function demo() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/cont/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ start: true }) });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.next) return location.assign(data.next);
      setMsg(data?.error ?? "Nu am putut porni demo-ul. Mai încearcă.");
    } catch {
      setMsg("Nu m-am putut conecta. Mai încearcă.");
    }
    setBusy(false);
  }

  const card = (id: Plan) => {
    const on = plan === id;
    const pro = id === "pro";
    const el = (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => {
          setPlan(id);
          // rămâne ales și după ce citește Termenii
          try {
            localStorage.setItem("fulger-plan", id);
          } catch {}
        }}
        className={`fg-up relative w-full overflow-hidden rounded-[28px] p-5 text-left transition-[border-color,background-color] ${
          pro
            ? on
              ? "border-2 border-[#C6FF4A] bg-[#1A2208]"
              : "border-2 border-[#C6FF4A]/40 bg-[#151A0A]"
            : on
              ? "border-2 border-[#F4F4F1] bg-[#171716]"
              : "border-2 border-[#2A2A28] bg-[#141413]"
        }`}
        style={pro ? { boxShadow: on ? "0 0 48px -12px rgba(198,255,74,.55)" : undefined } : undefined}
      >
        {pro && <Scanteie on={on} />}
        <span className="relative flex items-center gap-2">
          <span aria-hidden className={`grid size-5 place-items-center rounded-full border-2 ${on ? (pro ? "border-[#C6FF4A]" : "border-[#F4F4F1]") : "border-[#4A4A46]"}`}>
            {on && <span className={`size-2.5 rounded-full ${pro ? "bg-[#C6FF4A]" : "bg-[#F4F4F1]"}`} />}
          </span>
          <span className="text-[17px] font-bold">{pro ? "Fulger" : PLANS[id].name}</span>
          {pro && <span className="rounded-md border border-[#C6FF4A] px-1.5 text-[11px] leading-[18px] font-bold tracking-wide text-[#C6FF4A]">PRO</span>}
        </span>
        {/* „249,99 lei” e lung: pe telefoanele înguste se face mai mic, ca să nu ajungă sub fulger */}
        <span className={`relative mt-3 block leading-none font-bold tracking-tight whitespace-nowrap ${price.length > 6 ? "text-[clamp(27px,8.6vw,38px)]" : "text-[38px]"}`}>
          {pro ? proPrice : price}
          <span className="text-base font-semibold text-[#A3A39C]"> / lună</span>
        </span>
        {pro && <span className="relative mt-3 block text-[13px] font-semibold text-[#C6FF4A]">Tot ce are Fulger, plus:</span>}
        <span className={`relative flex flex-col gap-1.5 text-[14px] font-medium ${pro ? "mt-2 text-[#F4F4F1]" : "mt-3 text-[#CFCFC8]"}`}>
          {PLANS[id].what.map((w) => (
            <span key={w} className="flex items-start gap-2">
              <span className={pro ? "text-[#C6FF4A]" : "text-[#8C8C85]"}>{CHECK}</span>
              {w}
            </span>
          ))}
        </span>
      </button>
    );
    if (!pro) return el;
    return (
      <div className="relative mt-3">
        {el}
        <span className="fg-up pointer-events-none absolute -top-3 left-5 z-10 rounded-full bg-[#C6FF4A] px-3 py-0.5 text-[12px] font-bold text-[#0E0E0D]">Cel mai puternic</span>
      </div>
    );
  };

  return (
    <div className="fg-app fixed inset-0 overflow-y-auto bg-[#0B0B0A]">
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center gap-5 bg-[#0E0E0D] px-7 py-10 font-sans text-[#F4F4F1]">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">Alege-ți Fulgerul</h1>
          <p className="mt-1.5 text-[15px] leading-snug text-[#A3A39C]">
            Contul tău{email ? ` (${email})` : ""} se deschide imediat după plată.
          </p>
        </div>

        <div role="radiogroup" aria-label="Abonamentul" className="flex flex-col gap-3">
          {card("pro")}
          {card("fulger")}
        </div>
        {note && <p className="-mt-2 text-center text-[13px] leading-snug text-[#A3A39C]">{note}</p>}

        <p role="alert" className="min-h-5 text-center text-sm text-[#FF9C8F]">
          {ready ? msg : "Plata nu e pornită încă. Revino puțin mai târziu."}
        </p>

        <label className={`-mt-2 flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-left text-[13.5px] leading-snug text-[#CFCFC8] transition-colors ${cereAcord && !acord ? "border-[#FF9C8F]" : "border-[#2A2A28]"}`}>
          <input
            type="checkbox"
            checked={acord}
            onChange={(e) => {
              setAcord(e.target.checked);
              if (e.target.checked && cereAcord) setMsg("");
            }}
            className="peer sr-only"
          />
          <span aria-hidden className={`mt-px grid size-[22px] shrink-0 place-items-center rounded-[7px] border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#C6FF4A] ${acord ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#5E5E58] text-transparent"}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5 10 17 19 7" />
            </svg>
          </span>
          <span>
            <span>Sunt de acord cu</span>{" "}
            <a href="/termeni" target="_blank" rel="noopener" className="text-[#F4F4F1] underline underline-offset-2">Termenii</a>
            <span>. Vreau ca abonamentul să pornească imediat și știu că luna plătită nu se rambursează, în afară de cazurile prevăzute de lege.</span>
          </span>
        </label>

        <button
          onClick={pay}
          disabled={busy || !ready}
          className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#C6FF4A] text-[17px] font-bold text-[#0E0E0D] disabled:opacity-50"
        >
          {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#0E0E0D]/30 border-t-[#0E0E0D]" />}
          {busy ? "Deschid plata…" : plan === "pro" ? `Ia Fulger Pro · ${proPrice}` : `Ia Fulger · ${price}`}
        </button>
        {/* unde e butonul de retragere: legea cere să o spunem înainte de plată */}
        <p className="-mt-2 text-center text-[13px] leading-snug text-[#8A8A83]">
          <span>Te oprești oricând, din Setări, și ai acces până la sfârșitul lunii plătite. În primele 14 zile te poți retrage din contract, din Setări sau de pe</span>{" "}
          <a href="/retragere" target="_blank" rel="noopener" className="underline underline-offset-2">fulger.app/retragere</a>
          <span>, și plătești doar zilele folosite. Plata e prin Stripe; noi nu vedem cardul.</span>
        </p>

        {!dinApp && email && (
          <>
            <div className="flex items-center gap-2.5 text-xs text-[#5E5E58] before:h-px before:flex-1 before:bg-[#2A2A28] after:h-px after:flex-1 after:bg-[#2A2A28]">sau</div>
            <button
              onClick={demo}
              disabled={busy}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#3A3A37] text-[15px] font-semibold text-[#F4F4F1] disabled:opacity-50"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden>
                <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />
              </svg>
              Încearcă gratis
            </button>
            <p className="-mt-2 text-center text-[13px] text-[#8A8A83]">3 mesaje și două apeluri, fără card. Vezi tot ce face.</p>
          </>
        )}

        {dinApp ? (
          <a href="/chat" className="grid min-h-11 place-items-center text-sm text-[#8A8A83] hover:text-[#CFCFC8]">
            Înapoi la chat
          </a>
        ) : (
          <button
            onClick={async () => {
              await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
              location.replace("/");
            }}
            className="min-h-11 text-sm text-[#8A8A83] hover:text-[#CFCFC8]"
          >
            Ieși din cont
          </button>
        )}
      </main>
    </div>
  );
}
