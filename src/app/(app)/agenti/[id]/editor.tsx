"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { deleteAgent, deleteNote, saveAgent, setPublished, testChat } from "@/app/actions";
import { Chat } from "@/components/chat";
import { Avatar, Badge, button } from "@/components/ui";
import { CAP_LABEL } from "@/lib/capabilities";
import { AGENT_COLORS, type Agent, type AgentConfig, type AgentNote, type Capabilities } from "@/lib/types";

const input =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-400 focus:outline-none";

const SWATCH: Record<string, string> = {
  amber: "bg-amber-400",
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  violet: "bg-violet-500",
  stone: "bg-stone-700",
};

const TONES = [
  ["prietenos", "Prietenos"],
  ["profesionist", "Profesionist"],
  ["concis", "Concis"],
  ["jucaus", "Jucăuș"],
] as const;

const LANGS = [
  ["ro", "Română"],
  ["en", "Engleză"],
  ["auto", "Limba interlocutorului"],
] as const;

const CAP_HELP: Record<keyof Capabilities, string> = {
  leads: "Cere numele și un telefon sau email, apoi pune cererea în inbox.",
  handoff: "Când nu poate ajuta, lasă în inbox un rezumat pentru un om.",
  drafts: "Pregătește mesaje (email, SMS, WhatsApp) pe care le aprobi tu înainte să plece.",
  memory: "Ține minte preferințele și faptele pe care i le spui, de la o conversație la alta.",
  webSearch: "Caută pe internet informații actuale și dă sursele.",
};

const INTERN_ONLY: (keyof Capabilities)[] = ["drafts", "memory"];

