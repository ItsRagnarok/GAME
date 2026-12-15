"use client";

// Meniul lateral și paginile din el: Personalizează și Conexiuni.

import { FULGER_MODEL } from "@/lib/identitate";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FOCUS, LENGTH, STYLE, TONE, type Profile } from "@/lib/fulger-profil";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

export type Page = "personalizare" | "chogni" | "conexiuni" | "setari";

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

export function Menu(props: {
  onClose: () => void;
  onOpen: (p: Page) => void;
  onNew: (() => void) | null;
  focusLabel: string;
  status: string;
}) {
  const box = useRef<HTMLElement>(null);
  const [confirm, setConfirm] = useState(false);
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

        {props.onNew && (
          <div className="px-4 pb-4">
            <button
              onClick={() => (confirm ? props.onNew?.() : setConfirm(true))}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#C6FF4A] text-[15px] font-semibold text-[#0E0E0D]"
            >
              {confirm ? (
                "Atinge din nou ca să ștergi chatul"
              ) : (
                <>
                  <Icon d={<path d="M12 5v14M5 12h14" />} size={20} />
                  Conversație nouă
                </>
              )}
            </button>
          </div>
        )}

        <div className="flex flex-col gap-1 px-3">
          {item("chat", "Chat", props.onClose, true)}
          {item("personalizare", "Personalizează", () => props.onOpen("personalizare"))}
          {item("chogni", "Chogni", () => props.onOpen("chogni"))}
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
        <p className="mt-1.5 px-5 text-xs text-[#6E6E68] tabular-nums">Aplicația v{process.env.NEXT_PUBLIC_FULGER_VER} · model {FULGER_MODEL}</p>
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
      className="fg-page absolute inset-0 z-30 flex flex-col bg-[#0E0E0D] outline-none"
    >
      <header className="flex items-center gap-2 border-b border-[#222220] pt-[max(12px,env(safe-area-inset-top))] pr-3 pb-3 pl-2">
        <button onClick={props.onBack} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <Icon d={<path d="M15 5l-7 7 7 7" />} />
        </button>
        <h2 className="text-xl font-semibold">{props.title}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[18px] pt-5 pb-6">{props.children}</div>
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
type Key = "claude" | keyof Omit<Status, "calendarEmail">;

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

export function Connections(props: { onBack: () => void }) {
  const [st, setSt] = useState<Status | null>(null);
  useEffect(() => {
    fetch("/api/fulger/conexiuni")
      .then((r) => (r.ok ? r.json() : null))
      .then(setSt)
      .catch(() => {});
  }, []);

  return (
    <PageShell title="Conexiuni" onBack={props.onBack}>
      <p className="mb-5 text-[14px] leading-snug text-[#A3A39C]">
        Aplicațiile pe care Fulger le folosește singur când îi ceri ceva.
      </p>
      <ul className="flex flex-col gap-2.5">
        {SERVICES.map((s) => {
          const on = s.key === "claude" || !!st?.[s.key];
          return (
            <li key={s.key} className="rounded-[18px] border border-[#222220] bg-[#141413] p-3.5">
              <div className="flex items-center gap-3.5">
                <span className={`grid size-11 shrink-0 place-items-center rounded-[13px] bg-[#1E1E1D] ${on ? "text-[#C6FF4A]" : "text-[#CFCFC8]"}`}>
                  <Icon d={s.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-[13px] leading-snug text-[#A3A39C]">{s.text}</p>
                </div>
                {on ? (
                  <span className="rounded-full bg-[#C6FF4A]/12 px-3 py-1.5 text-[13px] font-semibold text-[#C6FF4A]">Activ</span>
                ) : (
                  // deocamdată nu face nimic: conectarea pentru fiecare om vine mai târziu
                  <button type="button" className="min-h-11 rounded-full border border-[#2A2A28] px-3.5 text-[13px] font-semibold text-[#F4F4F1] hover:border-[#C6FF4A]">
                    Conectează
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}

const FEL = [
  { id: "idei", label: "Idei" },
  { id: "intrebari", label: "Întrebări" },
  { id: "amandoua", label: "Amândouă" },
] as const;

type ChogniForm = { on: boolean; ora: string; subiect: string; fel: string };

/** Chogni: se trezește singur în fiecare zi, la ora aleasă, recitește conversația și vine cu idei sau întrebări. */
export function Chogni(props: { onBack: () => void; getSub: () => Promise<unknown>; profile: Profile; onMessage: (text: string) => void }) {
  const [saved, setSaved] = useState<ChogniForm | null>(null);
  const [f, setF] = useState<ChogniForm>({ on: false, ora: "08:30", subiect: "", fel: "amandoua" });
  const [tot, setTot] = useState(true);
  const [busy, setBusy] = useState<"" | "save" | "try">("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const set = (patch: Partial<ChogniForm>) => setF((x) => ({ ...x, ...patch }));

  useEffect(() => {
    fetch("/api/fulger/chogni")
      .then((r) => (r.ok ? r.json() : r.json().then((d) => Promise.reject(d?.error))))
      .then((d) => {
        const v = { on: !!d.on, ora: d.ora || "08:30", subiect: d.subiect || "", fel: d.fel || "amandoua" };
        setF(v);
        setSaved(v);
        setTot(!v.subiect);
      })
      .catch((e) => setErr(typeof e === "string" ? e : "Nu am putut încărca setările."));
  }, []);

  const form = { ...f, subiect: tot ? "" : f.subiect.trim() };
  const changed = !saved || JSON.stringify(form) !== JSON.stringify(saved);

  async function save() {
    setBusy("save");
    setErr("");
    setNote("");
    try {
      const sub = form.on ? await props.getSub().catch(() => null) : null;
      const r = await fetch("/api/fulger/chogni", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, sub, profile: props.profile }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error || "Nu am putut salva.");
      setSaved(form);
      setNote(
        !form.on
          ? "Chogni e oprit."
          : d.notificari
            ? `Gata. Mâine la ${form.ora} se trezește și îți scrie.`
            : `Gata. Se trezește la ${form.ora}. Pornește notificările din Setări ca să afli când îți scrie.`,
      );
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
      const r = await fetch("/api/fulger/chogni/acum", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error || "Nu a mers acum.");
      if (d.scrie && d.mesaj) {
        props.onMessage(d.mesaj);
        setNote("Ți-a scris în chat.");
      } else setNote(d.motiv === "gol" ? "Încă nu aveți o conversație. Vorbește puțin cu Fulger întâi." : "Acum n-a găsit nimic nou de spus.");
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
            <p role="status" className={`text-center text-[13px] ${err ? "text-[#FF8A7A]" : "text-[#C6FF4A]"}`}>
              {err || note}
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={tryNow}
              disabled={!!busy || !saved}
              className="min-h-[50px] flex-1 rounded-2xl border border-[#2A2A28] text-[15px] font-semibold text-[#F4F4F1] disabled:text-[#8A8A83]"
            >
              {busy === "try" ? "Se gândește…" : "Încearcă acum"}
            </button>
            <button
              onClick={save}
              disabled={!!busy || !changed || (!tot && !f.subiect.trim())}
              className="min-h-[50px] flex-1 rounded-2xl bg-[#C6FF4A] text-[15px] font-semibold text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
            >
              {busy === "save" ? "Salvez…" : changed ? "Salvează" : "Salvat"}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-7">
        <p className="text-[14px] leading-snug text-[#A3A39C]">
          Se trezește singur în fiecare zi, citește ce ați vorbit și vine cu idei sau te întreabă ce-ai rezolvat.
        </p>

        <button
          role="switch"
          aria-checked={f.on}
          onClick={() => set({ on: !f.on })}
          className="flex min-h-14 items-center justify-between rounded-[18px] border border-[#222220] bg-[#141413] px-4 text-left"
        >
          <span>
            <span className="block font-semibold">{f.on ? "Pornit" : "Oprit"}</span>
            <span className="block text-[13px] text-[#A3A39C]">{f.on ? `În fiecare zi la ${f.ora}` : "Nu se trezește singur"}</span>
          </span>
          <span className={`relative h-7 w-12 rounded-full transition-colors ${f.on ? "bg-[#C6FF4A]" : "bg-[#2A2A28]"}`}>
            <span className={`absolute top-1 size-5 rounded-full bg-[#0E0E0D] transition-all ${f.on ? "left-6" : "left-1 bg-[#8A8A83]"}`} />
          </span>
        </button>

        <label className="block">
          <Label title="La ce oră" hint="Ora României." />
          <input
            type="time"
            value={f.ora}
            onChange={(e) => e.target.value && set({ ora: e.target.value })}
            className="min-h-12 w-full rounded-2xl border border-[#2A2A28] bg-[#171716] px-4 text-base text-[#F4F4F1] [color-scheme:dark] outline-none focus:border-[#C6FF4A]"
          />
        </label>

        <section>
          <Label title="Ce citește" hint={tot ? "Toată conversația." : "Doar ce ține de subiectul ăsta."} />
          <Segment
            label="Ce citește"
            list={[
              { id: "tot", label: "Tot" },
              { id: "unul", label: "Un subiect" },
            ]}
            value={tot ? "tot" : "unul"}
            onPick={(id) => setTot(id === "tot")}
          />
          {!tot && (
            <input
              value={f.subiect}
              onChange={(e) => set({ subiect: e.target.value.slice(0, 120) })}
              placeholder="ex: sala, banii, mutarea"
              aria-label="Subiectul"
              className="mt-3 min-h-12 w-full rounded-2xl border border-[#2A2A28] bg-[#171716] px-4 text-base text-[#F4F4F1] placeholder:text-[#6E6E68] outline-none focus:border-[#C6FF4A]"
            />
          )}
        </section>

        <section>
          <Label title="Cu ce vine" hint="Idei noi, întrebări despre ce-ai rezolvat, sau amândouă." />
          <Segment label="Cu ce vine" list={FEL} value={f.fel} onPick={(id) => set({ fel: id })} />
        </section>
      </div>
    </PageShell>
  );
}
