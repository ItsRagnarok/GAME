"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { ChatReply } from "@/app/actions";
import type { ChatTurn, Created } from "@/lib/agent-runtime";
import { button } from "./ui";
import { CardSms } from "./sms";
import { bucatiSms } from "@/lib/sms";

type Msg = ChatTurn & { note?: string; error?: boolean };

/** Markdown minimal: paragrafe, liste, **îngroșat** și linkuri [text](url). */
/** Text de chat: **bold**, liste, [linkuri](https://…), adrese simple și poze ![descriere](https://…).
 *  `imageSrc` poate trece poza prin server (unele site-uri nu lasă afișarea directă). */
export function renderText(text: string, opts: { imageSrc?: (url: string) => string } = {}): ReactNode {
  const parti = bucatiSms(text);
  if (parti.length === 1 && parti[0].tip === "text") return renderMd(text, opts);
  return (
    <div className="space-y-2">
      {parti.map((b, i) => (b.tip === "sms" ? <CardSms key={i} {...b} /> : <Fragment key={i}>{renderMd(b.text, opts)}</Fragment>))}
    </div>
  );
}

function renderMd(text: string, opts: { imageSrc?: (url: string) => string }): ReactNode {
  const URL_RE = /(!\[[^\]]*\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s<>()]*[^\s<>().,;:!?"'”»])/g;
  const inline = (s: string) =>
    s.split(URL_RE).map((part, i) => {
      if (!part) return null;
      const img = part.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/);
      if (img)
        return (
          <a key={i} href={img[2]} target="_blank" rel="noreferrer noopener" className="my-1.5 block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={opts.imageSrc ? opts.imageSrc(img[2]) : img[2]}
              alt={img[1] || "Poză"}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="max-h-80 w-auto max-w-full rounded-xl bg-white/5 object-contain"
              onError={(e) => ((e.currentTarget.parentElement as HTMLElement).style.display = "none")}
            />
          </a>
        );
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
      const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (link)
        return (
          <a key={i} href={link[2]} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
            {link[1]}
          </a>
        );
      if (/^https?:\/\//.test(part))
        return (
          <a key={i} href={part} target="_blank" rel="noreferrer noopener" className="break-all underline underline-offset-2">
            {part.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
          </a>
        );
      return <Fragment key={i}>{part}</Fragment>;
    });
  const blocks: ReactNode[] = [];
  /** Rândurile listei de acum; `nr` = numărul scris de el (null = bulină). */
  let list: { nr: number | null; text: string }[] = [];
  const flush = () => {
    if (list.length) {
      const nr = list[0].nr !== null;
      const Lista = nr ? "ol" : "ul";
      blocks.push(
        <Lista key={blocks.length} className={`my-1 space-y-0.5 ${nr ? "list-decimal pl-6 marker:tabular-nums" : "list-disc pl-5"}`}>
          {list.map((li, i) => (
            <li key={i} {...(li.nr !== null ? { value: li.nr } : {})}>
              {inline(li.text)}
            </li>
          ))}
        </Lista>,
      );
      list = [];
    }
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:[-*•]|(\d{1,3})\.)\s+(.*)$/);
    if (m) {
      const nr = m[1] ? Number(m[1]) : null;
      // Buline printre numere: fiecare fel în lista lui, iar numerele merg mai departe.
      if (list.length && (list[0].nr === null) !== (nr === null)) flush();
      list.push({ nr, text: m[2] });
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

function createdNote(c: Created): string | undefined {
  const parts = [
    c.cereri && `${c.cereri === 1 ? "o cerere" : `${c.cereri} cereri`} în inbox`,
    c.predari && `${c.predari === 1 ? "o predare" : `${c.predari} predări`} în inbox`,
    c.ciorne && `${c.ciorne === 1 ? "un mesaj" : `${c.ciorne} mesaje`} de aprobat`,
    c.notite && `${c.notite === 1 ? "o notă reținută" : `${c.notite} note reținute`}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

export function Chat({
  send: sendAction,
  welcome,
  suggestions,
  storageKey,
  showCreated = false,
  agentName,
  className = "",
}: {
  send: (history: ChatTurn[]) => Promise<ChatReply>;
  welcome: string;
  suggestions: string[];
  storageKey: string;
  /** În chatul de test arătăm ce a pus agentul în inbox. Vizitatorii nu văd asta. */
  showCreated?: boolean;
  agentName: string;
  className?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) setMessages(JSON.parse(saved));
  }, [storageKey]);

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(messages));
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending, storageKey]);

  function send(text: string) {
    const content = text.trim();
    if (!content || pending) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    startTransition(async () => {
      const history = next.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
      const reply = await sendAction(history);
      setMessages((m) => [
        ...m,
        reply.ok
          ? { role: "assistant", content: reply.text, note: showCreated ? createdNote(reply.created) : undefined }
          : { role: "assistant", content: reply.text, error: true },
      ]);
    });
  }

  return (
    <div className={`flex min-h-0 flex-col rounded-xl border border-stone-200 bg-white ${className}`}>
      <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <div className="flex justify-start">
          <div className="max-w-[85%] rounded-2xl bg-stone-100 px-4 py-2.5 text-sm leading-relaxed text-stone-800">
            {renderText(welcome || "Salut!")}
          </div>
        </div>
        {messages.length === 0 && suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)} className={button.secondary}>
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user" ? "bg-stone-900 text-white" : m.error ? "bg-red-50 text-red-800" : "bg-stone-100 text-stone-800"
              }`}
            >
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : renderText(m.content)}
              {m.note && (
                <Link href="/inbox" className="mt-2 inline-block rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-900">
                  {m.note} →
                </Link>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-stone-100 px-4 py-2.5 text-sm text-stone-500">
              <span className="animate-pulse">{agentName} scrie…</span>
            </div>
          </div>
        )}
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
          aria-label="Mesaj"
          placeholder="Scrie un mesaj…"
          className="min-w-0 flex-1 resize-none rounded-lg border border-stone-200 p-2.5 text-sm focus:border-stone-400 focus:outline-none"
        />
        <div className="flex flex-col gap-1">
          <button type="submit" disabled={pending || !input.trim()} className={button.primary}>
            Trimite
          </button>
          {messages.length > 0 && (
            <button type="button" disabled={pending} onClick={() => setMessages([])} className={button.ghost}>
              Reîncepe
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
