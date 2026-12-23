import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AccesPierdut, adrese, curat, gmailFolosit, puneAdresa, schimbaAdresa, scoateAdresa, type Adresa } from "./adrese";
import { serverSecret } from "./auth";
import { d1On, q } from "./d1";
import { TIME_ZONE } from "./format";

// Gmail și Google Calendar pentru fiecare om, pe contul lui Google (OAuth). Se leagă separat: oricâte adrese Gmail (vezi adrese.ts)
// și un singur calendar (tabelul „google”). Același cont Google poate fi și la mail, și la calendar.
// Cheia de acces (refresh token) stă criptată în baza de date; nu pleacă niciodată spre telefon.

const ID = () => process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() || "";
const SECRET = () => process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() || "";
const GMAIL = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_TRIMITE = "https://www.googleapis.com/auth/gmail.send";
const CALENDAR = "https://www.googleapis.com/auth/calendar.events";

/** Ce leagă omul acum. „trimite” = Gmail, și cu voie să trimită. „tot” = aplicațiile mai vechi, care cer mailul și calendarul deodată. */
export type FelGoogle = "gmail" | "trimite" | "calendar" | "tot";
export const felGoogle = (v: unknown): FelGoogle => (v === "gmail" || v === "trimite" || v === "calendar" ? v : "tot");

export const googleOn = () => !!(ID() && SECRET() && serverSecret() && d1On());
export const redirectUri = (origin: string) => `${origin}/api/fulger/google/callback`;

/** email: contul propus de Google. La „din nou” e chiar contul care trebuie legat iar; altfel omul alege singur. */
export function authUrl(origin: string, state: string, fel: FelGoogle, email?: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: ID(),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: ["openid", "email", ...(fel === "calendar" ? [] : [GMAIL]), ...(fel === "trimite" ? [GMAIL_TRIMITE] : []), ...(fel === "gmail" || fel === "trimite" ? [] : [CALENDAR])].join(" "),
    access_type: "offline",
    prompt: email ? "consent" : "select_account consent",
    state,
    ...(email ? { login_hint: email } : {}),
  }).toString();
  return u.toString();
}

// ---------- criptare ----------

