// Modelul de date: agenți configurabili, ce produc ei (inbox) și ce rețin (notițe).

/** Cu cine vorbește agentul. */
export type Audience = "intern" | "public";

export type Tone = "prietenos" | "profesionist" | "concis" | "jucaus";

export type Language = "ro" | "en" | "auto";

export interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
}

/** Ce are voie agentul să facă, pe lângă a răspunde. */
export interface Capabilities {
  /** Colectează datele cuiva și înregistrează o cerere în inbox. */
  leads: boolean;
  /** Predă conversația unui om, cu un rezumat, în inbox. */
  handoff: boolean;
  /** Pregătește mesaje pentru alții, care așteaptă aprobarea în inbox. Doar agenți interni. */
  drafts: boolean;
  /** Ține minte lucruri între conversații. Doar agenți interni. */
  memory: boolean;
  /** Caută pe internet. */
  webSearch: boolean;
}

export interface AgentConfig {
  name: string;
  /** O culoare din paleta fixă, pentru avatar. */
  color: AgentColor;
  description: string;
  audience: Audience;
  /** Pentru cine lucrează agentul: firma, proiectul sau persoana. */
  organization: string;
  /** Ce face agentul, în cuvintele utilizatorului. */
  instructions: string;
  tone: Tone;
  language: Language;
  /** Lucruri pe care agentul nu le face niciodată, câte una pe rând. */
  never: string;
  /** Când predă unui om (dacă poate preda). */
  handoffWhen: string;
  knowledge: KnowledgeEntry[];
  capabilities: Capabilities;
  welcome: string;
  suggestions: string[];
}

export const AGENT_COLORS = ["amber", "sky", "emerald", "rose", "violet", "stone"] as const;
export type AgentColor = (typeof AGENT_COLORS)[number];

export interface Agent {
  id: string;
  /** Adresa publică: /a/<slug>. */
  slug: string;
  published: boolean;
  config: AgentConfig;
  created_at: string;
  updated_at: string;
}

export type InboxKind = "cerere" | "predare" | "ciorna";
export type InboxStatus = "nou" | "rezolvat" | "aprobat" | "respins";

export interface InboxItem {
  id: string;
  agent_id: string;
  kind: InboxKind;
  status: InboxStatus;
  title: string;
  /** Câmpurile colectate de agent (nume, telefon, detalii etc.). */
  fields: Record<string, string>;
  /** Pentru ciorne: textul mesajului, editabil înainte de aprobare. */
  body: string | null;
  /** „test” dacă a apărut în chatul de test din editor, „public” dacă a venit de la un vizitator. */
  source: "test" | "public";
  created_at: string;
  decided_at: string | null;
}

export interface AgentNote {
  id: string;
  agent_id: string;
  text: string;
  created_at: string;
}

export interface NewInboxItem {
  agent_id: string;
  kind: InboxKind;
  title: string;
  fields: Record<string, string>;
  body?: string | null;
  source: "test" | "public";
}

export interface Store {
  readonly mode: "demo" | "supabase";
  listAgents(): Promise<Agent[]>;
  getAgent(id: string): Promise<Agent | null>;
  getAgentBySlug(slug: string): Promise<Agent | null>;
  createAgent(config: AgentConfig): Promise<Agent>;
  updateAgent(id: string, patch: { config?: AgentConfig; published?: boolean }): Promise<Agent | null>;
  deleteAgent(id: string): Promise<void>;

  listInbox(): Promise<InboxItem[]>;
  addInboxItem(item: NewInboxItem): Promise<InboxItem>;
  decideInboxItem(id: string, status: Exclude<InboxStatus, "nou">, body?: string): Promise<InboxItem | null>;

  listNotes(agentId: string): Promise<AgentNote[]>;
  addNote(agentId: string, text: string): Promise<AgentNote>;
  deleteNote(id: string): Promise<void>;
}
