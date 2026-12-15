import { fulgerMode, isOwnerEmail, session } from "@/lib/auth";
import { stripeOn } from "@/lib/stripe";

/** Cine e conectat (pentru setări): emailul și până când e plătit. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  return Response.json({ mode: fulgerMode(), email: s?.email ?? null, paidUntil: s?.paidUntil ?? 0, plata: stripeOn(), admin: !!s?.email && isOwnerEmail(s.email) });
}