const key = () => createHash("sha256").update(`fulger-google-v1:${serverSecret()}`).digest();
function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
/** Aceeași cutie criptată, pentru alte chei ale omului (ex. parola de la mailul profesional). */
export const sealText = (t: string) => seal(t);
export const openText = (b: string) => open(b);
function open(box: string) {
  const b = Buffer.from(box, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

// ---------- conexiunea ----------

const EXPIRAT = "calendar-expirat";

export type Calendarul = { email: string; refresh: string; expirat: boolean };

/** Calendarul legat (unul singur, ca să știe unde pune întâlnirile). */
export async function calendarul(account: string): Promise<Calendarul | null> {
  if (!googleOn()) return null;
  const [r] = await q<{ email: string; refresh: string; expirat: string | null }>(
    `SELECT email, refresh, (SELECT value FROM settings WHERE account = google.account AND key = '${EXPIRAT}') AS expirat FROM google WHERE account = ? AND scopes LIKE '%calendar%'`,
    [account],
  );
  return r ? { email: r.email, refresh: r.refresh, expirat: r.expirat !== null } : null;
}

/** Ce a ieșit din legarea unui cont Google. */
export type Legat = { r: "ok" | "gmail" | "trimite" | "faratrimis" | "calendar" | "partial" | "nebifat" | "faragmail" | "plin"; email: string };

/** Schimbă codul de la Google pe chei și le salvează, după ce am văzut că merg. */
export async function connect(account: string, code: string, origin: string, fel: FelGoogle): Promise<Legat> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: ID(), client_secret: SECRET(), redirect_uri: redirectUri(origin), grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(15_000),
  });
  const t = await res.json();
  if (!res.ok || typeof t.refresh_token !== "string") throw new Error(t.error_description || t.error || `Google ${res.status}`);
  let email = "";
  try {
    const claims = JSON.parse(Buffer.from(String(t.id_token ?? "").split(".")[1] ?? "", "base64url").toString("utf8"));
    if (claims.aud === ID()) email = curat(String(claims.email ?? ""));
  } catch {}
  if (!email) throw new Error("Google n-a spus ce cont e.");
  const dat = String(t.scope ?? "").split(" ");
  const refresh = seal(t.refresh_token);
  let cal = false;
  if ((fel === "calendar" || fel === "tot") && dat.includes(CALENDAR)) {
    await q(
      `INSERT INTO google (account, email, refresh, scopes, watch, last_check) VALUES (?, ?, ?, ?, 0, ?)
       ON CONFLICT (account) DO UPDATE SET email = excluded.email, refresh = excluded.refresh, scopes = excluded.scopes, watch = 0, last_check = excluded.last_check`,
      [account, email, refresh, CALENDAR, Date.now()],
    );
    await q("DELETE FROM settings WHERE account = ? AND key = ?", [account, EXPIRAT]);
    cal = true;
  }
  let mail: "da" | "nu" | "faragmail" | "plin" = "nu";
  // Adresa era deja legată și poate trimite, iar acum n-am cerut și asta: păstrăm accesul pe care îl avem, dacă încă merge, altfel ar pierde trimisul fără să știe.
  const era = fel === "gmail" || fel === "tot" ? (await adrese(account)).find((a) => a.email === email && a.fel === "gmail" && a.voie) : undefined;
  if (era && !dat.includes(GMAIL_TRIMITE) && dat.includes(GMAIL) && (await access(era.cheie, true).then(() => true, () => false))) {
    await schimbaAdresa(era, { err: 0, lastCheck: Date.now() }, era.cheie);
    mail = "da";
  } else if (fel !== "calendar" && dat.includes(GMAIL)) {
    // Un cont Google de firmă poate să n-aibă Gmail (mailul stă pe alt server): îi spunem pe loc, nu-l lăsăm legat degeaba.
    mail = !(await areGmail(t.access_token)) ? "faragmail" : (await puneAdresa(account, { fel: "gmail", email, cheie: refresh, voie: dat.includes(GMAIL_TRIMITE) })) === "plin" ? "plin" : "da";
  }
  // N-am păstrat nimic din ce a dat acum: nu ținem un acces de care n-avem nevoie.
  if (!cal && mail !== "da") await scoateAcces(email, refresh);
  if (mail === "faragmail" || mail === "plin") return { r: mail, email };
  if (fel === "trimite") return { r: mail !== "da" ? "nebifat" : dat.includes(GMAIL_TRIMITE) ? "trimite" : "faratrimis", email };
  if (fel === "gmail") return { r: mail === "da" ? "gmail" : "nebifat", email };
  if (fel === "calendar") return { r: cal ? "calendar" : "nebifat", email };
  return { r: cal && mail === "da" ? "ok" : "partial", email };
}

const FARA_GMAIL = /Mail service not enabled/i;

async function areGmail(token: string): Promise<boolean> {
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (res.ok) return true;
  const text = await res.text();
  if (FARA_GMAIL.test(text)) return false;
  throw new Error(`Gmail ${res.status}: ${text.slice(0, 300)}`);
}

