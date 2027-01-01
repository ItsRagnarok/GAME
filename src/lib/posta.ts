import "server-only";
import { noteazaMail } from "./activitate";
import { ImapFlow } from "imapflow";
import { simpleParser, type AddressObject } from "mailparser";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";

// Poșta adminului: adresele fulger.app (contact@, info@, admin@, news@, noreply@), citite și trimise din panoul de admin.
// Parolele stau doar în Vercel: MAIL_PASS_CONTACT, MAIL_PASS_INFO, MAIL_PASS_ADMIN, MAIL_PASS_NEWS; noreply@ folosește SMTP_PASS.
// Serverul: mail.fulger.app (IMAP 993, SMTP 465), sau MAIL_HOST dacă e altul.

export const ADRESE = ["contact", "info", "admin", "news", "noreply"] as const;
export type Adresa = (typeof ADRESE)[number];
export const eAdresa = (a: unknown): a is Adresa => typeof a === "string" && (ADRESE as readonly string[]).includes(a);

const DOMENIU = "fulger.app";
const host = () => process.env.MAIL_HOST?.trim() || process.env.SMTP_HOST?.trim() || "mail.fulger.app";
export const emailDe = (a: Adresa) => (a === "noreply" ? process.env.SMTP_USER?.trim() || `noreply@${DOMENIU}` : `${a}@${DOMENIU}`);
const parola = (a: Adresa) => (a === "noreply" ? process.env.SMTP_PASS : process.env[`MAIL_PASS_${a.toUpperCase()}`])?.trim() || "";
export const pornita = (a: Adresa) => !!parola(a);

export type Cutie = { adresa: Adresa; email: string; pornita: boolean; necitite: number | null; eroare?: string };
export type Mail = { adresa: Adresa; uid: number; de: string; nume: string; subiect: string; data: number; citit: boolean; fragment: string };
export type MailIntreg = Mail & {
  catre: string;
  cc: string;
  text: string;
  messageId: string;
  references: string;
  atasamente: { nume: string; marime: number }[];
};

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
}

