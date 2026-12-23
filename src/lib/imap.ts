import "server-only";
import { ImapFlow, type SearchObject } from "imapflow";
import { simpleParser } from "mailparser";
import { AccesPierdut, adrese, puneAdresa, type Adresa } from "./adrese";
import { d1On } from "./d1";
import { TIME_ZONE } from "./format";
import { openText, sealText, type LaCeRaspunde, type MailPe } from "./google";
import { serverSecret } from "./auth";

// Mailul de firmă (IMAP): adrese pe serverul firmei (cPanel, Zoho, Yahoo, iCloud...). Unde stau adresele: adrese.ts.
// Parola stă criptată în baza de date și nu pleacă niciodată spre telefon. Fulger nu șterge și nu marchează nimic; mailurile pleacă doar când apasă omul Trimite (trimite-mail.ts), iar aici punem copia lor în „Trimise”.

export const imapOn = () => !!(serverSecret() && d1On());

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
  const c = new ImapFlow({
    host,
    port,
    secure: port === 993,
    auth: { user, pass },
    logger: false,
    disableAutoIdle: true,
    clientInfo: { name: "Fulger" },
  });
  // O conexiune căzută între comenzi vine și ca eveniment; fără cine s-o asculte, ar opri tot răspunsul, cu celelalte adrese cu tot.
  c.on("error", () => {});
  return c;
}

type EroareImap = { authenticationFailed?: boolean; serverResponseCode?: string; responseText?: string; message?: string };
/** Serverul spune singur că e doar ocupat, nu că parola e greșită. */
const OCUPAT = /^(UNAVAILABLE|INUSE|LIMIT|SERVERBUG|CONTACTADMIN)$/i;
const parolaGresita = (e: EroareImap) => !!e.authenticationFailed || /auth|login|credentials|password/i.test(`${e.responseText ?? ""} ${e.message ?? ""}`);

/** Cât așteptăm cel mult o adresă, cu tot cu intrat: un server care tace nu le ține pe loc pe celelalte. */
const CEL_MULT = 25_000;

/** Intră pe adresă, face ce are de făcut în Inbox și iese. Cu „inbox: false” nu deschide niciun dosar: și-l deschide singur cine are nevoie de altul. */
async function cu<T>(a: Adresa, fn: (c: ImapFlow) => Promise<T>, ms = CEL_MULT, inbox = true): Promise<T> {
  const c = client(a.host, a.port, a.user, openText(a.cheie));
  try {
    return await withTimeout(inauntru(c, fn, inbox), ms);
  } finally {
    c.close(); // după logout nu mai face nimic; dacă a trecut timpul, oprește ce a rămas în lucru
  }
}

async function inauntru<T>(c: ImapFlow, fn: (c: ImapFlow) => Promise<T>, inbox: boolean): Promise<T> {
  try {
    await withTimeout(c.connect(), 20_000);
  } catch (e) {
    // Doar când serverul chiar refuză parola; o cădere de rețea nu înseamnă că trebuie legată din nou.
    const r = e as EroareImap;
    if (r.authenticationFailed && !OCUPAT.test(r.serverResponseCode ?? "")) throw new AccesPierdut("Parola nu mai merge. Omul leagă din nou adresa din meniu › Conexiuni.");
    throw e;
  }
  try {
    if (!inbox) return await fn(c);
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
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<T>((_, no) => (t = setTimeout(() => no(new Error("timeout")), ms)))]).finally(() => clearTimeout(t));
}

// ---------- conexiunea ----------

export type ConnectErr = "google" | "microsoft" | "parola" | "server" | "date" | "plin";

/** Încearcă să intre în căsuța de mail; dacă merge, o salvează. Pornim de la mailurile de acum încolo. */
export async function imapConnect(account: string, emailIn: string, pass: string, hostIn?: string, portIn?: number): Promise<{ ok: true; email: string; host: string } | { ok: false; err: ConnectErr }> {
  const email = emailIn.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !pass || pass.length > 300) return { ok: false, err: "date" };
  // „Conectează din nou”: parola nouă merge la serverul pe care îl știm, nu la altele ghicite.
  const stiuta = hostIn?.trim() ? undefined : (await adrese(account)).find((a) => a.email === email && a.fel === "firma" && a.host);
  let hosts: string[];
  try {
    hosts = hostIn?.trim() ? [hostIn.trim().toLowerCase()] : stiuta ? [stiuta.host] : await guessHosts(email);
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return { ok: false, err: m === "google" || m === "microsoft" ? m : "server" };
  }
  const port = portIn && portIn > 0 && portIn < 65536 ? portIn : (stiuta?.port ?? 993);
  let auth = false;
  for (const host of hosts) {
    const c = client(host, port, email, pass);
    try {
      await withTimeout(c.connect(), 15_000);
      const st = await c.status("INBOX", { uidNext: true, uidValidity: true });
      await c.logout().catch(() => c.close());
      const last = Math.max(0, Number((st && st.uidNext) || 1) - 1);
      const pus = await puneAdresa(account, { fel: "firma", email, cheie: sealText(pass), host, port, user: email, lastUid: last, uidv: Number((st && st.uidValidity) || 0) });
      if (pus === "plin") return { ok: false, err: "plin" };
      return { ok: true, email, host };
    } catch (e) {
      c.close();
      if (parolaGresita(e as EroareImap)) auth = true;
    }
  }
  return { ok: false, err: auth ? "parola" : "server" };
}

// ---------- citit ----------

