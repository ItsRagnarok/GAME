"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "@/lib/fulger-profil";
import { aSpus, REPLICI_DEMO, TEST_APEL, TEST_CHOGNI } from "@/lib/demo-cuvinte";
import { sunet } from "./sunete";
import { vibreaza } from "@/lib/vibratii";

// Apelul vocal cu Fulger: ecranul din mockup („Apel-*”), legat la ElevenLabs.

export type CallLine = { who: "tu" | "el"; text: string };
export type CallResult = { secs: number; lines: CallLine[]; at: number };

type Phase = "prep" | "connect" | "listen" | "think" | "speak" | "nomic" | "error";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const ICON = {
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  micoff: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  cc: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10.5 10a2.2 2.2 0 1 0 0 4M17 10a2.2 2.2 0 1 0 0 4" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
};
export function CallIcon({ name, size = 24, style }: { name: keyof typeof ICON; size?: number; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={style}>
      {ICON[name]}
    </svg>
  );
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function Call(props: {
  history: { role: "user" | "assistant"; content: string }[];
  profile: Profile;
  auth?: string;
  /** Conversația din care suni (mementourile puse în apel ajung acolo). */
  conv?: string;
  /** Te-a sunat el: de ce (el începe apelul cu asta). */
  motiv?: string;
  /** Apel din demo-ul gratuit: test de auz, câteva replici, apoi se închide singur. */
  demo?: "om" | "chogni";
  /** De așteptat înainte să ceară apelul (acordul abia dat, până ajunge pe server). */
  inainte?: () => Promise<void>;
  /** Serverul a refuzat: acordul pentru date e retras. */
  onFaraAcord?: () => void;
  onEnd: (r: CallResult | null) => void;
}) {
  return (
    <ConversationProvider>
      <CallScreen {...props} />
    </ConversationProvider>
  );
}

function CallScreen({ history, profile, auth, motiv, demo, inainte, onFaraAcord, onEnd, conv: convId = "main" }: Parameters<typeof Call>[0]) {
  const [phase, setPhase] = useState<Phase>("prep");
  const [error, setError] = useState("");
  const [lines, setLines] = useState<CallLine[]>([]);
  const [secs, setSecs] = useState(0);
  const [cc, setCc] = useState(true);
  const [cut, setCut] = useState(false);
  const [shown, setShown] = useState(0); // câte cuvinte din replica lui curentă se văd
  const started = useRef<number | null>(null);
  const linesRef = useRef<CallLine[]>([]);
  const ended = useRef(false);
  const mode = useRef<"speaking" | "listening">("listening");
  // Demo: câte cuvinte de test a spus, câte replici libere a folosit, și dacă apelul s-a închis singur.
  const cuvinte = demo === "chogni" ? TEST_CHOGNI : TEST_APEL;
  const [testOk, setTestOk] = useState(0);
  // Demo: ce a auzit Fulger (apare literă cu literă) și dacă vorbești chiar acum.
  const [auzit, setAuzit] = useState({ text: "", n: 0 });
  const [vorbesti, setVorbesti] = useState(false);
  const vorbestiRef = useRef(false);
  const [libere, setLibere] = useState(0);
  const [demoGata, setDemoGata] = useState(false);
  const demoRef = useRef({ ok: 0, incercari: 0, libere: 0, inchide: false, aRaspuns: false });

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    const s = started.current ? Math.round((Date.now() - started.current) / 1000) : 0;
    onEnd(linesRef.current.length || s > 2 ? { secs: s, lines: linesRef.current, at: started.current ?? Date.now() } : null);
  }, [onEnd]);

  const push = (l: CallLine) => {
    linesRef.current = [...linesRef.current, l];
    setLines(linesRef.current);
  };

  // Uneltele din apel (memento, mailuri, calendar): vocea le cere, telefonul le trimite serverului și îi dă răspunsul.
  const unealta = (name: string) => async (input: unknown) => {
    try {
      const r = await fetch("/api/fulger/unealta", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) },
        body: JSON.stringify({ name, input, conv: convId }),
      });
      const d = await r.json().catch(() => null);
      return String(d?.text ?? "Nu a mers acum.");
    } catch {
      return "Nu a mers acum: fără conexiune.";
    }
  };
  /** Vocea nu s-a legat deloc: spunem asta, în loc de „Se conectează…” la nesfârșit. */
  const picat = useRef(false);
  const nuSeLeaga = () => {
    if (started.current || ended.current || picat.current) return;
    picat.current = true;
    if (legare.current) clearTimeout(legare.current);
    try {
      convRef.current.endSession();
    } catch {}
    // în probă, apelul care n-a pornit nu se pune la socoteală
    if (demo) void fetch("/api/cont/demo", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ apel: "inapoi" }) }).catch(() => {});
    setError("Nu pot porni apelul acum.");
    setPhase("error");
  };
  const conv = useConversation({
    clientTools: {
      aminteste: unealta("aminteste"),
      gmail_cauta: unealta("gmail_cauta"),
      gmail_citeste: unealta("gmail_citeste"),
      calendar_vezi: unealta("calendar_vezi"),
      calendar_adauga: unealta("calendar_adauga"),
    },
    onVadScore: ({ vadScore }) => {
      if (!demo) return;
      const v = vadScore > 0.6;
      if (v !== vorbestiRef.current) {
        vorbestiRef.current = v;
        setVorbesti(v);
      }
    },
    onConnect: () => {
      if (legare.current) clearTimeout(legare.current);
      if (picat.current) return;
      void vibreaza("apelDa");
      started.current = Date.now();
      setPhase("listen");
      // Minutele de apel ale lunii: apelul se închide singur când se termină.
      if (limita.current != null)
        ceas.current = setTimeout(() => {
          gataMinute.current = true;
          try {
            convRef.current.endSession();
          } catch {}
        }, limita.current * 1000);
    },
    onMessage: ({ message, role }) => {
      if (!message.trim()) return;
      if (role === "user") {
        push({ who: "tu", text: message });
        if (mode.current === "listening") setPhase("think");
        if (demo) {
          const d = demoRef.current;
          if (d.ok < cuvinte.length) {
            d.incercari++;
            setAuzit((a) => ({ text: message, n: a.n + 1 }));
            // trece mai departe și dacă n-a ieșit din a doua încercare, să nu rămână blocat
            if (aSpus(message, cuvinte[d.ok]) || d.incercari >= 2) {
              d.ok++;
              d.incercari = 0;
              const ok = d.ok;
              // lasă literele să apară întâi, apoi bifează
              setTimeout(() => {
                setTestOk(ok);
                sunet(ok >= cuvinte.length ? "gata" : "bifat");
              }, Math.min(1400, 250 + message.length * 40));
            }
          } else if (!d.inchide) {
            d.libere++;
            setLibere(d.libere);
            if (d.libere >= REPLICI_DEMO) {
              d.inchide = true;
              try {
                convRef.current.sendContextualUpdate("Aceasta a fost ultima replică liberă din demo. Răspunde-i scurt și apoi închei: fiind cont demo, apelul se oprește aici; cu abonament vorbiți cât vrea.");
              } catch {}
            }
          }
        }
      } else {
        push({ who: "el", text: message });
        setShown(0);
        if (demo && demoRef.current.inchide) demoRef.current.aRaspuns = true;
      }
    },
    onModeChange: ({ mode: m }) => {
      mode.current = m;
      // Demo: după ce și-a spus ultima replică, închidem noi apelul.
      if (demo && m === "listening" && demoRef.current.aRaspuns) setTimeout(() => inchideDemo(), 700);
      if (m === "speaking") setPhase("speak");
      else setPhase(linesRef.current.at(-1)?.who === "tu" ? "think" : "listen");
    },
    onInterruption: () => {
      setCut(true);
      setTimeout(() => setCut(false), 2200);
      const last = linesRef.current.at(-1);
      if (last?.who === "el") {
        linesRef.current = [...linesRef.current.slice(0, -1), { ...last, text: last.text + " —" }];
        setLines(linesRef.current);
      }
    },
    onDisconnect: (d) => {
      if (picat.current) return;
      if (!started.current && d.reason === "error") return nuSeLeaga();
      if (gataMinute.current) {
        setError("S-au terminat minutele de apel ale lunii. În chat vorbim în continuare.");
        setPhase("error");
        if (!ended.current) setTimeout(finish, 2600);
      } else if (d.reason === "error") {
        setError("S-a întrerupt legătura.");
        setPhase("error");
        ended.current || setTimeout(finish, 1800);
      } else if (demo && demoRef.current.inchide) setDemoGata(true);
      else finish();
    },
    onError: (message) => {
      console.error("Apel:", message);
      nuSeLeaga();
    },
  });
  const convRef = useRef(conv);
  convRef.current = conv;
  const limita = useRef<number | null>(null);
  const ceas = useRef<ReturnType<typeof setTimeout> | null>(null);
  const legare = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gataMinute = useRef(false);

  // Pornirea: întâi microfonul, apoi biletul de la server, apoi apelul.
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("fără microfon"), { name: "NotFoundError" });
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch (e) {
        if (!off) setPhase("nomic");
        console.warn("Microfon:", e);
        return;
      }
      if (off) return;
      setPhase("connect");
      try {
        await inainte?.();
        const res = await fetch("/api/fulger/apel", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) },
          body: JSON.stringify({ history: history.slice(-30), profile, motiv, ...(demo ? { demo } : {}) }),
        });
        const data = await res.json().catch(() => ({ error: res.status === 401 ? "Intră din nou în cont." : "Nu pot porni apelul acum." }));
        if (res.status === 409) onFaraAcord?.();
        if (!res.ok || !data.token) throw new Error(data.error || "Nu pot porni apelul acum.");
        if (off) return;
        limita.current = typeof data.secunde === "number" ? data.secunde : null;
        legare.current = setTimeout(nuSeLeaga, 20_000);
        convRef.current.startSession({
          conversationToken: data.token,
          connectionType: "webrtc",
          ...(typeof data.userId === "string" ? { userId: data.userId } : {}),
          overrides: {
            agent: { prompt: { prompt: data.prompt, ...(typeof data.llm === "string" ? { llm: data.llm } : {}) }, firstMessage: data.firstMessage, language: data.limba === "en" ? "en" : "ro" },
            ...(typeof data.voce === "string" ? { tts: { voiceId: data.voce } } : {}),
          },
        });
      } catch (e) {
        if (off) return;
        setError(e instanceof Error ? e.message : "Nu pot porni apelul acum.");
        setPhase("error");
      }
    })();
    return () => {
      off = true;
      if (ceas.current) clearTimeout(ceas.current);
      if (legare.current) clearTimeout(legare.current);
      try {
        convRef.current.endSession();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cronometrul apelului.
  useEffect(() => {
    if (phase === "prep" || phase === "connect" || phase === "nomic" || phase === "error") return;
    const iv = setInterval(() => started.current && setSecs(Math.round((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(iv);
  }, [phase]);

  // Ce spune el apare cuvânt cu cuvânt, cam în ritmul vorbirii.
  const cur = phase === "speak" && lines.at(-1)?.who === "el" ? lines.at(-1)! : null;
  const curWords = useMemo(() => (cur ? cur.text.split(/\s+/) : []), [cur]);
  useEffect(() => {
    if (!cur) return;
    if (shown >= curWords.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), 260);
    return () => clearTimeout(t);
  }, [cur, shown, curWords.length]);

  // Barele: ce aude microfonul, în timp real. Fulgerul pulsează după vocea lui.
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const core = useRef<HTMLButtonElement | null>(null);
  const muted = conv.isMuted;
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const c = convRef.current;
      if (phase === "listen" && !muted) {
        const f = c.getInputByteFrequencyData();
        bars.current.forEach((b, i) => {
          if (!b) return;
          const v = f.length ? f[Math.floor((i / bars.current.length) * Math.min(f.length, 64))] / 255 : 0;
          b.style.transform = `scaleY(${(0.12 + v * 0.88).toFixed(3)})`;
        });
      }
      if (phase === "speak" && core.current) {
        const v = c.getOutputVolume();
        core.current.style.transform = `scale(${(1 + Math.min(v, 1) * 0.14).toFixed(3)})`;
      } else if (core.current) core.current.style.transform = "";
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, muted]);

  // Demo: apelul se oprește singur (și după cel mult 4 minute, orice ar fi).
  function inchideDemo() {
    if (ended.current) return;
    demoRef.current.inchide = true;
    try {
      convRef.current.endSession();
    } catch {}
    setDemoGata(true);
  }
  useEffect(() => {
    if (!demo) return;
    const t = setTimeout(inchideDemo, 240_000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hangUp = () => {
    void vibreaza("apelNu");
    try {
      conv.endSession();
    } catch {}
    finish();
  };

  if (phase === "nomic") return <NoMic onBack={() => onEnd(null)} />;

  const history2 = (cur ? lines.slice(0, -1) : lines).slice(-2);
  const label =
    phase === "prep" || phase === "connect" ? "Se conectează…" : phase === "speak" ? "Vorbește" : phase === "think" ? "Stai puțin" : phase === "error" ? error : muted ? "Microfon oprit" : "Te ascult";

  return (
    <div className="fg-call fixed inset-0 z-50 flex justify-center bg-[#0E0E0D]" role="dialog" aria-label="Apel cu Fulger">
      <div className="relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-[#0E0E0D] text-[#F4F4F1]">
        <header className="relative flex items-center gap-2 px-3 pt-[max(16px,env(safe-area-inset-top))] pb-2">
          <span className="size-11 shrink-0" />
          <div className="flex-1 text-center">
            <p className="text-[17px] leading-tight font-semibold">Fulger</p>
            <p className="text-[13px] leading-snug text-[#A3A39C] tabular-nums">{started.current && phase !== "error" ? mmss(secs) : "apel vocal"}</p>
          </div>
          <button
            onClick={() => setCc(!cc)}
            aria-label="Subtitrări"
            aria-pressed={cc}
            className="grid size-11 shrink-0 place-items-center rounded-full"
            style={{ color: cc ? "var(--fg-acc)" : "#8A8A83" }}
          >
            <CallIcon name="cc" size={22} />
          </button>
        </header>

        {demo && phase !== "error" && <DemoTest cuvinte={cuvinte} ok={testOk} libere={libere} auzit={auzit} vorbesti={vorbesti} />}

        <main className={`relative flex min-h-0 flex-1 flex-col items-center ${demo ? "pt-2" : "pt-7"}`}>
          <div className={`relative shrink-0 ${demo ? "size-[200px]" : "size-[250px]"}`}>
            {(phase === "prep" || phase === "connect") &&
              [0, 0.6, 1.2].map((d) => <span key={d} aria-hidden className="fg-ring" style={{ border: "1.5px solid color-mix(in srgb,var(--fg-acc) 55%,transparent)", animation: `fg-c-ping 1.8s cubic-bezier(.2,.6,.3,1) ${d}s infinite` }} />)}
            {phase === "speak" &&
              [0, 0.45, 0.9].map((d) => <span key={d} aria-hidden className="fg-ring" style={{ background: "color-mix(in srgb,var(--fg-acc) 10%,transparent)", animation: `fg-c-wave 1.35s ease-out ${d}s infinite` }} />)}
            {phase === "listen" && !muted && (
              <>
                <span aria-hidden className="fg-ring" style={{ transform: "scale(1.32)", border: "1px solid #2A2A28" }} />
                <span aria-hidden className="fg-ring" style={{ transform: "scale(1.7)", border: "1px solid #1C1C1B" }} />
              </>
            )}
            {phase === "think" && (
              <>
                <span aria-hidden className="absolute top-1/2 left-1/2 -m-[80px] size-[156px] rounded-full border-2 border-[color:color-mix(in_srgb,var(--fg-acc)_12%,transparent)] border-t-[color:var(--fg-acc)]" style={{ animation: "fg-c-spin 1s linear infinite" }} />
                <span aria-hidden className="absolute top-1/2 left-1/2 -m-[90px] size-[176px] rounded-full border-2 border-transparent border-b-[color:color-mix(in_srgb,var(--fg-acc)_45%,transparent)]" style={{ animation: "fg-c-spin 1.7s linear infinite reverse" }} />
              </>
            )}
            <button
              ref={core}
              aria-label="Fulger"
              className="absolute top-1/2 left-1/2 -m-[66px] grid size-[132px] place-items-center rounded-full border bg-[#141413] transition-[color,border-color,box-shadow] duration-300"
              style={{
                color: muted && phase === "listen" ? "#55554F" : "var(--fg-acc)",
                borderColor: phase === "speak" ? "color-mix(in srgb,var(--fg-acc) 45%,transparent)" : muted ? "#222220" : "#2A2A28",
                boxShadow: phase === "speak" ? "0 0 46px color-mix(in srgb,var(--fg-acc) 28%,transparent)" : "none",
                animation: phase === "speak" ? undefined : phase === "listen" && muted ? undefined : `fg-c-breathe ${phase === "listen" ? 3.2 : phase === "think" ? 1.4 : 1.8}s ease-in-out infinite`,
                opacity: phase === "prep" || phase === "connect" ? 0.8 : 1,
              }}
            >
              <svg
                width="58"
                height="58"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden
                style={phase === "speak" ? { filter: "drop-shadow(0 0 10px color-mix(in srgb,var(--fg-acc) 70%,transparent))" } : phase === "think" ? { animation: "fg-c-glow 1.4s ease-in-out infinite" } : undefined}
              >
                <path d={BOLT} />
              </svg>
            </button>
          </div>

          <p className={`mt-1.5 flex items-center gap-1.5 text-[15px] font-medium ${phase === "error" ? "max-w-[300px] text-center leading-snug" : "h-[22px]"}`} style={{ color: phase === "speak" ? "var(--fg-acc)" : phase === "error" ? "#FF9C8F" : "#A3A39C" }} aria-live="polite">
            {label}
            {phase === "think" && (
              <span className="ml-0.5 inline-flex gap-1">
                <span className="fg-typing" />
                <span className="fg-typing" />
                <span className="fg-typing" />
              </span>
            )}
          </p>

          <div aria-hidden className="mt-3 flex h-11 items-center gap-[3px]">
            {phase === "listen" &&
              !muted &&
              Array.from({ length: 26 }, (_, i) => (
                <span
                  key={i}
                  ref={(el) => {
                    bars.current[i] = el;
                  }}
                  className="block h-11 w-1 origin-center rounded-sm transition-transform duration-75"
                  style={{ background: i % 5 === 2 ? "var(--fg-acc)" : "#F4F4F1", opacity: 0.55 + ((i * 37) % 45) / 100, transform: "scaleY(.12)" }}
                />
              ))}
          </div>

          {cut && <div className="fg-in mt-1 rounded-full border border-[#2A2A28] bg-[#1E1E1D] px-3 py-1.5 text-xs font-medium text-[#CFCFC8]">L-ai întrerupt. Zi, te ascultă.</div>}
          {muted && phase !== "error" && (
            <div className="fg-in mt-1 rounded-[14px] border border-[#2A2A28] bg-[#1E1E1D] px-3.5 py-2 text-center text-[13px] leading-snug text-[#CFCFC8]">
              Fulger nu te aude acum.
              <br />
              Atinge microfonul ca să vorbești.
            </div>
          )}
          {phase === "error" && (
            <button onClick={() => onEnd(null)} className="fg-in mt-3 min-h-11 rounded-full bg-[#1E1E1D] px-5 text-sm font-medium text-[color:var(--fg-acc)]">
              Înapoi în chat
            </button>
          )}

          {cc && (
            <div aria-live="polite" className="absolute inset-x-0 bottom-2.5 flex h-[176px] flex-col justify-end gap-3 overflow-hidden px-[26px]">
              {history2.map((h, i, a) => (
                <p key={lines.length - a.length + i} className="fg-in text-[15px] leading-snug" style={{ color: i === a.length - 1 && !cur ? "#CFCFC8" : "#7A7A74" }}>
                  <span className="mb-0.5 block text-[11px] font-semibold tracking-[.06em] text-[#6E6E68] uppercase">{h.who === "el" ? "Fulger" : "Tu"}</span>
                  {h.text}
                </p>
              ))}
              {cur && (
                <p className="text-[21px] leading-[1.35] font-medium tracking-[-.01em]">
                  <span className="mb-[3px] block text-[11px] font-semibold tracking-[.06em] text-[color:var(--fg-acc)] uppercase">Fulger</span>
                  {curWords.map((w, i) => (
                    <span key={i} style={{ color: i < shown ? "#F4F4F1" : "#4A4A46", transition: "color .2s" }}>
                      {w}{" "}
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
        </main>

        {phase === "speak" && <p className="mb-3 text-center text-xs text-[#8A8A83]" style={{ animation: "fg-c-glow 2.4s ease-in-out infinite" }}>Vorbește peste el ca să-l întrerupi</p>}

        {demoGata && (
          <div className="fg-in absolute inset-x-4 bottom-[max(24px,env(safe-area-inset-bottom))] z-10 rounded-[22px] border border-[#2A2A28] bg-[#161615] p-4 text-center">
            <h3 className="text-base font-semibold">{demo === "chogni" ? "Asta a fost Chogni" : "Apelul demo s-a încheiat"}</h3>
            <p className="mt-1 mb-3 text-[13px] leading-snug text-[#A3A39C]">
              {demo === "chogni"
                ? "În demo apelul se oprește aici. Cu abonament mă trezesc singur și te caut când contează."
                : "În demo vorbim doar câteva replici. Cu abonament ai minute de apel în fiecare lună."}
            </p>
            <button onClick={finish} className="min-h-[46px] w-full rounded-full bg-[color:var(--fg-acc)] text-[15px] font-bold text-[#0E0E0D]">
              {demo === "chogni" ? "Mai departe" : "Pasul 3: te sun eu"}
            </button>
          </div>
        )}

        <div className={`relative flex justify-center gap-[30px] px-6 pt-2 pb-[max(30px,env(safe-area-inset-bottom))] ${demoGata ? "invisible" : ""}`}>
          <div className="flex flex-col items-center gap-[7px]">
            <button
              aria-label="Microfon"
              aria-pressed={muted}
              disabled={phase === "prep" || phase === "connect" || phase === "error"}
              onClick={() => conv.setMuted(!muted)}
              className="grid size-16 place-items-center rounded-full transition-colors disabled:opacity-40"
              style={{ background: muted ? "#F4F4F1" : "#1E1E1D", color: muted ? "#0E0E0D" : "#F4F4F1" }}
            >
              <CallIcon name={muted ? "micoff" : "mic"} size={26} />
            </button>
            <span className="text-xs text-[#A3A39C]">{muted ? "Pornește" : "Microfon"}</span>
          </div>
          <div className="flex flex-col items-center gap-[7px]">
            <button aria-label="Închide apelul" onClick={hangUp} className="grid size-16 place-items-center rounded-full bg-[#E5484D] text-white">
              <CallIcon name="phone" size={28} style={{ transform: "rotate(135deg)" }} />
            </button>
            <span data-en="Hang up" className="text-xs text-[#A3A39C]">Închide</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Demo: ce are de spus la test (se bifează pe rând), apoi câte replici libere mai are. */
function DemoTest({ cuvinte, ok, libere, auzit, vorbesti }: { cuvinte: string[]; ok: number; libere: number; auzit: { text: string; n: number }; vorbesti: boolean }) {
  const test = ok < cuvinte.length;
  const ramase = Math.max(0, REPLICI_DEMO - libere);
  return (
    <div className="fg-in mx-5 mt-1 rounded-[20px] border border-[#2A2A28] bg-[#141413] px-3.5 py-3">
      <p className="flex justify-between text-[11px] font-bold tracking-[.05em] text-[#8A8A83] uppercase">
        <span>{test ? "Test: spune cu voce tare" : "Acum vorbește liber"}</span>
        <span>{test ? `${ok + 1} din ${cuvinte.length}` : ramase ? `${ramase} ${ramase === 1 ? "replică" : "replici"}` : "gata"}</span>
      </p>
      {test ? (
        <p className="mt-1.5 text-[19px] font-semibold">
          «<span className="text-[color:var(--fg-acc)]">{cuvinte[ok]}</span>»
        </p>
      ) : (
        <p className="mt-1.5 text-[14px] leading-snug text-[#A3A39C]">Zi-i orice. Apelul se închide singur după {REPLICI_DEMO} replici.</p>
      )}
      {test && <Auzit key={auzit.n} text={auzit.text} vorbesti={vorbesti} />}
      <div className="mt-2.5 flex gap-1.5">
        {cuvinte.map((c, i) => (
          <span
            key={c}
            className="grid h-7 flex-1 place-items-center rounded-[10px] border text-[12px] transition-colors"
            style={i < ok ? { background: "color-mix(in srgb,var(--fg-acc) 10%,#0E0E0D)", borderColor: "color-mix(in srgb,var(--fg-acc) 25%,#0E0E0D)", color: "var(--fg-acc)" } : { borderColor: "#2A2A28", color: "#8A8A83" }}
          >
            {i < ok ? "auzit" : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ce a auzit Fulger, scris literă cu literă; cât vorbești, clipește cursorul. */
function Auzit({ text, vorbesti }: { text: string; vorbesti: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= text.length) return;
    const t = setTimeout(() => setN((x) => x + 1), 38);
    return () => clearTimeout(t);
  }, [n, text]);
  const gol = !text && !vorbesti;
  return (
    <p className="mt-2 flex min-h-[26px] items-center gap-1 rounded-xl bg-[#0E0E0D] px-3 py-1.5 text-[15px] text-[#F4F4F1]" aria-live="polite">
      {gol ? (
        <span className="text-[13px] text-[#6E6E68]">Aici apare ce aud</span>
      ) : (
        <>
          <span>{text.slice(0, n)}</span>
          {(vorbesti || n < text.length) && <span className="inline-block h-[17px] w-[2px] animate-pulse bg-[color:var(--fg-acc)]" />}
        </>
      )}
    </p>
  );
}

/** Microfonul e blocat: explicăm unde se pornește. */
function NoMic({ onBack }: { onBack: () => void }) {
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-[#0B0B0A]" role="dialog" aria-label="Microfon blocat">
      <div className="relative flex h-full w-full max-w-[480px] flex-col bg-[#0E0E0D] text-[#F4F4F1]">
        <header className="flex items-center px-3 pt-[max(16px,env(safe-area-inset-top))] pb-2">
          <button onClick={onBack} aria-label="Înapoi în chat" className="grid size-11 place-items-center rounded-full text-[#CFCFC8]">
            <CallIcon name="back" />
          </button>
        </header>
        <main className="flex flex-1 flex-col items-center px-8 pt-10 text-center">
          <div role="img" aria-label="Microfon blocat" className="grid size-[132px] place-items-center rounded-full border border-[#2A2A28] bg-[#141413] text-[#6E6E68]">
            <CallIcon name="micoff" size={54} />
          </div>
          <h2 className="mt-7 text-[22px] font-semibold tracking-tight">Fulger nu te poate auzi</h2>
          <p className="mt-2.5 text-[15px] leading-normal text-[#A3A39C]">
            {ios
              ? "Deschide Configurări › Fulger (sau Safari) și pornește Microfonul. Apoi sună din nou."
              : "Permite accesul la microfon din setările aplicației sau ale browserului. Apoi sună din nou."}
          </p>
        </main>
        <div className="px-6 pb-[max(30px,env(safe-area-inset-bottom))]">
          <button onClick={onBack} className="min-h-[52px] w-full rounded-2xl bg-[color:var(--fg-acc)] text-base font-semibold text-[#0E0E0D]">
            Înapoi în chat
          </button>
        </div>
      </div>
    </div>
  );
}
