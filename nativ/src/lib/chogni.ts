// Chogni: tot ce-ți scrie Fulger singur, ținut pe server (același pe site, pe alt telefon și aici).
// Se trezește la o oră sau din câte în câte ore, citește tot, un subiect sau o conversație și vine cu idei sau întrebări.
// „Când taci” e și pragul după care Fulger se gândește dacă să-ți scrie, aici în telefon.
import { cere } from "./api";
import { EMPTY, esteConv, get, saveConv, set, type Chat, type ConvId } from "./store";

export const ORE = [1, 2, 3, 4, 6, 8, 12] as const;
/** „Când taci” (Setări › Notificări): după cât timp de liniște se gândește dacă are de ce să-ți scrie. */
export const TACERE = [
  { v: 0, label: "Nu" },
  { v: 120, label: "2 min" },
  { v: 600, label: "10 min" },
  { v: 3600, label: "1 oră" },
] as const;
export const FEL = [
  { id: "idei", label: "Idei", vine: "idei" },
  { id: "intrebari", label: "Întrebări", vine: "întrebări" },
  { id: "amandoua", label: "Amândouă", vine: "idei și întrebări" },
] as const;

export type ChogniForm = {
  on: boolean;
  mod: "ora" | "interval";
  ora: string;
  ore: number;
  /** Îți scrie și când taci: după câte secunde (0 = nu). */
  tacere: number;
  subiect: string;
  conv: "" | ConvId;
  scrieIn: ConvId;
  fel: string;
  /** Te poate suna el. */
  suna: boolean;
};

export const CHOGNI_DEFAULT: ChogniForm = { on: true, mod: "interval", ora: "08:30", ore: 1, tacere: 600, subiect: "", conv: "", scrieIn: "main", fel: "amandoua", suna: false };

/** La fel ca pe site (și ca pe server): ce nu se potrivește ia valoarea din oficiu. */
export function cleanChogni(d: unknown): ChogniForm {
  const r = (d ?? {}) as Partial<ChogniForm>;
  return {
    on: r.on !== false,
    mod: r.mod === "ora" ? "ora" : "interval",
    ora: typeof r.ora === "string" && /^\d\d:\d\d$/.test(r.ora) ? r.ora : "08:30",
    ore: (ORE as readonly number[]).includes(Number(r.ore)) ? Number(r.ore) : 1,
    tacere: [0, 120, 600, 3600].includes(Number(r.tacere)) ? Number(r.tacere) : 600,
    subiect: typeof r.subiect === "string" ? r.subiect : "",
    conv: esteConv(r.conv) ? r.conv : "",
    scrieIn: esteConv(r.scrieIn) ? r.scrieIn : "main",
    fel: r.fel === "idei" || r.fel === "intrebari" ? r.fel : "amandoua",
    suna: r.suna === true,
  };
}

/** Ce apare în meniu lângă „Chogni”. */
export function chogniEticheta(f: ChogniForm | null): string | null {
  if (!f) return null;
  if (!f.on) return "oprit";
  return f.mod === "ora" ? `pornit · ${f.ora}` : `pornit · ${f.ore} h`;
}

/** „Îmi scrie când tac”: după câte secunde de liniște se gândește dacă să-ți scrie (0 = niciodată). */
export function aplicaRabdare(v: number) {
  if (get().settings.patience === v) return;
  set((a) => {
    // Cât scrie el, nu umblăm la conversație: pragul nou se folosește de la următorul mesaj.
    if (a.streaming) return { settings: { ...a.settings, patience: v }, ahead: null };
    const lastAt = [...a.chat.messages].reverse().find((m) => m.role === "user")?.at ?? Date.now();
    return {
      settings: { ...a.settings, patience: v },
      ahead: null,
      chat: { ...a.chat, nextCheckAt: v > 0 && a.chat.messages.length && !a.chat.unanswered ? Math.max(Date.now(), lastAt + v * 1000) : null },
    };
  });
}

/** Ce a spus serverul despre Chogni: îl ținem minte și potrivim pragul de liniște (ca pe site). */
export function primesteChogni(raw: unknown) {
  const f = cleanChogni(raw);
  if (JSON.stringify(f) !== JSON.stringify(get().chogni)) set({ chogni: f });
  aplicaRabdare(f.on ? f.tacere : 0);
}

