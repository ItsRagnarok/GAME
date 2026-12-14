"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { sendChat } from "@/app/actions";
import { button } from "@/components/ui";
import type { ChatTurn } from "@/lib/assistant";

type Msg = ChatTurn & { note?: string; error?: boolean };

const STORAGE_KEY = "calfa-chat";

const SUGGESTIONS = [
  "Ce am azi?",
  "Pregătește mementouri pentru facturile restante.",
  "Răspunde-i Ioanei Radu și propune-i două intervale de vizită joi.",
  "Ce cereri noi am și cât de vechi sunt?",
];

/** Markdown minimal: paragrafe, liste cu „-” sau „1.”, **îngroșat**. */
function renderText(text: string): ReactNode {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={blocks.length} className="my-1 list-disc space-y-0.5 pl-5">
          {list.map((li, i) => (
            <li key={i}>{inline(li)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (m) {
      list.push(m[1]);
      continue;
    }
    flush();
    if (line.trim()) {
      const h = line.match(/^#{1,4}\s+(.*)$/);
      blocks.push(
        <p key={blocks.length} className={h ? "font-semibold" : ""}>
          {inline(h ? h[1] : line)}
        </p>,
      );
    }
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

export function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) setMessages(JSON.parse(saved));
  }, []);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);

  function send(text: string) {
    const content = text.trim();
    if (!content || pending) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    startTransition(async () => {
      const history = next.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
      const reply = await sendChat(history);
      if (!reply.ok) {
        setMessages((m) => [...m, { role: "assistant", content: reply.text, error: true }]);
        return;
      }
      const notes = [
        reply.draftsCreated && `${reply.draftsCreated} ${reply.draftsCreated === 1 ? "mesaj pus" : "mesaje puse"} la aprobare`,
        reply.jobsCreated && `${reply.jobsCreated} ${reply.jobsCreated === 1 ? "cerere înregistrată" : "cereri înregistrate"}`,
      ].filter(Boolean);
      setMessages((m) => [...m, { role: "assistant", content: reply.text, note: notes.join(" · ") || undefined }]);
    });
  }

  return (
    <div className="flex h-[calc(100vh-12rem)] min-h-[28rem] flex-col rounded-xl border border-stone-200 bg-white">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="mx-auto max-w-lg py-8 text-center">
            <p className="text-stone-600">
              Întreabă despre lucrări, clienți sau facturi, ori cere-i asistentului să pregătească mesaje. Mesajele
              ajung în <Link href="/aprobari" className="underline">Aprobări</Link>, nu direct la client.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className={button.secondary}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-stone-900 text-white"
                  : m.error
                    ? "bg-red-50 text-red-800"
                    : "bg-stone-100 text-stone-800"
              }`}
            >
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : renderText(m.content)}
              {m.note && (
                <Link href="/aprobari" className="mt-2 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-900">
                  {m.note} →
                </Link>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-stone-100 px-4 py-2.5 text-sm text-stone-500">
              <span className="animate-pulse">Asistentul lucrează…</span>
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>
      <form
        className="flex items-end gap-2 border-t border-stone-100 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          rows={2}
          placeholder="Scrie un mesaj… (Enter trimite, Shift+Enter rând nou)"
          className="flex-1 resize-none rounded-lg border border-stone-200 p-2.5 text-sm focus:border-stone-400 focus:outline-none"
        />
        <button type="submit" disabled={pending || !input.trim()} className={button.primary}>
          Trimite
        </button>
        {messages.length > 0 && (
          <button type="button" disabled={pending} onClick={() => setMessages([])} className={button.ghost}>
            Conversație nouă
          </button>
        )}
      </form>
    </div>
  );
}
