import "server-only";
import { d1On, q } from "./d1";

// Adresele de mail legate de un om: Gmail (cont Google) și mail de firmă (IMAP), oricâte din fiecare până la MAX_ADRESE la un loc.
// Fiecare stă în „settings”, la cheia „mail:<adresa>”. Cheia de acces (tokenul Google sau parola) e criptată și nu pleacă spre telefon.
// Tabelul „mail_imap” e de când mergea o singură adresă de firmă: îl citim mai departe, iar la prima schimbare adresa trece aici.

export const MAX_ADRESE = 5;

export type FelAdresa = "gmail" | "firma";
export type Adresa = {
  account: string;
  email: string;
  fel: FelAdresa;
  /** Criptat: tokenul Google (gmail) sau parola (firma). */
  cheie: string;
  /** Doar la firmă: serverul. */
  host: string;
  port: number;
  user: string;
  /** „Spune-mi când vine un mail important”. */
  watch: boolean;
  /** Firmă: ultimul mail văzut de pază. */
  lastUid: number;
  /** Firmă: numerotarea căsuței (UIDVALIDITY). Dacă serverul o schimbă, lastUid nu mai spune nimic. 0 = încă nu o știm. */
  uidv: number;
  /** Gmail: de când caută paza. */
  lastCheck: number;
  /** De când nu ne mai lasă să intrăm (parolă schimbată, acces scos). 0 = merge. */
  err: number;
  de: string;
  /** Omul îl lasă să trimită mailuri de pe adresa asta (după ce apasă el Trimite). */
  trimite: boolean;
  /** Gmail: Google ne-a dat voie și să trimitem. La firmă parola ajunge. */
  voie: boolean;
  /** Firmă: serverul de pe care pleacă mailurile, după ce l-am găsit. */
  smtp: string;
  smtpPort: number;
  /** Numele cu care pleacă mailurile (luat din ce a trimis omul până acum). */
  nume: string;
  /** Încă doar în tabelul vechi. */
  vechi: boolean;
};

type Rand = { account: string; email: string; fel: string; cheie: string; host: string | null; port: number | null; user: string | null; watch: number; last_uid: number | null; uidv: number | null; last_check: number | null; err: number | null; de: string | null; trimite: number | null; voie: number | null; smtp: string | null; smtp_port: number | null; nume: string | null; vechi: number };

const cheia = (email: string) => `mail:${email}`;
export const curat = (email: string) => email.trim().toLowerCase();

export async function adrese(account: string): Promise<Adresa[]> {
  if (!d1On()) return [];
  const rows = await q<Rand>(
    `SELECT account, substr(key, 6) AS email, json_extract(value, '$.fel') AS fel, json_extract(value, '$.cheie') AS cheie,
       json_extract(value, '$.host') AS host, json_extract(value, '$.port') AS port, json_extract(value, '$.user') AS user,
       json_extract(value, '$.watch') AS watch, json_extract(value, '$.last_uid') AS last_uid, json_extract(value, '$.uidv') AS uidv, json_extract(value, '$.last_check') AS last_check,
       json_extract(value, '$.err') AS err, json_extract(value, '$.de') AS de,
       json_extract(value, '$.trimite') AS trimite, json_extract(value, '$.voie') AS voie, json_extract(value, '$.smtp') AS smtp, json_extract(value, '$.smtp_port') AS smtp_port,
       json_extract(value, '$.nume') AS nume, 0 AS vechi
     FROM settings WHERE account = ?1 AND key LIKE 'mail:%'
     UNION ALL
     SELECT m.account, m.email, 'firma', m.pass, m.host, m.port, m.user, m.watch, m.last_uid, 0, m.last_check, 0, m.created_at, NULL, NULL, NULL, NULL, NULL, 1
     FROM mail_imap m WHERE m.account = ?1 AND NOT EXISTS (SELECT 1 FROM settings s WHERE s.account = m.account AND s.key = 'mail:' || m.email)
     ORDER BY de, email`,
    [account],
  );
  return rows.map((r) => ({
    account: r.account,
    email: r.email,
    fel: r.fel === "gmail" ? "gmail" : "firma",
    cheie: r.cheie,
    host: r.host ?? "",
    port: Number(r.port) || 993,
    user: r.user || r.email,
    watch: r.watch === 1,
    lastUid: Number(r.last_uid) || 0,
    uidv: Number(r.uidv) || 0,
    lastCheck: Number(r.last_check) || 0,
    err: Number(r.err) || 0,
    de: r.de ?? "",
    // Netrecut nicăieri = da: la firmă merge din prima, iar la Gmail hotărăște permisiunea de la Google.
    trimite: r.trimite !== 0,
    voie: r.fel !== "gmail" || r.voie === 1,
    smtp: r.smtp ?? "",
    smtpPort: Number(r.smtp_port) || 465,
    nume: r.nume ?? "",
    vechi: r.vechi === 1,
  }));
}

