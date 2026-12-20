"use client";

import { useState } from "react";
import { CONV_IDS, nrConv, type ConvId } from "@/lib/conversatii";

type Fel = "chat" | "text" | "simplu";
const SIMPLU = "Test din admin: așa arată când te sun eu.";

/** În admin: îți trimite un apel de probă, ca să vezi cum sună Fulger: din conversație, cu textul tău sau unul simplu. */
export function TestApel() {
  const [fel, setFel] = useState<Fel>("chat");
  const [conv, setConv] = useState<ConvId>("main");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [motiv, setMotiv] = useState("");

  async function suna(intarziere: number) {
    setBusy(true);
    setMsg(fel === "chat" ? "Fulger citește conversația și hotărăște ce să-ți zică…" : "");
    setMotiv("");
    try {
      const r = await fetch("/api/fulger/apel/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ intarziere, fel, text, conv }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Nu a mers.");
      setMotiv(d.motiv || "");
      setMsg(intarziere ? "Te sună peste un minut. Închide aplicația sau blochează telefonul." : "Gata, a plecat apelul. Ar trebui să apară acum.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setBusy(false);
    }
  }

  const pill = (on: boolean) =>
    `min-h-10 rounded-full border px-3.5 text-[13px] font-medium ${on ? "border-[#F4F4F1] bg-[#F4F4F1] text-[#0E0E0D]" : "border-[#2A2A28] text-[#CFCFC8]"}`;
  const ecran = fel === "text" && text.trim() ? text.trim() : SIMPLU;

  return (
    <section className="mt-6 rounded-[22px] border border-[#2A2A28] bg-[#161615] p-4">
      <p className="font-semibold">Testează apelul</p>
      <p className="mt-1 text-[13px] text-[#A3A39C]">Te sună Fulger pe contul tău, oricât e ceasul. Nu se socotește la „o dată pe zi”.</p>

      <p className="mt-3 text-[12px] font-semibold tracking-wide text-[#8C8C85] uppercase">Despre ce te sună</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button onClick={() => setFel("chat")} aria-pressed={fel === "chat"} className={pill(fel === "chat")}>Din conversație</button>
        <button onClick={() => setFel("text")} aria-pressed={fel === "text"} className={pill(fel === "text")}>Scriu eu</button>
        <button onClick={() => setFel("simplu")} aria-pressed={fel === "simplu"} className={pill(fel === "simplu")}>Test simplu</button>
      </div>
      {fel === "chat" && (
        <>
          <p className="mt-2 text-[13px] leading-snug text-[#A3A39C]">Ca un apel Chogni adevărat: recitește conversația și te sună cu ce ar vrea să-ți spună.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {CONV_IDS.map((c) => (
              <button key={c} onClick={() => setConv(c)} aria-pressed={conv === c} className={pill(conv === c)}>
                Conversația {nrConv(c)}
              </button>
            ))}
          </div>
        </>
      )}
      {fel === "text" && (
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 160))}
          placeholder="Ex: Mi-a venit o idee pentru sâmbătă. Ai un minut?"
          className="mt-2 min-h-11 w-full rounded-2xl border border-[#2A2A28] bg-[#171716] px-3.5 text-[15px] placeholder:text-[#8A8A83] focus:border-[#C6FF4A] focus:outline-none"
        />
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => suna(0)} className="min-h-11 rounded-full bg-[#C6FF4A] px-4 text-[14px] font-semibold text-[#0E0E0D] disabled:opacity-50">
          Sună-mă acum
        </button>
        <button disabled={busy} onClick={() => suna(60)} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold hover:border-[#C6FF4A] disabled:opacity-50">
          Peste un minut
        </button>
        {fel !== "chat" && (
          <button
            onClick={() => location.assign(`/chat?apel=${encodeURIComponent(ecran)}&conv=main&at=${Date.now()}`)}
            className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-[14px] font-semibold hover:border-[#C6FF4A]"
          >
            Doar ecranul
          </button>
        )}
      </div>
      {motiv && (
        <p className="mt-2.5 text-[13px] leading-snug text-[#CFCFC8]">
          Pe ecran scrie: <span className="text-[#F4F4F1]">„{motiv}”</span>
        </p>
      )}
      {msg && <p className="mt-2.5 rounded-xl border border-[#C6FF4A]/35 bg-[#C6FF4A]/7 px-3 py-2 text-[13px] text-[#DFFFA0]">{msg}</p>}
    </section>
  );
}
