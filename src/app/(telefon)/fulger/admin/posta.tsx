"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Fila „Mail” din admin: citești și răspunzi de pe adresele fulger.app (contact@, info@, admin@, news@, noreply@).

type Adresa = "contact" | "info" | "admin" | "news" | "noreply";
type Cutie = { adresa: Adresa; email: string; pornita: boolean; necitite: number | null; eroare?: string };
type Mail = { adresa: Adresa; uid: number; de: string; nume: string; subiect: string; data: number; citit: boolean; fragment: string };
type MailIntreg = Mail & { catre: string; cc: string; text: string; messageId: string; references: string; atasamente: { nume: string; marime: number }[] };

const ENV: Record<Adresa, string> = { contact: "MAIL_PASS_CONTACT", info: "MAIL_PASS_INFO", admin: "MAIL_PASS_ADMIN", news: "MAIL_PASS_NEWS", noreply: "SMTP_PASS" };
const TZ = "Europe/Bucharest";
const cand = (ms: number) => {
  if (!ms) return "";
  const d = new Date(ms);
  const azi = new Date().toLocaleDateString("sv-SE", { timeZone: TZ }) === d.toLocaleDateString("sv-SE", { timeZone: TZ });
  return azi ? d.toLocaleTimeString("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" });
};
const kb = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const card = "rounded-[18px] border border-[#222220] bg-[#141413]";
const inp = "w-full rounded-xl border border-[#2A2A28] bg-[#0E0E0D] px-3.5 py-2.5 text-[15px] text-[#F4F4F1] outline-none placeholder:text-[#6E6E68] focus:border-[#C6FF4A]/60";

async function cere<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(45_000), ...init }).catch((e: Error) => {
    throw new Error(e?.name === "TimeoutError" ? "Serverul de mail nu răspunde. Mai încearcă o dată." : "Nu s-a putut încărca.");
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.error || "Serverul n-a răspuns cum trebuie. Mai încearcă o dată.");
  return d as T;
}