export type AdresaNoua = { fel: FelAdresa; email: string; cheie: string; host?: string; port?: number; user?: string; lastUid?: number; uidv?: number; voie?: boolean };

/** Leagă o adresă. Dacă era deja legată, îi schimbă doar accesul (anunțurile și trimisul rămân cum le-a lăsat omul). „plin” = are deja MAX_ADRESE. */
export async function puneAdresa(account: string, a: AdresaNoua): Promise<"ok" | "plin"> {
  const email = curat(a.email);
  const toate = await adrese(account);
  const era = toate.find((x) => x.email === email);
  if (!era && toate.length >= MAX_ADRESE) return "plin";
  const v = {
    fel: a.fel,
    cheie: a.cheie,
    ...(a.fel === "firma" ? { host: a.host, port: a.port, user: a.user, last_uid: a.lastUid ?? 0, uidv: a.uidv ?? 0 } : { voie: a.voie ? 1 : 0 }),
    // Același server ca înainte: știm deja de unde trimite.
    ...(a.fel === "firma" && era?.smtp && era.host === a.host ? { smtp: era.smtp, smtp_port: era.smtpPort } : {}),
    ...(era?.nume ? { nume: era.nume } : {}),
    // Voie nouă de la Google = chiar acum a cerut să poată trimite.
    ...(era && !era.trimite && !a.voie ? { trimite: 0 } : {}),
    watch: era && !era.watch ? 0 : 1,
    last_check: Date.now(),
    err: 0,
    de: era?.de || new Date().toISOString(),
  };
  // Numărate chiar la scriere: două adăugate în aceeași clipă nu trec peste limită.
  const pus = await q(
    `INSERT INTO settings (account, key, value) SELECT ?1, ?2, ?3
     WHERE EXISTS (SELECT 1 FROM settings WHERE account = ?1 AND key = ?2) OR EXISTS (SELECT 1 FROM mail_imap WHERE account = ?1 AND 'mail:' || email = ?2)
       OR (SELECT count(*) FROM (SELECT key FROM settings WHERE account = ?1 AND key LIKE 'mail:%' UNION SELECT 'mail:' || email FROM mail_imap WHERE account = ?1)) < ${MAX_ADRESE}
     ON CONFLICT (account, key) DO UPDATE SET value = excluded.value RETURNING key`,
    [account, cheia(email), JSON.stringify(v)],
  );
  return pus.length ? "ok" : "plin";
}

/** „Spune-mi când vine un mail important”, pornit sau oprit de om. Pornit din nou: anunțăm ce vine de acum înainte, nu ce s-a strâns cât era oprit. */
export const paza = (a: Pick<Adresa, "watch">, da: boolean) => ({ watch: da, ...(da && !a.watch ? { lastCheck: Date.now() } : {}) });

/** Poate trimite de pe ea chiar acum? */
export const poateTrimite = (a: Pick<Adresa, "voie" | "trimite">) => a.voie && a.trimite;

