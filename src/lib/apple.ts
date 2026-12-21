// Intrarea în Fulger cu Apple („Sign in with Apple”), pe site și în aplicație.
// Pornește singură când în Vercel sunt puse (de proprietar, din contul de dezvoltator Apple):
//   APPLE_SERVICES_ID  identificatorul serviciului (ex. app.fulger.intrare)
//   APPLE_TEAM_ID      echipa (10 caractere)
//   APPLE_KEY_ID       cheia pentru Sign in with Apple (10 caractere)
//   APPLE_PRIVATE_KEY  conținutul fișierului .p8 al cheii
// Fără ele, butonul nu apare deloc.
import { serverSecret } from "@/lib/auth";
import { d1On, q } from "@/lib/d1";

const ID = () => process.env.APPLE_SERVICES_ID ?? "";
const TEAM = () => process.env.APPLE_TEAM_ID ?? "";
const KEY_ID = () => process.env.APPLE_KEY_ID ?? "";
const KEY = () => (process.env.APPLE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");

export const appleOn = () => !!(ID() && TEAM() && KEY_ID() && KEY().includes("PRIVATE KEY") && serverSecret() && d1On());

export const appleRedirect = (origin: string) => `${origin}/api/auth/apple/callback`;

/** Apple cere „form_post” când cerem numele și emailul: se întoarce cu un POST la noi. */
export function appleLoginUrl(origin: string, state: string) {
  const u = new URL("https://appleid.apple.com/auth/authorize");
  u.search = new URLSearchParams({
    client_id: ID(),
    redirect_uri: appleRedirect(origin),
    response_type: "code",
    response_mode: "form_post",
    scope: "name email",
    state,
  }).toString();
  return u.toString();
}

const b64u = (b: ArrayBuffer | Uint8Array | string) =>
  Buffer.from(typeof b === "string" ? b : b instanceof Uint8Array ? b : new Uint8Array(b)).toString("base64url");

/** Secretul cerut de Apple: un JWT semnat cu cheia .p8 (ES256), valabil 5 minute. */
async function clientSecret(): Promise<string> {
  const pem = KEY().replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Buffer.from(pem, "base64"), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "ES256", kid: KEY_ID() }));
  const body = b64u(JSON.stringify({ iss: TEAM(), iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: ID() }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}

/** Schimbă codul de la Apple pe emailul omului (null dacă ceva nu se potrivește). */
export async function appleEmail(origin: string, code: string): Promise<string | null> {
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: ID(), client_secret: await clientSecret(), code, grant_type: "authorization_code", redirect_uri: appleRedirect(origin) }),
  });
  const t = (await res.json().catch(() => null)) as { id_token?: string; error?: string } | null;
  if (!res.ok || typeof t?.id_token !== "string") throw new Error(t?.error ?? `HTTP ${res.status}`);
  // Tokenul vine direct de la Apple, prin HTTPS, în schimbul secretului; verificăm totuși cui e și cine l-a dat.
  const c = JSON.parse(Buffer.from(t.id_token.split(".")[1], "base64url").toString("utf8"));
  const verificat = c.email_verified === true || c.email_verified === "true";
  if (c.iss !== "https://appleid.apple.com" || c.aud !== ID() || !verificat || typeof c.email !== "string") return null;
  return c.email.toLowerCase();
}

// ---------- „Continuă cu Apple” din aplicația de iPhone (fereastra de sistem, cu Face ID) ----------
// Aici nu e nevoie de cheile de mai sus: telefonul primește de la Apple un token semnat, iar noi verificăm
// semnătura cu cheile publice ale lui Apple, că e pentru aplicația noastră și că n-a expirat.

/** Identificatorul aplicației de iPhone: tokenul trebuie să fie emis pentru el. */
export const APPLE_BUNDLE = () => process.env.APPLE_BUNDLE_ID || "ro.fulger.nativ";

type JwkApple = JsonWebKey & { kid: string };
let cheiApple: { ts: number; chei: JwkApple[] } | null = null;

