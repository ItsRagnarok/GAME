import "server-only";
import { ImapFlow, type SearchObject } from "imapflow";
import { simpleParser } from "mailparser";
import { d1On, q } from "./d1";
import { TIME_ZONE } from "./format";
import { openText, sealText } from "./google";
import { serverSecret } from "./auth";

// Mailul profesional (IMAP): adresa de firmă, pe serverul firmei (cPanel, Zoho, Yahoo, iCloud...).
// Parola stă criptată în baza de date și nu pleacă niciodată spre telefon. Fulger doar citește: nu trimite, nu șterge, nu marchează.

export const imapOn = () => !!(serverSecret() && d1On());

export type MailConn = { email: string; host: string; port: number; watch: boolean; lastCheck: number };
type Row = { email: string; host: string; port: number; user: string; pass: string; watch: number; last_uid: number; last_check: number };

const KNOWN: Record<string, string> = {
  "yahoo.com": "imap.mail.yahoo.com",
  "yahoo.ro": "imap.mail.yahoo.com",
  "icloud.com": "imap.mail.me.com",
  "me.com": "imap.mail.me.com",
  "zoho.com": "imap.zoho.eu",
  "zohomail.eu": "imap.zoho.eu",
  "gmx.com": "imap.gmx.com",
  "gmx.net": "imap.gmx.net",
  "aol.com": "imap.aol.com",
};
const GOOGLE_DOMAINS = new Set(["gmail.com", "googlemail.com"]);
const MICROSOFT_DOMAINS = new Set(["outlook.com", "hotmail.com", "live.com", "msn.com"]);

