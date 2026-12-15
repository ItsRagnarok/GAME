import { emailAllowed } from "@/lib/auth";
import { freshSession } from "@/lib/abonament";

/**
 * Are acces acum? Întrebăm din nou baza de date (plată sau acces cadou) și punem cookie-ul nou.
 * Pagina de plată întreabă din când în când, ca un acces dat între timp din admin să intre singur.
 */
export async function GET(request: Request) {
  const f = await freshSession(request).catch(() => null);
  if (!f) return Response.json({ ok: false }, { headers: { "cache-control": "no-store" } });
  const ok = f.s.paidUntil > Date.now() || emailAllowed(f.s.email);
  return Response.json({ ok }, { headers: { "cache-control": "no-store", ...(ok ? { "set-cookie": f.cookie } : {}) } });
}