export function Posta() {
  const root = useRef<HTMLDivElement>(null);
  const [vazut, setVazut] = useState(false);
  const [cutii, setCutii] = useState<Cutie[] | null>(null);
  const [ales, setAles] = useState<Adresa | "toate">("toate");
  const [mailuri, setMailuri] = useState<Mail[] | null>(null);
  const [eroare, setEroare] = useState("");
  const [deschis, setDeschis] = useState<MailIntreg | null>(null);
  const [scrie, setScrie] = useState<null | { de: Adresa; catre: string; subiect: string; text: string; inReplyTo?: string; references?: string }>(null);
  const [lucrez, setLucrez] = useState(false);
  const [nota, setNota] = useState("");

  // Se încarcă doar când deschizi fila (fiecare cutie înseamnă o intrare pe serverul de mail).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setVazut(true));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const incarca = useCallback(async (a: Adresa | "toate") => {
    setEroare("");
    setMailuri(null);
    try {
      const [c, l] = await Promise.all([cere<{ cutii: Cutie[] }>("/api/fulger/posta"), cere<{ mailuri: Mail[] }>(`/api/fulger/posta?a=${a}`)]);
      setCutii(c.cutii);
      setMailuri(l.mailuri);
    } catch (e) {
      setEroare((e as Error).message);
      setMailuri([]);
    }
  }, []);

  useEffect(() => {
    if (vazut) void incarca(ales);
  }, [vazut, ales, incarca]);

  const pornite = (cutii ?? []).filter((c) => c.pornita && !c.eroare);
  const deschide = async (m: Mail) => {
    setNota("");
    setLucrez(true);
    try {
      const d = await cere<{ mail: MailIntreg }>(`/api/fulger/posta?a=${m.adresa}&uid=${m.uid}`);
      setDeschis(d.mail);
      setScrie(null);
      setMailuri((l) => l?.map((x) => (x.adresa === m.adresa && x.uid === m.uid ? { ...x, citit: true } : x)) ?? l);
      setCutii((c) => c?.map((x) => (x.adresa === m.adresa && !m.citit && x.necitite ? { ...x, necitite: x.necitite - 1 } : x)) ?? c);
    } catch (e) {
      setNota((e as Error).message);
    }
    setLucrez(false);
  };

  const raspunde = (m: MailIntreg) =>
    setScrie({
      de: pornite.some((c) => c.adresa === m.adresa) ? m.adresa : (pornite[0]?.adresa ?? m.adresa),
      catre: m.de,
      subiect: /^re:/i.test(m.subiect) ? m.subiect : `Re: ${m.subiect}`,
      text: `\n\n\nPe ${new Date(m.data).toLocaleString("ro-RO", { timeZone: TZ })}, ${m.nume || m.de} a scris:\n${m.text
        .split("\n")
        .slice(0, 60)
        .map((r) => `> ${r}`)
        .join("\n")}`,
      inReplyTo: m.messageId,
      references: m.references,
    });

  const trimite = async () => {
    if (!scrie) return;
    setLucrez(true);
    setNota("");
    try {
      await cere("/api/fulger/posta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(scrie) });
      setNota(`Trimis de pe ${scrie.de}@fulger.app către ${scrie.catre}.`);
      setScrie(null);
    } catch (e) {
      setNota((e as Error).message);
    }
    setLucrez(false);
  };

  const tagAdresa = (a: Adresa) => (
    <span className="shrink-0 rounded-full border border-[#2A2A28] px-2 py-0.5 text-[11px] font-medium text-[#A3A39C]">{a}@</span>
  );

  const Formular = () =>
    scrie && (
      <div className={`${card} mt-3 p-4`}>
        <p className="font-semibold">{scrie.inReplyTo ? "Răspuns" : "Mail nou"}</p>
        <label className="mt-3 block text-[12.5px] text-[#A3A39C]">De pe</label>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(cutii ?? []).map((c) => (
            <button
              key={c.adresa}
              disabled={!c.pornita || !!c.eroare}
              onClick={() => setScrie({ ...scrie, de: c.adresa })}
              className={`min-h-9 rounded-full px-3 text-[13px] font-medium disabled:opacity-35 ${scrie.de === c.adresa ? "bg-[#C6FF4A] text-[#0E0E0D]" : "border border-[#2A2A28] text-[#CFCFC8]"}`}
            >
              {c.adresa}@
            </button>
          ))}
        </div>
        <label className="mt-3 block text-[12.5px] text-[#A3A39C]">Către</label>
        <input className={`${inp} mt-1`} value={scrie.catre} onChange={(e) => setScrie({ ...scrie, catre: e.target.value })} placeholder="nume@exemplu.ro" inputMode="email" />
        <label className="mt-3 block text-[12.5px] text-[#A3A39C]">Subiect</label>
        <input className={`${inp} mt-1`} value={scrie.subiect} onChange={(e) => setScrie({ ...scrie, subiect: e.target.value })} />
        <textarea
          className={`${inp} mt-3 min-h-[180px] resize-y leading-relaxed`}
          value={scrie.text}
          onChange={(e) => setScrie({ ...scrie, text: e.target.value })}
          placeholder="Scrie mailul…"
          autoFocus
          onFocus={(e) => scrie.inReplyTo && e.currentTarget.setSelectionRange(0, 0)}
        />
        <div className="mt-3 flex gap-2">
          <button onClick={() => void trimite()} disabled={lucrez || !scrie.catre.trim() || !scrie.text.trim()} className="min-h-11 flex-1 rounded-full bg-[#C6FF4A] font-semibold text-[#0E0E0D] disabled:opacity-40">
            {lucrez ? "Trimit…" : `Trimite de pe ${scrie.de}@`}
          </button>
          <button onClick={() => setScrie(null)} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[#CFCFC8]">
            Renunță
          </button>
        </div>
      </div>
    );

  return (
    <div ref={root}>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1">
          {[{ adresa: "toate" as const, necitite: (cutii ?? []).reduce((s, c) => s + (c.necitite ?? 0), 0), pornita: true }, ...(cutii ?? [])].map((c) => (
            <button
              key={c.adresa}
              onClick={() => {
                setAles(c.adresa);
                setDeschis(null);
              }}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold ${ales === c.adresa ? "bg-[#C6FF4A] text-[#0E0E0D]" : "border border-[#2A2A28] text-[#CFCFC8]"} ${c.pornita ? "" : "opacity-45"}`}
            >
              {c.adresa === "toate" ? "Toate" : `${c.adresa}@`}
              {!!c.necitite && <span className={`rounded-full px-1.5 text-[11.5px] tabular-nums ${ales === c.adresa ? "bg-[#0E0E0D] text-[#C6FF4A]" : "bg-[#C6FF4A] text-[#0E0E0D]"}`}>{c.necitite}</span>}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            setDeschis(null);
            setNota("");
            setScrie({ de: ales !== "toate" && pornite.some((c) => c.adresa === ales) ? ales : (pornite.find((c) => c.adresa === "contact")?.adresa ?? pornite[0]?.adresa ?? "contact"), catre: "", subiect: "", text: "" });
          }}
          disabled={!pornite.length}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#C6FF4A] px-4 text-[13.5px] font-semibold text-[#0E0E0D] disabled:opacity-40"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          Scrie
        </button>
      </div>

      {cutii && cutii.some((c) => !c.pornita || c.eroare) && (
        <div className={`${card} mt-3 p-4`}>
          <p className="font-semibold">Adrese care nu merg încă</p>
          <p className="mt-1 text-[13.5px] text-[#A3A39C]">Pune parola fiecărei adrese în Vercel (Settings, Environment Variables), apoi refă deploy-ul.</p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            {cutii
              .filter((c) => !c.pornita || c.eroare)
              .map((c) => (
                <div key={c.adresa} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px]">
                  <span className="font-medium">{c.email}</span>
                  <span className="text-[#8A8A83]">·</span>
                  {c.pornita ? <span className="text-[#FFB547]">{c.eroare}</span> : <code className="rounded bg-[#1C1C1B] px-1.5 py-0.5 text-[12.5px] text-[#C6FF4A]">{ENV[c.adresa]}</code>}
                </div>
              ))}
          </div>
        </div>
      )}

      {nota && <p className="mt-3 rounded-xl bg-[#171A12] px-3.5 py-2.5 text-[14px] text-[#E6F7C8]">{nota}</p>}
      {Formular()}

      {deschis ? (
        <div className={`${card} mt-3 p-4`}>
          <button onClick={() => setDeschis(null)} className="-ml-1 inline-flex min-h-9 items-center gap-1 text-[13.5px] text-[#A3A39C]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
            Înapoi
          </button>
          <div className="mt-1 flex items-start gap-2">
            <h3 className="flex-1 text-[19px] leading-snug font-semibold">{deschis.subiect}</h3>
            {tagAdresa(deschis.adresa)}
          </div>
          <p className="mt-2 text-[13.5px] text-[#CFCFC8]">
            <b>{deschis.nume || deschis.de}</b> <span className="text-[#8A8A83]">&lt;{deschis.de}&gt;</span>
          </p>
          <p className="text-[12.5px] text-[#8A8A83]">
            către {deschis.catre}
            {deschis.cc ? ` · cc ${deschis.cc}` : ""} · {new Date(deschis.data).toLocaleString("ro-RO", { timeZone: TZ })}
          </p>
          <div className="mt-3 max-h-[55vh] overflow-y-auto border-t border-[#222220] pt-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{deschis.text || "(mail fără text)"}</div>
          {deschis.atasamente.length > 0 && (
            <p className="mt-3 text-[12.5px] text-[#8A8A83]">Atașate: {deschis.atasamente.map((a) => `${a.nume} (${kb(a.marime)})`).join(", ")}</p>
          )}
          {!scrie && (
            <button onClick={() => raspunde(deschis)} disabled={!pornite.length} className="mt-4 min-h-11 w-full rounded-full bg-[#C6FF4A] font-semibold text-[#0E0E0D] disabled:opacity-40">
              Răspunde
            </button>
          )}
        </div>
      ) : (
        <div className={`${card} mt-3 overflow-hidden`}>
          {eroare && <p className="p-4 text-[14px] text-[#FF9C8F]">{eroare}</p>}
          {!mailuri && <p className="p-4 text-[14px] text-[#A3A39C]">{vazut ? "Se încarcă mailurile…" : ""}</p>}
          {mailuri && !mailuri.length && !eroare && (
            <p className="p-4 text-[14px] text-[#A3A39C]">{pornite.length ? "Niciun mail aici." : "Nicio adresă nu are încă parola pusă în Vercel."}</p>
          )}
          {mailuri?.map((m) => (
            <button key={`${m.adresa}-${m.uid}`} onClick={() => void deschide(m)} disabled={lucrez} className="flex w-full gap-3 border-[#222220] px-4 py-3 text-left hover:bg-white/[.03] [&+&]:border-t">
              <span className={`mt-2 size-2 shrink-0 rounded-full ${m.citit ? "bg-transparent" : "bg-[#C6FF4A]"}`} aria-label={m.citit ? undefined : "necitit"} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className={`min-w-0 flex-1 truncate text-[14.5px] ${m.citit ? "text-[#CFCFC8]" : "font-semibold"}`}>{m.nume || m.de}</span>
                  {ales === "toate" && tagAdresa(m.adresa)}
                  <span className="shrink-0 text-[12px] text-[#8A8A83] tabular-nums">{cand(m.data)}</span>
                </span>
                <span className={`block truncate text-[14px] ${m.citit ? "text-[#A3A39C]" : "text-[#F4F4F1]"}`}>{m.subiect}</span>
                {m.fragment && <span className="block truncate text-[12.5px] text-[#6E6E68]">{m.fragment}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      <button onClick={() => void incarca(ales)} className="mt-2 min-h-9 px-1 text-[13px] text-[#8A8A83]">
        Reîmprospătează
      </button>
    </div>
  );
}