const when = (d: Date | string | undefined) =>
  new Date(d ?? Date.now()).toLocaleString("ro-RO", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Pe = MailPe & { uid: number; /** Când a ajuns. */ la: number };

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
      id: String(m.uid),
      uid: m.uid,
      de: f ? (f.name ? `${f.name} <${f.address}>` : f.address ?? "") : "",
      subiect: m.envelope?.subject || "(fără subiect)",
      cand: when(m.internalDate ?? m.envelope?.date),
      la: new Date(m.internalDate ?? m.envelope?.date ?? Date.now()).getTime(),
      fragment,
      necitit: !m.flags?.has("\\Seen"),
    });
  }
  return out.sort((a, b) => b.uid - a.uid);
}

export const imapCauta = (a: Adresa, text: string, max: number): Promise<MailPe[]> =>
  cu(a, async (c) => {
    const found = (await c.search(criteriu(text.trim()), { uid: true })) || [];
    return lista(c, found.slice(-max));
  });

export async function imapCiteste(a: Adresa, id: string) {
  const uid = Number(id);
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Id de mail greșit.");
  return cu(a, async (c) => {
    const m = await c.fetchOne(String(uid), { uid: true, source: { start: 0, maxLength: 2_000_000 } }, { uid: true });
    if (!m || !m.source) return "Mailul nu mai există.";
    const p = await simpleParser(m.source);
    const addr = (x: unknown) => (x && typeof x === "object" && "text" in x ? String((x as { text: string }).text) : "");
    const body = (p.text || (typeof p.html === "string" ? p.html.replace(/<[^>]+>/g, " ") : "") || "").replace(/\n{3,}/g, "\n\n").trim();
    const inapoi = addr(p.replyTo);
    return `De la: ${addr(p.from)}${inapoi && inapoi !== addr(p.from) ? `\nRăspunsul se trimite la: ${inapoi}` : ""}\nCătre: ${addr(p.to)}\nData: ${when(p.date)}\nSubiect: ${p.subject ?? ""}\n\n${body.slice(0, 12000)}`;
  });
}

/** Mailurile venite de la ultima verificare (pentru paza de la 15 minute) și până la care am ajuns.
 *  Ce a venit înainte (cât anunțurile erau oprite, de pildă) nu mai anunțăm; zece minute în plus, fiindcă ceasul serverului lor nu e al nostru. */
export async function imapNoi(a: Adresa): Promise<{ noi: MailPe[]; lastUid: number; uidv: number }> {
  return cu(
    a,
    async (c) => {
      const b = c.mailbox || null;
      const uidv = Number(b?.uidValidity ?? 0);
      // Căsuță mutată sau refăcută: numerotarea a luat-o de la capăt, deci ne luăm doar după dată.
      const altaNumerotare = a.uidv ? uidv !== a.uidv : !!b && b.uidNext <= a.lastUid;
      const de = altaNumerotare ? 0 : a.lastUid;
      const uids = ((await c.search({ uid: `${de + 1}:*`, ...(a.lastCheck ? { since: new Date(a.lastCheck - 24 * 3600_000) } : {}) }, { uid: true })) || []).filter((u) => u > de).slice(-15);
      const toate = await lista(c, uids);
      return { noi: toate.filter((m) => m.la >= a.lastCheck - 10 * 60_000), lastUid: Math.max(altaNumerotare ? (b?.uidNext ?? 1) - 1 : a.lastUid, ...uids), uidv };
    },
    40_000,
  );
}

// ---------- pentru trimis ----------

export async function imapOriginal(a: Adresa, id: string): Promise<LaCeRaspunde> {
  const uid = Number(id);
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Id de mail greșit.");
  return cu(a, async (c) => {
    const m = await c.fetchOne(String(uid), { uid: true, envelope: true, headers: ["references"] }, { uid: true });
    if (!m) throw new Error("Mailul la care răspunde nu mai există.");
    // Un antet lung vine pe mai multe rânduri.
    const references = (m.headers?.toString("utf8") ?? "").replace(/\r?\n[ \t]+/g, " ").match(/^references:\s*(.*)$/im)?.[1]?.trim() ?? "";
    return { messageId: m.envelope?.messageId ?? "", references };
  });
}

/** Dosarul „Trimise”, cum îl numește serverul lor. */
async function trimise(c: ImapFlow): Promise<string | null> {
  const toate = await c.list();
  return (toate.find((f) => f.specialUse === "\\Sent") ?? toate.find((f) => /(^|[./])(sent( items| messages| mail)?|trimise)$/i.test(f.path)))?.path ?? null;
}

/** Numele cu care trimite omul, din ultimul mail din „Trimise”. */
export const imapNume = (a: Adresa): Promise<string> =>
  cu(
    a,
    async (c) => {
      const unde = await trimise(c);
      if (!unde) return "";
      const lock = await c.getMailboxLock(unde, { readOnly: true });
      try {
        const n = c.mailbox ? c.mailbox.exists : 0;
        const m = n ? await c.fetchOne(String(n), { envelope: true }) : false;
        const f = m ? m.envelope?.from?.[0] : undefined;
        return f?.address?.toLowerCase() === a.email ? (f.name ?? "").trim() : "";
      } finally {
        lock.release();
      }
    },
    15_000,
    false,
  );

/** Copia mailului trimis, în „Trimise”. Unele servere o pun singure: atunci n-o mai punem. */
export const imapTrimise = (a: Adresa, raw: Buffer, messageId: string): Promise<void> =>
  cu(
    a,
    async (c) => {
      const unde = await trimise(c);
      if (!unde) return;
      const lock = await c.getMailboxLock(unde);
      try {
        const este = (await c.search({ header: { "message-id": messageId } }, { uid: true })) || [];
        if (!este.length) await c.append(unde, raw, ["\\Seen"]);
      } finally {
        lock.release();
      }
    },
    CEL_MULT,
    false,
  );