/** Îi dăm înapoi lui Google accesul. La Google se scoate pe tot contul, deci doar când nu-l mai folosește nicio altă legătură. */
async function scoateAcces(adresa: string, refresh: string) {
  try {
    const email = curat(adresa); // legăturile vechi pot avea litere mari
    const [cal] = await q("SELECT 1 AS da FROM google WHERE lower(email) = ? LIMIT 1", [email]);
    if (cal || (await gmailFolosit(email))) return;
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(open(refresh))}`, { method: "POST", signal: AbortSignal.timeout(10_000) });
  } catch (err) {
    console.error("Google, scos accesul:", err instanceof Error ? err.message : err);
  }
}

export async function scoateGmail(a: Pick<Adresa, "account" | "email" | "cheie">) {
  await scoateAdresa(a.account, a.email);
  await scoateAcces(a.email, a.cheie);
}

export async function scoateCalendar(account: string) {
  const [r] = await q<{ email: string; refresh: string }>("SELECT email, refresh FROM google WHERE account = ?", [account]);
  await q("DELETE FROM google WHERE account = ?", [account]);
  await q("DELETE FROM settings WHERE account = ? AND key = ?", [account, EXPIRAT]);
  if (r) await scoateAcces(r.email, r.refresh);
}

/** La ștergerea contului: nicio parolă și niciun acces la Google nu mai rămân la noi. */
export async function scoateTot(account: string) {
  for (const a of await adrese(account)) await (a.fel === "gmail" ? scoateGmail(a) : scoateAdresa(account, a.email));
  await scoateCalendar(account);
}

/** Tokenurile scurte, după cheia criptată (alta la fiecare legare, deci nu rămâne niciunul vechi). */
const cache = new Map<string, { token: string; until: number }>();

async function access(refresh: string, nou = false): Promise<string> {
  const c = nou ? undefined : cache.get(refresh);
  if (c && c.until > Date.now() + 60_000) return c.token;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: ID(), client_secret: SECRET(), refresh_token: open(refresh), grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15_000),
  });
  const t = await res.json();
  if (!res.ok || !t.access_token) {
    // unauthorized_client: legat pe când Fulger avea alt proiect la Google; tot așa se repară.
    if (t.error === "invalid_grant" || t.error === "unauthorized_client") throw new AccesPierdut("Accesul la Google a expirat sau a fost scos. Omul îl leagă din nou din meniu › Conexiuni.");
    throw new Error(`Google a răspuns ${res.status}.`);
  }
  cache.set(refresh, { token: t.access_token, until: Date.now() + (t.expires_in ?? 3600) * 1000 });
  return t.access_token;
}

async function api(refresh: string, url: string, init: RequestInit = {}) {
  // „inainte” = n-am ajuns să cerem nimic: la trimis, înseamnă că mailul sigur n-a plecat.
  const token = (nou: boolean) =>
    access(refresh, nou).catch((err) => {
      throw err instanceof AccesPierdut ? err : new Error(err instanceof Error ? err.message : String(err), { cause: "inainte" });
    });
  const cere = async (nou = false) =>
    fetch(url, {
      ...init,
      headers: { authorization: `Bearer ${await token(nou)}`, "content-type": "application/json", ...init.headers },
      signal: AbortSignal.timeout(30_000),
    });
  let res = await cere();
  // Accesul a fost scos cât țineam noi minte tokenul. Cererea nici n-a fost luată în seamă, deci o putem face din nou.
  if (res.status === 401) res = await cere(true);
  if (res.status === 401) throw new AccesPierdut("Accesul la Google a expirat sau a fost scos. Omul îl leagă din nou din meniu › Conexiuni.");
  const text = await res.text();
  if (!res.ok && ((res.status === 403 && /insufficient|scope/i.test(text)) || FARA_GMAIL.test(text))) throw new AccesPierdut("Lipsește permisiunea pentru asta. Omul leagă din nou contul Google din meniu › Conexiuni.");
  if (!res.ok) throw new Error(`Google a răspuns ${res.status}: ${text.slice(0, 300)}`, { cause: res.status });
  return text ? JSON.parse(text) : {};
}

// ---------- Gmail ----------

type Header = { name: string; value: string };
type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: Header[] };
type GMsg = { id: string; threadId?: string; snippet?: string; labelIds?: string[]; internalDate?: string; payload?: Part };

const head = (m: GMsg, n: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === n)?.value ?? "";
const when = (ms: number) =>
  new Date(ms).toLocaleString("ro-RO", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export type MailPe = { id: string; de: string; subiect: string; cand: string; fragment: string; necitit: boolean };

async function meta(refresh: string, id: string): Promise<MailPe> {
  const m: GMsg = await api(
    refresh,
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
  );
  return {
    id: m.id,
    de: head(m, "from"),
    subiect: head(m, "subject") || "(fără subiect)",
    cand: when(Number(m.internalDate) || Date.now()),
    fragment: (m.snippet ?? "").replace(/\s+/g, " ").slice(0, 220),
    necitit: !!m.labelIds?.includes("UNREAD"),
  };
}

async function listMails(refresh: string, query: string, max: number): Promise<MailPe[]> {
  const j = await api(refresh, `https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({ q: query, maxResults: String(max) })}`);
  const ids: { id: string }[] = j.messages ?? [];
  return Promise.all(ids.map((m) => meta(refresh, m.id)));
}

export const gmailCauta = (a: Adresa, text: string, max: number) => listMails(a.cheie, text.trim() || "in:inbox", max);

function textOf(p?: Part): { plain: string; html: string } {
  if (!p) return { plain: "", html: "" };
  const data = p.body?.data ? Buffer.from(p.body.data, "base64url").toString("utf8") : "";
  let plain = p.mimeType === "text/plain" ? data : "";
  let html = p.mimeType === "text/html" ? data : "";
  for (const c of p.parts ?? []) {
    const t = textOf(c);
    plain ||= t.plain;
    html ||= t.html;
  }
  return { plain, html };
}

const stripHtml = (h: string) =>
  h
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();

export async function gmailCiteste(a: Adresa, id: string) {
  const m: GMsg = await api(a.cheie, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`);
  const t = textOf(m.payload);
  const body = (t.plain || stripHtml(t.html) || m.snippet || "").trim();
  const inapoi = head(m, "reply-to");
  return `De la: ${head(m, "from")}${inapoi && inapoi !== head(m, "from") ? `\nRăspunsul se trimite la: ${inapoi}` : ""}\nCătre: ${head(m, "to")}\nData: ${when(Number(m.internalDate) || Date.now())}\nSubiect: ${head(m, "subject")}\n\n${body.slice(0, 12000)}`;
}

