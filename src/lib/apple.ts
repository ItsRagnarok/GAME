// Intrarea în Fulger cu Apple („Sign in with Apple”), pe site și în aplicație.
// Pornește singură când în Vercel sunt puse (de proprietar, din contul de dezvoltator Apple):
//   APPLE_SERVICES_ID  identificatorul serviciului (ex. app.fulger.intrare)
//   APPLE_TEAM_ID      echipa (10 caractere)
//   APPLE_KEY_ID       cheia pentru Sign in with Apple (10 caractere)
//   APPLE_PRIVATE_KEY  conținutul fișierului .p8 al cheii
// Fără ele, butonul nu apare deloc.
import { serverSecret } from "@/lib/auth";
import { d1On } from "@/lib/d1";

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
