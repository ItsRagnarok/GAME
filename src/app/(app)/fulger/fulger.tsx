"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { renderText } from "@/components/chat";
import { button } from "@/components/ui";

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
  /** Ultima lui decizie, ca s-o vezi. */
  note: string | null;
};

type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };

const EMPTY: State = { messages: [], nextCheckAt: null, unanswered: 0, note: null };
const STATE_KEY = "fulger-v1";
const SETTINGS_KEY = "fulger-settings-v1";
const MAX_UNANSWERED = 3;
const ERROR_MARK = "\u0000";

const PATIENCE = [
  [30, "30 de secunde"],
  [120, "2 minute"],
  [600, "10 minute"],
  [3600, "o oră"],
  [0, "niciodată"],
] as const;

const SUGGESTIONS = [
  "Dă-mi 3 idei de cină rapidă",
  "Explică-mi inflația într-o frază",
  "Ajută-mă să-mi planific ziua de mâine",
];

const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const secs = (ms: number) => `${(ms / 1000).toLocaleString("ro-RO", { maximumFractionDigits: 2, minimumFractionDigits: ms < 10000 ? 2 : 1 })} s`;
const toHistory = (messages: Msg[]) =>
  messages.filter((m) => !m.error && m.content.trim()).map(({ role, content }) => ({ role, content }));

export function Fulger() {
  const [state, setState] = useState<State>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [fast, setFast] = useState(true);
  const [patience, setPatience] = useState(120);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notify, setNotify] = useState<NotificationPermission | "unsupported">("default");
  const [, tick] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const busy = useRef(false);
  const inputRef = useRef(input);
  inputRef.current = input;
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const unseen = useRef(0);

  // Încarcă conversația și setările din browser.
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
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STATE_KEY, JSON.stringify(state));
  }, [state, loaded]);
  useEffect(() => {
    if (loaded) localStorage.setItem(SETTINGS_KEY, JSON.stringify({ fast, patience }));
  }, [fast, patience, loaded]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [state.messages, thinking]);

  // Când revii pe pagină, titlul revine la normal.
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) {
        unseen.current = 0;
        document.title = "Fulger · Atelier";
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || busy.current) return;
      busy.current = true;
      setStreaming(true);
      setInput("");
      const start = Date.now();
      const messages: Msg[] = [...stateRef.current.messages, { role: "user", content, at: start }];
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
              ? `De ce ți-a scris: ${d.motiv}`
              : `S-a gândit să-ți scrie, dar a decis să mai aștepte: ${d.motiv}`,
        };
      });
      if (d.scrie && document.hidden) {
        unseen.current += 1;
        document.title = `(${unseen.current}) Fulger ți-a scris`;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("Fulger ți-a scris", { body: d.mesaj, tag: "fulger" });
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
  // (În tab-urile din fundal, browserul o rulează cel mult o dată pe minut.)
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

  async function askNotify() {
    if (typeof Notification === "undefined") return;
    setNotify(await Notification.requestPermission());
  }

  const status = thinking
    ? "Fulger se gândește dacă să-ți scrie…"
    : state.nextCheckAt
      ? `Dacă nu mai scrii, Fulger se uită din nou la ${clock(state.nextCheckAt)} și decide singur dacă îți scrie.`
      : patience === 0 && state.messages.length
        ? "Fulger nu-ți scrie singur (ai ales „niciodată”)."
        : null;

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] flex-col md:h-[calc(100dvh-4rem)]">
      <header className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto">
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">⚡ Fulger</h1>
          <p className="text-sm text-stone-500">Răspunde imediat. Și dacă uiți de el, decide singur când să-ți scrie.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-700" title="Același model, de până la 2,5 ori mai rapid, la preț dublu">
          <input type="checkbox" className="size-4 accent-stone-900" checked={fast} onChange={(e) => setFast(e.target.checked)} />
          Mod rapid
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          Dacă uit de el:
          <select
            value={patience}
            onChange={(e) => changePatience(Number(e.target.value))}
            className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm"
          >
            {PATIENCE.map(([v, l]) => (
              <option key={v} value={v}>
                {v ? `după ${l}` : l}
              </option>
            ))}
          </select>
        </label>
        {notify === "default" && (
          <button onClick={askNotify} className={button.secondary}>
            Anunță-mă când îmi scrie
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-stone-200 bg-white">
        <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {state.messages.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <p className="text-4xl">⚡</p>
                <p className="mt-2 text-sm text-stone-500">Întreabă orice. Răspunsul începe să apară în mai puțin de o secundă sau două.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className={button.secondary}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {state.messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start"}>
              {m.nudge && (
                <span className="mb-1 text-xs font-medium text-amber-700">
                  ⚡ ți-a scris singur, la {clock(m.at)}
                </span>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-stone-900 text-white"
                    : m.error
                      ? "bg-red-50 text-red-800"
                      : m.nudge
                        ? "bg-amber-50 text-stone-800 ring-1 ring-amber-200"
                        : "bg-stone-100 text-stone-800"
                }`}
              >
                {m.role === "user" ? (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                ) : m.content ? (
                  renderText(m.content)
                ) : (
                  <span className="inline-block h-4 w-2 animate-pulse bg-stone-400" aria-label="Fulger scrie" />
                )}
              </div>
              {m.role === "assistant" && m.ttft !== undefined && (
                <span className="mt-1 text-xs text-stone-400">
                  primul cuvânt în {secs(m.ttft)}
                  {m.total !== undefined && ` · gata în ${secs(m.total)}`}
                </span>
              )}
            </div>
          ))}
        </div>

        {(status || state.note) && (
          <div className="space-y-0.5 border-t border-stone-100 px-4 py-2 text-xs text-stone-500">
            {state.note && <p>{state.note}</p>}
            {status && <p className={thinking ? "animate-pulse" : ""}>{status}</p>}
          </div>
        )}

        <form
          className="flex items-end gap-2 border-t border-stone-100 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={2}
            autoFocus
            aria-label="Mesaj"
            placeholder="Scrie un mesaj…"
            className="min-w-0 flex-1 resize-none rounded-lg border border-stone-200 p-2.5 text-sm focus:border-stone-400 focus:outline-none"
          />
          <div className="flex flex-col gap-1">
            {streaming ? (
              <button type="button" onClick={() => abort.current?.abort()} className={button.secondary}>
                Oprește
              </button>
            ) : (
              <button type="submit" disabled={!input.trim() || thinking} className={button.primary}>
                Trimite
              </button>
            )}
            {state.messages.length > 0 && !streaming && (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Ștergi conversația?")) setState(EMPTY);
                }}
                className={button.ghost}
              >
                Șterge
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
