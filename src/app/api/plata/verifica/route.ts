import { emailAllowed } from "@/lib/auth";
import { freshSession } from "@/lib/abonament";

/** A trecut luna: întrebăm din nou (baza de date / Stripe) și te trimitem la chat sau la plată. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = (path: string, cookie?: string) =>
    new Response(null, { status: 303, headers: { location: new URL(path, url).toString(), ...(cookie ? { "set-cookie": cookie } : {}) } });
  try {
    const f = await freshSession(request);
    if (!f) return to("/login");
    const ok = f.s.paidUntil > Date.now() || emailAllowed(f.s.email);
    return to(ok ? "/chat" : "/plata", f.cookie);
  } catch (err) {
    console.error("Verificare plată:", err);
    return to("/plata");
  }
}
