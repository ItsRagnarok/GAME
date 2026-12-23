import "server-only";
import { createSign } from "node:crypto";
import { z } from "zod";
import type { BetaTool } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { TIME_ZONE } from "./format";
import * as G from "./google";
import * as I from "./imap";
import { acordRetras } from "./acord";
import { secundeRamase } from "./buget";
import { loadChogni } from "./chogni";
import { isPro } from "./conturi";
import { cand, mementouriCont, puneMemento } from "./memento";
import { pushReady } from "./push";
import type { Conv } from "./memorie";

/** Cine vorbește cu Fulger acum: contul, conversația, adresa site-ului și ce are conectat. */
export type ToolCtx = { account: string; conv: Conv; origin: string; gmail: boolean; calendar: boolean; imap?: boolean };

/** Ce are conectat omul (Google), ca să știm ce unelte îi dăm. */
export async function toolCtx(account: string, conv: Conv, origin: string): Promise<ToolCtx> {
  const [c, m] = await Promise.all([G.getConn(account).catch(() => null), I.getMail(account).catch(() => null)]);
  // „gmail” = are un mail conectat (Gmail sau mailul profesional); dacă are mail profesional, uneltele citesc de acolo.
  return { account, conv, origin, gmail: G.hasGmail(c) || !!m, calendar: G.hasCalendar(c), imap: !!m };
}

// Conexiunile lui Fulger: ChatGPT, Google Calendar și Notion.
// Fiecare pornește când are cheia în Vercel (Environment Variables). Cheile stau doar pe server.

export type ConnStatus = { chatgpt: boolean; calendar: boolean; notion: boolean; calendarEmail: string | null };

type ServiceAccount = { client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
    if (typeof j.client_email === "string" && typeof j.private_key === "string") return j;
  } catch {}
  return null;
}

const calendarId = () => process.env.GOOGLE_CALENDAR_ID?.trim() || null;

export function connStatus(): ConnStatus {
  const sa = serviceAccount();
  return {
    chatgpt: !!process.env.OPENAI_API_KEY,
    calendar: !!sa && !!calendarId(),
    notion: !!process.env.NOTION_TOKEN,
    calendarEmail: sa?.client_email ?? null,
  };
}

/** Ce vede modelul: doar conexiunile pornite. */
export function connPrompt(ctx?: ToolCtx): string {
  const s = connStatus();
  const on = [
    s.chatgpt && "ChatGPT",
    ctx?.gmail && (ctx.imap ? "mailul omului (doar citit: cauți și citești mailuri)" : "Gmail-ul omului (doar citit: cauți și citești mailuri)"),
    (ctx?.calendar || s.calendar) && "Google Calendar-ul omului",
    s.notion && "Notion-ul omului",
    ctx && pushReady() && "mementouri și apeluri la ora cerută (unealta aminteste)",
  ].filter(Boolean);
  if (!on.length) return "";
  // Ora nu stă aici (s-ar schimba în fiecare minut și n-ar mai merge cache-ul): e la finalul ultimului mesaj al omului.
  return `Ai acces la: ${on.join(", ")}. Când omul îți cere să-i amintești ceva („amintește-mi mâine la 9…”), pune mementoul cu unealta aminteste și confirmă scurt când o să-i scrii. Când îți cere să-l suni la o oră („sună-mă la 16:35 să…”, „sună-mă în zece minute”), tot cu aminteste, cu suna: true, și confirmi scurt că îl suni atunci. Îl poți suna doar cu Chogni pornit: dacă unealta îți răspunde că e oprit, îi spui clar că pentru apel trebuie să pornească Chogni (meniu › Chogni) și că altfel îi scrii la ora aia. Un memento pus o dată rămâne pus: nu-l pune din nou și nu spune niciodată că „nu l-ai activat” dacă în conversație scrie că l-ai pus; dacă nu ești sigur, verifici cu unealta mementouri. Dacă te întreabă unde e mementoul: îl ține Fulger pe serverul lui, iar la ora aia îi scrii aici în chat și primește notificare pe telefon (spus simplu, fără cuvinte ca „trigger” sau „sistem”). Mailurile nu le poți trimite sau șterge; doar le citești. Folosește-le singur când ajută, fără să ceri voie pentru citit. Înainte să adaugi ceva în calendar sau în Notion, asigură-te că omul chiar asta vrea; dacă a cerut-o clar, fă-o direct. După ce folosești o unealtă, spune pe scurt, firesc, ce ai găsit sau ce ai făcut.`;
}

