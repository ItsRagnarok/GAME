// Magazin în memorie pentru modul demo. Datele se resetează la repornirea
// serverului; pe Vercel, fiecare instanță are propria copie.
import { buildSeed } from "../seed";
import type { Snapshot, Store } from "../types";

const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();

const globalForDemo = globalThis as unknown as { __calfaDemo?: Snapshot };

function data(): Snapshot {
  globalForDemo.__calfaDemo ??= buildSeed(newId);
  return globalForDemo.__calfaDemo;
}

const clone = <T>(v: T): T => structuredClone(v);

export const memoryStore: Store = {
  mode: "demo",

  async snapshot() {
    return clone(data());
  },

  async createDraft(input) {
    const draft = {
      id: newId(),
      client_id: input.client_id,
      job_id: input.job_id ?? null,
      invoice_id: input.invoice_id ?? null,
      channel: input.channel,
      body: input.body,
      reason: input.reason,
      status: "in_asteptare" as const,
      created_by: input.created_by ?? "asistent",
      created_at: nowIso(),
      decided_at: null,
    };
    data().drafts.unshift(draft);
    return clone(draft);
  },

  async decideDraft(id, decision, body) {
    const draft = data().drafts.find((d) => d.id === id);
    if (!draft || draft.status !== "in_asteptare") return null;
    draft.status = decision;
    draft.decided_at = nowIso();
    if (body !== undefined) draft.body = body;
    return clone(draft);
  },

  async createJob(input) {
    const client = data().clients.find((c) => c.id === input.client_id);
    const job = {
      id: newId(),
      client_id: input.client_id,
      title: input.title,
      description: input.description,
      category: input.category,
      status: "cerere_noua" as const,
      scheduled_at: input.scheduled_at ?? null,
      address: input.address ?? (client ? `${client.address}, ${client.city}` : ""),
      technician: null,
      estimate_ron: input.estimate_ron ?? null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    data().jobs.unshift(job);
    return clone(job);
  },

  async updateJobStatus(id, status) {
    const job = data().jobs.find((j) => j.id === id);
    if (!job) return null;
    job.status = status;
    job.updated_at = nowIso();
    return clone(job);
  },

  async markInvoicePaid(id) {
    const inv = data().invoices.find((i) => i.id === id);
    if (!inv) return null;
    inv.paid_at ??= nowIso();
    return clone(inv);
  },

  async addActivity(kind, text, client_id = null) {
    data().activity.unshift({ id: newId(), kind, text, client_id, created_at: nowIso() });
  },

  async createRoutine(input) {
    const routine = {
      id: newId(),
      ...input,
      enabled: true,
      last_run_at: null,
      last_result: null,
      created_at: nowIso(),
    };
    data().routines.push(routine);
    return clone(routine);
  },

  async setRoutineEnabled(id, enabled) {
    const r = data().routines.find((x) => x.id === id);
    if (r) r.enabled = enabled;
  },

  async recordRoutineRun(id, result) {
    const r = data().routines.find((x) => x.id === id);
    if (r) {
      r.last_run_at = nowIso();
      r.last_result = result;
    }
  },
};