type Schimbari = { watch?: boolean; lastUid?: number; uidv?: number; lastCheck?: number; err?: number; trimite?: boolean; voie?: boolean; smtp?: string; smtpPort?: number; nume?: string };

/** Schimbă doar ce i se dă (o singură scriere, ca paza și omul să nu-și calce unul altuia schimbările).
 *  cheie: ce aflăm intrând pe adresă scriem doar dacă e tot cu accesul cu care am intrat; poate omul a legat-o din nou între timp. */
export async function schimbaAdresa(a: Pick<Adresa, "account" | "email" | "vechi">, ce: Schimbari, cheie?: string) {
  const puse: [string, number | string][] = [];
  if (ce.watch !== undefined) puse.push(["$.watch", ce.watch ? 1 : 0]);
  if (ce.uidv !== undefined) puse.push(["$.uidv", ce.uidv]);
  if (ce.lastUid !== undefined) puse.push(["$.last_uid", ce.lastUid]);
  if (ce.lastCheck !== undefined) puse.push(["$.last_check", ce.lastCheck]);
  if (ce.err !== undefined) puse.push(["$.err", ce.err]);
  if (ce.trimite !== undefined) puse.push(["$.trimite", ce.trimite ? 1 : 0]);
  if (ce.voie !== undefined) puse.push(["$.voie", ce.voie ? 1 : 0]);
  if (ce.smtp !== undefined) puse.push(["$.smtp", ce.smtp]);
  if (ce.smtpPort !== undefined) puse.push(["$.smtp_port", ce.smtpPort]);
  if (ce.nume !== undefined) puse.push(["$.nume", ce.nume]);
  if (!puse.length) return;
  if (a.vechi)
    await q(
      `INSERT INTO settings (account, key, value)
       SELECT account, 'mail:' || email, json_object('fel', 'firma', 'cheie', pass, 'host', host, 'port', port, 'user', user, 'last_uid', last_uid, 'watch', watch, 'last_check', last_check, 'err', 0, 'de', created_at)
       FROM mail_imap WHERE account = ? AND email = ? ON CONFLICT (account, key) DO NOTHING`,
      [a.account, a.email],
    );
  await q(`UPDATE settings SET value = json_set(value, ${puse.map(([k, v]) => `'${k}', CAST(? AS ${typeof v === "string" ? "TEXT" : "INTEGER"})`).join(", ")}) WHERE account = ? AND key = ?${cheie ? " AND json_extract(value, '$.cheie') = ?" : ""}`, [...puse.map(([, v]) => v), a.account, cheia(a.email), ...(cheie ? [cheie] : [])]);
}

/** Uită adresa cu totul (și din tabelul vechi). */
export async function scoateAdresa(account: string, email: string) {
  await q("DELETE FROM mail_imap WHERE account = ? AND email = ?", [account, email]);
  await q("DELETE FROM settings WHERE account = ? AND key = ?", [account, cheia(email)]);
}

/** Conturile care au pornit anunțurile la cel puțin o adresă. (CASE: restul setărilor nu sunt JSON, iar SQLite poate încerca să le citească.) */
export async function conturiPazite(): Promise<string[]> {
  if (!d1On()) return [];
  const rows = await q<{ account: string }>("SELECT account FROM settings WHERE CASE WHEN key LIKE 'mail:%' THEN json_extract(value, '$.watch') END = 1 UNION SELECT account FROM mail_imap WHERE watch = 1");
  return rows.map((r) => r.account);
}

/** Mai folosește cineva contul ăsta Google pentru mail? (Când îi scoatem accesul la Google, îl pierd toate legăturile lui.) */
export async function gmailFolosit(email: string): Promise<boolean> {
  const r = await q("SELECT 1 AS da FROM settings WHERE CASE WHEN key = ? THEN json_extract(value, '$.fel') END = 'gmail' LIMIT 1", [cheia(email)]);
  return r.length > 0;
}

/** Nu ne mai lasă să intrăm: parola s-a schimbat sau accesul a fost scos. Omul trebuie să lege din nou. */
export class AccesPierdut extends Error {}
