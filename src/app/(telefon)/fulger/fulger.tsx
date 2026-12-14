"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { renderText } from "@/components/chat";

type Msg = {
  role: "user" | "assistant";
  content: string;
  at: number;
  /** Scris de Fulger din proprie inițiativă. */
  nudge?: boolean;
  error?: boolean;
  /** Milisecunde până la primul cuvânt și până la final. */
  ttft?: number;
  total?: number;
};

type State = {
  messages: Msg[];
  /** Când se uită Fulger din nou dacă nu mai scrii (ms). null = nu se uită. */
  nextCheckAt: number | null;
  /** De câte ori ți-a scris singur fără să-i răspunzi. */
  unanswered: number;
  /** Ultima lui decizie, ca s-o vezi în setări. */
  note: string | null;
};

type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };

const EMPTY: State = { messages: [], nextCheckAt: null, unanswered: 0, note: null };
const STATE_KEY = "fulger-v1";
const SETTINGS_KEY = "fulger-settings-v1";
const MAX_UNANSWERED = 3;
const ERROR_MARK = "\u0000";
const TITLE = "Fulger";

const PATIENCE = [
  [30, "30 s", "30 de secunde"],
  [120, "2 min", "2 minute"],
  [600, "10 min", "10 minute"],
  [3600, "1 oră", "o oră"],
  [0, "Niciodată", ""],
] as const;

const SUGGESTIONS = ["Ce gătesc diseară?", "Ajută-mă să scriu un mesaj", "Planifică-mi ziua de mâine"];

const LIME = "#C6FF4A";
const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const secs = (ms: number) => `${(ms / 1000).toLocaleString("ro-RO", { maximumFractionDigits: 2, minimumFractionDigits: ms < 10000 ? 2 : 1 })} s`;
const toHistory = (messages: Msg[]) =>
  messages.filter((m) => !m.error && m.content.trim()).map(({ role, content }) => ({ role, content }));

/** Generator pseudo-aleator cu seed, ca particulele să fie la fel pe server și în browser. */
function rng(seed: number) {
  let t = seed;
  return () => ((t = (t * 16807) % 2147483647), (t - 1) / 2147483646);
}

type Vars = CSSProperties & Record<`--${string}`, string>;