/** Mailurile noi din Inbox de la `since` încoace (fără promoții și rețele sociale). */
export const gmailNoi = (a: Adresa, since: number) => listMails(a.cheie, `in:inbox after:${Math.floor(since / 1000)} -category:promotions -category:social -category:forums`, 15);

/** Mailul la care se răspunde: după astea se leagă răspunsul de el, în aceeași conversație. */
export type LaCeRaspunde = { messageId: string; references: string; fir?: string };

export async function gmailOriginal(a: Adresa, id: string): Promise<LaCeRaspunde> {
  const m: GMsg = await api(a.cheie, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References`);
  return { messageId: head(m, "message-id"), references: head(m, "references"), fir: m.threadId };
}

/** Numele cu care trimite omul, din ultimul lui mail trimis chiar de pe adresa asta (Gmail poate trimite și în numele altei adrese, cu alt nume). */
export async function gmailNume(a: Adresa): Promise<string> {
  for (const m of await listMails(a.cheie, `in:sent from:${a.email}`, 5)) {
    const [, nume, adresa] = m.de.match(/^\s*"?([^"<]*?)"?\s*<([^<>]+)>\s*$/) ?? [];
    if (nume?.trim() && curat(adresa) === a.email) return nume.trim();
  }
  return "";
}

/** Trimite mailul gata scris. Gmail îl pune singur în „Trimise” și, cu „fir”, sub mailul la care răspunde. */
export async function gmailTrimite(a: Adresa, raw: Buffer, fir?: string) {
  // Dacă nici nu ne lasă înăuntru, sigur n-a plecat (cause: „inainte”); de aici încolo, o cădere poate veni și după ce a plecat.
  await access(a.cheie).catch((err) => {
    throw err instanceof AccesPierdut ? err : new Error(err instanceof Error ? err.message : String(err), { cause: "inainte" });
  });
  await api(a.cheie, "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", body: JSON.stringify({ raw: raw.toString("base64url"), ...(fir ? { threadId: fir } : {}) }) });
}

// ---------- Calendar ----------

const cal = (rest = "") => `https://www.googleapis.com/calendar/v3/calendars/primary/events${rest}`;

/** O cerere la calendarul omului. Dacă accesul s-a pierdut, îl însemnăm, ca să vadă în Conexiuni că trebuie legat din nou. */
async function calApi(account: string, url: string, init?: RequestInit) {
  const c = await calendarul(account);
  if (!c) throw new Error("Omul nu și-a legat Google Calendar. Îl leagă din meniu › Conexiuni.");
  try {
    const j = await api(c.refresh, url, init);
    if (c.expirat) await q("DELETE FROM settings WHERE account = ? AND key = ?", [account, EXPIRAT]).catch(() => {});
    return j;
  } catch (err) {
    if (err instanceof AccesPierdut && !c.expirat)
      await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, EXPIRAT, String(Date.now())]).catch(() => {});
    throw err;
  }
}

