"use server";

import { refresh } from "next/cache";
import { AssistantError, runAssistant, type ChatTurn } from "@/lib/assistant";
import { CHANNEL_LABEL, JOB_STATUS_LABEL, fmtRon } from "@/lib/format";
import { store } from "@/lib/store";
import type { JobStatus } from "@/lib/types";

const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

async function clientName(id: string) {
  const s = await store().snapshot();
  return s.clients.find((c) => c.id === id)?.name ?? "client";
}

// ── Aprobări ────────────────────────────────────────────────────────────────

export async function approveDraft(form: FormData) {
  const body = str(form, "body");
  const draft = await store().decideDraft(str(form, "id"), "aprobata", body || undefined);
  if (draft) {
    await store().addActivity(
      "mesaj_aprobat",
      `Mesaj ${CHANNEL_LABEL[draft.channel]} aprobat pentru ${await clientName(draft.client_id)}. (Prototip: trimiterea reală nu e conectată încă.)`,
      draft.client_id,
    );
  }
  refresh();
}

export async function rejectDraft(form: FormData) {
  const draft = await store().decideDraft(str(form, "id"), "respinsa");
  if (draft) {
    await store().addActivity(
      "mesaj_respins",
      `Mesaj respins pentru ${await clientName(draft.client_id)}.`,
      draft.client_id,
    );
  }
  refresh();
}

// ── Lucrări și facturi ──────────────────────────────────────────────────────

export async function setJobStatus(form: FormData) {
  const status = str(form, "status") as JobStatus;
  if (!(status in JOB_STATUS_LABEL)) return;
  const job = await store().updateJobStatus(str(form, "id"), status);
  if (job) {
    await store().addActivity(
      "lucrare_actualizata",
      `„${job.title}” (${await clientName(job.client_id)}) a trecut în starea „${JOB_STATUS_LABEL[status]}”.`,
      job.client_id,
    );
  }
  refresh();
}

export async function markInvoicePaid(form: FormData) {
  const inv = await store().markInvoicePaid(str(form, "id"));
  if (inv) {
    await store().addActivity(
      "plata_primita",
      `Plată primită: ${fmtRon(inv.amount_ron)} de la ${await clientName(inv.client_id)} (${inv.number}).`,
      inv.client_id,
    );
  }
  refresh();
}

// ── Rutine ──────────────────────────────────────────────────────────────────

export async function toggleRoutine(form: FormData) {
  await store().setRoutineEnabled(str(form, "id"), str(form, "enabled") === "true");
  refresh();
}

export async function createRoutine(form: FormData) {
  const title = str(form, "title");
  const instruction = str(form, "instruction");
  const schedule = str(form, "schedule") || "Manual";
  if (!title || !instruction) return;
  await store().createRoutine({ title, instruction, schedule });
  refresh();
}

export type RunState = { ok: boolean; text: string } | null;

export async function runRoutine(_prev: RunState, form: FormData): Promise<RunState> {
  const s = await store().snapshot();
  const routine = s.routines.find((r) => r.id === str(form, "id"));
  if (!routine) return { ok: false, text: "Rutina nu mai există." };
  try {
    const res = await runAssistant([
      {
        role: "user",
        content: `Rulează rutina „${routine.title}”. Instrucțiunea permanentă: ${routine.instruction}\n\nLa final, spune pe scurt ce ai găsit și ce ai pus la aprobare.`,
      },
    ]);
    await store().recordRoutineRun(routine.id, res.text);
    await store().addActivity(
      "rutina_rulata",
      `Rutina „${routine.title}” a rulat: ${res.draftsCreated} mesaje puse la aprobare.`,
    );
    refresh();
    return { ok: true, text: res.text };
  } catch (err) {
    return { ok: false, text: err instanceof AssistantError ? err.message : "Rutina a eșuat. Încearcă din nou." };
  }
}

// ── Asistent (chat) ─────────────────────────────────────────────────────────

export type ChatReply =
  | { ok: true; text: string; draftsCreated: number; jobsCreated: number }
  | { ok: false; text: string };

export async function sendChat(history: ChatTurn[]): Promise<ChatReply> {
  const clean = history
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
    .map((t) => ({ role: t.role, content: t.content.slice(0, 8000) }))
    .slice(-30);
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== "user") {
    return { ok: false, text: "Scrie un mesaj." };
  }
  try {
    const res = await runAssistant(clean);
    if (res.draftsCreated || res.jobsCreated) refresh();
    return { ok: true, ...res };
  } catch (err) {
    console.error(err);
    return {
      ok: false,
      text: err instanceof AssistantError ? err.message : "Ceva n-a mers. Încearcă din nou.",
    };
  }
}