export function Fulger() {
  const [state, setState] = useState<State>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [fast, setFast] = useState(true);
  const [patience, setPatience] = useState(120);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notify, setNotify] = useState<NotificationPermission | "unsupported">("default");
  const [sheet, setSheet] = useState(false);
  const [burst, setBurst] = useState(0);
  const [account, setAccount] = useState<string | null>(null);
  const [, tick] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const busy = useRef(false);
  const inputRef = useRef(input);
  inputRef.current = input;
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const unseen = useRef(0);

  // Încarcă conversația și setările din telefon.
  useEffect(() => {
    try {
      const s = localStorage.getItem(STATE_KEY);
      if (s) setState({ ...EMPTY, ...JSON.parse(s) });
      const p = localStorage.getItem(SETTINGS_KEY);
      if (p) {
        const v = JSON.parse(p);
        if (typeof v.fast === "boolean") setFast(v.fast);
        if (typeof v.patience === "number") setPatience(v.patience);
      }
    } catch {}
    setNotify(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
    setLoaded(true);
    fetch("/api/auth/eu")
      .then((r) => r.json())
      .then((d) => setAccount(typeof d.email === "string" ? d.email : null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STATE_KEY, JSON.stringify(state));
  }, [state, loaded]);
  useEffect(() => {
    if (loaded) localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fast, patience }));
  }, [fast, patience, loaded]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [state.messages, thinking]);

  // Câmpul de text crește odată cu mesajul, până la câteva rânduri.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  // Când revii în aplicație, titlul revine la normal.
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) {
        unseen.current = 0;
        document.title = TITLE;
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const send = useCallback(
    async (text: string, base?: Msg[]) => {
      const content = text.trim();
      if (!content || busy.current) return;
      busy.current = true;
      setStreaming(true);
      setInput("");
      setBurst((n) => n + 1);
      const start = Date.now();
      const messages: Msg[] = [...(base ?? stateRef.current.messages), { role: "user", content, at: start }];
      setState({ messages: [...messages, { role: "assistant", content: "", at: start }], nextCheckAt: null, unanswered: 0, note: null });

      const update = (patch: Partial<Msg>) =>
        setState((s) => {
          const all = [...s.messages];
          all[all.length - 1] = { ...all[all.length - 1], ...patch };
          return { ...s, messages: all };
        });

      const t0 = performance.now();
      let ttft: number | undefined;
      let reply = "";
      const controller = new AbortController();
      abort.current = controller;
      try {
        const res = await fetch("/api/fulger", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ history: toHistory(messages), fast }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error((await res.text()) || "Ceva n-a mers.");
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          reply += decoder.decode(value, { stream: true });
          if (ttft === undefined && reply.length) ttft = performance.now() - t0;
          const err = reply.indexOf(ERROR_MARK);
          if (err >= 0) {
            update({ content: reply.slice(err + 1) || "Ceva n-a mers.", error: true });
            reply = "";
            break;
          }
          update({ content: reply, ttft });
        }
        if (reply) update({ content: reply, ttft, total: performance.now() - t0, at: Date.now() });
      } catch (e) {
        if (controller.signal.aborted) update({ content: reply || "(oprit)", total: performance.now() - t0 });
        else update({ content: e instanceof Error ? e.message : "Ceva n-a mers.", error: true });
      } finally {
        abort.current = null;
        busy.current = false;
        setStreaming(false);
        setState((s) => ({ ...s, nextCheckAt: patience > 0 ? Date.now() + patience * 1000 : null }));
      }
    },
    [fast, patience],
  );

  const check = useCallback(async () => {
    const s = stateRef.current;
    if (busy.current || !s.nextCheckAt) return;
    // Dacă tocmai scrii ceva, nu te întrerupe.
    if (inputRef.current.trim()) {
      setState((x) => ({ ...x, nextCheckAt: Date.now() + 30_000 }));
      return;
    }
    const history = toHistory(s.messages);
    if (!history.some((m) => m.role === "user")) return;
    busy.current = true;
    setThinking(true);
    const lastUser = [...s.messages].reverse().find((m) => m.role === "user");
    const minutesAway = lastUser ? (Date.now() - lastUser.at) / 60000 : 0;
    try {
      const res = await fetch("/api/fulger/nudge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ history, minutesAway, unanswered: s.unanswered }),
      });
      const d: Decision | { error: string } = await res.json();
      if ("error" in d) throw new Error(d.error);
      const now = Date.now();
      setState((x) => {
        const unanswered = x.unanswered + (d.scrie ? 1 : 0);
        const stop = unanswered >= MAX_UNANSWERED;
        return {
          messages: d.scrie ? [...x.messages, { role: "assistant", content: d.mesaj, at: now, nudge: true }] : x.messages,
          unanswered,
          nextCheckAt: stop ? null : now + d.revino_peste_minute * 60_000,
          note: stop
            ? `Ți-a scris de ${MAX_UNANSWERED} ori fără răspuns, așa că așteaptă să revii tu.`
            : d.scrie
              ? `Ți-a scris pentru că: ${d.motiv}`
              : `A decis să mai aștepte: ${d.motiv}`,
        };
      });
      if (d.scrie && document.hidden) {
        unseen.current += 1;
        document.title = `(${unseen.current}) ${TITLE}`;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(TITLE, { body: d.mesaj, tag: "fulger" });
        }
      }
    } catch (e) {
      setState((x) => ({
        ...x,
        nextCheckAt: Date.now() + 5 * 60_000,
        note: `N-a putut decide acum (${e instanceof Error ? e.message : "eroare"}). Reîncearcă în 5 minute.`,
      }));
    } finally {
      busy.current = false;
      setThinking(false);
    }
  }, []);

  // Bucla care „nu uită de tine”: verifică des dacă a venit momentul.
  // (Când aplicația e în fundal, browserul o rulează cel mult o dată pe minut.)
  useEffect(() => {
    if (!loaded) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      const at = stateRef.current.nextCheckAt;
      if (at && Date.now() >= at) void check();
    }, 2000);
    return () => clearInterval(id);
  }, [loaded, check]);

  function changePatience(sec: number) {
    setPatience(sec);
    setState((s) => {
      if (!s.messages.length) return s;
      const lastAt = s.messages.at(-1)!.at;
      return { ...s, nextCheckAt: sec > 0 && s.unanswered < MAX_UNANSWERED ? Math.max(Date.now(), lastAt + sec * 1000) : null };
    });
  }

  async function toggleNotify() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") setNotify(await Notification.requestPermission());
  }

  function retry(index: number) {
    const msgs = stateRef.current.messages;
    const user = msgs[index - 1];
    if (!user || user.role !== "user") return;
    void send(user.content, msgs.slice(0, index - 1));
  }

  const dust = useMemo(() => {
    const n = rng(3);
    return Array.from({ length: 40 }, () => {
      const left = n() * 100, top = n() * 100, s = 1 + n() * 2.5, c = n() > 0.7 ? LIME : "#FFFFFF";
      const o = 0.15 + n() * 0.45, mx = (n() - 0.5) * 90, my = -40 - n() * 140, t = 6 + n() * 8, d = -n() * 10;
      return {
        left: `${left.toFixed(1)}%`, top: `${top.toFixed(1)}%`, width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`, background: c,
        "--o": o.toFixed(2), "--mx": `${mx.toFixed(0)}px`, "--my": `${my.toFixed(0)}px`, "--t": `${t.toFixed(1)}s`, "--d": `${d.toFixed(1)}s`,
      } as Vars;
    });
  }, []);

  const msgs = state.messages;
  const last = msgs.at(-1);
  const waiting = streaming && last?.role === "assistant" && !last.content;
  const empty = loaded && msgs.length === 0;
  const lastTimed = [...msgs].reverse().find((m) => m.ttft !== undefined);

  return (
    <div className="fixed inset-0 flex justify-center bg-[#0B0B0A]">
      <div className="relative flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-[#0E0E0D] font-sans text-[#F4F4F1]">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {dust.map((style, i) => (
            <span key={i} className="fg-dust" style={style} />
          ))}
        </div>

        {/* Antet: arată ca un contact, nu ca un produs. */}
        <header className="relative z-10 flex items-center gap-3 border-b border-[#222220] bg-[#0E0E0D]/85 pt-[max(12px,env(safe-area-inset-top))] pr-3 pb-3 pl-4 backdrop-blur">
          {empty ? (
            <div className="flex-1" />
          ) : (
            <>
              <Avatar size={42} />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] leading-tight font-semibold">Fulger</p>
                <p className="text-[13px] leading-snug text-[#A3A39C]" aria-live="polite">
                  {streaming ? "scrie…" : "activ acum"}
                </p>
              </div>
            </>
          )}
          <button
            onClick={() => setSheet(true)}
            aria-label="Setări"
            className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[#C6FF4A]"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="5" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="12" cy="19" r="1" />
            </svg>
          </button>
        </header>

        {empty ? (
          <Welcome onPick={(s) => void send(s)} />
        ) : (
          <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-4 pb-2" aria-live="polite">
            <div className="flex min-h-full flex-col justify-end gap-1">
              {msgs.map((m, i) => {
                const prev = msgs[i - 1], next = msgs[i + 1];
                const mine = m.role === "user";
                const first = !prev || prev.role !== m.role || !!prev.nudge !== !!m.nudge;
                const lastOfGroup = !next || next.role !== m.role || !!next.nudge !== !!m.nudge;
                const newBlock = m.nudge && !prev?.nudge;
                if (!mine && !m.content && !m.error) return null; // bulele goale = punctele de mai jos
                const radius = mine ? `20px ${first ? 20 : 6}px 6px 20px` : `${first ? 20 : 6}px 20px 20px 6px`;
                return (
                  <div key={i} className={`fg-in flex flex-col ${mine ? "items-end" : "items-start"} ${first && i > 0 ? "mt-1.5" : ""}`}>
                    {newBlock && <Divider label={`Mesaje noi · ${clock(m.at)}`} />}
                    <div
                      style={{ borderRadius: radius }}
                      className={`max-w-[80%] px-3.5 py-2.5 text-[15px] leading-[1.45] ${
                        mine
                          ? "bg-[#C6FF4A] font-medium text-[#0E0E0D]"
                          : m.error
                            ? "border border-[#4A2A25] bg-[#1E1E1D] text-[#FF9C8F]"
                            : m.nudge
                              ? "border border-[#C6FF4A]/35 bg-[#1E1E1D]"
                              : "bg-[#1E1E1D]"
                      }`}
                    >
                      {mine ? <p className="whitespace-pre-wrap">{m.content}</p> : <div className="space-y-1.5 break-words">{renderText(m.content)}</div>}
                    </div>
                    {m.error && (
                      <button onClick={() => retry(i)} disabled={streaming} className="mt-1 min-h-11 px-2 text-[13px] font-medium text-[#C6FF4A] disabled:opacity-40">
                        Reîncearcă
                      </button>
                    )}
                    {lastOfGroup && !m.error && (
                      <span className="mx-1.5 mt-1 mb-1.5 text-[11px] text-[#8A8A83]">
                        {mine && next ? `Văzut ${clock(m.at)}` : clock(m.at)}
                      </span>
                    )}
                  </div>
                );
              })}
              {waiting && (
                <div className="fg-in flex gap-1.5 self-start rounded-[20px_20px_20px_6px] bg-[#1E1E1D] px-4 py-[15px]" aria-label="Fulger scrie">
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                </div>
              )}
            </div>
          </div>
        )}

        <form
          className="relative z-10 flex items-end gap-2 border-t border-[#222220] bg-[#0E0E0D]/92 px-3 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))] backdrop-blur"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            ref={field}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            enterKeyHint="send"
            aria-label="Mesaj"
            placeholder="Mesaj"
            className="min-h-[46px] min-w-0 flex-1 resize-none rounded-[23px] border border-[#2A2A28] bg-[#171716] px-[18px] py-[11px] text-base leading-6 text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[#C6FF4A] focus:outline-none"
          />
          <div className="relative size-[46px] shrink-0">
            {streaming ? (
              <button
                type="button"
                onClick={() => abort.current?.abort()}
                aria-label="Oprește"
                className="grid size-[46px] place-items-center rounded-full border border-[#C6FF4A] text-[#C6FF4A]"
              >
                <span className="size-3.5 rounded-[3px] bg-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || thinking}
                aria-label="Trimite"
                className="grid size-[46px] place-items-center rounded-full bg-[#C6FF4A] text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 19V5" />
                  <path d="M5 12l7-7 7 7" />
                </svg>
              </button>
            )}
            {burst > 0 && <Burst key={burst} seed={burst} />}
          </div>
        </form>

        {sheet && (
          <Settings
            onClose={() => setSheet(false)}
            fast={fast}
            setFast={setFast}
            patience={patience}
            setPatience={changePatience}
            notify={notify}
            onNotify={toggleNotify}
            account={account}
            canClear={msgs.length > 0 && !streaming}
            onClear={() => {
              setState(EMPTY);
              setSheet(false);
            }}
            info={[
              lastTimed?.ttft !== undefined
                ? `Ultimul răspuns: primul cuvânt în ${secs(lastTimed.ttft)}${lastTimed.total !== undefined ? `, gata în ${secs(lastTimed.total)}` : ""}.`
                : null,
              thinking ? "Se gândește acum dacă să-ți scrie." : state.nextCheckAt ? `Se uită din nou la ${clock(state.nextCheckAt)}.` : null,
              state.note,
            ]}
          />
        )}
      </div>
    </div>
  );
}

const BOLT = "M13.2 2 4.6 13.4h6.1L9.8 22l8.6-11.6h-6.1L13.2 2z";

function Avatar({ size }: { size: number }) {
  return (
    <div role="img" aria-label="Fulger" className="grid shrink-0 place-items-center rounded-full bg-[#C6FF4A] text-[#0E0E0D]" style={{ width: size, height: size }}>
      <svg width={size * 0.52} height={size * 0.52} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d={BOLT} />
      </svg>
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="my-3.5 flex w-full items-center gap-2.5 px-1">
      <span className="relative h-px flex-1 bg-[#2A2A28]">
        <span className="fg-sweep" />
      </span>
      <span className="text-xs font-semibold text-[#C6FF4A]">{label}</span>
      <span className="relative h-px flex-1 bg-[#2A2A28]">
        <span className="fg-sweep" style={{ animationDelay: ".35s" }} />
      </span>
    </div>
  );
}

/** Scântei care sar din butonul de trimis. */
function Burst({ seed }: { seed: number }) {
  const sparks = useMemo(() => {
    const k = rng(seed * 131);
    return Array.from({ length: 18 }, () => {
      const a = k() * Math.PI * 2, dist = 26 + k() * 44, s = 1.5 + k() * 2.5;
      return {
        width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`, margin: `-${(s / 2).toFixed(1)}px`,
        background: k() > 0.4 ? LIME : "#FFFFFF",
        "--dx": `${(Math.cos(a) * dist).toFixed(0)}px`, "--dy": `${(Math.sin(a) * dist - 10).toFixed(0)}px`,
        animationDelay: `${(k() * 0.08).toFixed(2)}s`,
      } as Vars;
    });
  }, [seed]);
  return (
    <span aria-hidden className="pointer-events-none absolute top-[23px] left-[23px]">
      {sparks.map((style, i) => (
        <span key={i} className="fg-spark" style={style} />
      ))}
    </span>
  );
}