// ---------- Unelte ----------

const isoish = z.string().min(10).max(40);
const Schemas = {
  intreaba_chatgpt: z.object({ intrebare: z.string().min(1).max(8000) }),
  calendar_vezi: z.object({ de_la: isoish, pana_la: isoish }),
  calendar_adauga: z.object({
    titlu: z.string().min(1).max(300),
    inceput: isoish,
    sfarsit: isoish,
    toata_ziua: z.boolean().optional(),
    descriere: z.string().max(4000).optional(),
    locatie: z.string().max(300).optional(),
  }),
  gmail_cauta: z.object({ cautare: z.string().max(300), cate: z.number().int().min(1).max(20).optional() }),
  gmail_citeste: z.object({ id: z.string().min(5).max(100) }),
  aminteste: z.object({ cand: isoish, mesaj: z.string().min(1).max(600), suna: z.boolean().optional() }),
  mementouri: z.object({}),
  notion_cauta: z.object({ text: z.string().max(200) }),
  notion_citeste: z.object({ pagina_id: z.string().min(8).max(100) }),
  notion_adauga: z.object({ pagina_id: z.string().min(8).max(100), text: z.string().min(1).max(8000) }),
  notion_pagina_noua: z.object({ parinte_id: z.string().min(8).max(100), titlu: z.string().min(1).max(200), text: z.string().max(8000).optional() }),
};
type ToolName = keyof typeof Schemas;

const tool = (name: ToolName, description: string, properties: Record<string, unknown>, required: string[]): BetaTool => ({
  name,
  description,
  input_schema: { type: "object", properties, required, additionalProperties: false },
  eager_input_streaming: true,
});

export function connTools(ctx?: ToolCtx): BetaTool[] {
  const s = connStatus();
  const t: BetaTool[] = [];
  if (ctx && pushReady())
    t.push(
      tool("aminteste", "Pune un memento: la ora dată îi scrii omului în chat mesajul ăsta și primește notificare sau, cu suna: true, îl suni. Folosește-l când omul îți cere să-i amintești ceva, să-i scrii sau să-l suni la o anumită oră.", {
        cand: { type: "string", description: "Când, ISO 8601 cu fus orar (ora României), ex. 2026-12-16T09:00:00+02:00" },
        mesaj: { type: "string", description: "Ce îi scrii atunci, cu vocea ta, scurt și direct (ex. „E ora: sun-o pe mama.”). Dacă îl suni, cu asta începi la telefon." },
        suna: { type: "boolean", description: "true doar când omul cere să fie sunat (apel). La „amintește-mi” sau „scrie-mi” nu-l pui." },
      }, ["cand", "mesaj"]),
      tool("mementouri", "Vezi ce mementouri are omul programate (când, ce îi spui și dacă îi scrii sau îl suni). Folosește-l când te întreabă de mementouri sau înainte să spui că ai pus sau n-ai pus unul.", {}, []),
    );
  if (ctx?.gmail)
    t.push(
      tool("gmail_cauta", `Caută în ${ctx.imap ? "mailul" : "Gmail-ul"} omului. Întoarce lista (id, dată, de la cine, subiect, primele rânduri). Merge: „is:unread”, „from:ana”, „newer_than:2d”, „subject:factură”${ctx.imap ? ", restul e text liber" : " (sintaxa Gmail)"}. Gol = ultimele din Inbox.`, {
        cautare: { type: "string" },
        cate: { type: "integer", description: "Câte mailuri (1–20), implicit 10" },
      }, ["cautare"]),
      tool("gmail_citeste", "Citește un mail întreg, după id-ul primit de la gmail_cauta.", { id: { type: "string" } }, ["id"]),
    );
  const calendar = ctx?.calendar || s.calendar;
  if (s.chatgpt)
    t.push(
      tool("intreaba_chatgpt", "Trimite o întrebare la ChatGPT (OpenAI) și primești răspunsul lui. Folosește-l când omul îți cere asta sau vrea o a doua părere.", {
        intrebare: { type: "string", description: "Întrebarea completă, cu tot contextul necesar." },
      }, ["intrebare"]),
    );
  if (calendar)
    t.push(
      tool("calendar_vezi", "Arată evenimentele din Google Calendar-ul omului într-un interval.", {
        de_la: { type: "string", description: "Început, ISO 8601 cu fus orar, ex. 2026-12-15T00:00:00+02:00" },
        pana_la: { type: "string", description: "Sfârșit, ISO 8601 cu fus orar" },
      }, ["de_la", "pana_la"]),
      tool("calendar_adauga", "Adaugă un eveniment în Google Calendar-ul omului.", {
        titlu: { type: "string" },
        inceput: { type: "string", description: "ISO 8601 cu fus orar; pentru toată ziua: AAAA-LL-ZZ" },
        sfarsit: { type: "string", description: "ISO 8601 cu fus orar; pentru toată ziua: ziua de după, AAAA-LL-ZZ" },
        toata_ziua: { type: "boolean" },
        descriere: { type: "string" },
        locatie: { type: "string" },
      }, ["titlu", "inceput", "sfarsit"]),
    );
  if (s.notion)
    t.push(
      tool("notion_cauta", "Caută pagini în Notion-ul omului (doar cele la care i-a dat acces lui Fulger). Text gol = paginile recente.", {
        text: { type: "string" },
      }, ["text"]),
      tool("notion_citeste", "Citește textul unei pagini din Notion.", { pagina_id: { type: "string" } }, ["pagina_id"]),
      tool("notion_adauga", "Adaugă text la finalul unei pagini din Notion (fiecare rând devine un paragraf).", {
        pagina_id: { type: "string" },
        text: { type: "string" },
      }, ["pagina_id", "text"]),
      tool("notion_pagina_noua", "Creează o pagină nouă în Notion, sub o pagină existentă.", {
        parinte_id: { type: "string" },
        titlu: { type: "string" },
        text: { type: "string" },
      }, ["parinte_id", "titlu"]),
    );
  return t;
}

