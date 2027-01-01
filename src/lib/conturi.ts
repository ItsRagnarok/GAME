import "server-only";
import { d1On, q } from "./d1";

// Conturile oamenilor: email, parola (doar amprenta ei, PBKDF2) și până când e plătit.

export type User = { id: number; email: string; pass: string; stripe_customer: string | null; stripe_sub: string | null; paid_until: number; gift_until: number; pro: number; demo_start: number };

export const accountsOn = d1On;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16));
const ITER = 100_000;

async function derive(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter }, key, 256));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${await derive(password, salt, ITER)}`;
}

export async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [kind, iter, salt, hash] = stored.split("$");
  if (kind !== "pbkdf2" || !salt || !hash) return false;
  const got = await derive(password, unhex(salt), Number(iter));
  // comparație în timp constant
  let diff = got.length ^ hash.length;
  for (let i = 0; i < Math.min(got.length, hash.length); i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

export const cleanEmail = (e: unknown) => (typeof e === "string" ? e.trim().toLowerCase() : "");
/** O singură adresă, fără semne de listă sau de link („a@x.ro,b@y.ro” ar trimite la doi). */
export const emailOk = (e: string) => e.length <= 200 && /^[^\s@,;:<>()[\]\\"/]+@[^\s@,;:<>()[\]\\"/]+\.[^\s@,;:<>()[\]\\"/]{2,}$/.test(e);

export async function findUser(email: string): Promise<User | null> {
  const [u] = await q<User>("SELECT id, email, pass, stripe_customer, stripe_sub, paid_until, gift_until, pro, demo_start FROM users WHERE email = ?", [email]);
  return u ?? null;
}

/**
 * Contul nou; null dacă emailul are deja cont, cu sau fără parolă.
 * Un cont făcut cu Google sau Apple nu primește parolă de aici: nimeni n-a dovedit că emailul e al lui.
 */
export async function createUser(email: string, password: string): Promise<User | null> {
  if (await findUser(email)) return null;
  const r = await q<{ id: number }>("INSERT OR IGNORE INTO users (email, pass) VALUES (?, ?) RETURNING id", [email, await hashPassword(password)]);
  return r.length ? findUser(email) : null;
}

/** După plată (sau la reînnoire): ține minte abonamentul și până când e plătit. */
export async function setPaid(email: string, customer: string | null, sub: string | null, paidUntil: number) {
  await q(
    "INSERT INTO users (email, pass, stripe_customer, stripe_sub, paid_until) VALUES (?, '', ?, ?, ?) ON CONFLICT (email) DO UPDATE SET stripe_customer = COALESCE(excluded.stripe_customer, stripe_customer), stripe_sub = COALESCE(excluded.stripe_sub, stripe_sub), paid_until = excluded.paid_until",
    [email, customer, sub, paidUntil],
  );
}

/** Fulger Pro (Opus 5.5): pornit sau oprit pentru cont. */
export async function setPro(email: string, on: boolean) {
  await q("UPDATE users SET pro = ? WHERE email = ?", [on ? 1 : 0, email]);
}

/** E pe Fulger Pro? Proprietarul alege singur din admin, ca oricine. */
export async function isPro(email: string | null | undefined): Promise<boolean> {
  if (!email || !d1On()) return false;
  const [u] = await q<{ pro: number }>("SELECT pro FROM users WHERE email = ?", [email.toLowerCase()]).catch(() => []);
  return u?.pro === 1;
}

/** Acces cadou din panoul de admin: până când (ms); 0 îl oprește. */
export async function setGift(email: string, until: number) {
  await q("UPDATE users SET gift_until = ? WHERE email = ?", [until, email]);
}
