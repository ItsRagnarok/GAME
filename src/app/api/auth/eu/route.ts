import { giftFor } from "@/lib/abonament";
import { fulgerMode, isOwnerEmail, session } from "@/lib/auth";
import { accountsOn } from "@/lib/conturi";
import { proAcum } from "@/lib/pro";
import { lansareNota, proBani, proLabel, stripeOn } from "@/lib/stripe";
import { DEMO, demoAl } from "@/lib/demo";
import { stareaApple } from "@/lib/apple-plati";

/** Cine e conectat (pentru setări): emailul, până când e plătit și, dacă are, accesul cadou. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  const giftUntil = s?.email && accountsOn() && !isOwnerEmail(s.email) ? await giftFor(s.email.toLowerCase()) : 0;
  const d = s?.demo && accountsOn() ? await demoAl(request).catch(() => null) : null;
  const apple = s?.email && accountsOn() ? await stareaApple(s.email.toLowerCase()).catch(() => null) : null;
  return Response.json({
    mode: fulgerMode(),
    email: s?.email ?? null,
    paidUntil: s?.paidUntil ?? 0,
    giftUntil,
    plata: stripeOn(),
    admin: !!s?.email && isOwnerEmail(s.email),
    // Pro rămas după un abonament terminat se potrivește aici, înainte să-l arătăm
    pro: accountsOn() ? await proAcum(s?.email) : false,
    proPret: proLabel(),
    proNota: lansareNota(true),
    proBani: proBani(),
    demo: d ? { ...d.stare, max: DEMO } : null,
    /** Abonamentul activ e luat din App Store (se gestionează din iPhone). */
    apple: !!apple && apple.pana > Date.now(),
  });
}
