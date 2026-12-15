import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { serverSecret } from "./auth";
import { d1On, q } from "./d1";
import { TIME_ZONE } from "./format";

// Gmail și Google Calendar pentru fiecare om, pe contul lui Google (OAuth).
// Cheia de acces (refresh token) stă criptată în baza de date; nu pleacă niciodată spre telefon.

const ID = () => process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() || "";
const SECRET = () => process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() || "";
const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/calendar.events"];

export const googleOn = () => !!(ID() && SECRET() && serverSecret() && d1On());
export const redirectUri = (origin: string) => `${origin}/api/fulger/google/callback`;

export function authUrl(origin: string, state: string, email?: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: ID(),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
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

export type GoogleConn = { email: string; watch: boolean; lastCheck: number; scopes: string };

export async function getConn(account: string): Promise<GoogleConn | null> {
  if (!googleOn()) return null;
  const [r] = await q<{ email: string; watch: number; last_check: number; scopes: string }>(
    "SELECT email, watch, last_check, scopes FROM google WHERE account = ?",
    [account],
  ).catch(() => []);
  return r ? { email: r.email, watch: r.watch === 1, lastCheck: Number(r.last_check) || 0, scopes: r.scopes || "" } : null;
}

export const hasGmail = (c: GoogleConn | null) => !!c && c.scopes.includes("gmail.readonly");
export const hasCalendar = (c: GoogleConn | null) => !!c && c.scopes.includes("calendar");

/** Schimbă codul de la Google pe chei și le salvează. */
export async function connect(account: string, code: string, origin: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: ID(), client_secret: SECRET(), redirect_uri: redirectUri(origin), grant_type: "authorization_code" }),
  });
  const t = await res.json();
  if (!res.ok || typeof t.refresh_token !== "string") throw new Error(t.error_description || t.error || `Google ${res.status}`);
  const part = String(t.id_token ?? "").split(".")[1] ?? "";
  let email = "";
  try {
    const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    if (claims.aud === ID()) email = String(claims.email ?? "");
  } catch {}
  await q(
    `INSERT INTO google (account, email, refresh, scopes, watch, last_check) VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT (account) DO UPDATE SET email = excluded.email, refresh = excluded.refresh, scopes = excluded.scopes, last_check = excluded.last_check`,
    [account, email, seal(t.refresh_token), String(t.scope ?? ""), Date.now()],
  );
  cache.delete(account);
  return { email, scopes: String(t.scope ?? "") };
}

export async function setWatch(account: string, on: boolean) {
  await q("UPDATE google SET watch = ? WHERE account = ?", [on ? 1 : 0, account]);
}

export async function disconnect(account: string) {
  const [r] = await q<{ refresh: string }>("SELECT refresh FROM google WHERE account = ?", [account]).catch(() => []);
  if (r) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(open(r.refresh))}`, { method: "POST" });
    } catch {}
  }
  await q("DELETE FROM google WHERE account = ?", [account]);
  cache.delete(account);
}

const cache = new Map<string, { token: string; until: number }>();

async function access(account: string): Promise<string> {
  const c = cache.get(account);
  if (c && c.until > Date.now() + 60_000) return c.token;
  const [r] = await q<{ refresh: string }>("SELECT refresh FROM google WHERE account = ?", [account]);
  if (!r) throw new Error("Omul nu și-a conectat contul Google. Îl conectează din meniu › Conexiuni.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: ID(), client_secret: SECRET(), refresh_token: open(r.refresh), grant_type: "refresh_token" }),
  });
  const t = await res.json();
  if (!res.ok || !t.access_token) {
    if (t.error === "invalid_grant") throw new Error("Accesul la Google a expirat sau a fost scos. Omul trebuie să-l conecteze din nou din meniu › Conexiuni.");
    throw new Error(`Google a răspuns ${res.status}.`);
  }
  cache.set(account, { token: t.access_token, until: Date.now() + (t.expires_in ?? 3600) * 1000 });
  return t.access_token;
}

async function api(account: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${await access(account)}`, "content-type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  if (res.status === 403 && /insufficient|scope/i.test(text)) throw new Error("Lipsește permisiunea pentru asta. Omul trebuie să reconecteze Google din Conexiuni și să bifeze tot.");
  if (!res.ok) throw new Error(`Google a răspuns ${res.status}: ${text.slice(0, 300)}`);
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

async function meta(account: string, id: string): Promise<MailPe> {
  const m: GMsg = await api(
    account,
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

export async function listMails(account: string, query: string, max = 10): Promise<MailPe[]> {
  const j = await api(account, `https://gmail.googleapis.com/gmail/v1/users/me/messages?${new URLSearchParams({ q: query, maxResults: String(max) })}`);
  const ids: { id: string }[] = j.messages ?? [];
  return Promise.all(ids.map((m) => meta(account, m.id)));
}

const fmtMail = (m: MailPe) => `id ${m.id} | ${m.cand} | de la ${m.de} | ${m.subiect}${m.necitit ? " | necitit" : ""}\n  ${m.fragment}`;

export async function gmailCauta(account: string, text: string, max = 10) {
  const list = await listMails(account, text.trim() || "in:inbox", Math.min(20, Math.max(1, max)));
  return list.length ? list.map(fmtMail).join("\n") : "Niciun mail găsit.";
}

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

export async function gmailCiteste(account: string, id: string) {
  const m: GMsg = await api(account, `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`);
  const t = textOf(m.payload);
  const body = (t.plain || stripHtml(t.html) || m.snippet || "").trim();
  return `De la: ${head(m, "from")}\nCătre: ${head(m, "to")}\nData: ${when(Number(m.internalDate) || Date.now())}\nSubiect: ${head(m, "subject")}\n\n${body.slice(0, 12000)}`;
}

/** Mailurile noi din Inbox de la `since` încoace (fără promoții și rețele sociale). */
export function mailuriNoi(account: string, since: number) {
  return listMails(account, `in:inbox after:${Math.floor(since / 1000)} -category:promotions -category:social -category:forums`, 15);
}

// ---------- Calendar ----------

const cal = (rest = "") => `https://www.googleapis.com/calendar/v3/calendars/primary/events${rest}`;

export async function calendarVezi(account: string, de_la: string, pana_la: string) {
  const qs = new URLSearchParams({
    timeMin: new Date(de_la).toISOString(),
    timeMax: new Date(pana_la).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "50",
    timeZone: TIME_ZONE,
  });
  const j = await api(account, cal(`?${qs}`));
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
  const j = await api(account, cal(), {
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
