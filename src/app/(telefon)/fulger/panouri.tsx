"use client";

// Meniul lateral și paginile din el: Personalizează și Conexiuni.

import { LaGoogle, mergiLaGoogle } from "./la-google";
import { FULGER_APP, FULGER_MODEL } from "@/lib/identitate";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FOCUS, LENGTH, STYLE, TONE, type Profile } from "@/lib/fulger-profil";
import { Trasnet } from "./logo";
import { TEME, aplicaTema, temaCurenta, type TemaId } from "./tema";
import { convDin, esteConv, maxConv, type ConvId } from "@/lib/conversatii";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

export type Page = "personalizare" | "chogni" | "conexiuni" | "nucleu" | "setari" | "consum";

function useEscape(onClose: () => void, box: React.RefObject<HTMLElement | null>, on = true) {
  useEffect(() => {
    if (!on) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, box, on]);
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

export type ConvItem = { id: ConvId; title: string; active: boolean; unread: boolean };

export function Menu(props: {
  onClose: () => void;
  onOpen: (p: Page) => void;
  convs: ConvItem[];
  onSwitch: (id: ConvItem["id"]) => void;
  /** null = nu se mai poate (are deja 2 sau Fulger scrie acum). */
  onNewConv: (() => void) | null;
  onDelete: (id: ConvItem["id"]) => void;
  busy: boolean;
  account: string | null;
  pro: boolean;
  /** Ex. „pornit · 1 h”; null = oprit. */
  chogni: string | null;
  /** Pe calculator: meniul stă mereu deschis, în stânga chatului. */
  docked?: boolean;
  /** Panoul deschis acum (se vede aprins în meniul fix). */
  current?: Page | null;
}) {
  const box = useRef<HTMLElement>(null);
  const [confirm, setConfirm] = useState<ConvItem["id"] | null>(null);
  useEscape(props.onClose, box, !props.docked);
  const item = (key: Exclude<Page, "consum">, label: string, right?: ReactNode, lime = false) => (
    <button
      key={key}
      data-tur={key}
      onClick={() => props.onOpen(key)}
      aria-current={props.docked && props.current === key ? "page" : undefined}
      className={`flex min-h-[50px] w-full items-center gap-3.5 rounded-[14px] px-2.5 text-left text-[16px] transition-colors hover:bg-white/5 ${props.docked ? "min-h-11 text-[15px] " : ""}${props.docked && props.current === key ? "bg-[#1C1C1B]" : ""}`}
    >
      <span className={lime ? "text-[color:var(--fg-acc)]" : "text-[#A3A39C]"}>
        <Icon d={ICONS[key]} />
      </span>
      <span className="flex-1">{label}</span>
      {right}
    </button>
  );
  const initial = (props.account ?? "F").trim().charAt(0).toUpperCase();

  const body = (
    <>
        <div className="flex items-center gap-3 px-5 pb-6">
          <div className="grid size-11 place-items-center rounded-[14px] border border-[#2A2A28] bg-[#0E0E0D] text-[color:var(--fg-acc)]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={BOLT} />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[19px] leading-tight font-semibold">Fulger</p>
            <p className="text-[13px] text-[#8A8A83]">Ce facem azi?</p>
          </div>
          {props.pro && <span className="rounded-full border border-[color:var(--fg-acc)]/40 px-2.5 py-1 text-[12px] font-bold text-[color:var(--fg-acc)]">PRO</span>}
        </div>

        <div className="px-3.5 pb-6">
          <div className="flex items-center justify-between px-1.5 pb-2">
            <p className="text-[12px] font-semibold tracking-[.06em] text-[#6E6E68] uppercase">Conversații</p>
            {props.onNewConv && (
              <button onClick={props.onNewConv} className="-mr-1.5 min-h-9 px-1.5 text-[14px] font-semibold text-[color:var(--fg-acc)]">
                + Nouă
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-1">
            {props.convs.map((c, i) =>
              confirm === c.id ? (
                <li key={c.id} className="flex flex-col gap-2 rounded-[14px] bg-[#1C1C1B] p-3">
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
                </li>
              ) : (
                <li key={c.id} className={`group flex items-center rounded-[14px] ${c.active ? "bg-[#1C1C1B]" : ""}`}>
                  <button
                    onClick={() => (c.active ? props.onClose() : props.onSwitch(c.id))}
                    disabled={props.busy && !c.active}
                    aria-current={c.active ? "true" : undefined}
                    className="flex min-h-[50px] min-w-0 flex-1 items-center gap-3 pl-3 text-left disabled:opacity-50"
                  >
                    <span className={`size-2 shrink-0 rounded-full ${c.active ? "bg-[color:var(--fg-acc)]" : "bg-[#3A3A37]"}`} />
                    <span className={`min-w-0 flex-1 truncate text-[15px] ${c.active ? "font-medium text-[#F4F4F1]" : "text-[#A3A39C]"}`}>{c.title}</span>
                    {c.unread && <span aria-label="Mesaj nou" className="rounded-full bg-[color:var(--fg-acc)] px-[7px] text-[11px] leading-[18px] font-semibold text-[#0E0E0D]">nou</span>}
                  </button>
                  <button
                    onClick={() => setConfirm(c.id)}
                    disabled={props.busy}
                    aria-label={`Șterge conversația ${i + 1}`}
                    className="grid size-11 shrink-0 place-items-center text-[#5A5A56] hover:text-[#FF8A7A] disabled:opacity-40"
                  >
                    <Icon size={17} d={<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />} />
                  </button>
                </li>
              ),
            )}
          </ul>
          {!props.onNewConv && props.convs.length >= maxConv(props.pro) && (
            <p className="mt-2 px-1.5 text-[12px] leading-snug text-[#6E6E68]">
              {props.pro ? "Cel mult 5 conversații. Șterge una ca să începi alta." : "Cel mult 2 conversații. Șterge una ca să începi alta, sau treci pe Fulger Pro pentru 5."}
            </p>
          )}
        </div>

        <div className="px-3.5">
          <p className="mb-1 px-1.5 text-[12px] font-semibold tracking-[.06em] text-[#6E6E68] uppercase">Fulger</p>
          <div className="flex flex-col gap-0.5">
            {item("chogni", "Chogni", props.chogni ? <span className="text-[12.5px] text-[color:var(--fg-acc)]">{props.chogni}</span> : <span className="text-[12.5px] text-[#6E6E68]">oprit</span>, !!props.chogni)}
            {item("nucleu", "Nucleu memorie")}
            {item("personalizare", "Stilul tău")}
            {item("conexiuni", "Conexiuni")}
          </div>
        </div>

        <div className="mt-auto px-3.5 pt-6">
          <button onClick={() => props.onOpen("setari")} className="flex w-full items-center gap-3 rounded-2xl border border-[#1F1F1E] bg-[#171716] p-3 text-left hover:border-[#2A2A28]">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color:color-mix(in_srgb,var(--fg-acc)_17%,#0E0E0D)] font-bold text-[color:var(--fg-acc)]">{initial}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-medium">{props.account ?? "Contul tău"}</span>
              <span className="text-[12.5px] text-[#8A8A83]">Setări și cont</span>
            </span>
            <span className="text-[#A3A39C]">
              <Icon size={20} d={ICONS.setari} />
            </span>
          </button>
          {/* Versiunea curentă; se schimbă singură la fiecare versiune nouă (din package.json). */}
          <p className="mt-3 px-1.5 text-[11.5px] text-[#4E4E4A] tabular-nums">Aplicația {FULGER_APP} · Model {FULGER_MODEL}</p>
        </div>
    </>
  );

  if (props.docked)
    return (
      <nav aria-label="Meniu" className="relative z-20 hidden w-[288px] shrink-0 flex-col overflow-y-auto border-r border-[#1F1F1E] bg-[#121211] pt-6 pb-5 lg:flex">
        {body}
      </nav>
    );
  return (
    <div className="absolute inset-0 z-30">
      <button aria-label="Închide meniul" onClick={props.onClose} className="absolute inset-0 bg-black/60" />
      <nav
        ref={box}
        tabIndex={-1}
        aria-label="Meniu"
        className="fg-drawer absolute inset-y-0 left-0 flex w-[318px] max-w-[86%] flex-col overflow-y-auto border-r border-[#1F1F1E] bg-[#121211] pt-[max(24px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] outline-none"
      >
        {body}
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
      <div className="min-h-0 w-full flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-[18px] pt-5 pb-6 lg:px-[max(18px,calc((100%-640px)/2))]">{props.children}</div>
      {props.footer}
    </section>
  );
}

const fieldCls =
  "w-full resize-none rounded-2xl border border-[#2A2A28] bg-[#171716] px-3.5 py-3 text-base leading-[1.45] text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[color:var(--fg-acc)] focus:outline-none";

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
            className={`min-h-11 flex-1 rounded-xl text-sm font-medium transition-colors ${on ? "bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "text-[#CFCFC8] hover:bg-white/5"}`}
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
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors ${on ? "bg-[color:var(--fg-acc)]" : "bg-[#3A3A38]"}`}
    >
      <span className={`absolute top-[3px] size-[26px] rounded-full transition-[left] duration-200 ${on ? "left-[23px] bg-[#0E0E0D]" : "left-[3px] bg-[#CFCFC8]"}`} />
    </button>
  );
}

/** Ce a prins Fulger din felul tău de a vorbi, cu buton de „uită tot”. */
function Learned() {
  const [list, setList] = useState<string[] | null>(null);
  const [sure, setSure] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    fetch("/api/fulger/stil")
      .then((r) => (r.ok ? r.json() : { list: [] }))
      .then((d) => setList(Array.isArray(d.list) ? d.list : []))
      .catch(() => setList([]));
  }, []);
  if (!list) return null;
  if (!list.length) return <p className="mt-3 text-[13px] text-[#8C8C85]">Încă n-a prins nimic. Vorbiți puțin și începe să sune ca tine.</p>;
  return (
    <div className="mt-3 rounded-2xl border border-[#222220] bg-[#0E0E0D]">
      <button onClick={() => setOpen((x) => !x)} aria-expanded={open} className="flex min-h-[50px] w-full items-center gap-2 px-3.5 text-left">
        <span className="flex-1 text-[13.5px] font-semibold text-[#CFCFC8]">Ce a prins până acum</span>
        <span className="rounded-full bg-[#1C1C1B] px-2 py-0.5 text-[12px] font-semibold text-[color:var(--fg-acc)] tabular-nums">{list.length}</span>
        <span className={`text-[#6E6E68] transition-transform ${open ? "rotate-90" : ""}`}>
          <Icon size={18} d={<path d="M9 5l7 7-7 7" />} />
        </span>
      </button>
      {open && (
        <div className="px-3.5 pb-2">
          <ul className="flex flex-col gap-1.5 text-[13px] leading-snug text-[#A3A39C]">
            {list.map((t) => (
              <li key={t} className="flex gap-2">
                <span className="mt-[7px] size-1 shrink-0 rounded-full bg-[color:var(--fg-acc)]" />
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
      )}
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
            className="min-h-[50px] w-full rounded-2xl bg-[color:var(--fg-acc)] text-base font-semibold text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
          >
            {changed ? "Salvează" : "Salvat"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-7">
        <section className="rounded-[18px] border border-[color:var(--fg-acc)]/30 bg-[#141413] p-4">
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
                    on ? "border-[color:var(--fg-acc)] bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border-[#2A2A28] bg-[#171716] text-[#F4F4F1]"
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

/** trimite = pot pleca mailuri de pe ea, după ce apasă omul Trimite; voie = avem dreptul (la Gmail îl dă Google). */
type Adr = { email: string; fel: "gmail" | "firma"; paza: boolean; trimite: boolean; voie: boolean; expirat: boolean };
/** Ce știe serverul despre conexiunile omului (/api/fulger/conexiuni). google și imap = se pot lega acum. */
type Conex = { google: boolean; imap: boolean; max: number; adrese: Adr[]; calendarul: { email: string; expirat: boolean } | null };

/** Ce s-a întâmplat la Google (?google=… la întoarcere). */
const GOOGLE_MSG: Record<string, string> = {
  ok: "Gata, Gmail și Calendar sunt conectate.",
  gmail: "Gata, Gmail e conectat.",
  trimite: "Gata, acum poate și trimite mailuri, după ce apeși tu Trimite.",
  faratrimis: "N-ai bifat trimiterea de mailuri, așa că le poate doar citi. Mai încearcă și las-o bifată.",
  calendar: "Gata, calendarul e conectat.",
  partial: "S-a conectat, dar n-ai bifat tot. Conectează din nou și lasă bifate Gmail și Calendar.",
  nebifat: "Nu s-a conectat, pentru că accesul n-a fost bifat. Mai încearcă și lasă-l bifat.",
  faragmail: "Contul ăsta Google n-are Gmail. Leagă adresa la „Mail de firmă”, cu parola mailului.",
  plin: "Ai deja 5 adrese de mail. Deconectează una ca să adaugi alta.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă.",
  oprit: "Conectarea cu Google nu e pornită încă.",
};

const ICON_MAIL = (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3.5 6.5 12 13l8.5-6.5" />
  </>
);
const ICON_FIRMA = <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4" />;
const ICON_CAL = (
  <>
    <rect x="4" y="5" width="16" height="15" rx="2.5" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </>
);
const ICON_PLUS = <path d="M12 5v14M5 12h14" />;

const CONN_GRP = "overflow-hidden rounded-[18px] border border-[#222220] bg-[#141413] divide-y divide-[#222220]";
const CONN_LAB = "mb-2 px-1.5 text-[13px] leading-[18px] font-semibold text-[#A3A39C]";
const CONN_R = "flex min-h-[58px] w-full items-center gap-3 px-3.5 py-2.5 text-left active:bg-[#1A1A19]";
const CONN_BTN = "grid min-h-11 place-items-center self-start rounded-full bg-[color:var(--fg-acc)] px-5 text-[15px] font-bold text-[#0E0E0D] disabled:opacity-50";

/** Partea care se deschide sub un rând. Ce e înăuntru există doar cât se vede. */
function Desface({ open, children }: { open: boolean; children: ReactNode }) {
  const [viu, setViu] = useState(open);
  if (open && !viu) setViu(true);
  // După timp, nu la sfârșitul animației: cu mișcarea redusă nu există animație, iar parola scrisă ar rămâne înăuntru.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setViu(false), 220);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <div
      className={`grid transition-[grid-template-rows,visibility] duration-200 ease-in-out starting:grid-rows-[0fr] motion-reduce:transition-none ${open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"}`}
    >
      <div className="min-h-0 overflow-hidden">{(open || viu) && <div className="flex flex-col gap-3 pt-0.5 pr-3.5 pb-3.5 pl-[60px]">{children}</div>}</div>
    </div>
  );
}

/** O adresă legată (sau calendarul): iconiță, adresa, o linie mică; se deschide când o atingi. */
function ConnRow(props: { icon: ReactNode; title: string; sub: string; expirat?: boolean; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div>
      <button type="button" onClick={props.onToggle} aria-expanded={props.open} className={CONN_R}>
        <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[color:color-mix(in_srgb,var(--fg-acc)_14%,#0E0E0D)] text-[color:var(--fg-acc)]">
          <Icon size={18} d={props.icon} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] leading-5 font-semibold">{props.title}</span>
          <span className={`text-[12.5px] leading-[17px] ${props.expirat ? "text-[#FF9C8F]" : "text-[#A3A39C]"}`}>{props.sub}</span>
        </span>
        <span className={`shrink-0 text-[#8A8A83] transition-transform ${props.open ? "rotate-90" : ""}`}>
          <Icon size={16} d={<path d="m9 6 6 6-6 6" />} />
        </span>
      </button>
      <Desface open={props.open}>{props.children}</Desface>
    </div>
  );
}

/** Interiorul unui rând „adaugă”: plus și text în culoarea temei. */
const Plus = ({ text, plin }: { text: string; plin?: boolean }) => (
  <>
    <span className="grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-[#1E1E1D] text-[#CFCFC8]">
      <Icon size={18} d={ICON_PLUS} />
    </span>
    <span className={`min-w-0 flex-1 text-[15px] leading-5 font-semibold ${plin ? "text-[#A3A39C]" : "text-[color:var(--fg-acc)]"}`}>{text}</span>
  </>
);

const DESCHIS_CAL = "calendar";
const DESCHIS_NOU = "nou";

export function Connections(props: { onBack: () => void; onInchis?: () => void }) {
  const [c, setC] = useState<Conex | null>(null);
  const [pica, setPica] = useState(false);
  const [msg, setMsg] = useState("");
  /** Rândul deschis: o adresă, calendarul sau formularul de adresă nouă. */
  const [deschis, setDeschis] = useState("");
  /** Schimbări plecate spre server; cât timp e vreuna pe drum, lista încărcată între timp e deja veche. */
  const pleaca = useRef(0);
  const schimbari = useRef(0);
  /** Cum era înainte de prima schimbare care n-a mers. */
  const bun = useRef<Conex | null>(null);
  /** O listă venită cât se schimba ceva a fost aruncată: o cerem iar după ultima schimbare. */
  const reia = useRef(false);

  /** Întreabă serverul ce e legat; false = n-a răspuns. */
  const load = async () => {
    const inainte = schimbari.current;
    const r = await fetch("/api/fulger/conexiuni", { cache: "no-store" })
      .then((x) => (x.ok ? (x.json() as Promise<Conex>) : null))
      .catch(() => null);
    setPica(!r);
    if (r) {
      reia.current = pleaca.current > 0 || inainte !== schimbari.current;
      if (!reia.current) setC(r);
      else if (!pleaca.current) void load();
    }
    return !!r;
  };
  useEffect(() => {
    void load();
    // Din aplicație, Google se deschide în browserul telefonului: când revii, reîncarcă starea.
    const onBack = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onBack);
    const r = new URLSearchParams(location.search).get("google");
    if (r) {
      setMsg(GOOGLE_MSG[r] ?? "");
      if (r === "faragmail") setDeschis(DESCHIS_NOU);
      history.replaceState(null, "", location.pathname);
    }
    return () => document.removeEventListener("visibilitychange", onBack);
  }, []);

  /** Schimbă pe loc ce se vede și abia apoi cere serverului; dacă n-a mers, spune și arată din nou ce e de fapt. */
  const schimba = async (nou: (v: Conex) => Conex, method: "PATCH" | "DELETE", body: object) => {
    if (!c) return;
    setMsg("");
    setC(nou(c));
    schimbari.current++;
    pleaca.current++;
    const ok = await fetch("/api/fulger/conexiuni", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.ok)
      .catch(() => false);
    pleaca.current--;
    if (!ok) bun.current ??= c;
    const era = bun.current;
    if (pleaca.current) return;
    if (!era) return void (reia.current && load());
    bun.current = null;
    setMsg("N-a mers. Mai încearcă.");
    // Fără internet nu putem întreba serverul: punem la loc ce era.
    if (!(await load())) setC(era);
  };
  // Cardurile de mail din chat arată de pe ce adresă poate pleca: după ce ieși de aici se uită din nou.
  const inchis = useRef(props.onInchis);
  useEffect(() => {
    const f = inchis.current;
    return () => f?.();
  }, []);

  const comuta = (k: string) => setDeschis((d) => (d === k ? "" : k));
  const paza = (a: Adr) => void schimba((v) => ({ ...v, adrese: v.adrese.map((x) => (x.email === a.email ? { ...x, paza: !a.paza } : x)) }), "PATCH", { email: a.email, paza: !a.paza });
  const trimite = (a: Adr) =>
    !a.trimite && !a.voie
      ? void mergiLaGoogle("trimite", a.email)
      : void schimba((v) => ({ ...v, adrese: v.adrese.map((x) => (x.email === a.email ? { ...x, trimite: !a.trimite } : x)) }), "PATCH", { email: a.email, trimite: !a.trimite });
  const scoate = (a: Adr) => {
    setDeschis("");
    void schimba((v) => ({ ...v, adrese: v.adrese.filter((x) => x.email !== a.email) }), "DELETE", { email: a.email });
  };
  /** Verificarea parolei poate ține câteva zeci de secunde: între timp omul poate a deschis alt rând, pe care nu-l închidem. */
  const legat = (k: string) => {
    setDeschis((d) => (d === k ? "" : d));
    setMsg("Gata, mailul e conectat.");
    void load();
  };

  const scoateCls = "min-h-9 self-start text-[14px] font-semibold text-[#FF9C8F]";
  const plin = !!c && c.adrese.length >= c.max;
  const deFel = (fel: Adr["fel"]) => c?.adrese.filter((a) => a.fel === fel) ?? [];
  const rand = (a: Adr) => (
    <ConnRow
      key={a.email}
      icon={a.fel === "gmail" ? ICON_MAIL : ICON_FIRMA}
      title={a.email}
      sub={a.expirat ? "Nu mai are acces" : a.trimite ? "Citește și poate trimite" : "Doar citește"}
      expirat={a.expirat}
      open={deschis === a.email}
      onToggle={() => comuta(a.email)}
    >
      {!a.expirat ? (
        <>
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1 text-[14px] leading-[19px]">Spune-mi când vine un mail important</span>
            <Toggle on={a.paza} onChange={() => paza(a)} label="Spune-mi când vine un mail important" />
          </div>
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1 text-[14px] leading-[19px]">Poate trimite mailuri, după ce apăs eu Trimite</span>
            <Toggle on={a.trimite} onChange={() => trimite(a)} label="Poate trimite mailuri, după ce apăs eu Trimite" />
          </div>
        </>
      ) : a.fel === "gmail" ? (
        <LaGoogle fel="gmail" email={a.email} className={CONN_BTN}>
          Conectează din nou
        </LaGoogle>
      ) : (
        <MailForm email={a.email} onGata={() => legat(a.email)} onPicat={setMsg} />
      )}
      <button type="button" onClick={() => scoate(a)} className={scoateCls}>
        Deconectează
      </button>
    </ConnRow>
  );
  const gmail = deFel("gmail");
  const firma = deFel("firma");
  const maxim = `Ai ajuns la ${c?.max ?? 5} adrese`;

  return (
    <PageShell title="Conexiuni" onBack={props.onBack}>
      <div role="status">{msg && <p className="mb-3.5 rounded-2xl border border-[#2A2A28] bg-[#171716] px-3.5 py-3 text-[13px] leading-snug text-[#CFCFC8]">{msg}</p>}</div>
      {!c && pica && (
        <div className="flex flex-col gap-3 px-1.5 text-[14px] text-[#CFCFC8]">
          Nu am putut încărca conexiunile. Verifică internetul.
          <button type="button" onClick={() => void load()} className={CONN_BTN}>
            Mai încearcă
          </button>
        </div>
      )}

      {c && (
        <div className="flex flex-col gap-[18px]">
          {(c.google || gmail.length > 0) && (
            <section>
              <h3 className={CONN_LAB}>Gmail</h3>
              <div className={CONN_GRP}>
                {gmail.map(rand)}
                {c.google &&
                  (plin ? (
                    <div className={CONN_R}>
                      <Plus text={maxim} plin />
                    </div>
                  ) : (
                    <LaGoogle fel="gmail" className={CONN_R}>
                      <Plus text={gmail.length ? "Adaugă alt Gmail" : "Conectează Gmail"} />
                    </LaGoogle>
                  ))}
              </div>
            </section>
          )}

          {(c.imap || firma.length > 0) && (
            <section>
              <h3 className={CONN_LAB}>Mail de firmă</h3>
              <div className={CONN_GRP}>
                {firma.map(rand)}
                {c.imap &&
                  (plin ? (
                    <div className={CONN_R}>
                      <Plus text={maxim} plin />
                    </div>
                  ) : (
                    <div>
                      <button type="button" onClick={() => comuta(DESCHIS_NOU)} aria-expanded={deschis === DESCHIS_NOU} className={CONN_R}>
                        <Plus text={firma.length ? "Adaugă altă adresă de firmă" : "Conectează mailul de firmă"} />
                      </button>
                      <Desface open={deschis === DESCHIS_NOU}>
                        <MailForm onGata={() => legat(DESCHIS_NOU)} onPicat={setMsg} onRenunta={() => setDeschis("")} />
                      </Desface>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {(c.google || c.calendarul) && (
            <section>
              <h3 className={CONN_LAB}>Google Calendar</h3>
              <div className={CONN_GRP}>
                {c.calendarul ? (
                  <ConnRow
                    icon={ICON_CAL}
                    title={c.calendarul.email}
                    sub={c.calendarul.expirat ? "Nu mai are acces" : "Vede programul și pune întâlniri"}
                    expirat={c.calendarul.expirat}
                    open={deschis === DESCHIS_CAL}
                    onToggle={() => comuta(DESCHIS_CAL)}
                  >
                    {c.calendarul.expirat && (
                      <LaGoogle fel="calendar" email={c.calendarul.email} className={CONN_BTN}>
                        Conectează din nou
                      </LaGoogle>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDeschis("");
                        void schimba((v) => ({ ...v, calendarul: null }), "DELETE", { calendar: true });
                      }}
                      className={scoateCls}
                    >
                      Deconectează
                    </button>
                  </ConnRow>
                ) : (
                  <LaGoogle fel="calendar" className={CONN_R}>
                    <Plus text="Conectează Google Calendar" />
                  </LaGoogle>
                )}
              </div>
            </section>
          )}

          <p className="px-1.5 text-[13px] leading-[18px] text-[#A3A39C]">Nu șterge nimic și nu trimite nimic fără să apeși tu.</p>
        </div>
      )}
    </PageShell>
  );
}

/** Mailul de firmă (IMAP): adresă și parolă, pe serverul firmei. Cu `email` dat: doar parola nouă, pentru adresa aia.
 *  onPicat: n-a mers, iar formularul nu mai e pe ecran ca s-o spună el. */
function MailForm({ email: dat, onGata, onPicat, onRenunta }: { email?: string; onGata: () => void; onPicat: (mesaj: string) => void; onRenunta?: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState(dat ?? "");
  const [parola, setParola] = useState("");
  const [server, setServer] = useState("");
  const [avansat, setAvansat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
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
      if (!form.current) onPicat(r?.mesaj ?? "N-a mers. Mai încearcă.");
      if (/server/i.test(r?.mesaj ?? "")) setAvansat(true);
      return;
    }
    setParola("");
    onGata();
  };
  return (
    <form ref={form} onSubmit={conecteaza} className="flex flex-col gap-2.5">
      {!dat && <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nume@firma.ro" aria-label="Adresa de mail" className={fieldCls} />}
      <input type="password" required autoComplete="current-password" value={parola} onChange={(e) => setParola(e.target.value)} placeholder={dat ? "Parola nouă a mailului" : "Parola mailului"} aria-label="Parola mailului" className={fieldCls} />
      {avansat ? (
        <input value={server} onChange={(e) => setServer(e.target.value)} placeholder="Server (ex. mail.firma.ro)" aria-label="Serverul de mail" className={fieldCls} />
      ) : (
        <button type="button" onClick={() => setAvansat(true)} className="min-h-9 self-start text-[12.5px] text-[#8A8A83]">
          Știu serverul de mail
        </button>
      )}
      {msg && <p className="text-[13px] leading-snug text-[#FF9C8F]">{msg}</p>}
      <p className="text-[12.5px] leading-[17px] text-[#A3A39C]">Parola stă criptată și o folosește doar Fulger, ca să-ți citească mailurile și să le trimită când apeși tu.</p>
      <div className="flex items-center gap-3">
        <button disabled={busy} className={CONN_BTN}>
          {busy ? "Verific…" : dat ? "Conectează din nou" : "Conectează"}
        </button>
        {onRenunta && (
          <button type="button" onClick={onRenunta} className="min-h-11 px-1 text-[14px] text-[#A3A39C]">
            Renunță
          </button>
        )}
      </div>
    </form>
  );
}

const FEL = [
  { id: "idei", label: "Idei", vine: "idei" },
  { id: "intrebari", label: "Întrebări", vine: "întrebări" },
  { id: "amandoua", label: "Amândouă", vine: "idei și întrebări" },
] as const;

const MOD = [
  { id: "ora", label: "La o oră" },
  { id: "interval", label: "Din când în când" },
] as const;

const ORE = [1, 2, 3, 4, 6, 8, 12] as const;

/** „Când taci” (Setări › Notificări): după cât timp de liniște se gândește dacă are de ce să-ți scrie. */
export const TACERE = [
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
  conv: "" | ConvId;
  scrieIn: ConvId;
  fel: string;
  /** Te poate suna el. */
  suna: boolean;
};

export const CHOGNI_UI_DEFAULT: ChogniForm = { on: true, mod: "interval", ora: "08:30", ore: 1, tacere: 600, subiect: "", conv: "", scrieIn: "main", fel: "amandoua", suna: false };

export function cleanChogniForm(d: unknown): ChogniForm {
  const r = (d ?? {}) as Partial<ChogniForm>;
  return {
    // pornit din oficiu; omul îl poate opri
    on: r.on !== false,
    mod: r.mod === "ora" ? "ora" : "interval",
    ora: typeof r.ora === "string" && /^\d\d:\d\d$/.test(r.ora) ? r.ora : "08:30",
    ore: (ORE as readonly number[]).includes(Number(r.ore)) ? Number(r.ore) : 1,
    tacere: [0, 120, 600, 3600].includes(Number(r.tacere)) ? Number(r.tacere) : 600,
    subiect: typeof r.subiect === "string" ? r.subiect : "",
    conv: esteConv(r.conv) ? r.conv : "",
    scrieIn: convDin(r.scrieIn),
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
  onMessage: (text: string, conv: ConvId) => void;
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
      props.onMessage(d.mesaj, convDin(d.conv));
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
      } else if (bell) setNote(bell.trim());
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

  // se salvează singur, la o clipă după ultima schimbare
  useEffect(() => {
    if (!changed || busy || (cit === "subiect" && !f.subiect.trim())) return;
    const t = setTimeout(save, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(form), busy, changed]);

  const [open, setOpen] = useState<"" | "cand" | "cit" | "fel">("");
  const next = (() => {
    const now = new Date();
    if (form.mod === "ora") {
      const [h, m] = form.ora.split(":").map(Number);
      const today = now.getHours() * 60 + now.getMinutes() < h * 60 + m;
      return `${today ? "azi" : "mâine"}, ${form.ora}`;
    }
    if (form.ore !== 1) return `peste cel mult ${form.ore} ore`;
    const h = now.getHours() + 1;
    return h >= 8 && h <= 22 ? `${String(h).padStart(2, "0")}:00` : "mâine, 08:00";
  })();
  const citLabel = cit === "subiect" ? f.subiect.trim() || "un subiect" : cit === "conv" && two ? props.convs.find((c) => c.id === (f.conv || activeConv))?.title || "o conversație" : "tot ce ați vorbit";
  const row = (key: typeof open, title: string, value: string, body: ReactNode) => (
    <div>
      <button data-tur={key} onClick={() => setOpen(open === key ? "" : key)} aria-expanded={open === key} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left">
        <span className="flex-1 text-[15.5px]">{title}</span>
        <span className="max-w-[45%] truncate text-[14px] text-[#A3A39C]">{value}</span>
        <span className={`text-[#6E6E68] transition-transform ${open === key ? "rotate-90" : ""}`}>
          <Icon size={18} d={<path d="M9 5l7 7-7 7" />} />
        </span>
      </button>
      {open === key && <div className="px-4 pb-4">{body}</div>}
    </div>
  );
  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button
      key={label}
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`min-h-10 rounded-full border px-3.5 text-[14px] font-medium ${on ? "border-[color:var(--fg-acc)] bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border-[#2A2A28] bg-[#1C1C1B] text-[#CFCFC8]"}`}
    >
      {label}
    </button>
  );

  return (
    <PageShell
      title="Chogni"
      onBack={props.onBack}
      footer={
        <div className="flex flex-col gap-2 px-[18px] pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">
          {(note || err) && (
            <p role="status" className={`text-center text-[13px] leading-snug ${err ? "text-[#FF8A7A]" : "text-[color:var(--fg-acc)]"}`}>
              {err || note}
            </p>
          )}
          {f.on && (
            <button
              onClick={tryNow}
              disabled={!!busy}
              className="min-h-[52px] rounded-2xl border border-[#2A2A28] bg-[#171716] text-[15px] font-semibold text-[#F4F4F1] disabled:text-[#8A8A83]"
            >
              {busy === "try" ? "Se gândește…" : "Încearcă acum"}
            </button>
          )}
        </div>
      }
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div
          data-tur="chogni-card"
          className="relative overflow-hidden rounded-[24px] border border-[#23231F] p-5"
          style={{ background: f.on ? "radial-gradient(120% 90% at 100% 0%, color-mix(in srgb,var(--fg-acc) 20%,transparent), color-mix(in srgb,var(--fg-acc) 0%,transparent) 60%), #151514" : "#151514" }}
        >
          <div className="flex items-start gap-3.5">
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${f.on ? "bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "bg-[#242422] text-[#8A8A83]"}`}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d={BOLT} />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[22px] leading-tight font-semibold">{f.on ? "E treaz" : "Doarme"}</p>
              <p className="mt-1 text-[13.5px] leading-snug text-[#A3A39C]">
                {f.on ? "Îți scrie singur când are ceva util de spus." : "Nu-ți scrie și nu te sună singur. Îți răspunde doar când îi scrii tu."}
              </p>
            </div>
            <Toggle on={f.on} onChange={() => set({ on: !f.on })} label="Chogni pornit" />
          </div>
          {f.on && (
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-black/30 p-3.5">
                <p className="text-[12px] text-[#8A8A83]">Următoarea</p>
                <p className="mt-0.5 text-[16px] font-semibold tabular-nums">{next}</p>
              </div>
              <div className="rounded-2xl bg-black/30 p-3.5">
                <p className="text-[12px] text-[#8A8A83]">Ritmul</p>
                <p className="mt-0.5 text-[16px] font-semibold">{form.mod === "ora" ? "o dată pe zi" : `la ${form.ore} ${form.ore === 1 ? "oră" : "ore"}`}</p>
              </div>
            </div>
          )}
        </div>

        {f.on && (
          <div>
            <p className="mb-2 px-1 text-[12px] font-semibold tracking-[.06em] text-[#6E6E68] uppercase">Cum lucrează</p>
            <div className="divide-y divide-[#222220] overflow-hidden rounded-[20px] border border-[#1F1F1E] bg-[#151514]">
              <div data-tur="suna" className="flex min-h-[64px] items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px]">Te poate suna</p>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#8A8A83]">Doar când chiar contează, între 9 și 21, cel mult o dată pe zi. Când îi ceri tu, te sună la orice oră.</p>
                </div>
                <Toggle on={f.suna} onChange={() => set({ suna: !f.suna })} label="Te poate suna" />
              </div>
              {row(
                "cand",
                "Se trezește",
                form.mod === "ora" ? `la ${form.ora}` : `la ${form.ore} ${form.ore === 1 ? "oră" : "ore"}`,
                <div className="flex flex-col gap-3">
                  <div role="radiogroup" aria-label="Când se trezește" className="flex flex-wrap gap-2">
                    {ORE.filter((h) => h <= 8).map((h) => chip(f.mod === "interval" && f.ore === h, h === 1 ? "1 oră" : `${h} ore`, () => set({ mod: "interval", ore: h })))}
                    {chip(f.mod === "ora", "La o oră fixă", () => set({ mod: "ora" }))}
                  </div>
                  {f.mod === "ora" && (
                    <input
                      type="time"
                      value={f.ora}
                      onChange={(e) => e.target.value && set({ ora: e.target.value })}
                      aria-label="Ora"
                      className="block min-h-12 w-full max-w-full min-w-0 appearance-none rounded-2xl border border-[#2A2A28] bg-[#1C1C1B] px-4 text-base text-[#F4F4F1] [color-scheme:dark] outline-none focus:border-[color:var(--fg-acc)]"
                    />
                  )}
                  <p className="text-[12.5px] leading-snug text-[#8A8A83]">{f.mod === "ora" ? "O dată pe zi, la ora României." : "Noaptea (22–8) doarme."}</p>
                </div>,
              )}
              {row(
                "cit",
                "Citește",
                citLabel,
                <div className="flex flex-col gap-3">
                  <div role="radiogroup" aria-label="Ce citește" className="flex flex-wrap gap-2">
                    {chip(cit === "tot", "Tot", () => setCit("tot"))}
                    {chip(cit === "subiect", "Un subiect", () => setCit("subiect"))}
                    {two && chip(cit === "conv", "O conversație", () => setCit("conv"))}
                  </div>
                  {cit === "subiect" && (
                    <input
                      value={f.subiect}
                      onChange={(e) => set({ subiect: e.target.value.slice(0, 120) })}
                      placeholder="ex: sala, banii, mutarea"
                      aria-label="Subiectul"
                      className="block min-h-12 w-full min-w-0 rounded-2xl border border-[#2A2A28] bg-[#1C1C1B] px-4 text-base text-[#F4F4F1] placeholder:text-[#6E6E68] outline-none focus:border-[color:var(--fg-acc)]"
                    />
                  )}
                  {cit === "conv" && two && (
                    <div role="radiogroup" aria-label="Conversația" className="flex flex-wrap gap-2">
                      {props.convs.map((c) => chip((f.conv || activeConv) === c.id, c.title, () => set({ conv: c.id })))}
                    </div>
                  )}
                </div>,
              )}
              {row(
                "fel",
                "Vine cu",
                FEL.find((x) => x.id === f.fel)?.vine ?? "",
                <div role="radiogroup" aria-label="Cu ce vine" className="flex flex-wrap gap-2">
                  {FEL.map((x) => chip(f.fel === x.id, x.label, () => set({ fel: x.id })))}
                </div>,
              )}
            </div>
            <p className="mt-3 px-1 text-[12.5px] text-[#6E6E68]">{busy === "save" ? "Se salvează…" : "Se salvează singur."}</p>
          </div>
        )}
      </div>
    </PageShell>
  );
}

/** Setări › Temă: alegi culoarea lui Fulger. Pe dala aleasă, fulgerul lovește dintr-un colț și rămâne să scânteieze. */
export function Teme({ onBack }: { onBack: () => void }) {
  const [ales, setAles] = useState<TemaId>("verde");
  useEffect(() => setAles(temaCurenta()), []);
  return (
    <PageShell title="Temă" onBack={onBack}>
      <p className="text-[14px] leading-snug text-[#A3A39C]">Alege culoarea lui Fulger. Se schimbă toată aplicația: butoanele, fulgerul, apelul și demo-ul.</p>
      <div role="radiogroup" aria-label="Temă" className="mt-5 grid grid-cols-3 gap-3">
        {TEME.map((t) => (
          <DalaTema
            key={t.id}
            nume={t.nume}
            hex={t.c}
            on={ales === t.id}
            onPick={() => {
              setAles(t.id);
              aplicaTema(t.id);
            }}
          />
        ))}
      </div>
    </PageShell>
  );
}

function DalaTema({ nume, hex, on, onPick }: { nume: string; hex: string; on: boolean; onPick: () => void }) {
  const mark = useRef<HTMLSpanElement>(null);
  return (
    <button
      role="radio"
      aria-checked={on}
      aria-label={`Tema ${nume}`}
      onClick={onPick}
      className="relative flex flex-col items-center gap-2.5 overflow-hidden rounded-[22px] border-2 px-1.5 pt-3 pb-2.5 transition-colors"
      style={{ borderColor: on ? hex : "#222220", background: on ? `color-mix(in srgb, ${hex} 7%, #121211)` : "#121211" }}
    >
      <span
        ref={mark}
        className="grid size-16 place-items-center rounded-[18px] border"
        style={{ background: `color-mix(in srgb, ${hex} ${on ? 14 : 9}%, #0E0E0D)`, borderColor: `color-mix(in srgb, ${hex} 25%, #0E0E0D)` }}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden className={`transition-opacity ${on ? "opacity-0" : ""}`} style={{ filter: `drop-shadow(0 0 8px color-mix(in srgb, ${hex} 45%, transparent))` }}>
          <path d={BOLT} style={{ fill: hex }} />
        </svg>
      </span>
      <span className="text-center text-[13px] leading-tight font-semibold text-[#F4F4F1]">{nume}</span>
      {on && <Trasnet key={hex} anchor={mark} color={hex} size={1.45} inline />}
    </button>
  );
}
