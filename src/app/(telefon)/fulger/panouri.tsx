"use client";

// Meniul lateral și paginile din el: Personalizează și Conexiuni.

import { FULGER_APP, FULGER_MODEL } from "@/lib/identitate";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FOCUS, LENGTH, STYLE, TONE, type Profile } from "@/lib/fulger-profil";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

export type Page = "personalizare" | "chogni" | "conexiuni" | "nucleu" | "setari";

function useEscape(onClose: () => void, box: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, box]);
}

function Icon({ d, size = 22 }: { d: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {d}
    </svg>
  );
}

const ICONS = {
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  personalizare: (
    <>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </>
  ),
  chogni: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" />
    </>
  ),
  nucleu: (
    <>
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="5" cy="7" r="1.6" />
      <circle cx="19" cy="6" r="1.6" />
      <circle cx="6" cy="18" r="1.6" />
      <circle cx="18" cy="17" r="1.6" />
      <path d="M6.3 8l4 2.8M17.6 7.1l-4 3.4M7.3 16.9l3-3.3M16.6 16l-3-2.6" />
    </>
  ),
  conexiuni: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  setari: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
};

export type ConvItem = { id: "main" | "a2"; title: string; active: boolean; unread: boolean };

export function Menu(props: {
  onClose: () => void;
  onOpen: (p: Page) => void;
  convs: ConvItem[];
  onSwitch: (id: ConvItem["id"]) => void;
  /** null = nu se mai poate (are deja 2 sau Fulger scrie acum). */
  onNewConv: (() => void) | null;
  onDelete: (id: ConvItem["id"]) => void;
  busy: boolean;
  focusLabel: string;
  status: string;
}) {
  const box = useRef<HTMLElement>(null);
  const [confirm, setConfirm] = useState<ConvItem["id"] | null>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  useEscape(props.onClose, box);
  const item = (key: "chat" | Page, label: string, onClick: () => void, active = false) => (
    <button
      key={key}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-12 w-full items-center gap-3.5 rounded-[14px] px-3.5 text-left text-[16px] font-medium transition-colors ${
        active ? "bg-[#1E1E1D] text-[#F4F4F1]" : "text-[#CFCFC8] hover:bg-white/5"
      }`}
    >
      <span className={active ? "text-[#C6FF4A]" : "text-[#A3A39C]"}>
        <Icon d={ICONS[key]} />
      </span>
      {label}
    </button>
  );

  return (
    <div className="absolute inset-0 z-30">
      <button aria-label="Închide meniul" onClick={props.onClose} className="absolute inset-0 bg-black/60" />
      <nav
        ref={box}
        tabIndex={-1}
        aria-label="Meniu"
        className="fg-drawer absolute inset-y-0 left-0 flex w-[304px] max-w-[85%] flex-col border-r border-[#222220] bg-[#121211] pt-[max(20px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] outline-none"
      >
        <div className="flex items-center gap-3 px-5 pb-5">
          <div className="grid size-11 place-items-center rounded-[14px] border border-[#2A2A28] bg-[#0E0E0D] text-[#C6FF4A]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={BOLT} />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-[18px] leading-tight font-semibold">Fulger</p>
            <p className="truncate text-[13px] text-[#A3A39C]">{props.focusLabel}</p>
          </div>
        </div>

        <div className="px-4 pb-3">
          <p className="mb-2 px-1 text-[12px] font-semibold tracking-wide text-[#8C8C85] uppercase">Conversații</p>
          <ul className="flex flex-col gap-1.5">
            {props.convs.map((c, i) => (
              <li key={c.id} className={`rounded-[14px] border ${c.active ? "border-[#C6FF4A]/45 bg-[#1A1A19]" : "border-[#222220]"}`}>
                {confirm === c.id ? (
                  <div className="flex flex-col gap-2 p-3">
                    <p className="text-[14px] leading-snug">Ștergi conversația? Se șterge tot din ea, și din memoria lui.</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setConfirm(null);
                          props.onDelete(c.id);
                        }}
                        className="min-h-11 flex-1 rounded-xl bg-[#FF8A7A] text-[14px] font-semibold text-[#0E0E0D]"
                      >
                        Da, șterge
                      </button>
                      <button onClick={() => setConfirm(null)} className="min-h-11 flex-1 rounded-xl border border-[#2A2A28] text-[14px] font-medium">
                        Renunță
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center">
                    <button
                      onClick={() => (c.active ? props.onClose() : props.onSwitch(c.id))}
                      disabled={props.busy && !c.active}
                      aria-current={c.active ? "true" : undefined}
                      className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 px-3 text-left disabled:opacity-50"
                    >
                      <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${c.active ? "bg-[#C6FF4A] text-[#0E0E0D]" : "bg-[#242422] text-[#CFCFC8]"}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.title}</span>
                      {c.unread && <span aria-label="Mesaj nou" className="size-2.5 shrink-0 rounded-full bg-[#C6FF4A]" />}
                    </button>
                    <button
                      onClick={() => setConfirm(c.id)}
                      disabled={props.busy}
                      aria-label={`Șterge conversația ${i + 1}`}
                      className="grid size-11 shrink-0 place-items-center text-[#8C8C85] hover:text-[#FF8A7A] disabled:opacity-40"
                    >
                      <Icon size={19} d={<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {props.onNewConv ? (
            <button
              onClick={props.onNewConv}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#C6FF4A] text-[15px] font-semibold text-[#0E0E0D]"
            >
              <Icon d={<path d="M12 5v14M5 12h14" />} size={20} />
              Conversație nouă
            </button>
          ) : (
            props.convs.length >= 2 && <p className="mt-2 px-1 text-[12px] leading-snug text-[#8C8C85]">Poți avea cel mult 2 conversații. Șterge una ca să începi alta.</p>
          )}
        </div>

        <div className="flex flex-col gap-1 px-3">
          {item("chat", "Chat", props.onClose, true)}
          {item("personalizare", "Personalizează", () => props.onOpen("personalizare"))}
          {item("chogni", "Chogni", () => props.onOpen("chogni"))}
          {item("nucleu", "Nucleu memorie", () => props.onOpen("nucleu"))}
          {item("conexiuni", "Conexiuni", () => props.onOpen("conexiuni"))}
          {item("setari", "Setări", () => props.onOpen("setari"))}
        </div>

        <div className="mt-auto px-3 pb-4">
          <button
            onClick={async () => {
              if (!confirmOut) return setConfirmOut(true);
              await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
              location.replace("/fulger/intra");
            }}
            className={`flex min-h-12 w-full items-center gap-3.5 rounded-[14px] px-3.5 text-left text-[16px] font-medium transition-colors hover:bg-white/5 ${
              confirmOut ? "text-[#FF8A7A]" : "text-[#CFCFC8]"
            }`}
          >
            <span className={confirmOut ? "text-[#FF8A7A]" : "text-[#A3A39C]"}>
              <Icon d={<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" />} />
            </span>
            {confirmOut ? "Atinge din nou ca să ieși" : "Ieși din cont"}
          </button>
        </div>

        <p className="flex items-center gap-2 px-5 text-[13px] text-[#8A8A83]">
          <span className="size-2 rounded-full bg-[#C6FF4A]" aria-hidden />
          {props.status}
        </p>
        {/* Versiunea curentă; se schimbă singură la fiecare versiune nouă (din package.json). */}
        <p className="mt-1.5 px-5 text-xs text-[#6E6E68] tabular-nums">Aplicația {FULGER_APP} · Model {FULGER_MODEL}</p>
      </nav>
    </div>
  );
}

function PageShell(props: { title: string; onBack: () => void; children: ReactNode; footer?: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEscape(props.onBack, box);
  return (
    <section
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={props.title}
      className="fg-page absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#0E0E0D] outline-none"
    >
      <header className="flex items-center gap-2 border-b border-[#222220] pt-[max(12px,env(safe-area-inset-top))] pr-3 pb-3 pl-2">
        <button onClick={props.onBack} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <Icon d={<path d="M15 5l-7 7 7 7" />} />
        </button>
        <h2 className="text-xl font-semibold">{props.title}</h2>
      </header>
      <div className="min-h-0 w-full flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-[18px] pt-5 pb-6">{props.children}</div>
      {props.footer}
    </section>
  );
}

const fieldCls =
  "w-full resize-none rounded-2xl border border-[#2A2A28] bg-[#171716] px-3.5 py-3 text-base leading-[1.45] text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[#C6FF4A] focus:outline-none";

function Label({ title, hint, id }: { title: string; hint: string; id?: string }) {
  return (
    <>
      <p id={id} className="mb-1 text-base font-semibold">
        {title}
      </p>
      <p className="mb-3 text-[13px] leading-snug text-[#A3A39C]">{hint}</p>
    </>
  );
}

function Segment<T extends { id: string; label: string }>(props: { list: readonly T[]; value: string; onPick: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={props.label} className="flex gap-1 rounded-2xl bg-[#171716] p-1">
      {props.list.map((o) => {
        const on = o.id === props.value;
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={on}
            onClick={() => props.onPick(o.id)}
            className={`min-h-11 flex-1 rounded-xl text-sm font-medium transition-colors ${on ? "bg-[#C6FF4A] text-[#0E0E0D]" : "text-[#CFCFC8] hover:bg-white/5"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Comutator simplu (pornit/oprit). */
function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${on ? "bg-[#C6FF4A]" : "bg-[#3A3A38]"}`}
    >
      <span className={`absolute top-[3px] size-[26px] rounded-full transition-[left] duration-200 ${on ? "left-[23px] bg-[#0E0E0D]" : "left-[3px] bg-[#CFCFC8]"}`} />
    </button>
  );
}

/** Ce a prins Fulger din felul tău de a vorbi, cu buton de „uită tot”. */
function Learned() {
  const [list, setList] = useState<string[] | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    fetch("/api/fulger/stil")
      .then((r) => (r.ok ? r.json() : { list: [] }))
      .then((d) => setList(Array.isArray(d.list) ? d.list : []))
      .catch(() => setList([]));
  }, []);
  if (!list) return null;
  if (!list.length) return <p className="mt-3 text-[13px] text-[#8C8C85]">Încă n-a prins nimic. Vorbiți puțin și începe să sune ca tine.</p>;
  return (
    <div className="mt-3 rounded-2xl border border-[#222220] bg-[#0E0E0D] p-3.5">
      <p className="mb-2 text-[13px] font-semibold text-[#CFCFC8]">Ce a prins până acum</p>
      <ul className="flex flex-col gap-1.5 text-[13px] leading-snug text-[#A3A39C]">
        {list.slice(0, 8).map((t) => (
          <li key={t} className="flex gap-2">
            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-[#C6FF4A]" />
            <span className="min-w-0 break-words">{t}</span>
          </li>
        ))}
      </ul>
      <button
        onClick={async () => {
          if (!sure) return setSure(true);
          const r = await fetch("/api/fulger/stil", { method: "DELETE" }).catch(() => null);
          if (r?.ok) setList([]);
          setSure(false);
        }}
        className="mt-2 min-h-11 text-[13px] font-medium text-[#FF8A7A]"
      >
        {sure ? "Sigur? Atinge din nou" : "Uită tot ce a învățat"}
      </button>
    </div>
  );
}

export function Personalize(props: { profile: Profile; onSave: (p: Profile) => void; onBack: () => void }) {
  const [p, setP] = useState(props.profile);
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const focus = FOCUS.find((f) => f.id === p.focus) ?? FOCUS[0];
  const changed = JSON.stringify(p) !== JSON.stringify(props.profile);

  return (
    <PageShell
      title="Personalizează"
      onBack={props.onBack}
      footer={
        <div className="border-t border-[#222220] px-[18px] pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          <button
            onClick={() => props.onSave(p)}
            disabled={!changed}
            className="min-h-[50px] w-full rounded-2xl bg-[#C6FF4A] text-base font-semibold text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
          >
            {changed ? "Salvează" : "Salvat"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-7">
        <section className="rounded-[18px] border border-[#C6FF4A]/30 bg-[#141413] p-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">Învață cum vorbești</p>
              <p className="mt-1 text-[13px] leading-snug text-[#A3A39C]">
                Fulger se personalizează singur după cum vorbești cu el: preia tonul tău, cuvintele tale, cât de scurt scrii și felul în care
                reacționezi. Cu cât vorbiți mai mult, cu atât sună mai mult ca tine.
              </p>
            </div>
            <Toggle on={p.invata !== false} onChange={() => set({ invata: p.invata === false })} label="Învață cum vorbești" />
          </div>
          {p.invata !== false ? <Learned /> : <p className="mt-3 text-[13px] text-[#8C8C85]">Oprit: nu mai învață și nu folosește ce a prins.</p>}
        </section>

        <section>
          <Label id="fg-focus" title="Pe ce e specializat" hint={focus.hint} />
          <div role="radiogroup" aria-labelledby="fg-focus" className="flex flex-wrap gap-2">
            {FOCUS.map((f) => {
              const on = f.id === p.focus;
              return (
                <button
                  key={f.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ focus: f.id })}
                  className={`min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                    on ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#2A2A28] bg-[#171716] text-[#F4F4F1]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </section>

        <label className="block">
          <Label title="Despre tine" hint="Ce vrei să știe despre tine, ca să nu-i explici de fiecare dată." />
          <textarea
            rows={3}
            maxLength={1500}
            value={p.about}
            onChange={(e) => set({ about: e.target.value })}
            placeholder="Ex: Mă numesc Andrei, am o firmă de instalații electrice și lucrez mult pe teren."
            className={fieldCls}
          />
        </label>

        <section>
          <Label title="Cum îți răspunde" hint="Lungime" />
          <Segment list={LENGTH} value={p.length} onPick={(id) => set({ length: id })} label="Lungime" />
          <p className="mt-4 mb-3 text-[13px] text-[#A3A39C]">Ton</p>
          <Segment list={TONE} value={p.tone} onPick={(id) => set({ tone: id })} label="Ton" />
        </section>

        <section>
          <Label title="Stilul meu" hint="Scrie cum ai zice tu. Fulger o să vorbească exact așa, ca tine." />
          <div className="flex flex-col gap-4">
            {STYLE.map((st) => (
              <label key={st.id} className="block">
                <span className="mb-1.5 block text-sm font-medium text-[#F4F4F1]">{st.label}</span>
                <span className="mb-2 block text-[12px] text-[#8C8C85]">{st.hint}</span>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={p.style?.[st.id] ?? ""}
                  onChange={(e) => set({ style: { ...p.style, [st.id]: e.target.value } })}
                  placeholder={st.ex}
                  className={fieldCls}
                />
              </label>
            ))}
          </div>
        </section>

        <label className="block">
          <Label title="Altceva" hint="Orice regulă a ta, cu vorbele tale." />
          <textarea
            rows={3}
            maxLength={1500}
            value={p.extra}
            onChange={(e) => set({ extra: e.target.value })}
            placeholder="Ex: Spune-mi pe nume. Când îți cer o ofertă, dă-mi direct prețul."
            className={fieldCls}
          />
        </label>
      </div>
    </PageShell>
  );
}

type Status = { chatgpt: boolean; calendar: boolean; notion: boolean; calendarEmail: string | null };
type Key = "claude" | "gmail" | keyof Omit<Status, "calendarEmail">;

const SERVICES: { key: Key; name: string; text: string; icon: ReactNode }[] = [
  {
    key: "claude",
    name: FULGER_MODEL,
    text: "Modelul lui Fulger. Mereu pornit.",
    icon: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M5.6 18.4l2.9-2.9M15.5 8.5l2.9-2.9" />,
  },
  {
    key: "chatgpt",
    name: "ChatGPT",
    text: "Îl poate întreba și pe el, când îi ceri.",
    icon: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M8.5 12h7M12 8.5v7" />
      </>
    ),
  },
  {
    key: "gmail",
    name: "Gmail",
    text: "Îți citește mailurile și scrie răspunsuri.",
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="M3.5 6.5 12 13l8.5-6.5" />
      </>
    ),
  },
  {
    key: "calendar",
    name: "Google Calendar",
    text: "Îți vede programul și pune întâlniri.",
    icon: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2.5" />
        <path d="M4 10h16M9 3v4M15 3v4" />
      </>
    ),
  },
  {
    key: "notion",
    name: "Notion",
    text: "Îți citește și îți scrie notițele.",
    icon: (
      <>
        <rect x="5" y="4" width="14" height="16" rx="2" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </>
    ),
  },
];