async function cu<T>(a: Adresa, fn: (c: ImapFlow) => Promise<T>, readOnly = true, ms = 20_000): Promise<T> {
  if (!pornita(a)) throw new Error("fara-parola");
  const c = new ImapFlow({
    host: host(),
    port: 993,
    secure: true,
    auth: { user: emailDe(a), pass: parola(a) },
    logger: false,
    disableAutoIdle: true,
    clientInfo: { name: "Fulger" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 25_000,
  });
  c.on("error", () => {});
  // tot drumul (intrare, deschiderea cutiei, citirea) are o limită: altfel panoul ar aștepta la nesfârșit
  const lucru = (async () => {
    await c.connect();
    const lock = await c.getMailboxLock("INBOX", { readOnly });
    try {
      return await fn(c);
    } finally {
      lock.release();
    }
  })();
  try {
    const r = await withTimeout(lucru, ms);
    await withTimeout(c.logout(), 3_000).catch(() => c.close());
    return r;
  } catch (e) {
    const x = e as { code?: string; message?: string; responseText?: string };
    console.error(`posta: ${a} pe ${host()}:993 nu merge:`, x?.code ?? "", x?.message ?? "", x?.responseText ?? "");
    try {
      c.close();
    } catch {}
    throw e;
  }
}

const motiv = (e: unknown) => {
  const x = e as { authenticationFailed?: boolean; responseText?: string; message?: string };
  if (x?.message === "fara-parola") return "Lipsește parola în Vercel";
  if (x?.authenticationFailed || /auth|login|credentials|password/i.test(`${x?.responseText ?? ""} ${x?.message ?? ""}`)) return "Parola nu merge";
  if (x?.message === "timeout") return "Serverul de mail nu răspunde la timp";
  return "Serverul de mail nu răspunde";
};

/** Toate adresele, cu câte mailuri necitite are fiecare. */
export async function cutii(): Promise<Cutie[]> {
  return Promise.all(
    ADRESE.map(async (a): Promise<Cutie> => {
      const baza = { adresa: a, email: emailDe(a), pornita: pornita(a) };
      if (!baza.pornita) return { ...baza, necitite: null };
      try {
        const st = await cu(a, (c) => c.status("INBOX", { unseen: true }));
        return { ...baza, necitite: Number(st && st.unseen) || 0 };
      } catch (e) {
        return { ...baza, necitite: null, eroare: motiv(e) };
      }
    }),
  );
}

const nume = (o: { name?: string; address?: string } | undefined) => o?.name?.trim() || o?.address || "";

/** Ultimele mailuri dintr-o cutie (cele mai noi primele). */
export async function lista(a: Adresa, cate = 30): Promise<Mail[]> {
  return cu(a, async (c) => {
    const total = typeof c.mailbox === "object" && c.mailbox ? c.mailbox.exists : 0;
    if (!total) return [];
    const out: Mail[] = [];
    for await (const m of c.fetch(`${Math.max(1, total - cate + 1)}:*`, { uid: true, envelope: true, flags: true, internalDate: true, bodyParts: ["1"] })) {
      const f = m.envelope?.from?.[0];
      const corp = m.bodyParts?.get("1")?.toString("utf8") ?? "";
      out.push({
        adresa: a,
        uid: m.uid,
        de: f?.address ?? "",
        nume: nume(f),
        subiect: m.envelope?.subject || "(fără subiect)",
        data: new Date(m.envelope?.date ?? m.internalDate ?? 0).getTime() || 0,
        citit: !!m.flags?.has("\\Seen"),
        fragment: curat(corp).slice(0, 140),
      });
    }
    return out.sort((x, y) => y.data - x.data);
  });
}

/** Un fragment curat din prima parte a mailului: fără HTML, fără coduri, fără rânduri goale. */
function curat(s: string) {
  if (/content-transfer-encoding|^--/im.test(s.slice(0, 200))) return "";
  const t = s
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/=\r?\n/g, "")
    .replace(/=[0-9A-F]{2}/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // base64 sau alt cod: un șir lung fără spații nu e text de citit
  return /\S{60,}/.test(t.slice(0, 120)) ? "" : t;
}

const adrese = (x: AddressObject | AddressObject[] | undefined) => (Array.isArray(x) ? x.map((y) => y.text).join(", ") : x?.text ?? "");

/** Mailul întreg. Îl marchează citit. */
export async function citeste(a: Adresa, uid: number): Promise<MailIntreg | null> {
  return cu(
    a,
    async (c) => {
      const m = await c.fetchOne(String(uid), { uid: true, flags: true, source: { start: 0, maxLength: 3_000_000 } }, { uid: true });
      if (!m || !m.source) return null;
      const p = await simpleParser(m.source);
      await c.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true }).catch(() => {});
      const f = p.from?.value?.[0];
      const text = (p.text || (typeof p.html === "string" ? curatHtml(p.html) : "") || "").replace(/\n{3,}/g, "\n\n").trim();
      const refs = Array.isArray(p.references) ? p.references.join(" ") : p.references ?? "";
      return {
        adresa: a,
        uid,
        de: f?.address ?? "",
        nume: nume(f),
        subiect: p.subject || "(fără subiect)",
        data: p.date?.getTime() ?? 0,
        citit: true,
        fragment: "",
        catre: adrese(p.to),
        cc: adrese(p.cc),
        text: text.slice(0, 60_000),
        messageId: p.messageId ?? "",
        references: refs,
        atasamente: (p.attachments ?? []).map((x) => ({ nume: x.filename || "fișier", marime: x.size })),
      };
    },
    false,
  );
}

function curatHtml(h: string) {
  return h
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n");
}

export type Trimitere = { de: Adresa; catre: string; subiect: string; text: string; inReplyTo?: string; references?: string };

/** Trimite de pe adresa aleasă și pune o copie în „Trimise” ca să se vadă și în alte programe de mail. */
export async function trimite(t: Trimitere) {
  if (!pornita(t.de)) throw new Error("fara-parola");
  const from = { name: "Fulger", address: emailDe(t.de) };
  const mail = {
    from,
    to: t.catre,
    subject: t.subiect,
    text: t.text,
    ...(t.inReplyTo ? { inReplyTo: t.inReplyTo, references: [t.references, t.inReplyTo].filter(Boolean).join(" ") } : {}),
  };
  const raw = await new MailComposer(mail).compile().build();
  const tr = nodemailer.createTransport({
    host: host(),
    port: 465,
    secure: true,
    auth: { user: emailDe(t.de), pass: parola(t.de) },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  const catre = t.catre.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  await tr.sendMail({ envelope: { from: from.address, to: catre }, raw });
  await Promise.all(catre.map((x) => noteazaMail(x.match(/<([^>]+)>/)?.[1] ?? x, t.subiect, true)));
  await puneInTrimise(t.de, raw).catch(() => {});
}

async function puneInTrimise(a: Adresa, raw: Buffer) {
  const c = new ImapFlow({ host: host(), port: 993, secure: true, auth: { user: emailDe(a), pass: parola(a) }, logger: false, disableAutoIdle: true, connectionTimeout: 10_000 });
  c.on("error", () => {});
  await withTimeout(c.connect(), 10_000);
  try {
    const foldere = await c.list();
    const sent = foldere.find((f) => f.specialUse === "\\Sent") ?? foldere.find((f) => /(^|\.|\/)sent$/i.test(f.path));
    if (sent) await c.append(sent.path, raw, ["\\Seen"]);
  } finally {
    await c.logout().catch(() => c.close());
  }
}

export const eroareMail = motiv;
