// Cine are voie în aplicație.
// - Atelier (administrarea): parola din APP_PASSWORD, prin HTTP Basic (orice nume de utilizator).
// - Fulger:
//   • codul de acces (APP_PASSWORD) merge doar cât nu sunt conturi; de când e baza de date legată,
//     toată lumea intră cu email și parolă (proprietarul: admin@fulger.app, fără plată);
//   • oricine își poate face cont (email + parolă). Contul se deschide doar după plată (Stripe):
//     sesiunea ține minte până când e plătit; după aceea verificăm din nou la Stripe.
//   • intrarea cu Google rămâne, dacă e configurată (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET).
//   ALLOWED_EMAILS: conturi care intră fără plată (emailuri sau @domenii).
// Sesiunea e un cookie semnat; nu ținem nimic în memoria serverului.

export const ACCESS_COOKIE = "fulger_acces";
export const SESSION_COOKIE = "fulger_sesiune";
export const STATE_COOKIE = "fulger_stare";
/** „Ține-mă minte”: rămâi conectat două zile. Altfel, până închizi browserul (cel mult 12 ore). */
export const REMEMBER_DAYS = 2;
const SHORT_HOURS = 12;
/** Aplicația nativă ține sesiunea în spațiul securizat al telefonului și o reînnoiește la fiecare pornire. */
export const NATIV_DAYS = 30;
/** Antetul cu care aplicația nativă trimite sesiunea (în loc de cookie). */
export const SESSION_HEADER = "x-fulger-sesiune";

export type FulgerMode = "google" | "code" | "open";

export function fulgerMode(): FulgerMode {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && signingSecret()) return "google";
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

export function readCookie(headers: Headers, name: string): string | undefined {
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

/** Cheia cu care semnăm sesiunile: AUTH_SECRET sau, dacă lipsește, una derivată din APP_PASSWORD. */
function signingSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  return process.env.APP_PASSWORD ? `fulger-sesiuni:${process.env.APP_PASSWORD}` : "";
}

/** Secretul serverului (pentru criptarea tokenurilor Google salvate). */
export const serverSecret = () => signingSecret();

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}

/** Semnătură pentru linkuri din emailuri (ex. linkul de plată cu reducere). */
export const signLink = (data: string) => hmac(`link:${data}`).then((h) => h.slice(0, 32));
export const linkOk = async (data: string, sig: string | null) => !!sig && !!signingSecret() && sig === (await signLink(data));

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

export type Session = {
  /** Emailul contului. */
  email: string;
  /** Până când e plătit (ms); 0 = neplătit. */
  paidUntil: number;
  /** A cerut „ține-mă minte”. */
  remember: boolean;
  /** E în demo-ul gratuit (vede aplicația, cu mesaje și apeluri numărate pe server). */
  demo?: boolean;
  /** Sesiune a aplicației native (ține 30 de zile). */
  nativ?: boolean;
};