export async function calendarVezi(account: string, de_la: string, pana_la: string) {
  const qs = new URLSearchParams({
    timeMin: new Date(de_la).toISOString(),
    timeMax: new Date(pana_la).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
    timeZone: TIME_ZONE,
  });
  const j = await calApi(account, cal(`?${qs}`));
  const items: { summary?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string }; location?: string }[] = j.items ?? [];
  if (!items.length) return "Niciun eveniment în intervalul ăsta.";
  return items
    .map((e) => `${e.start?.dateTime ?? e.start?.date} – ${e.end?.dateTime ?? e.end?.date}: ${e.summary ?? "(fără titlu)"}${e.location ? ` @ ${e.location}` : ""}`)
    .join("\n");
}

export async function calendarAdauga(
  account: string,
  e: { titlu: string; inceput: string; sfarsit: string; toata_ziua?: boolean; descriere?: string; locatie?: string },
) {
  const w = (v: string) => (e.toata_ziua ? { date: v.slice(0, 10) } : { dateTime: v, timeZone: TIME_ZONE });
  const j = await calApi(account, cal(), {
    method: "POST",
    body: JSON.stringify({ summary: e.titlu, description: e.descriere, location: e.locatie, start: w(e.inceput), end: w(e.sfarsit) }),
  });
  return `Adăugat în calendar: ${j.summary} (${j.start?.dateTime ?? j.start?.date}).`;
}

// ---------- intrarea în Fulger cu Google (doar emailul; Gmail și Calendar se cer separat) ----------

export const loginRedirect = (origin: string) => `${origin}/api/auth/google/callback`;

export function loginUrl(origin: string, state: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: ID(),
    redirect_uri: loginRedirect(origin),
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state,
  }).toString();
  return u.toString();
}

/** Schimbă codul de la Google pe emailul confirmat al omului (null dacă ceva nu se potrivește). */
export async function loginEmail(origin: string, code: string): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: ID(), client_secret: SECRET(), redirect_uri: loginRedirect(origin), grant_type: "authorization_code" }),
  });
  const t = (await res.json().catch(() => null)) as { id_token?: string; error?: string } | null;
  if (!res.ok || typeof t?.id_token !== "string") throw new Error(t?.error ?? `HTTP ${res.status}`);
  // Tokenul vine direct de la Google, prin HTTPS, în schimbul secretului; verificăm totuși cui e și cine l-a dat.
  const c = JSON.parse(Buffer.from(t.id_token.split(".")[1], "base64url").toString("utf8"));
  const issuerOk = c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com";
  if (!issuerOk || c.aud !== ID() || !c.email_verified || typeof c.email !== "string") return null;
  return c.email.toLowerCase();
}

/** Aplicația de telefon: Google se deschide în browser; aplicația întreabă din 2 în 2 secunde dacă s-a terminat. */
export async function appGata(nonce: string, email: string) {
  await q("INSERT OR REPLACE INTO intrare_app (nonce, email, at) VALUES (?, ?, ?)", [nonce, email, Date.now()]);
}
export async function appIa(nonce: string): Promise<string | null> {
  const [r] = await q<{ email: string; at: number }>("SELECT email, at FROM intrare_app WHERE nonce = ?", [nonce]);
  if (!r) return null;
  await q("DELETE FROM intrare_app WHERE nonce = ? OR at < ?", [nonce, Date.now() - 15 * 60_000]);
  return Number(r.at) > Date.now() - 15 * 60_000 ? r.email : null;
}