async function cheiPublice(forteaza = false): Promise<JwkApple[]> {
  if (!forteaza && cheiApple && Date.now() - cheiApple.ts < 6 * 3_600_000) return cheiApple.chei;
  const r = await fetch("https://appleid.apple.com/auth/keys", { cache: "no-store" });
  if (!r.ok) throw new Error(`Cheile Apple: HTTP ${r.status}`);
  const d = (await r.json()) as { keys: JwkApple[] };
  cheiApple = { ts: Date.now(), chei: d.keys };
  return d.keys;
}

/** Verifică tokenul primit de telefon de la Apple. Întoarce emailul (null dacă nu e bun). */
export async function appleNativEmail(token: string): Promise<string | null> {
  const parti = token.split(".");
  if (parti.length !== 3) return null;
  const cap = JSON.parse(Buffer.from(parti[0], "base64url").toString("utf8")) as { kid?: string; alg?: string };
  if (cap.alg !== "RS256" || !cap.kid) return null;
  let jwk = (await cheiPublice()).find((k) => k.kid === cap.kid);
  // Apple își schimbă din când în când cheile: o dată mai cerem lista proaspătă.
  if (!jwk) jwk = (await cheiPublice(true)).find((k) => k.kid === cap.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const bun = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, Buffer.from(parti[2], "base64url"), new TextEncoder().encode(`${parti[0]}.${parti[1]}`));
  if (!bun) return null;
  const c = JSON.parse(Buffer.from(parti[1], "base64url").toString("utf8")) as { iss?: string; aud?: string | string[]; exp?: number; email?: string; email_verified?: boolean | string };
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  const verificat = c.email_verified === true || c.email_verified === "true";
  if (c.iss !== "https://appleid.apple.com" || !aud.includes(APPLE_BUNDLE()) || !c.exp || c.exp * 1000 < Date.now() - 60_000) return null;
  if (!verificat || typeof c.email !== "string" || !c.email.includes("@")) return null;
  return c.email.toLowerCase();
}

// ---------- Ștergerea contului (cerută de Apple) ----------
// Când cineva intrat cu Apple își șterge contul, îi spunem și lui Apple să uite legătura (revoke).
// Merge doar cu cheia de „Sign in with Apple” pusă în Vercel (APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY).
// Fără ea, intrarea merge la fel; doar anunțul către Apple la ștergere lipsește.

const cheieOn = () => !!(TEAM() && KEY_ID() && KEY().includes("PRIVATE KEY"));

async function secretPentru(clientId: string): Promise<string> {
  const pem = KEY().replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Buffer.from(pem, "base64"), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "ES256", kid: KEY_ID() }));
  const body = b64u(JSON.stringify({ iss: TEAM(), iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: clientId }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}

/** După intrarea din iPhone: schimbăm codul primit pe tokenul de reîmprospătare și îl ținem, pentru ștergere. */
export async function tineTokenApple(email: string, cod: string) {
  if (!cheieOn() || !cod) return;
  const client = APPLE_BUNDLE();
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: client, client_secret: await secretPentru(client), code: cod, grant_type: "authorization_code" }),
  });
  const t = (await res.json().catch(() => null)) as { refresh_token?: string } | null;
  if (!res.ok || !t?.refresh_token) throw new Error(`Token Apple: HTTP ${res.status}`);
  await q("INSERT INTO settings (account, key, value) VALUES (?, 'apple-token', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [email, JSON.stringify({ c: client, t: t.refresh_token })]);
}

/** La ștergerea contului: Apple uită legătura cu Fulger. Nu oprește ștergerea dacă nu merge. */
export async function revocaApple(email: string) {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'apple-token'", [email]).catch(() => []);
  if (!r || !cheieOn()) return;
  const { c, t } = JSON.parse(r.value) as { c: string; t: string };
  const res = await fetch("https://appleid.apple.com/auth/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c, client_secret: await secretPentru(c), token: t, token_type_hint: "refresh_token" }),
  });
  if (!res.ok) throw new Error(`Revoke Apple: HTTP ${res.status}`);
}
