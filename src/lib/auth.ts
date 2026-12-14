// Protecție simplă pentru prototip: dacă APP_PASSWORD e setat, partea de
// administrare cere o parolă (HTTP Basic, orice nume de utilizator).
// Nu e un sistem de conturi. Chatul public (/a/...) rămâne deschis.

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