/** Cookie-ul de sesiune: emailul, până când e plătit și expirarea, semnate. */
export async function sessionCookie(s: Session, secure: boolean): Promise<string> {
  const value = await sessionValue(s);
  const age = s.remember ? `; Max-Age=${REMEMBER_DAYS * 86_400}` : "";
  return `${SESSION_COOKIE}=${value}; Path=/${age}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Valoarea semnată a sesiunii (în cookie pe web, în antet în aplicația nativă). */
export async function sessionValue(s: Session): Promise<string> {
  const ms = s.nativ ? NATIV_DAYS * 86_400_000 : s.remember ? REMEMBER_DAYS * 86_400_000 : SHORT_HOURS * 3_600_000;
  const payload = b64(JSON.stringify({ e: s.email, x: Date.now() + ms, p: s.paidUntil, r: s.remember ? 1 : 0, ...(s.demo ? { d: 1 } : {}), ...(s.nativ ? { n: 1 } : {}) }));
  return `${payload}.${await hmac(payload)}`;
}

/** Cererea vine din aplicația nativă și vrea sesiunea în răspuns. */
export const vreaNativ = (headers: Headers) => headers.get("x-fulger-nativ") === "1";

/** Cererea vine din aplicația nativă de iPhone (sesiunea e în antet, iar rețeaua iOS se prezintă cu CFNetwork / Darwin). */
export const dinIPhone = (headers: Headers) => !!headers.get(SESSION_HEADER) && /CFNetwork|Darwin/i.test(headers.get("user-agent") ?? "");

/** Cont făcut acum din aplicația nativă de iPhone (încă fără sesiune): acolo plata e doar prin App Store. */
export const contDinIPhone = (headers: Headers) => vreaNativ(headers) && /CFNetwork|Darwin/i.test(headers.get("user-agent") ?? "");

export const clearSessionCookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;

/** Sesiunea din cookie, dacă e semnată de noi și n-a expirat. */
export async function session(headers: Headers): Promise<Session | null> {
  const raw = headers.get(SESSION_HEADER) || readCookie(headers, SESSION_COOKIE);
  if (!raw || !signingSecret()) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || sig !== (await hmac(payload))) return null;
  try {
    const { e, x, p, r, d, n } = JSON.parse(unb64(payload));
    if (typeof e !== "string" || typeof x !== "number" || x < Date.now()) return null;
    return { email: e, paidUntil: typeof p === "number" ? p : 0, remember: r === 1, ...(d === 1 ? { demo: true } : {}), ...(n === 1 ? { nativ: true } : {}) };
  } catch {
    return null;
  }
}

/** Emailul din sesiune (pentru setări și pentru memoria fiecărui cont). */
export async function sessionEmail(headers: Headers): Promise<string | null> {
  return (await session(headers))?.email ?? null;
}

/** Conturile proprietarului: intră fără plată și au aceeași memorie ca intrarea cu codul („eu”). */
const OWNER_EMAILS = ["admin@fulger.app", "admin@electrofield.ro"];
export const isOwnerEmail = (email: string) => OWNER_EMAILS.includes(email.toLowerCase());

/** ALLOWED_EMAILS: emailuri sau domenii (@firma.ro), separate prin virgulă. Ele intră fără plată. */
export function emailAllowed(email: string): boolean {
  if (isOwnerEmail(email)) return true;
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(/[,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const e = email.toLowerCase();
  return list.some((rule) => (rule.startsWith("@") ? e.endsWith(rule) : e === rule));
}

/** Sunt conturi (baza de date legată)? Atunci se intră doar cu email și parolă, nu cu codul vechi. */
const accountsLive = () => !!(process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.FULGER_D1_ID?.trim() && process.env.CLOUDFLARE_D1_TOKEN?.trim());
export const codeLoginOn = () => !!process.env.APP_PASSWORD && !accountsLive();

async function ownerAccess(headers: Headers): Promise<boolean> {
  if (!codeLoginOn()) return false;
  if (passwordOk(headers.get("authorization"))) return true;
  const token = await accessToken();
  return !!token && readCookie(headers, ACCESS_COOKIE) === token;
}

/**
 * Unde e omul: „ok” poate folosi Fulger, „plata” are cont dar n-a plătit (sau i-a expirat luna),
 * „login” nu e intrat.
 */
export async function fulgerGate(request: { headers: Headers }): Promise<"ok" | "plata" | "login"> {
  if (fulgerMode() === "open" && !process.env.STRIPE_SECRET_KEY) return "ok";
  if (await ownerAccess(request.headers)) return "ok";
  const s = await session(request.headers);
  if (!s) return "login";
  if (emailAllowed(s.email) || s.paidUntil > Date.now() || s.demo) return "ok";
  return "plata";
}

/** Refuzul pentru o cerere care nu poate folosi Fulger: 401 dacă nu e intrat, 402 dacă n-are abonament activ. Null = poate. */
export async function refuzFulger(request: { headers: Headers }, json = false): Promise<Response | null> {
  const g = await fulgerGate(request);
  if (g === "ok") return null;
  if (g === "login") return json ? Response.json({ error: "Intră din nou în cont." }, { status: 401 }) : new Response("Neautorizat", { status: 401 });
  const m = "Abonamentul tău nu e activ acum.";
  return json ? Response.json({ error: m }, { status: 402 }) : new Response(m, { status: 402 });
}

/** Cererea poate folosi Fulger. */
export async function fulgerAllowed(request: { headers: Headers }): Promise<boolean> {
  return (await fulgerGate(request)) === "ok";
}

/** A cui e memoria: emailul contului sau „eu” (proprietarul, intrat cu codul). */
export async function accountOf(headers: Headers): Promise<string> {
  if (await ownerAccess(headers)) return "eu";
  const email = (await sessionEmail(headers))?.toLowerCase();
  return !email || isOwnerEmail(email) ? "eu" : email;
}
