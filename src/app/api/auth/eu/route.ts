import { giftFor } from "@/lib/abonament";
import { fulgerMode, isOwnerEmail, session } from "@/lib/auth";
import { accountsOn, isPro } from "@/lib/conturi";
import { lansareNota, proLabel, stripeOn } from "@/lib/stripe";

/** Cine e conectat (pentru setări): emailul, până când e plătit și, dacă are, accesul cadou. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  const giftUntil = s?.email && accountsOn() && !isOwnerEmail(s.email) ? await giftFor(s.email.toLowerCase()) : 0;
  return Response.json({
    mode: fulgerMode(),
    email: s?.email ?? null,
    paidUntil: s?.paidUntil ?? 0,
    giftUntil,
    plata: stripeOn(),
    admin: !!s?.email && isOwnerEmail(s.email),
    pro: accountsOn() ? await isPro(s?.email) : false,
    proPret: proLabel(),
    proNota: lansareNota(true),
  });
}
