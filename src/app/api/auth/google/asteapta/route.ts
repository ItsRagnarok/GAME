import { emailAllowed, sessionCookie, sessionValue, vreaNativ } from "@/lib/auth";
import { isSecure, paidUntilFor } from "@/lib/abonament";
import { appIa, googleOn } from "@/lib/google";
import { appleOn } from "@/lib/apple";

/** Aplicația de telefon întreabă dacă intrarea cu Google din browser s-a terminat. Dacă da, primește sesiunea. */
export async function GET(request: Request) {
  const n = new URL(request.url).searchParams.get("n") ?? "";
  if (!(googleOn() || appleOn()) || !/^[\w-]{20,64}$/.test(n)) return Response.json({ gata: false });
  const email = await appIa(n).catch(() => null);
  if (!email) return Response.json({ gata: false });
  const paidUntil = await paidUntilFor(email).catch(() => 0);
  const next = paidUntil > Date.now() || emailAllowed(email) ? "/chat" : "/plata";
  if (vreaNativ(request.headers))
    return Response.json({ gata: true, next, sesiune: await sessionValue({ email, paidUntil, remember: true, nativ: true }) }, { headers: { "cache-control": "no-store" } });
  return Response.json(
    { gata: true, next },
    { headers: { "set-cookie": await sessionCookie({ email, paidUntil, remember: true }, isSecure(request)), "cache-control": "no-store" } },
  );
}