type GoogleSt = { pornit: boolean; conectat?: boolean; email?: string | null; gmail?: boolean; calendar?: boolean; paza?: boolean };

const GOOGLE_MSG: Record<string, string> = {
  ok: "Gata, Gmail și Calendar sunt conectate.",
  partial: "S-a conectat, dar n-ai bifat tot. Conectează din nou și lasă bifate Gmail și Calendar.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă.",
  oprit: "Conectarea cu Google nu e pornită încă.",
};

export function Connections(props: { onBack: () => void }) {
  const [st, setSt] = useState<Status | null>(null);
  const [g, setG] = useState<GoogleSt | null>(null);
  const [gMsg, setGMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const loadG = () =>
    fetch("/api/fulger/google", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setG)
      .catch(() => {});
  useEffect(() => {
    fetch("/api/fulger/conexiuni")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSt)
      .catch(() => {});
    void loadG();
    // Din aplicație, Google se deschide în browserul telefonului: când revii, reîncarcă starea.
    const onBack = () => document.visibilityState === "visible" && void loadG();
    document.addEventListener("visibilitychange", onBack);
    const r = new URLSearchParams(location.search).get("google");
    if (r) {
      setGMsg(GOOGLE_MSG[r] ?? "");
      history.replaceState(null, "", location.pathname);
    }
    return () => document.removeEventListener("visibilitychange", onBack);
  }, []);

  const gOn = !!g?.conectat;
  const paza = async (on: boolean) => {
    setG((v) => (v ? { ...v, paza: on } : v));
    await fetch("/api/fulger/google", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ paza: on }) }).catch(() => {});
  };
  const scoate = async () => {
    setBusy(true);
    await fetch("/api/fulger/google", { method: "DELETE" }).catch(() => {});
    await loadG();
    setBusy(false);
    setGMsg("Google a fost deconectat.");
  };

  return (
    <PageShell title="Conexiuni" onBack={props.onBack}>
      <p className="mb-5 text-[14px] leading-snug text-[#A3A39C]">
        Aplicațiile pe care Fulger le folosește singur când îi ceri ceva.
      </p>
      {gMsg && <p className="mb-4 rounded-2xl border border-[#2A2A28] bg-[#171716] px-3.5 py-3 text-[13px] leading-snug text-[#CFCFC8]">{gMsg}</p>}

      <div className={`mb-2.5 rounded-[18px] border p-3.5 ${gOn ? "border-[#C6FF4A]/40 bg-[#151A0A]" : "border-[#222220] bg-[#141413]"}`}>
        <div className="flex items-center gap-3.5">
          <span className={`grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#1E1E1D] ${gOn ? "text-[#C6FF4A]" : "text-[#CFCFC8]"}`}>
            <Icon d={SERVICES.find((x) => x.key === "gmail")!.icon} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Gmail și Google Calendar</p>
            <p className="text-[13px] leading-snug text-[#A3A39C]">
              {gOn
                ? `Conectat${g?.email ? `: ${g.email}` : ""}${g?.gmail === false ? " · doar Calendar (contul ăsta n-are Gmail)" : ""}`
                : "Îți citește mailurile, îți vede programul și pune întâlniri."}
            </p>
          </div>
          {gOn ? (
            <span className="rounded-full bg-[#C6FF4A]/12 px-3 py-1.5 text-[13px] font-semibold text-[#C6FF4A]">Activ</span>
          ) : g?.pornit ? (
            <a
              href="/api/fulger/google/conecteaza"
              onClick={async (e) => {
                // În aplicație, Google se deschide în browserul telefonului (în aplicație Google nu dă voie).
                if (!/FulgerApp\//.test(navigator.userAgent)) return;
                e.preventDefault();
                const r = await fetch("/api/fulger/google/conecteaza?json=1", { cache: "no-store" }).then((x) => x.json()).catch(() => null);
                if (r?.url) location.href = r.url;
              }}
              className="grid min-h-11 shrink-0 place-items-center rounded-full bg-[#C6FF4A] px-4 text-[13px] font-bold text-[#0E0E0D]">
              Conectează
            </a>
          ) : (
            <span className="rounded-full bg-[#3A2A10] px-2.5 py-1 text-[11px] font-semibold text-[#FFB547]">Urmează</span>
          )}
        </div>
        {gOn && (
          <div className="mt-3.5 flex flex-col gap-3 border-t border-[#2A2A28] pt-3.5">
            <label className="flex items-center justify-between gap-3">
              <span className="text-[14px] leading-snug">
                Spune-mi când vine un mail important
                <span className="block text-[12px] text-[#8A8A83]">Se uită la 15 minute. Reclamele și newsletterele nu le zice.</span>
              </span>
              <input type="checkbox" checked={!!g?.paza} onChange={(e) => void paza(e.target.checked)} className="size-5 shrink-0 accent-[#C6FF4A]" />
            </label>
            <p className="text-[12px] leading-snug text-[#8A8A83]">
              Îl poți întreba de mailuri și de program și în chat, și la telefon. Mailurile doar le citește, nu trimite și nu șterge nimic.
            </p>
            <button type="button" disabled={busy} onClick={() => void scoate()} className="self-start text-[13px] font-semibold text-[#FF9C8F] disabled:opacity-50">
              Deconectează Google
            </button>
          </div>
        )}
      </div>

      <MailFirma />

      <ul className="flex flex-col gap-2.5">
        {SERVICES.filter((s) => s.key !== "gmail" && s.key !== "calendar").map((s) => {
          const on = s.key === "claude" || !!st?.[s.key as keyof Status];
          return (
            <li key={s.key} className="rounded-[18px] border border-[#222220] bg-[#141413] p-3.5">
              <div className="flex items-center gap-3.5">
                <span className={`grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#1E1E1D] ${on ? "text-[#C6FF4A]" : "text-[#CFCFC8]"}`}>
                  <Icon d={s.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 font-semibold">
                    {s.name}
                    {!on && <span className="rounded-full bg-[#3A2A10] px-2 py-0.5 text-[11px] font-semibold text-[#FFB547]">Urmează</span>}
                  </p>
                  <p className="text-[13px] leading-snug text-[#A3A39C]">{s.text}</p>
                </div>
                {on && <span className="rounded-full bg-[#C6FF4A]/12 px-3 py-1.5 text-[13px] font-semibold text-[#C6FF4A]">Activ</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}

type MailSt = { pornit: boolean; conectat?: boolean; email?: string | null; server?: string | null; paza?: boolean };

/** Mailul de firmă (IMAP): adresă și parolă, pe serverul firmei. */
function MailFirma() {
  const [m, setM] = useState<MailSt | null>(null);
  const [deschis, setDeschis] = useState(false);
  const [email, setEmail] = useState("");
  const [parola, setParola] = useState("");
  const [server, setServer] = useState("");
  const [avansat, setAvansat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = () =>
    fetch("/api/fulger/mail", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setM)
      .catch(() => {});
  useEffect(() => {
    void load();
  }, []);
  if (!m?.pornit) return null;
  const on = !!m.conectat;

  const conecteaza = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const r = await fetch("/api/fulger/mail", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, parola, server: avansat ? server : "" }),
    })
      .then((x) => x.json())
      .catch(() => null);
    setBusy(false);
    if (!r?.ok) {
      setMsg(r?.mesaj ?? "N-a mers. Mai încearcă.");
      if (/server/i.test(r?.mesaj ?? "")) setAvansat(true);
      return;
    }
    setParola("");
    setDeschis(false);
    setMsg("Gata, mailul e conectat.");
    void load();
  };
  const paza = async (v: boolean) => {
    setM((x) => (x ? { ...x, paza: v } : x));
    await fetch("/api/fulger/mail", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ paza: v }) }).catch(() => {});
  };
  const scoate = async () => {
    setBusy(true);
    await fetch("/api/fulger/mail", { method: "DELETE" }).catch(() => {});
    await load();
    setBusy(false);
    setMsg("Mailul a fost deconectat.");
  };

  return (
    <div className={`mb-2.5 rounded-[18px] border p-3.5 ${on ? "border-[#C6FF4A]/40 bg-[#151A0A]" : "border-[#222220] bg-[#141413]"}`}>
      <div className="flex items-center gap-3.5">
        <span className={`grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#1E1E1D] ${on ? "text-[#C6FF4A]" : "text-[#CFCFC8]"}`}>
          <Icon
            d={
              <>
                <rect x="3" y="5" width="18" height="14" rx="2.5" />
                <path d="M3.5 6.5 12 13l8.5-6.5" />
                <path d="M16 16h3" />
              </>
            }
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Mail de firmă</p>
          <p className="truncate text-[13px] leading-snug text-[#A3A39C]">{on ? `Conectat: ${m.email}` : "Adresa ta de firmă (ex. nume@firma.ro), cu parola."}</p>
        </div>
        {on ? (
          <span className="rounded-full bg-[#C6FF4A]/12 px-3 py-1.5 text-[13px] font-semibold text-[#C6FF4A]">Activ</span>
        ) : (
          !deschis && (
            <button type="button" onClick={() => setDeschis(true)} className="grid min-h-11 shrink-0 place-items-center rounded-full bg-[#C6FF4A] px-4 text-[13px] font-bold text-[#0E0E0D]">
              Conectează
            </button>
          )
        )}
      </div>
      {msg && <p className="mt-3 text-[13px] leading-snug text-[#CFCFC8]">{msg}</p>}
      {!on && deschis && (
        <form onSubmit={conecteaza} className="mt-3.5 flex flex-col gap-2.5 border-t border-[#2A2A28] pt-3.5">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nume@firma.ro" className={fieldCls} />
          <input type="password" required autoComplete="current-password" value={parola} onChange={(e) => setParola(e.target.value)} placeholder="Parola mailului" className={fieldCls} />
          {avansat ? (
            <input value={server} onChange={(e) => setServer(e.target.value)} placeholder="Server (ex. mail.firma.ro)" className={fieldCls} />
          ) : (
            <button type="button" onClick={() => setAvansat(true)} className="self-start text-[12.5px] text-[#8A8A83]">
              Știu serverul de mail
            </button>
          )}
          <p className="text-[12px] leading-snug text-[#8A8A83]">Parola stă criptată și o folosește doar Fulger, ca să-ți citească mailurile. Nu trimite și nu șterge nimic.</p>
          <div className="flex items-center gap-3">
            <button disabled={busy} className="grid min-h-11 place-items-center rounded-full bg-[#C6FF4A] px-5 text-[14px] font-bold text-[#0E0E0D] disabled:opacity-50">
              {busy ? "Verific…" : "Conectează"}
            </button>
            <button type="button" onClick={() => setDeschis(false)} className="text-[13px] text-[#8A8A83]">
              Renunță
            </button>
          </div>
        </form>
      )}
      {on && (
        <div className="mt-3.5 flex flex-col gap-3 border-t border-[#2A2A28] pt-3.5">
          <label className="flex items-center justify-between gap-3">
            <span className="text-[14px] leading-snug">
              Spune-mi când vine un mail important
              <span className="block text-[12px] text-[#8A8A83]">Se uită la 15 minute. Reclamele și newsletterele nu le zice.</span>
            </span>
            <input type="checkbox" checked={!!m.paza} onChange={(e) => void paza(e.target.checked)} className="size-5 shrink-0 accent-[#C6FF4A]" />
          </label>
          <button type="button" disabled={busy} onClick={() => void scoate()} className="self-start text-[13px] font-semibold text-[#FF9C8F] disabled:opacity-50">
            Deconectează mailul
          </button>
        </div>
      )}
    </div>
  );
}

const FEL = [
  { id: "idei", label: "Idei" },
  { id: "intrebari", label: "Întrebări" },
  { id: "amandoua", label: "Amândouă" },
] as const;

const MOD = [
  { id: "ora", label: "La o oră" },
  { id: "interval", label: "Din când în când" },
] as const;

const ORE = [1, 2, 3, 4, 6, 8, 12] as const;

const TACERE = [
  { id: "0", label: "Nu" },
  { id: "120", label: "2 min" },
  { id: "600", label: "10 min" },
  { id: "3600", label: "1 oră" },
] as const;

export type ChogniForm = {
  on: boolean;
  mod: "ora" | "interval";
  ora: string;
  ore: number;
  /** Îți scrie și când taci: după câte secunde (0 = nu). */
  tacere: number;
  subiect: string;
  conv: "" | "main" | "a2";
  scrieIn: "main" | "a2";
  fel: string;
  /** Te poate suna el. */
  suna: boolean;
};

export const CHOGNI_UI_DEFAULT: ChogniForm = { on: false, mod: "interval", ora: "08:30", ore: 1, tacere: 600, subiect: "", conv: "", scrieIn: "main", fel: "amandoua", suna: false };

export function cleanChogniForm(d: unknown): ChogniForm {
  const r = (d ?? {}) as Partial<ChogniForm>;
  return {
    on: r.on === true,
    mod: r.mod === "ora" ? "ora" : "interval",
    ora: typeof r.ora === "string" && /^\d\d:\d\d$/.test(r.ora) ? r.ora : "08:30",
    ore: (ORE as readonly number[]).includes(Number(r.ore)) ? Number(r.ore) : 1,
    tacere: [0, 120, 600, 3600].includes(Number(r.tacere)) ? Number(r.tacere) : 600,
    subiect: typeof r.subiect === "string" ? r.subiect : "",
    conv: r.conv === "main" || r.conv === "a2" ? r.conv : "",
    scrieIn: r.scrieIn === "a2" ? "a2" : "main",
    fel: r.fel === "idei" || r.fel === "intrebari" ? r.fel : "amandoua",
    suna: r.suna === true,
  };
}

type Citeste = "tot" | "subiect" | "conv";

/**
 * Chogni: comutatorul mare pentru tot ce-ți scrie Fulger singur.
 * Se trezește la o oră sau din câte în câte ore, citește tot, un subiect sau o conversație, și vine cu idei sau întrebări.
 */
export function Chogni(props: {
  onBack: () => void;
  getSub: () => Promise<unknown>;
  profile: Profile;
  /** Conversațiile existente (cel mult 2) și cea deschisă acum. */
  convs: ConvItem[];
  value: ChogniForm;
  onSaved: (f: ChogniForm) => void;
  onMessage: (text: string, conv: "main" | "a2") => void;
}) {
  const [saved, setSaved] = useState<ChogniForm>(props.value);
  const [f, setF] = useState<ChogniForm>(props.value);
  const [cit, setCit] = useState<Citeste>(props.value.conv && props.convs.length > 1 ? "conv" : props.value.subiect ? "subiect" : "tot");
  const [busy, setBusy] = useState<"" | "save" | "try">("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const set = (patch: Partial<ChogniForm>) => setF((x) => ({ ...x, ...patch }));
  const two = props.convs.length > 1;
  const activeConv = props.convs.find((c) => c.active)?.id ?? "main";

  useEffect(() => {
    fetch("/api/fulger/chogni")
      .then((r) => (r.ok ? r.json() : r.json().then((d) => Promise.reject(d?.error))))
      .then((d) => {
        const v = cleanChogniForm(d);
        if (v.conv && !props.convs.some((c) => c.id === v.conv)) v.conv = "";
        setF(v);
        setSaved(v);
        setCit(v.conv && props.convs.length > 1 ? "conv" : v.subiect ? "subiect" : "tot");
      })
      .catch((e) => setErr(typeof e === "string" ? e : "Nu am putut încărca setările."));
    // doar la deschidere
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickedConv = cit === "conv" && two ? f.conv || activeConv : "";
  const form: ChogniForm = {
    ...f,
    subiect: cit === "subiect" ? f.subiect.trim() : "",
    conv: pickedConv,
    scrieIn: pickedConv || (f.conv === "" ? f.scrieIn : activeConv),
  };
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const when = form.mod === "interval" ? `din ${form.ore} în ${form.ore} ${form.ore === 1 ? "oră" : "ore"}` : `zilnic la ${form.ora}`;

  async function think(v: ChogniForm) {
    const r = await fetch("/api/fulger/chogni/acum", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(v),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d?.error || "Nu a mers acum.");
    if (d.scrie && d.mesaj) {
      props.onMessage(d.mesaj, d.conv === "a2" ? "a2" : "main");
      return "Ți-a scris în chat.";
    }
    return d.motiv === "gol" ? "Încă nu aveți o conversație. Vorbește puțin cu Fulger întâi." : "Acum n-a găsit nimic nou de spus.";
  }

  async function save() {
    setBusy("save");
    setErr("");
    setNote("");
    const v = { ...form, scrieIn: form.conv || activeConv };
    const starting = v.on && (!saved.on || v.mod !== saved.mod || v.ora !== saved.ora || v.ore !== saved.ore);
    try {
      const sub = v.on ? await props.getSub().catch(() => null) : null;
      const r = await fetch("/api/fulger/chogni", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...v, sub, profile: props.profile }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error || "Nu am putut salva.");
      setSaved(v);
      setF(v);
      props.onSaved(v);
      if (!v.on) {
        setNote("Chogni e oprit. Fulger nu-ți mai scrie singur.");
        return;
      }
      const bell = d.notificari ? "" : " Pornește notificările din Setări ca să afli când îți scrie.";
      // pornește de acum: prima privire o face pe loc, nu de mâine
      if (starting) {
        setBusy("try");
        setNote("Pornit. Se uită acum prima dată…");
        const first = await think(v).catch(() => "");
        setNote(`Pornit, ${when}. ${first}${bell}`.trim());
      } else setNote(`Salvat. Se trezește ${when}.${bell}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nu am putut salva.");
    } finally {
      setBusy("");
    }
  }

  async function tryNow() {
    setBusy("try");
    setErr("");
    setNote("");
    try {
      setNote(await think({ ...form, scrieIn: form.conv || activeConv }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nu a mers acum.");
    } finally {
      setBusy("");
    }
  }

  return (
    <PageShell
      title="Chogni"
      onBack={props.onBack}
      footer={
        <div className="flex flex-col gap-2 border-t border-[#222220] px-[18px] pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
          {(note || err) && (
            <p role="status" className={`text-center text-[13px] leading-snug ${err ? "text-[#FF8A7A]" : "text-[#C6FF4A]"}`}>
              {err || note}
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={tryNow}
              disabled={!!busy}
              className="min-h-[50px] flex-1 rounded-2xl border border-[#2A2A28] text-[15px] font-semibold text-[#F4F4F1] disabled:text-[#8A8A83]"
            >
              {busy === "try" ? "Se gândește…" : "Încearcă acum"}
            </button>
            <button
              onClick={save}
              disabled={!!busy || !changed || (cit === "subiect" && !f.subiect.trim())}
              className="min-h-[50px] flex-1 rounded-2xl bg-[#C6FF4A] text-[15px] font-semibold text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
            >
              {busy === "save" ? "Salvez…" : changed ? "Salvează" : "Salvat"}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex min-w-0 flex-col gap-7">
        <div className="flex items-center gap-3 rounded-[18px] border border-[#222220] bg-[#141413] p-4">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{f.on ? "Pornit" : "Oprit"}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-[#A3A39C]">
              {f.on
                ? `Se trezește ${when} și îți scrie singur.`
                : "Fulger nu-ți scrie și nu te sună niciodată singur. Îți răspunde doar când îi scrii tu."}
            </p>
          </div>
          <Toggle on={f.on} onChange={() => set({ on: !f.on })} label="Chogni pornit" />
        </div>

        {f.on && (
          <>
            <section className="min-w-0">
              <Label title="Când se trezește" hint={f.mod === "ora" ? "O dată pe zi, la ora pe care o alegi (ora României)." : "Din câte în câte ore. Pornește de acum."} />
              <Segment label="Când se trezește" list={MOD} value={f.mod} onPick={(id) => set({ mod: id as ChogniForm["mod"] })} />
              {f.mod === "ora" ? (
                <input
                  type="time"
                  value={f.ora}
                  onChange={(e) => e.target.value && set({ ora: e.target.value })}
                  aria-label="Ora"
                  className="mt-3 block min-h-12 w-full max-w-full min-w-0 appearance-none rounded-2xl border border-[#2A2A28] bg-[#171716] px-4 text-base text-[#F4F4F1] [color-scheme:dark] outline-none focus:border-[#C6FF4A]"
                />
              ) : (
                <div role="radiogroup" aria-label="La câte ore" className="mt-3 grid grid-cols-4 gap-2">
                  {ORE.map((h) => {
                    const on = f.ore === h;
                    return (
                      <button
                        key={h}
                        role="radio"
                        aria-checked={on}
                        onClick={() => set({ ore: h })}
                        className={`min-h-11 rounded-xl border text-sm font-medium ${on ? "border-[#C6FF4A] bg-[#C6FF4A] text-[#0E0E0D]" : "border-[#2A2A28] bg-[#171716] text-[#F4F4F1]"}`}
                      >
                        {h === 1 ? "1 oră" : `${h} ore`}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="min-w-0">
              <Label title="Ce citește" hint={cit === "tot" ? "Tot ce ați vorbit. De regulă pornește de la ce ați discutat ultima dată." : cit === "subiect" ? "Doar ce ține de subiectul ăsta." : "Doar conversația aleasă. Îți scrie tot acolo."} />
              <Segment
                label="Ce citește"
                list={two ? [{ id: "tot", label: "Tot" }, { id: "subiect", label: "Un subiect" }, { id: "conv", label: "O conversație" }] : [{ id: "tot", label: "Tot" }, { id: "subiect", label: "Un subiect" }]}
                value={cit}
                onPick={(id) => setCit(id as Citeste)}
              />
              {cit === "subiect" && (
                <input
                  value={f.subiect}
                  onChange={(e) => set({ subiect: e.target.value.slice(0, 120) })}
                  placeholder="ex: sala, banii, mutarea"
                  aria-label="Subiectul"
                  className="mt-3 block min-h-12 w-full min-w-0 rounded-2xl border border-[#2A2A28] bg-[#171716] px-4 text-base text-[#F4F4F1] placeholder:text-[#6E6E68] outline-none focus:border-[#C6FF4A]"
                />
              )}
              {cit === "conv" && two && (
                <div role="radiogroup" aria-label="Conversația" className="mt-3 flex flex-col gap-2">
                  {props.convs.map((c, i) => {
                    const on = (f.conv || activeConv) === c.id;
                    return (
                      <button
                        key={c.id}
                        role="radio"
                        aria-checked={on}
                        onClick={() => set({ conv: c.id })}
                        className={`flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border px-3.5 text-left ${on ? "border-[#C6FF4A] bg-[#C6FF4A]/10" : "border-[#2A2A28] bg-[#171716]"}`}
                      >
                        <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${on ? "bg-[#C6FF4A] text-[#0E0E0D]" : "bg-[#242422] text-[#CFCFC8]"}`}>{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-[15px]">{c.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="min-w-0">
              <Label title="Cu ce vine" hint="Idei noi (și din trecut, dacă merită), întrebări despre ce-ai rezolvat, sau amândouă." />
              <Segment label="Cu ce vine" list={FEL} value={f.fel} onPick={(id) => set({ fel: id })} />
            </section>

            <section className="min-w-0">
              <Label title="Și când taci" hint={f.tacere ? "Dacă nu-i mai răspunzi atâta timp, decide singur dacă merită să-ți scrie." : "Nu-ți scrie când taci, doar la orele de mai sus."} />
              <Segment label="Și când taci" list={TACERE} value={String(f.tacere)} onPick={(id) => set({ tacere: Number(id) })} />
            </section>

            <div className="flex items-center gap-3 rounded-[18px] border border-[#222220] bg-[#141413] p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Te poate suna el</p>
                <p className="mt-0.5 text-[13px] leading-snug text-[#A3A39C]">
                  Doar când chiar are ceva de spus, între 9 și 21, cel mult o dată pe zi. Niciodată noaptea și niciodată cât ești în aplicație.
                </p>
              </div>
              <Toggle on={f.suna} onChange={() => set({ suna: !f.suna })} label="Te poate suna el" />
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