export type Raspuns<T> = { ok: true; d: T } | { ok: false; error: string };

async function json<T>(path: string, init?: { method: string; body: unknown }): Promise<Raspuns<T>> {
  try {
    const res = await cere(path, init ? { method: init.method, headers: { "content-type": "application/json" }, body: JSON.stringify(init.body) } : {});
    const d = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (res.status === 401) return { ok: false, error: "Sesiunea a expirat. Ieși și intră din nou." };
    if (!res.ok) return { ok: false, error: d?.error || "Nu a mers acum. Mai încearcă." };
    return { ok: true, d };
  } catch {
    return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  }
}

export async function incarcaChogni(): Promise<Raspuns<ChogniForm>> {
  const r = await json<Record<string, unknown>>("/api/fulger/chogni");
  if (!r.ok) return r;
  primesteChogni(r.d);
  return { ok: true, d: cleanChogni(r.d) };
}

/** Salvează pe server (îi programează și trezirea). */
export async function salveazaChogni(f: ChogniForm): Promise<Raspuns<{ notificari: boolean }>> {
  const r = await json<{ notificari?: boolean }>("/api/fulger/chogni", { method: "POST", body: { ...f, profile: get().profile } });
  if (!r.ok) return r;
  set({ chogni: f });
  aplicaRabdare(f.on ? f.tacere : 0);
  return { ok: true, d: { notificari: !!r.d.notificari } };
}

let ultimaTacere = 0;
let randTacere: Promise<unknown> = Promise.resolve();
/** „Când taci” din Setări: se vede pe loc; la salvat pleacă de la ce e pe server (restul setărilor puteau fi schimbate de pe alt telefon).
 *  La atingeri repezi, salvările merg pe rând și rămâne ultima. Întoarce eroarea, dacă a fost. */
export function schimbaTacere(tacere: number): Promise<string | null> {
  const fost = get().chogni ?? CHOGNI_DEFAULT;
  const nr = ++ultimaTacere;
  primesteChogni({ ...fost, tacere });
  const r = randTacere.then(async () => {
    if (nr !== ultimaTacere) return null;
    const acum = await json<Record<string, unknown>>("/api/fulger/chogni");
    const pus = acum.ok ? await salveazaChogni({ ...cleanChogni(acum.d), tacere }) : acum;
    if (pus.ok || nr !== ultimaTacere) return null;
    primesteChogni(acum.ok ? acum.d : fost);
    return pus.error;
  });
  randTacere = r;
  return r;
}

/** „Încearcă acum”: se uită pe loc, cu setările din ecran. */
export async function incearcaAcum(f: ChogniForm): Promise<Raspuns<string>> {
  const r = await json<{ scrie?: boolean; mesaj?: string; motiv?: string; conv?: string }>("/api/fulger/chogni/acum", { method: "POST", body: f });
  if (!r.ok) return r;
  if (r.d.scrie && r.d.mesaj) {
    adaugaMesaj(r.d.mesaj, esteConv(r.d.conv) ? r.d.conv : f.scrieIn);
    return { ok: true, d: "Ți-a scris în chat." };
  }
  return { ok: true, d: r.d.motiv === "gol" ? "Încă nu aveți o conversație. Vorbește puțin cu Fulger întâi." : "Acum n-a găsit nimic nou de spus." };
}

/** Mesajul lui Chogni apare pe loc în conversația lui (serverul l-a salvat deja; sincronizarea nu-l dublează). */
export function adaugaMesaj(text: string, c: ConvId) {
  const msg = { role: "assistant" as const, content: text, at: Date.now(), nudge: true };
  const a = get();
  if (c === a.conv) {
    set({ chat: { ...a.chat, messages: [...a.chat.messages, msg] } });
    return;
  }
  const st: Chat = a.others[c] ?? EMPTY;
  const nx: Chat = { ...st, messages: [...st.messages, msg] };
  const convs = a.convs.includes(c) ? a.convs : [...a.convs, c];
  set({ others: { ...a.others, [c]: nx }, unread: c, convs });
  saveConv(c, nx);
}