/** Prima deschidere: punctele se adună în semnul fulgerului. */
function Welcome({ onPick }: { onPick: (s: string) => void }) {
  const dots = useMemo(() => {
    const S = 112, k = rng(11);
    const pts: [number, number, string][] = [];
    for (let a = 0; a < 36; a++) {
      const t = (a / 36) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pts.push([S / 2 + Math.sign(c) * Math.sqrt(Math.abs(c)) * (S / 2 - 1), S / 2 + Math.sign(s) * Math.sqrt(Math.abs(s)) * (S / 2 - 1), LIME]);
    }
    const sc = 56 / 24, off = (S - 56) / 2;
    const bolt = [[13.2, 2], [4.6, 13.4], [10.7, 13.4], [9.8, 22], [18.4, 10.4], [12.3, 10.4], [13.2, 2]].map(([x, y]) => [off + x * sc, off + y * sc]);
    for (let i = 0; i < bolt.length - 1; i++) {
      const [x1, y1] = bolt[i], [x2, y2] = bolt[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 7));
      for (let j = 0; j < n; j++) pts.push([x1 + ((x2 - x1) * j) / n, y1 + ((y2 - y1) * j) / n, "#FFFFFF"]);
    }
    return pts.map(([x, y, c]) => {
      const ang = k() * Math.PI * 2, dist = (170 + k() * 60) * (S / 160), sz = 2 + k() * 1.5;
      return {
        left: `${(x - sz / 2).toFixed(1)}px`, top: `${(y - sz / 2).toFixed(1)}px`, width: `${sz.toFixed(1)}px`, height: `${sz.toFixed(1)}px`, background: c,
        "--dx": `${(Math.cos(ang) * dist).toFixed(0)}px`, "--dy": `${(Math.sin(ang) * dist).toFixed(0)}px`, "--d": `${(k() * 0.45).toFixed(2)}s`,
      } as Vars;
    });
  }, []);

  return (
    <>
      <main className="relative flex flex-1 flex-col items-center justify-center gap-6 px-8 py-6 text-center">
        <div className="relative size-28">
          <span aria-hidden className="absolute inset-0">
            {dots.map((style, i) => (
              <span key={i} className="fg-dot" style={style} />
            ))}
          </span>
          <span className="fg-mark absolute inset-0 grid place-items-center rounded-[32px] bg-[#C6FF4A] text-[#0E0E0D]">
            <svg width="56" height="56" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={BOLT} />
            </svg>
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="fg-up text-3xl font-bold tracking-tight" style={{ animationDelay: "1.95s" }}>
            Fulger
          </h1>
          <p className="fg-up text-base leading-normal text-[#A3A39C]" style={{ animationDelay: "2.05s" }}>
            Scrie-i orice. De obicei răspunde pe loc.
          </p>
        </div>
      </main>
      <div className="relative flex flex-col items-end gap-2 px-3.5 pb-3.5">
        {SUGGESTIONS.map((s, i) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="fg-up min-h-11 rounded-[20px_20px_6px_20px] border border-[#2A2A28] bg-[#171716] px-4 py-2.5 text-[15px] text-[#F4F4F1] hover:border-[#C6FF4A]"
            style={{ animationDelay: `${2.2 + i * 0.1}s` }}
          >
            {s}
          </button>
        ))}
      </div>
    </>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6FF4A] ${on ? "bg-[#C6FF4A]" : "bg-[#3A3A38]"}`}
    >
      <span
        className={`absolute top-[3px] size-[26px] rounded-full transition-[left] duration-200 ${on ? "left-[23px] bg-[#0E0E0D]" : "left-[3px] bg-[#CFCFC8]"}`}
      />
    </button>
  );
}

function Settings(props: {
  onClose: () => void;
  fast: boolean;
  setFast: (v: boolean) => void;
  patience: number;
  setPatience: (v: number) => void;
  notify: NotificationPermission | "unsupported";
  onNotify: () => void;
  account: string | null;
  canClear: boolean;
  onClear: () => void;
  info: (string | null)[];
}) {
  const { onClose } = props;
  const [confirmClear, setConfirmClear] = useState(false);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const p = PATIENCE.find(([v]) => v === props.patience);
  const hint = props.patience === 0 ? "Nu-ți scrie primul. Răspunde doar când îi scrii tu." : `Dacă nu mai răspunzi ${p?.[2] ?? "o vreme"}, decide singur dacă merită să-ți scrie.`;
  const notifText =
    props.notify === "denied"
      ? "Blocate. Le poți porni din setările telefonului."
      : props.notify === "unsupported"
        ? "Telefonul nu permite notificări aici. Adaugă aplicația pe ecranul principal."
        : "Afli când îți scrie, chiar dacă nu ești în aplicație.";
  const info = props.info.filter(Boolean);

  return (
    <div className="absolute inset-0 z-20">
      <button aria-label="Închide setările" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fg-setari"
        className="fg-sheet absolute inset-x-0 bottom-0 max-h-[90%] overflow-y-auto rounded-t-[28px] border-t border-[#2A2A28] bg-[#171716] px-5 pt-2.5 pb-[max(28px,env(safe-area-inset-bottom))] outline-none"
      >
        <div aria-hidden className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-[#3A3A38]" />
        <div className="flex items-center justify-between">
          <h2 id="fg-setari" className="text-xl font-semibold">
            Setări
          </h2>
          <button onClick={onClose} aria-label="Închide" className="-mr-2.5 grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex items-center gap-3.5 border-b border-[#242422] py-3.5">
          <div className="flex-1">
            <p className="font-medium">Răspunsuri instant</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[#A3A39C]">Răspunde mai repede, costă puțin mai mult.</p>
          </div>
          <Switch on={props.fast} onChange={() => props.setFast(!props.fast)} label="Răspunsuri instant" />
        </div>

        <div className="border-b border-[#242422] py-4">
          <p className="font-medium" id="fg-tac">
            Îmi scrie când tac
          </p>
          <p className="mt-0.5 mb-3 text-[13px] leading-snug text-[#A3A39C]">{hint}</p>
          <div role="radiogroup" aria-labelledby="fg-tac" className="flex gap-1 rounded-2xl bg-[#0E0E0D] p-1">
            {PATIENCE.map(([v, short]) => {
              const on = props.patience === v;
              return (
                <button
                  key={v}
                  role="radio"
                  aria-checked={on}
                  onClick={() => props.setPatience(v)}
                  className={`min-h-11 flex-1 rounded-xl px-1 text-[13px] font-medium transition-colors ${on ? "bg-[#C6FF4A] text-[#0E0E0D]" : "text-[#CFCFC8] hover:bg-white/5"}`}
                >
                  {short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3.5 border-b border-[#242422] py-3.5">
          <div className="flex-1">
            <p className="font-medium">Notificări</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[#A3A39C]">{notifText}</p>
          </div>
          {props.notify !== "unsupported" && (
            <Switch on={props.notify === "granted"} onChange={props.onNotify} label="Notificări" />
          )}
        </div>

        {info.length > 0 && (
          <div className="space-y-1 py-3.5 text-[13px] leading-snug text-[#8A8A83]">
            {info.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        )}

        {props.account && (
          <div className="flex items-center gap-3.5 border-b border-[#242422] py-3.5">
            <div className="min-w-0 flex-1">
              <p className="font-medium">Cont</p>
              <p className="mt-0.5 truncate text-[13px] text-[#A3A39C]">{props.account}</p>
            </div>
            <button
              onClick={async () => {
                await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
                location.replace("/fulger/intra");
              }}
              className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-sm font-medium text-[#F4F4F1] hover:border-[#C6FF4A]"
            >
              Ieși
            </button>
          </div>
        )}

        {props.canClear && (
          <button
            onClick={() => (confirmClear ? props.onClear() : setConfirmClear(true))}
            className="mt-3 min-h-12 w-full rounded-[14px] border border-[#3A2522] text-[15px] font-medium text-[#FF8A7A]"
          >
            {confirmClear ? "Sigur? Atinge din nou ca să ștergi" : "Șterge conversația"}
          </button>
        )}
      </section>
    </div>
  );
}