const newId = () => Math.random().toString(36).slice(2, 10);

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-stone-700">{label}</span>
      {hint && <span className="ml-1 text-xs text-stone-400">{hint}</span>}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function AgentEditor({ agent, notes, pending }: { agent: Agent; notes: AgentNote[]; pending: number }) {
  const [config, setConfig] = useState<AgentConfig>(agent.config);
  const [saved, setSaved] = useState<AgentConfig>(agent.config);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();
  const [origin, setOrigin] = useState("");
  const dirty = JSON.stringify(config) !== JSON.stringify(saved);
  const intern = config.audience === "intern";

  useEffect(() => setOrigin(window.location.origin), []);

  // Avertizează la închiderea paginii cu modificări nesalvate.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof AgentConfig>(key: K, value: AgentConfig[K]) => setConfig((c) => ({ ...c, [key]: value }));
  const setCap = (key: keyof Capabilities, value: boolean) =>
    setConfig((c) => ({ ...c, capabilities: { ...c.capabilities, [key]: value } }));

  function save() {
    setMessage(null);
    startSave(async () => {
      const res = await saveAgent(agent.id, config);
      if (res.ok) {
        setSaved(config);
        setMessage({ ok: true, text: "Salvat. Chatul de test folosește acum noua versiune." });
      } else setMessage({ ok: false, text: res.error });
    });
  }

  function togglePublished() {
    setMessage(null);
    startPublish(async () => {
      const res = await setPublished(agent.id, !agent.published);
      if (!res.ok) setMessage({ ok: false, text: res.error });
    });
  }

  const publicUrl = `${origin}/a/${agent.slug}`;
  const canPublish = saved.audience === "public";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="min-w-0 space-y-4">
        {/* Antet */}
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={config.name} color={config.color} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-stone-900">{config.name || "Fără nume"}</h1>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone={saved.audience === "public" ? "blue" : "stone"}>
                {saved.audience === "public" ? "Vorbește cu clienții" : "Intern"}
              </Badge>
              {agent.published && <Badge tone="green">Publicat</Badge>}
              {pending > 0 && <Badge tone="amber">{pending} în inbox</Badge>}
            </div>
          </div>
        </div>

        {/* Bara de salvare, lipită sus */}
        <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-stone-50/95 px-3 py-2 backdrop-blur">
          <button onClick={save} disabled={!dirty || saving} className={button.primary}>
            {saving ? "Se salvează…" : "Salvează"}
          </button>
          {dirty && (
            <button onClick={() => setConfig(saved)} disabled={saving} className={button.ghost}>
              Anulează modificările
            </button>
          )}
          <span className={`text-sm ${message ? (message.ok ? "text-emerald-700" : "text-red-700") : "text-stone-500"}`} role="status">
            {message?.text ?? (dirty ? "Ai modificări nesalvate." : "Totul e salvat.")}
          </span>
          <a href="#test" className="ml-auto text-sm font-medium text-stone-600 underline lg:hidden">
            Încearcă-l ↓
          </a>
        </div>

        <Section title="Identitate">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="Nume">
              <input className={input} value={config.name} maxLength={80} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <div>
              <span className="text-xs font-medium text-stone-700">Culoare</span>
              <div className="mt-1 flex gap-1.5 py-1.5">
                {AGENT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    aria-pressed={config.color === c}
                    onClick={() => set("color", c)}
                    className={`size-6 rounded-full ${SWATCH[c]} ${config.color === c ? "ring-2 ring-stone-900 ring-offset-2" : ""}`}
                  />
                ))}
              </div>
            </div>
          </div>
          <Field label="Descriere scurtă" hint="(o vezi doar tu, în lista de agenți)">
            <input className={input} value={config.description} maxLength={300} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </Section>

        <Section title="Cu cine vorbește">
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["public", "Cu clienții", "Primește o pagină publică pe care o poți trimite oricui. Nu ține minte nimic și nu scrie mesaje în numele tău."],
                ["intern", "Doar cu mine", "Un asistent personal sau pentru echipă. Poate ține minte lucruri și pregăti mesaje."],
              ] as const
            ).map(([value, label, help]) => (
              <button
                key={value}
                type="button"
                onClick={() => set("audience", value)}
                aria-pressed={config.audience === value}
                className={`rounded-lg border p-3 text-left ${
                  config.audience === value ? "border-stone-900 bg-stone-50" : "border-stone-200 hover:border-stone-400"
                }`}
              >
                <p className="text-sm font-medium text-stone-900">{label}</p>
                <p className="mt-0.5 text-xs text-stone-500">{help}</p>
              </button>
            ))}
          </div>
          <Field label="Pentru cine lucrează" hint="(firma, proiectul sau persoana)">
            <input className={input} value={config.organization} maxLength={500} onChange={(e) => set("organization", e.target.value)} />
          </Field>
        </Section>

        <Section title="Ce face" hint="Scrie ca și cum i-ai explica unui coleg nou. Cu cât mai concret, cu atât mai bine.">
          <Field label="Instrucțiuni">
            <textarea
              className={`${input} min-h-40`}
              value={config.instructions}
              maxLength={8000}
              onChange={(e) => set("instructions", e.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ton">
              <select className={input} value={config.tone} onChange={(e) => set("tone", e.target.value as AgentConfig["tone"])}>
                {TONES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Limbă">
              <select className={input} value={config.language} onChange={(e) => set("language", e.target.value as AgentConfig["language"])}>
                {LANGS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Ce nu face niciodată" hint="(câte un lucru pe rând)">
            <textarea className={`${input} min-h-24`} value={config.never} maxLength={3000} onChange={(e) => set("never", e.target.value)} />
          </Field>
        </Section>

        <Section
          title="Cunoștințe"
          hint="Prețuri, program, politici, întrebări frecvente: agentul răspunde din ele și nu inventează ce nu scrie aici."
        >
          {config.knowledge.map((k, i) => (
            <div key={k.id} className="rounded-lg border border-stone-200 p-3">
              <div className="flex gap-2">
                <input
                  className={input}
                  placeholder="Titlu (ex. Prețuri)"
                  value={k.title}
                  maxLength={200}
                  aria-label="Titlul intrării"
                  onChange={(e) =>
                    set("knowledge", config.knowledge.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                  }
                />
                <button
                  type="button"
                  className={button.ghost}
                  onClick={() => set("knowledge", config.knowledge.filter((_, j) => j !== i))}
                >
                  Șterge
                </button>
              </div>
              <textarea
                className={`${input} mt-2 min-h-28`}
                placeholder="Conținut"
                value={k.content}
                maxLength={20000}
                aria-label="Conținutul intrării"
                onChange={(e) =>
                  set("knowledge", config.knowledge.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))
                }
              />
            </div>
          ))}
          {config.knowledge.length < 50 && (
            <button
              type="button"
              className={button.secondary}
              onClick={() => set("knowledge", [...config.knowledge, { id: newId(), title: "", content: "" }])}
            >
              + Adaugă o intrare
            </button>
          )}
        </Section>

        <Section title="Ce are voie să facă" hint="Pe lângă a răspunde. Tot ce produce agentul ajunge în inbox.">
          {(Object.keys(CAP_LABEL) as (keyof Capabilities)[]).map((key) => {
            const blocked = !intern && INTERN_ONLY.includes(key);
            return (
              <label key={key} className={`flex items-start gap-3 ${blocked ? "opacity-50" : ""}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 accent-stone-900"
                  checked={config.capabilities[key] && !blocked}
                  disabled={blocked}
                  onChange={(e) => setCap(key, e.target.checked)}
                />
                <span>
                  <span className="text-sm font-medium text-stone-900">{CAP_LABEL[key]}</span>
                  <span className="block text-xs text-stone-500">
                    {CAP_HELP[key]}
                    {blocked && " Doar pentru agenții interni: un vizitator n-ar trebui să poată scrie în numele tău sau în memoria agentului."}
                  </span>
                </span>
              </label>
            );
          })}
          {config.capabilities.handoff && (
            <Field label="Când predă unui om">
              <textarea
                className={`${input} min-h-16`}
                value={config.handoffWhen}
                maxLength={1000}
                onChange={(e) => set("handoffWhen", e.target.value)}
              />
            </Field>
          )}
        </Section>

        <Section title="Începutul conversației">
          <Field label="Mesaj de bun venit">
            <textarea className={`${input} min-h-16`} value={config.welcome} maxLength={500} onChange={(e) => set("welcome", e.target.value)} />
          </Field>
          <Field label="Sugestii" hint="(butoane cu primele întrebări, câte una pe rând, maximum 6)">
            <textarea
              className={`${input} min-h-20`}
              value={config.suggestions.join("\n")}
              onChange={(e) => set("suggestions", e.target.value.split("\n").slice(0, 6))}
            />
          </Field>
        </Section>

        {config.capabilities.memory && intern && (
          <Section title="Ce ține minte" hint="Agentul adaugă și șterge singur note când îi spui. Le poți șterge și tu.">
            {notes.length === 0 ? (
              <p className="text-sm text-stone-400">Nimic încă. Spune-i în chat „ține minte că…”.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {notes.map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-3 py-2 text-sm text-stone-700">
                    <span>{n.text}</span>
                    <form action={deleteNote}>
                      <input type="hidden" name="id" value={n.id} />
                      <button className={button.ghost}>Șterge</button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        <Section title="Publicare">
          {canPublish ? (
            <>
              <p className="text-sm text-stone-600">
                {agent.published
                  ? "Agentul e public. Oricine are linkul poate vorbi cu el, fără parolă."
                  : "Agentul nu e public încă. Când îl publici, primește un link pe care îl poți pune pe site sau trimite clienților."}
              </p>
              {agent.published && (
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-stone-100 px-3 py-2 text-xs text-stone-700">{publicUrl}</code>
                  <button type="button" className={button.secondary} onClick={() => navigator.clipboard?.writeText(publicUrl)}>
                    Copiază
                  </button>
                  <a href={`/a/${agent.slug}`} target="_blank" rel="noreferrer" className={button.secondary}>
                    Deschide
                  </a>
                </div>
              )}
              <button type="button" onClick={togglePublished} disabled={publishing} className={agent.published ? button.secondary : button.primary}>
                {publishing ? "…" : agent.published ? "Oprește publicarea" : "Publică"}
              </button>
            </>
          ) : (
            <p className="text-sm text-stone-500">
              Agenții interni nu au pagină publică. Alege „Cu clienții” și salvează ca să-l poți publica.
            </p>
          )}
        </Section>

        <section className="rounded-xl border border-red-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-red-800">Șterge agentul</h2>
          <p className="mt-0.5 text-xs text-stone-500">Se șterg și ce a pus în inbox și ce ține minte. Nu se poate anula.</p>
          <form
            action={deleteAgent}
            className="mt-3"
            onSubmit={(e) => {
              if (!confirm(`Ștergi „${saved.name}”?`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={agent.id} />
            <button className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
              Șterge agentul
            </button>
          </form>
        </section>
      </div>

      {/* Chatul de test */}
      <div id="test" className="min-w-0 scroll-mt-4 lg:sticky lg:top-4 lg:self-start">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-stone-900">Încearcă-l</h2>
          <span className="text-xs text-stone-400">{dirty ? "folosește versiunea salvată, fără modificările noi" : "ce produce apare în inbox, marcat „test”"}</span>
        </div>
        <Chat
          send={testChat.bind(null, agent.id)}
          welcome={saved.welcome}
          suggestions={saved.suggestions.filter((s) => s.trim())}
          storageKey={`atelier-test-${agent.id}`}
          agentName={saved.name}
          showCreated
          className="h-[70vh] lg:h-[calc(100vh-6rem)]"
        />
      </div>
    </div>
  );
}