/** Rulează o unealtă. Întoarce textul pentru model și dacă e eroare. */
export async function runTool(name: string, input: unknown, ctx?: ToolCtx): Promise<{ text: string; error: boolean }> {
  const schema = Schemas[name as ToolName];
  if (!schema) return { text: `Unealta ${name} nu există.`, error: true };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { text: `Date greșite pentru ${name}: ${parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`, error: true };
  try {
    const d = parsed.data as never;
    const own = ctx?.calendar;
    const text = await {
      intreaba_chatgpt: askChatGPT,
      calendar_vezi: (x: z.infer<typeof Schemas.calendar_vezi>) => (own ? G.calendarVezi(ctx!.account, x.de_la, x.pana_la) : calendarList(x)),
      calendar_adauga: (x: z.infer<typeof Schemas.calendar_adauga>) => (own ? G.calendarAdauga(ctx!.account, x) : calendarAdd(x)),
      gmail_cauta: (x: z.infer<typeof Schemas.gmail_cauta>) => (ctx?.imap ? I.imapCauta(ctx.account, x.cautare, x.cate) : ctx?.gmail ? G.gmailCauta(ctx.account, x.cautare, x.cate) : nope()),
      gmail_citeste: (x: z.infer<typeof Schemas.gmail_citeste>) => (ctx?.imap ? I.imapCiteste(ctx.account, x.id) : ctx?.gmail ? G.gmailCiteste(ctx.account, x.id) : nope()),
      aminteste: (x: z.infer<typeof Schemas.aminteste>) => (ctx ? aminteste(ctx, x) : nope()),
      mementouri: () => (ctx ? mementouri(ctx) : nope()),
      notion_cauta: notionSearch,
      notion_citeste: notionRead,
      notion_adauga: notionAppend,
      notion_pagina_noua: notionNewPage,
    }[name as ToolName](d);
    return { text: text.slice(0, 20000), error: false };
  } catch (e) {
    return { text: e instanceof Error ? e.message : "Nu a mers.", error: true };
  }
}

const nope = async (): Promise<string> => {
  throw new Error("Unealta asta nu e pornită pentru omul ăsta.");
};

