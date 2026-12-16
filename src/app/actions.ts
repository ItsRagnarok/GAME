"use server";

import { refresh } from "next/cache";
import { cuScop } from "@/lib/consum";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AgentError, runAgent, type ChatSource, type ChatTurn, type Created } from "@/lib/agent-runtime";
import { passwordOk } from "@/lib/auth";
import { store } from "@/lib/store";
import { ALL_TEMPLATES } from "@/lib/templates";
import { AGENT_COLORS, type AgentConfig } from "@/lib/types";

const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/**
 * Acțiunile de server sunt endpointuri publice: oricine le poate apela direct,
 * inclusiv de pe pagina publică /a/..., pe care proxy-ul nu o protejează.
 * De aceea fiecare acțiune de administrare verifică ea însăși parola.
 */
async function requireOwner() {
  if (!passwordOk((await headers()).get("authorization"))) throw new Error("Neautorizat");
}

// ── Agenți ──────────────────────────────────────────────────────────────────

export async function createAgentFromTemplate(form: FormData) {
  await requireOwner();
  const template = ALL_TEMPLATES.find((t) => t.id === str(form, "template")) ?? ALL_TEMPLATES.at(-1)!;
  const agent = await store().createAgent(template.build());
  redirect(`/agenti/${agent.id}`);
}

const ConfigSchema = z.object({
  name: z.string().trim().min(1, "Agentul are nevoie de un nume.").max(80),
  color: z.enum(AGENT_COLORS),
  description: z.string().max(300),
  audience: z.enum(["intern", "public"]),
  organization: z.string().max(500),
  instructions: z.string().max(8000),
  tone: z.enum(["prietenos", "profesionist", "concis", "jucaus"]),
  language: z.enum(["ro", "en", "auto"]),
  never: z.string().max(3000),
  handoffWhen: z.string().max(1000),
  knowledge: z
    .array(z.object({ id: z.string(), title: z.string().max(200), content: z.string().max(20000) }))
    .max(50),
  capabilities: z.object({
    leads: z.boolean(),
    handoff: z.boolean(),
    drafts: z.boolean(),
    memory: z.boolean(),
    webSearch: z.boolean(),
  }),
  welcome: z.string().max(500),
  suggestions: z.array(z.string().max(120)).max(6),
});

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string };

export async function saveAgent(id: string, config: AgentConfig): Promise<SaveResult> {
  await requireOwner();
  const parsed = ConfigSchema.safeParse(config);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Configurație invalidă." };
  const total = parsed.data.knowledge.reduce((n, k) => n + k.title.length + k.content.length, 0);
  if (total > 100_000) return { ok: false, error: "Cunoștințele depășesc 100.000 de caractere. Scurtează-le." };
  const data: AgentConfig = {
    ...parsed.data,
    knowledge: parsed.data.knowledge.filter((k) => k.title.trim() || k.content.trim()),
    suggestions: parsed.data.suggestions.map((s) => s.trim()).filter(Boolean),
  };
  const current = await store().getAgent(id);
  if (!current) return { ok: false, error: "Agentul nu mai există." };
  // Un agent intern nu poate rămâne public.
  const published = data.audience === "public" ? current.published : false;
  await store().updateAgent(id, { config: data, published });
  refresh();
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function setPublished(id: string, published: boolean): Promise<SaveResult> {
  await requireOwner();
  const agent = await store().getAgent(id);
  if (!agent) return { ok: false, error: "Agentul nu mai există." };
  if (published && agent.config.audience !== "public") {
    return { ok: false, error: "Doar agenții care vorbesc cu clienții pot fi publicați." };
  }
  await store().updateAgent(id, { published });
  refresh();
  return { ok: true, savedAt: new Date().toISOString() };
}

export async function deleteAgent(form: FormData) {
  await requireOwner();
  await store().deleteAgent(str(form, "id"));
  redirect("/");
}

export async function deleteNote(form: FormData) {
  await requireOwner();
  await store().deleteNote(str(form, "id"));
  refresh();
}

// ── Inbox ───────────────────────────────────────────────────────────────────

export async function resolveItem(form: FormData) {
  await requireOwner();
  await store().decideInboxItem(str(form, "id"), "rezolvat");
  refresh();
}

export async function approveDraft(form: FormData) {
  await requireOwner();
  const body = str(form, "body");
  await store().decideInboxItem(str(form, "id"), "aprobat", body || undefined);
  refresh();
}

export async function rejectItem(form: FormData) {
  await requireOwner();
  await store().decideInboxItem(str(form, "id"), "respins");
  refresh();
}

// ── Chat ────────────────────────────────────────────────────────────────────

export type ChatReply = { ok: true; text: string; created: Created } | { ok: false; text: string };

// Limită simplă pentru chatul public, în memoria instanței (nu e partajată între servere).
const hits = new Map<string, number[]>();
function rateLimited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

function cleanHistory(history: ChatTurn[], maxTurns: number, maxChars: number): ChatTurn[] | null {
  const clean = history
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string" && t.content.trim())
    .map((t) => ({ role: t.role, content: t.content.slice(0, maxChars) }))
    .slice(-maxTurns);
  while (clean.length && clean[0].role !== "user") clean.shift();
  return clean.length && clean.at(-1)!.role === "user" ? clean : null;
}

async function chat(agentId: string, history: ChatTurn[], source: ChatSource): Promise<ChatReply> {
  const agent = await store().getAgent(agentId);
  if (!agent || (source === "public" && !agent.published)) {
    return { ok: false, text: "Acest agent nu este disponibil." };
  }
  const turns = source === "public" ? cleanHistory(history, 30, 2000) : cleanHistory(history, 60, 10000);
  if (!turns) return { ok: false, text: "Scrie un mesaj." };
  if (source === "public") {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "necunoscut";
    if (rateLimited(`${agentId}:${ip}`, 20, 10 * 60_000)) {
      return { ok: false, text: "Ai trimis multe mesaje într-un timp scurt. Încearcă din nou peste câteva minute." };
    }
  }
  try {
    const res = await cuScop(source === "public" ? "atelier (public)" : "atelier", "Atelier", () => runAgent(agent, turns, source));
    if (source === "test" && Object.values(res.created).some(Boolean)) refresh();
    return { ok: true, ...res };
  } catch (err) {
    console.error(err);
    return { ok: false, text: err instanceof AgentError ? err.message : "Ceva n-a mers. Încearcă din nou." };
  }
}

/** Chatul de test din editor (proprietarul). */
export async function testChat(agentId: string, history: ChatTurn[]) {
  await requireOwner();
  return chat(agentId, history, "test");
}

/** Chatul public, pentru agenții publicați. */
export async function publicChat(agentId: string, history: ChatTurn[]) {
  return chat(agentId, history, "public");
}
