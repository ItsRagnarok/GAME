import { emailAllowed, session, sessionValue } from "@/lib/auth";
import { paidUntilFor } from "@/lib/abonament";
import { googleOn } from "@/lib/google";
import { appleOn } from "@/lib/apple";
import { accountsOn } from "@/lib/conturi";

/**
 * Aplicația nativă, la fiecare pornire: ce metode de intrare sunt și, dacă are sesiune, o reînnoiește
 * (cu plata verificată din nou), ca să nu expire cât timp o folosești.
 */
export async function GET(request: Request) {
  // appleNativ: pe iPhone, „Continuă cu Apple” merge cu fereastra de sistem și fără cheile pentru site.
  const metode = { email: accountsOn(), google: googleOn(), apple: appleOn(), appleNativ: accountsOn() };
  const s = await session(request.headers);
  if (!s) return Response.json({ intrat: false, metode }, { headers: { "cache-control": "no-store" } });
  const email = s.email.toLowerCase();
  const paidUntil = await paidUntilFor(email).catch(() => s.paidUntil);
  const ok = paidUntil > Date.now() || emailAllowed(email) || !!s.demo;
  return Response.json(
    { intrat: true, email, next: ok ? "/chat" : "/plata", sesiune: await sessionValue({ ...s, paidUntil, remember: true, nativ: true }), metode },
    { headers: { "cache-control": "no-store" } },
  );
}
