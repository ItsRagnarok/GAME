// Magazin pe Supabase. Rulează doar pe server, cu cheia service role:
// tabelele au RLS activ fără politici, deci browserul nu le poate citi direct.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Activity,
  Client,
  Draft,
  Invoice,
  Job,
  Routine,
  Store,
} from "../types";

let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  client ??= createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return client;
}

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data as T;
}

const nowIso = () => new Date().toISOString();

export const supabaseStore: Store = {
  mode: "supabase",

  async snapshot() {
    const [clients, jobs, invoices, drafts, activity, routines] = await Promise.all([
      db().from("clients").select("*").order("name"),
      db().from("jobs").select("*").order("created_at", { ascending: false }),
      db().from("invoices").select("*").order("issued_at", { ascending: false }),
      db().from("drafts").select("*").order("created_at", { ascending: false }),
      db().from("activity").select("*").order("created_at", { ascending: false }).limit(50),
      db().from("routines").select("*").order("created_at"),
    ]);
    return {
      clients: check(clients) as Client[],
      jobs: (check(jobs) as Job[]).map((j) => ({
        ...j,
        estimate_ron: j.estimate_ron === null ? null : Number(j.estimate_ron),
      })),
      invoices: (check(invoices) as Invoice[]).map((i) => ({
        ...i,
        amount_ron: Number(i.amount_ron),
      })),
      drafts: check(drafts) as Draft[],
      activity: check(activity) as Activity[],
      routines: check(routines) as Routine[],
    };
  },

  async createDraft(input) {
    return check(
      await db()
        .from("drafts")
        .insert({
          client_id: input.client_id,
          job_id: input.job_id ?? null,
          invoice_id: input.invoice_id ?? null,
          channel: input.channel,
          body: input.body,
          reason: input.reason,
          created_by: input.created_by ?? "asistent",
        })
        .select()
        .single(),
    ) as Draft;
  },

  async decideDraft(id, decision, body) {
    const patch: Partial<Draft> = { status: decision, decided_at: nowIso() };
    if (body !== undefined) patch.body = body;
    const res = await db()
      .from("drafts")
      .update(patch)
      .eq("id", id)
      .eq("status", "in_asteptare")
      .select()
      .maybeSingle();
    return check(res) as Draft | null;
  },

  async createJob(input) {
    let address = input.address;
    if (!address) {
      const c = check(
        await db().from("clients").select("address, city").eq("id", input.client_id).single(),
      ) as Pick<Client, "address" | "city">;
      address = `${c.address}, ${c.city}`;
    }
    return check(
      await db()
        .from("jobs")
        .insert({
          client_id: input.client_id,
          title: input.title,
          description: input.description,
          category: input.category,
          scheduled_at: input.scheduled_at ?? null,
          estimate_ron: input.estimate_ron ?? null,
          address,
        })
        .select()
        .single(),
    ) as Job;
  },

  async updateJobStatus(id, status) {
    const res = await db()
      .from("jobs")
      .update({ status, updated_at: nowIso() })
      .eq("id", id)
      .select()
      .maybeSingle();
    return check(res) as Job | null;
  },

  async markInvoicePaid(id) {
    const res = await db()
      .from("invoices")
      .update({ paid_at: nowIso() })
      .eq("id", id)
      .is("paid_at", null)
      .select()
      .maybeSingle();
    return check(res) as Invoice | null;
  },

  async addActivity(kind, text, client_id = null) {
    check(await db().from("activity").insert({ kind, text, client_id }));
  },

  async createRoutine(input) {
    return check(await db().from("routines").insert(input).select().single()) as Routine;
  },

  async setRoutineEnabled(id, enabled) {
    check(await db().from("routines").update({ enabled }).eq("id", id));
  },

  async recordRoutineRun(id, result) {
    check(
      await db()
        .from("routines")
        .update({ last_run_at: nowIso(), last_result: result })
        .eq("id", id),
    );
  },
};