async function aminteste(ctx: ToolCtx, x: z.infer<typeof Schemas.aminteste>) {
  const at = cand(x.cand);
  if (typeof at === "string") throw new Error(at);
  const { deja, schimbat } = await puneMemento({ account: ctx.account, at, mesaj: x.mesaj.trim(), conv: ctx.conv, ...(x.suna === undefined ? {} : { suna: x.suna }) }, ctx.origin);
  const suna = deja ? !!deja.suna : !!x.suna;
  const cum = suna ? await cumSuna(ctx.account, deja?.at ?? at) : "Atunci îi scrii în chat și primește notificare.";
  if (deja && !schimbat) return `Era deja pus pentru ${ziOra(deja.at)} („${deja.mesaj}”). Nu l-am pus a doua oară. Spune-i omului că e pus. ${cum}`;
  if (deja) return `Schimbat, tot pentru ${ziOra(deja.at)} („${deja.mesaj}”). ${cum}`;
  return `Pus pentru ${ziOra(at)}: „${x.mesaj.trim()}”. ${cum}`;
}

/** Ce îi spune omului despre apelul cerut: îl sună sau, dacă nu se poate, ce are de făcut (la ora aia îi scrie oricum). */
async function cumSuna(account: string, at: number): Promise<string> {
  const s = await loadChogni(account);
  if (!s.on) return "ATENȚIE: Chogni e oprit, iar tu poți suna doar cu Chogni pornit. Spune-i că, pentru apel, trebuie să pornească Chogni din meniu › Chogni; dacă îl pornește până atunci îl suni, altfel la ora aia îi scrii aici. Nu-i promite că îl suni.";
  if (await acordRetras(account).catch(() => false)) return "Nu-l poți suna acum (și-a retras acordul pentru date). La ora aia îi scrii aici. Spune-i asta.";
  if (!s.sub) return "Nu ai un telefon pe care să-l suni: are nevoie de aplicația Fulger, cu notificările pornite. Spune-i asta scurt. La ora aia îi scrii aici în chat.";
  // Minutele se socotesc pe lună: pentru luna viitoare le are din nou.
  if (luna(at) === luna(Date.now()) && (await secundeRamase(account, await isPro(account).catch(() => false)).catch(() => ({ ramas: Infinity }))).ramas < 60)
    return "Nu mai are minute de apel luna asta, deci nu-l poți suna. La ora aia îi scrii aici. Spune-i asta.";
  const h = Number(new Date(at).toLocaleString("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", hour12: false }));
  return `Atunci îl suni. Confirmă-i că îl suni, nu că îi scrii.${h >= 22 || h < 8 ? " E la o oră la care telefonul poate fi pe „Nu deranja” sau pe silențios, iar atunci nu se aude: spune-i și asta, scurt." : ""}`;
}
const luna = (at: number) => new Date(at).toLocaleString("sv-SE", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit" });
const ziOra = (at: number) => new Date(at).toLocaleString("ro-RO", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

async function mementouri(ctx: ToolCtx) {
  const l = await mementouriCont(ctx.account);
  if (!l.length) return "Nu are niciun memento programat.";
  const chogni = l.some((m) => m.suna) ? (await loadChogni(ctx.account)).on : true;
  const lista = l.map((m) => `- ${ziOra(m.at)}, ${m.suna ? (chogni ? "îl suni" : "a cerut să-l suni, dar Chogni e oprit, deci îi scrii") : "îi scrii"}: „${m.mesaj}”`);
  return `Mementouri programate:\n${lista.join("\n")}`;
}

async function http(url: string, init: RequestInit, who: string) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(45_000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${who} a răspuns ${res.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : {};
}

// ---------- ChatGPT ----------

async function askChatGPT({ intrebare }: z.infer<typeof Schemas.intreaba_chatgpt>) {
  const j = await http(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-5-mini", messages: [{ role: "user", content: intrebare }] }),
    },
    "ChatGPT",
  );
  return j.choices?.[0]?.message?.content || "(ChatGPT n-a răspuns nimic)";
}

// ---------- Google Calendar (cont de serviciu cu care omul și-a partajat calendarul) ----------

let gToken: { value: string; until: number } | null = null;

async function googleToken() {
  if (gToken && gToken.until > Date.now() + 60_000) return gToken.value;
  const sa = serviceAccount()!;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key.replace(/\\n/g, "\n"), "base64url");
  const j = await http(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
    },
    "Google",
  );
  gToken = { value: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return gToken.value;
}

const calUrl = (rest = "") => `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId()!)}/events${rest}`;

async function calendarList({ de_la, pana_la }: z.infer<typeof Schemas.calendar_vezi>) {
  const q = new URLSearchParams({
    timeMin: new Date(de_la).toISOString(),
    timeMax: new Date(pana_la).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
    timeZone: TIME_ZONE,
  });
  const j = await http(calUrl(`?${q}`), { headers: { authorization: `Bearer ${await googleToken()}` } }, "Google Calendar");
  const items: { summary?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string }; location?: string }[] = j.items ?? [];
  if (!items.length) return "Niciun eveniment în intervalul ăsta.";
  return items
    .map((e) => `${e.start?.dateTime ?? e.start?.date} – ${e.end?.dateTime ?? e.end?.date}: ${e.summary ?? "(fără titlu)"}${e.location ? ` @ ${e.location}` : ""}`)
    .join("\n");
}

