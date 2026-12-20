"use client";

// Cardul cu SMS-ul scris de Fulger: „Trimite SMS” deschide aplicația de mesaje a telefonului
// cu mesajul gata scris (pleacă de pe numărul omului), „Copiază” îl pune în clipboard.

import { useState } from "react";
import { limbaCookie } from "@/app/(telefon)/fulger/limba";
import { legaturaSms } from "@/lib/sms";

const RO = { catre: "SMS către", sms: "SMS", scrie: "Scriu mesajul…", trimite: "Trimite SMS", copiaza: "Copiază", copiat: "Copiat" };
const EN = { catre: "Text to", sms: "Text message", scrie: "Writing the message…", trimite: "Send text", copiaza: "Copy", copiat: "Copied" };

export function CardSms({ catre, numar, text, gata }: { catre: string; numar: string; text: string; gata: boolean }) {
  const t = limbaCookie() === "en" ? EN : RO;
  const [copiat, setCopiat] = useState(false);
  async function copiaza() {
    try {
      await navigator.clipboard.writeText(text);
      setCopiat(true);
      setTimeout(() => setCopiat(false), 1600);
    } catch {}
  }
  return (
    <div className="fg-sms my-2 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
      <div className="flex items-center gap-2.5 border-b border-white/[0.07] px-3.5 py-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--fg-acc)_16%,transparent)] text-[var(--fg-acc)]">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z" />
          </svg>
        </span>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[14px] font-semibold">{catre ? `${t.catre} ${catre}` : t.sms}</div>
          {numar && <div className="truncate text-[12.5px] text-[#8A8A83]">{numar}</div>}
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words px-3.5 py-3 text-[15px] leading-[1.45]">{text || (gata ? "" : t.scrie)}</p>
      {gata && text && (
        <div className="flex gap-2 px-3.5 pb-3.5">
          <a
            href={legaturaSms(numar, text)}
            className="flex-1 rounded-full bg-[var(--fg-acc)] px-4 py-2.5 text-center text-[14.5px] font-semibold text-[#0E0E0D] transition active:scale-[0.97]"
          >
            {t.trimite}
          </a>
          <button type="button" onClick={copiaza} className="rounded-full border border-white/15 px-4 py-2.5 text-[14.5px] font-medium transition active:scale-[0.97]">
            {copiat ? t.copiat : t.copiaza}
          </button>
        </div>
      )}
    </div>
  );
}