async function mx(domain: string): Promise<string> {
  const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`, { signal: AbortSignal.timeout(5000) })
    .then((x) => x.json())
    .catch(() => null);
  return ((r?.Answer ?? []) as { data: string }[]).map((a) => a.data.toLowerCase()).join(" ");
}

/** Pe ce server stă mailul: din domeniu, din MX, apoi mail.domeniu / imap.domeniu. */
async function guessHosts(email: string): Promise<string[]> {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (GOOGLE_DOMAINS.has(domain)) throw new Error("google");
  if (MICROSOFT_DOMAINS.has(domain)) throw new Error("microsoft");
  if (KNOWN[domain]) return [KNOWN[domain]];
  const m = await mx(domain);
  if (/google\.com|googlemail\.com/.test(m)) throw new Error("google");
  if (/outlook\.com|office365|microsoft/.test(m)) throw new Error("microsoft");
  if (/zoho/.test(m)) return ["imap.zoho.eu", "imap.zoho.com"];
  return [`mail.${domain}`, `imap.${domain}`, domain];
}

function client(host: string, port: number, user: string, pass: string) {
  return new ImapFlow({
    host,
    port,
    secure: port === 993,
    auth: { user, pass },
    logger: false,
    disableAutoIdle: true,
    clientInfo: { name: "Fulger" },
  });
}

async function cu<T>(r: Pick<Row, "host" | "port" | "user" | "pass">, fn: (c: ImapFlow) => Promise<T>): Promise<T> {
  const c = client(r.host, Number(r.port) || 993, r.user, openText(r.pass));
  await withTimeout(c.connect(), 20_000);
  try {
    const lock = await c.getMailboxLock("INBOX", { readOnly: true });
    try {
      return await fn(c);
    } finally {
      lock.release();
    }
  } finally {
    await c.logout().catch(() => c.close());
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
}

// ---------- conexiunea ----------

export async function getMail(account: string): Promise<MailConn | null> {
  if (!imapOn()) return null;
  const [r] = await q<Row>("SELECT email, host, port, watch, last_check FROM mail_imap WHERE account = ?", [account]).catch(() => []);
  return r ? { email: r.email, host: r.host, port: Number(r.port), watch: r.watch === 1, lastCheck: Number(r.last_check) || 0 } : null;
}

async function row(account: string): Promise<Row> {
  const [r] = await q<Row>("SELECT * FROM mail_imap WHERE account = ?", [account]);
  if (!r) throw new Error("Omul nu și-a conectat mailul. Îl conectează din meniu › Conexiuni.");
  return r;
}

export type ConnectErr = "google" | "microsoft" | "parola" | "server" | "date";

/** Încearcă să intre în căsuța de mail; dacă merge, o salvează. Pornim de la mailurile de acum încolo. */
export async function imapConnect(account: string, emailIn: string, pass: string, hostIn?: string, portIn?: number): Promise<{ ok: true; email: string; host: string } | { ok: false; err: ConnectErr }> {
  const email = emailIn.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !pass || pass.length > 300) return { ok: false, err: "date" };
  let hosts: string[];
  try {
    hosts = hostIn?.trim() ? [hostIn.trim().toLowerCase()] : await guessHosts(email);
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return { ok: false, err: m === "google" || m === "microsoft" ? m : "server" };
  }
  const port = portIn && portIn > 0 && portIn < 65536 ? portIn : 993;
  let auth = false;
  for (const host of hosts) {
    const c = client(host, port, email, pass);
    try {
      await withTimeout(c.connect(), 15_000);
      const st = await c.status("INBOX", { uidNext: true });
      await c.logout().catch(() => c.close());
      const last = Math.max(0, Number((st && st.uidNext) || 1) - 1);
      await q(
        `INSERT INTO mail_imap (account, email, host, port, user, pass, watch, last_uid, last_check) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT (account) DO UPDATE SET email = excluded.email, host = excluded.host, port = excluded.port, user = excluded.user, pass = excluded.pass, last_uid = excluded.last_uid, last_check = excluded.last_check`,
        [account, email, host, port, email, sealText(pass), last, Date.now()],
      );
      return { ok: true, email, host };
    } catch (e) {
      c.close();
      const err = e as { authenticationFailed?: boolean; responseText?: string; message?: string };
      if (err.authenticationFailed || /auth|login|credentials|password/i.test(`${err.responseText ?? ""} ${err.message ?? ""}`)) auth = true;
    }
  }
  return { ok: false, err: auth ? "parola" : "server" };
}

export async function imapDisconnect(account: string) {
  await q("DELETE FROM mail_imap WHERE account = ?", [account]);
}

export async function imapSetWatch(account: string, on: boolean) {
  await q("UPDATE mail_imap SET watch = ? WHERE account = ?", [on ? 1 : 0, account]);
}

// ---------- citit ----------

const when = (d: Date | string | undefined) =>
  new Date(d ?? Date.now()).toLocaleString("ro-RO", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Pe = { id: string; uid: number; de: string; subiect: string; cand: string; fragment: string; necitit: boolean };

/** Sintaxa simplă: „is:unread” / „necitite”, „from:ana”, „subject:factură”, „newer_than:2d”, restul = text liber. */
function criteriu(text: string): SearchObject {
  const s: SearchObject = {};
  const rest: string[] = [];
  for (const tok of text.match(/\w+:"[^"]*"|\w+:\S+|"[^"]*"|\S+/g) ?? []) {
    const [k, ...v] = tok.split(":");
    const val = v.join(":").replace(/^"|"$/g, "");
    const key = v.length ? k.toLowerCase() : "";
    if (/^(is:unread|necitite?)$/i.test(tok)) s.seen = false;
    else if (key === "from" || key === "de") s.from = val;
    else if (key === "to") s.to = val;
    else if (key === "subject" || key === "subiect") s.subject = val;
    else if (key === "newer_than" && /^\d+[dhm]$/.test(val)) {
      const n = Number(val.slice(0, -1));
      s.since = new Date(Date.now() - n * ({ d: 86400_000, h: 3600_000, m: 30 * 86400_000 } as const)[val.slice(-1) as "d" | "h" | "m"]);
    } else if (key === "in" || key === "label") continue;
    else rest.push(tok.replace(/^"|"$/g, ""));
  }
  if (rest.length) s.text = rest.join(" ");
  return Object.keys(s).length ? s : { all: true };
}

async function lista(c: ImapFlow, uids: number[]): Promise<Pe[]> {
  if (!uids.length) return [];
  const out: Pe[] = [];
  for await (const m of c.fetch(uids, { uid: true, envelope: true, flags: true, internalDate: true, source: { start: 0, maxLength: 24_000 } }, { uid: true })) {
    let fragment = "";
    try {
      const p = await simpleParser(m.source ?? Buffer.alloc(0));
      fragment = (p.text || "").replace(/\s+/g, " ").trim().slice(0, 220);
    } catch {}
    const f = m.envelope?.from?.[0];
    out.push({
      id: `imap-${m.uid}`,
      uid: m.uid,
      de: f ? (f.name ? `${f.name} <${f.address}>` : f.address ?? "") : "",
      subiect: m.envelope?.subject || "(fără subiect)",
      cand: when(m.internalDate ?? m.envelope?.date),
      fragment,
      necitit: !m.flags?.has("\\Seen"),
    });
  }
  return out.sort((a, b) => b.uid - a.uid);
}

export async function imapCauta(account: string, text: string, max = 10) {
  const r = await row(account);
  const list = await cu(r, async (c) => {
    const found = (await c.search(criteriu(text.trim()), { uid: true })) || [];
    return lista(c, found.slice(-Math.min(20, Math.max(1, max))));
  });
  if (!list.length) return "Niciun mail găsit.";
  return list.map((m) => `id ${m.id} | ${m.cand} | de la ${m.de} | ${m.subiect}${m.necitit ? " | necitit" : ""}\n  ${m.fragment}`).join("\n");
}

export async function imapCiteste(account: string, id: string) {
  const uid = Number(id.replace(/^imap-/, ""));
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Id de mail greșit.");
  const r = await row(account);
  return cu(r, async (c) => {
    const m = await c.fetchOne(String(uid), { uid: true, source: { start: 0, maxLength: 2_000_000 } }, { uid: true });
    if (!m || !m.source) return "Mailul nu mai există.";
    const p = await simpleParser(m.source);
    const addr = (a: unknown) => (a && typeof a === "object" && "text" in a ? String((a as { text: string }).text) : "");
    const body = (p.text || (typeof p.html === "string" ? p.html.replace(/<[^>]+>/g, " ") : "") || "").replace(/\n{3,}/g, "\n\n").trim();
    return `De la: ${addr(p.from)}\nCătre: ${addr(p.to)}\nData: ${when(p.date)}\nSubiect: ${p.subject ?? ""}\n\n${body.slice(0, 12000)}`;
  });
}

/** Mailurile venite de la ultima verificare (pentru paza de la 15 minute). */
export async function imapNoi(account: string): Promise<{ de: string; subiect: string; cand: string; fragment: string }[]> {
  const r = await row(account);
  const last = Number(r.last_uid) || 0;
  const now = Date.now();
  const noi = await cu(r, async (c) => {
    const uids = ((await c.search({ uid: `${last + 1}:*` }, { uid: true })) || []).filter((u) => u > last).slice(-15);
    return lista(c, uids);
  });
  const top = noi.reduce((m, x) => Math.max(m, x.uid), last);
  await q("UPDATE mail_imap SET last_uid = ?, last_check = ? WHERE account = ?", [top, now, account]);
  return noi.map(({ de, subiect, cand, fragment }) => ({ de, subiect, cand, fragment }));
}

export async function imapPazite() {
  return q<{ account: string }>("SELECT account FROM mail_imap WHERE watch = 1").catch(() => []);
}
