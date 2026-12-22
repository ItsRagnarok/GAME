import "server-only";
import { d1On, q } from "./d1";

// Limba contului: „ro” sau „en”. Se alege singură la prima intrare (după țară), apoi omul o schimbă din Setări.
// În engleză: aplicația e în engleză, Fulger scrie doar în engleză, apelul e doar în engleză (cu voce englezească).

export type Limba = "ro" | "en";

/** Contul proprietarului („eu”) are rândul lui sub emailul de admin. */
const emailDin = (account: string) => (account === "eu" ? "admin@fulger.app" : account.toLowerCase());

/** Limba salvată a contului; null dacă încă nu s-a ales. */
export async function limbaSalvata(account: string): Promise<Limba | null> {
  if (!d1On()) return null;
  const [u] = await q<{ limba: string | null }>("SELECT limba FROM users WHERE email = ?", [emailDin(account)]).catch(() => []);
  return u?.limba === "en" || u?.limba === "ro" ? u.limba : null;
}

/** Limba contului (română dacă n-a ales încă). */
export async function limbaCont(account: string): Promise<Limba> {
  return (await limbaSalvata(account)) ?? "ro";
}

export async function setLimba(account: string, l: Limba) {
  if (!d1On()) return;
  await q("UPDATE users SET limba = ? WHERE email = ?", [l, emailDin(account)]);
}

/** Limba după cerere: cookie-ul ales, altfel țara (România și Moldova: română), altfel limba browserului. */
export function limbaDinCerere(h: Headers): Limba {
  const c = (h.get("cookie") ?? "").match(/(?:^|;\s*)fulger-limba=(ro|en)/);
  if (c) return c[1] as Limba;
  const tara = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (tara === "RO" || tara === "MD") return "ro";
  if (tara) return "en";
  const limbi = (h.get("accept-language") ?? "").toLowerCase();
  return !limbi || /(^|,)\s*ro\b/.test(limbi) ? "ro" : "en";
}

/** Doar după țară (la prima intrare în cont). */
export function limbaDupaTara(h: Headers): Limba {
  const tara = (h.get("x-vercel-ip-country") ?? "").toUpperCase();
  if (tara === "RO" || tara === "MD") return "ro";
  if (tara) return "en";
  return limbaDinCerere(h);
}

/** Instrucțiunea pentru model când contul e în engleză. Merge la finalul instrucțiunilor, peste tot ce e mai sus. */
export const ENGLEZA = `LANGUAGE (this overrides every instruction above about language): this person uses Fulger in English. Write every single word to them ONLY in natural, casual English, even though the instructions above are written in Romanian and tell you to speak Romanian, and even if the person writes in another language or the chat history has Romanian in it. Keep the same character, tone and short chat style, just in English. Names stay as they are ("Fulger", "Fulger Pro", "Chogni"). The app's menu items in English are: Chogni, Memory core, Your style, Connections, Settings. Prices are in lei: the same amounts as above, with a decimal point (99,99 lei above is "99.99 lei" in English).`;

export const ENGLEZA_APEL = `LANGUAGE (this overrides every instruction above about language): this call is in English. Speak ONLY in natural, casual spoken English, the whole call, even though the instructions above are in Romanian and tell you to speak Romanian, and even if the person speaks another language. Write numbers, times and dates as words, the way people say them. Say "Chogni" as "Cogni". Keep the same short, warm phone style.`;

/** Textul de pus la final, sau "" pentru română. */
export const pentruModel = (l: Limba) => (l === "en" ? ENGLEZA : "");

/** Vocea apelului în engleză: „Nick”, caldă și firească (ca Riko în română). */
export const VOCE_EN = "dyfENWqeC8qEwXOWVnSG";