async function calendarAdd(e: z.infer<typeof Schemas.calendar_adauga>) {
  const when = (v: string) => (e.toata_ziua ? { date: v.slice(0, 10) } : { dateTime: v, timeZone: TIME_ZONE });
  const j = await http(
    calUrl(),
    {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${await googleToken()}` },
      body: JSON.stringify({ summary: e.titlu, description: e.descriere, location: e.locatie, start: when(e.inceput), end: when(e.sfarsit) }),
    },
    "Google Calendar",
  );
  return `Adăugat: ${j.summary} (${j.start?.dateTime ?? j.start?.date}). Link: ${j.htmlLink}`;
}

// ---------- Notion (integrare internă; omul îi dă acces la paginile lui) ----------

const notion = (path: string, init: RequestInit = {}) =>
  http(
    `https://api.notion.com/v1${path}`,
    {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.NOTION_TOKEN}`, "Notion-Version": "2022-06-28" },
    },
    "Notion",
  );

type RichText = { plain_text?: string }[];
const plain = (rt?: RichText) => (rt ?? []).map((t) => t.plain_text ?? "").join("");

function titleOf(page: { properties?: Record<string, { type?: string; title?: RichText }> }) {
  for (const p of Object.values(page.properties ?? {})) if (p.type === "title") return plain(p.title) || "(fără titlu)";
  return "(fără titlu)";
}

const paragraphs = (text: string) =>
  text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 90)
    .map((l) => ({ object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: l.slice(0, 1900) } }] } }));

async function notionSearch({ text }: z.infer<typeof Schemas.notion_cauta>) {
  const j = await notion("/search", { method: "POST", body: JSON.stringify({ query: text, page_size: 15 }) });
  const res: { object: string; id: string; url?: string; properties?: Record<string, { type?: string; title?: RichText }>; title?: RichText }[] = j.results ?? [];
  if (!res.length) return "Nimic găsit. Poate omul nu i-a dat lui Fulger acces la pagina aia (în Notion: ••• → Connections).";
  return res.map((r) => `${r.object === "database" ? "[bază de date] " + plain(r.title) : titleOf(r)} | id: ${r.id} | ${r.url ?? ""}`).join("\n");
}

async function notionRead({ pagina_id }: z.infer<typeof Schemas.notion_citeste>) {
  const j = await notion(`/blocks/${encodeURIComponent(pagina_id)}/children?page_size=100`);
  const lines = (j.results ?? []).map((b: Record<string, { rich_text?: RichText; checked?: boolean } | string>) => {
    const type = b.type as string;
    const v = b[type] as { rich_text?: RichText; checked?: boolean } | undefined;
    const t = plain(v?.rich_text);
    if (type === "to_do") return `[${v?.checked ? "x" : " "}] ${t}`;
    if (type.startsWith("heading")) return `# ${t}`;
    if (type.endsWith("list_item")) return `- ${t}`;
    if (type === "child_page") return `(subpagină: ${(v as unknown as { title?: string })?.title ?? ""}, id ${b.id as string})`;
    return t;
  });
  return lines.filter(Boolean).join("\n") || "(pagina e goală)";
}

async function notionAppend({ pagina_id, text }: z.infer<typeof Schemas.notion_adauga>) {
  await notion(`/blocks/${encodeURIComponent(pagina_id)}/children`, { method: "PATCH", body: JSON.stringify({ children: paragraphs(text) }) });
  return "Adăugat în pagină.";
}

async function notionNewPage({ parinte_id, titlu, text }: z.infer<typeof Schemas.notion_pagina_noua>) {
  const j = await notion("/pages", {
    method: "POST",
    body: JSON.stringify({
      parent: { page_id: parinte_id },
      properties: { title: { title: [{ type: "text", text: { content: titlu } }] } },
      children: text ? paragraphs(text) : [],
    }),
  });
  return `Pagină creată: ${titlu}. Link: ${j.url}`;
}
