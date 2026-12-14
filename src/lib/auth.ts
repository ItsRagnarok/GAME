// Cine are voie în aplicație.
// - Atelier (administrarea): parola din APP_PASSWORD, prin HTTP Basic (orice nume de utilizator).
// - Fulger: dacă e configurat Google (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AUTH_SECRET),
//   intri cu contul Google, iar ALLOWED_EMAILS spune cine are voie. Altfel, dacă e setat
//   APP_PASSWORD, ți se cere o dată un cod de acces. Fără niciuna, e deschis (doar pentru teste).
// Nu există bază de date: sesiunea e un cookie semnat, iar conversația stă pe telefon.

export const ACCESS_COOKIE = "fulger_acces";
export const SESSION_COOKIE = "fulger_sesiune";
export const STATE_COOKIE = "fulger_stare";
const SESSION_DAYS = 90;

export type FulgerMode = "google" | "code" | "open";

export function fulgerMode(): FulgerMode {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.AUTH_SECRET) return "google";
  if (process.env.APP_PASSWORD) return "code";
  return "open";
}

export function passwordOk(authorization: string | null): boolean {
  const password = process.env.APP_PASSWORD;
  if (!password) return true;
  if (!authorization?.startsWith("Basic ")) return false;
  try {
    const decoded = atob(authorization.slice(6));
    return decoded.slice(decoded.indexOf(":") + 1) === password;
  } catch {
    return false;
  }
}

function readCookie(headers: Headers, name: string): string | undefined {
  return (headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

/** Semnătura cookie-ului de acces: derivată din parolă, nu parola însăși. */
export async function accessToken(): Promise<string | null> {
  const password = process.env.APP_PASSWORD;
  if (!password) return null;
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`fulger-acces:${password}`)));
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(process.env.AUTH_SECRET ?? ""),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}

/** Cookie-ul de sesiune: emailul și expirarea, semnate cu AUTH_SECRET. */
export async function sessionCookie(email: string, secure: boolean): Promise<string> {
  const payload = btoa(JSON.stringify({ e: email, x: Date.now() + SESSION_DAYS * 86_400_000 }));
  const value = `${payload}.${await hmac(payload)}`;
  return `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${SESSION_DAYS * 86_400}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export const clearSessionCookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;

/** Emailul din sesiune, dacă e validă, neexpirată și încă pe lista celor permiși. */
export async function sessionEmail(headers: Headers): Promise<string | null> {
  const raw = readCookie(headers, SESSION_COOKIE);
  if (!raw || !process.env.AUTH_SECRET) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || sig !== (await hmac(payload))) return null;
  try {
    const { e, x } = JSON.parse(atob(payload));
    if (typeof e !== "string" || typeof x !== "number" || x < Date.now()) return null;
    return emailAllowed(e) ? e : null;
  } catch {
    return null;
  }
}

/** ALLOWED_EMAILS: emailuri sau domenii (@firma.ro), separate prin virgulă. */
export function emailAllowed(email: string): boolean {
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(/[,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const e = email.toLowerCase();
  return list.some((rule) => (rule.startsWith("@") ? e.endsWith(rule) : e === rule));
}

/** Cererea poate folosi Fulger. */
export async function fulgerAllowed(request: { headers: Headers }): Promise<boolean> {
  const mode = fulgerMode();
  if (mode === "open") return true;
  if (mode === "google") return (await sessionEmail(request.headers)) !== null;
  if (passwordOk(request.headers.get("authorization"))) return true;
  const token = await accessToken();
  return !!token && readCookie(request.headers, ACCESS_COOKIE) === token;
}
