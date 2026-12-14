// Magazin în memorie pentru modul demo. Se resetează la repornirea serverului.
import { slugify } from "../format";
import { TEMPLATES } from "../templates";
import type { Agent, AgentNote, InboxItem, Store } from "../types";

interface Data {
  agents: Agent[];
  inbox: InboxItem[];
  notes: AgentNote[];
}

const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const clone = <T>(v: T): T => structuredClone(v);

function seed(): Data {
  const receptionist = TEMPLATES.find((t) => t.id === "receptionist")!.build();
  const personal = TEMPLATES.find((t) => t.id === "personal")!.build();
  const a1: Agent = {
    id: newId(),
    slug: slugify(receptionist.name),
    published: true,
    config: receptionist,
    created_at: hoursAgo(72),
    updated_at: hoursAgo(20),
  };
  const a2: Agent = {
    id: newId(),
    slug: slugify(personal.name),
    published: false,
    config: personal,
    created_at: hoursAgo(48),
    updated_at: hoursAgo(48),
  };
  return {
    agents: [a1, a2],
    inbox: [
      {
        id: newId(),
        agent_id: a1.id,
        kind: "cerere",
        status: "nou",
        title: "Sare siguranța când pornește mașina de spălat",
        fields: {
          nume: "Ioana Radu",
          telefon: "0729 645 118",
          adresa: "Str. Mihai Bravu 140, București",
          detalii: "Sare siguranța din baie de fiecare dată când pornește mașina de spălat. Se întâmplă de o săptămână.",
          urgenta: "nu e urgent",
          interval_preferat: "joi sau vineri dimineața",
        },
        body: null,
        source: "public",
        created_at: hoursAgo(5),
        decided_at: null,
      },
      {
        id: newId(),
        agent_id: a1.id,
        kind: "predare",
        status: "nou",
        title: "Client nemulțumit de montajul unui boiler",
        fields: {
          nume: "Elena Dumitru",
          telefon: "0733 551 820",
          rezumat: "Boilerul montat săptămâna trecută picură la racord. Clienta cere să vină cineva azi și e supărată.",
        },
        body: null,
        source: "public",
        created_at: hoursAgo(2),
        decided_at: null,
      },
    ],
    notes: [
      { id: newId(), agent_id: a2.id, text: "Prefer răspunsuri scurte, cu liste.", created_at: hoursAgo(47) },
    ],
  };
}

const g = globalThis as unknown as { __atelierDemo?: Data };
const data = () => (g.__atelierDemo ??= seed());

export const memoryStore: Store = {
  mode: "demo",

  async listAgents() {
    return clone([...data().agents].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
  },
  async getAgent(id) {
    return clone(data().agents.find((a) => a.id === id) ?? null);
  },
  async getAgentBySlug(slug) {
    return clone(data().agents.find((a) => a.slug === slug) ?? null);
  },
  async createAgent(config) {
    let slug = slugify(config.name);
    while (data().agents.some((a) => a.slug === slug)) slug = `${slugify(config.name)}-${Math.random().toString(36).slice(2, 6)}`;
    const agent: Agent = { id: newId(), slug, published: false, config, created_at: nowIso(), updated_at: nowIso() };
    data().agents.push(agent);
    return clone(agent);
  },
  async updateAgent(id, patch) {
    const a = data().agents.find((x) => x.id === id);
    if (!a) return null;
    if (patch.config) a.config = patch.config;
    if (patch.published !== undefined) a.published = patch.published;
    a.updated_at = nowIso();
    return clone(a);
  },
  async deleteAgent(id) {
    const d = data();
    d.agents = d.agents.filter((a) => a.id !== id);
    d.inbox = d.inbox.filter((i) => i.agent_id !== id);
    d.notes = d.notes.filter((n) => n.agent_id !== id);
  },

  async listInbox() {
    return clone([...data().inbox].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  },
  async addInboxItem(item) {
    const row: InboxItem = { id: newId(), status: "nou", body: null, created_at: nowIso(), decided_at: null, ...item };
    row.body = item.body ?? null;
    data().inbox.push(row);
    return clone(row);
  },
  async decideInboxItem(id, status, body) {
    const row = data().inbox.find((i) => i.id === id);
    if (!row || row.status !== "nou") return null;
    row.status = status;
    row.decided_at = nowIso();
    if (body !== undefined) row.body = body;
    return clone(row);
  },

  async listNotes(agentId) {
    return clone(data().notes.filter((n) => n.agent_id === agentId).sort((a, b) => a.created_at.localeCompare(b.created_at)));
  },
  async addNote(agentId, text) {
    const note: AgentNote = { id: newId(), agent_id: agentId, text, created_at: nowIso() };
    data().notes.push(note);
    return clone(note);
  },
  async deleteNote(id) {
    const d = data();
    d.notes = d.notes.filter((n) => n.id !== id);
  },
};
