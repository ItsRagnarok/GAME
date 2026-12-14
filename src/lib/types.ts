// Modelul de date al prototipului. Aceleași forme sunt folosite și de
// magazinul din memorie (modul demo) și de cel din Supabase.

export type ClientKind = "persoana" | "firma";

export interface Client {
  id: string;
  name: string;
  kind: ClientKind;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  notes: string | null;
  created_at: string;
}

export type JobCategory = "electrica" | "sanitara" | "termica" | "mentenanta";

export type JobStatus =
  | "cerere_noua"
  | "programata"
  | "in_lucru"
  | "finalizata"
  | "anulata";

export interface Job {
  id: string;
  client_id: string;
  title: string;
  description: string;
  category: JobCategory;
  status: JobStatus;
  scheduled_at: string | null;
  address: string;
  technician: string | null;
  estimate_ron: number | null;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  number: string;
  client_id: string;
  job_id: string | null;
  amount_ron: number;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
}

export type Channel = "whatsapp" | "sms" | "email";
export type DraftStatus = "in_asteptare" | "aprobata" | "respinsa";

export interface Draft {
  id: string;
  client_id: string;
  job_id: string | null;
  invoice_id: string | null;
  channel: Channel;
  body: string;
  reason: string;
  status: DraftStatus;
  created_by: "asistent" | "utilizator";
  created_at: string;
  decided_at: string | null;
}

export type ActivityKind =
  | "cerere_noua"
  | "mesaj_primit"
  | "plata_primita"
  | "lucrare_actualizata"
  | "mesaj_aprobat"
  | "mesaj_respins"
  | "rutina_rulata";

export interface Activity {
  id: string;
  kind: ActivityKind;
  text: string;
  client_id: string | null;
  created_at: string;
}

export interface Routine {
  id: string;
  title: string;
  instruction: string;
  schedule: string;
  enabled: boolean;
  last_run_at: string | null;
  last_result: string | null;
  created_at: string;
}

export interface Snapshot {
  clients: Client[];
  jobs: Job[];
  invoices: Invoice[];
  drafts: Draft[];
  activity: Activity[];
  routines: Routine[];
}

export interface NewDraft {
  client_id: string;
  job_id?: string | null;
  invoice_id?: string | null;
  channel: Channel;
  body: string;
  reason: string;
  created_by?: "asistent" | "utilizator";
}

export interface NewJob {
  client_id: string;
  title: string;
  description: string;
  category: JobCategory;
  address?: string;
  scheduled_at?: string | null;
  estimate_ron?: number | null;
}

/** Operațiile de care are nevoie aplicația; implementate de fiecare magazin. */
export interface Store {
  readonly mode: "demo" | "supabase";
  snapshot(): Promise<Snapshot>;
  createDraft(input: NewDraft): Promise<Draft>;
  decideDraft(
    id: string,
    decision: "aprobata" | "respinsa",
    body?: string,
  ): Promise<Draft | null>;
  createJob(input: NewJob): Promise<Job>;
  updateJobStatus(id: string, status: JobStatus): Promise<Job | null>;
  markInvoicePaid(id: string): Promise<Invoice | null>;
  addActivity(
    kind: ActivityKind,
    text: string,
    client_id?: string | null,
  ): Promise<void>;
  createRoutine(input: {
    title: string;
    instruction: string;
    schedule: string;
  }): Promise<Routine>;
  setRoutineEnabled(id: string, enabled: boolean): Promise<void>;
  recordRoutineRun(id: string, result: string): Promise<void>;
}
