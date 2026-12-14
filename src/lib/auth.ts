// Protecție simplă pentru prototip: dacă APP_PASSWORD e setat,
// - partea de administrare (Atelier) cere parola prin HTTP Basic (orice nume de utilizator);
// - Fulger cere aceeași parolă o singură dată, ca „cod de acces”, și o ține minte
//   într-un cookie, pentru că aplicațiile native nu afișează fereastra HTTP Basic.
// Nu e un sistem de conturi. Chatul public (/a/...) rămâne deschis.

export const ACCESS_COOKIE = "fulger_acces";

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

/** Semnătura care stă în cookie: derivată din parolă, nu parola însăși. */
export async function accessToken(): Promise<string | null> {
  const password = process.env.APP_PASSWORD;
  if (!password) return null;
  const data = new TextEncoder().encode(`fulger-acces:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Cererea poate folosi Fulger: fără parolă setată, cu HTTP Basic sau cu cookie-ul de acces. */
export async function fulgerAllowed(request: { headers: Headers }): Promise<boolean> {
  if (passwordOk(request.headers.get("authorization"))) return true;
  const token = await accessToken();
  const cookie = request.headers.get("cookie") ?? "";
  const value = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ACCESS_COOKIE}=`))
    ?.slice(ACCESS_COOKIE.length + 1);
  return !!token && value === token;
}
