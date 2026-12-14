// Magazin pe Supabase. Doar pe server, cu cheia service role; RLS e activ fără
// politici, deci cheia publică nu poate citi tabelele.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { slugify } from "../format";
import type { Agent, AgentNote, InboxItem, Store } from "../types";

let client: SupabaseClient | null = null;
function db(): SupabaseClient {
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data as T;
}

const nowIso = () => new Date().toISOString();

export const supabaseStore: Store = {
  mode: "supabase",

  async listAgents() {
    return check(await db().from("agents").select("*").order("updated_at", { ascending: false })) as Agent[];
  },
  async getAgent(id) {
    return check(await db().from("agents").select("*").eq("id", id).maybeSingle()) as Agent | null;
  },
  async getAgentBySlug(slug) {
    return check(await db().from("agents").select("*").eq("slug", slug).maybeSingle()) as Agent | null;
  },
  async createAgent(config) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = attempt === 0 ? slugify(config.name) : `${slugify(config.name)}-${Math.random().toString(36).slice(2, 6)}`;
      const res = await db().from("agents").insert({ slug, config }).select().single();
      if (res.error?.code === "23505") continue; // adresă deja folosită
      return check(res) as Agent;
    }
    throw new Error("Nu am găsit o adresă liberă pentru agent.");
  },
  async updateAgent(id, patch) {
    return check(
      await db()
        .from("agents")
        .update({ ...patch, updated_at: nowIso() })
        .eq("id", id)
        .select()
        .maybeSingle(),
    ) as Agent | null;
  },
  async deleteAgent(id) {
    check(await db().from("agents").delete().eq("id", id));
  },

  async listInbox() {
    return check(await db().from("inbox_items").select("*").order("created_at", { ascending: false }).limit(200)) as InboxItem[];
  },
  async addInboxItem(item) {
    return check(await db().from("inbox_items").insert({ ...item, body: item.body ?? null }).select().single()) as InboxItem;
  },
  async decideInboxItem(id, status, body) {
    const patch: Partial<InboxItem> = { status, decided_at: nowIso() };
    if (body !== undefined) patch.body = body;
    return check(
      await db().from("inbox_items").update(patch).eq("id", id).eq("status", "nou").select().maybeSingle(),
    ) as InboxItem | null;
  },

  async listNotes(agentId) {
    return check(await db().from("agent_notes").select("*").eq("agent_id", agentId).order("created_at")) as AgentNote[];
  },
  async addNote(agentId, text) {
    return check(await db().from("agent_notes").insert({ agent_id: agentId, text }).select().single()) as AgentNote;
  },
  async deleteNote(id) {
    check(await db().from("agent_notes").delete().eq("id", id));
  },
};
