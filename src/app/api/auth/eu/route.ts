import { accesInchis, giftFor } from "@/lib/abonament";
import { fulgerMode, isOwnerEmail, session } from "@/lib/auth";
import { accountsOn } from "@/lib/conturi";
import { proAcum } from "@/lib/pro";
import { proBani, proLabel, stripeOn } from "@/lib/stripe";
import { DEMO, demoAl } from "@/lib/demo";
import { gasestePlata } from "@/lib/plati";
import { stareaApple } from "@/lib/apple-plati";
import { retragerePana } from "@/lib/retragere";

/** Cine e conectat (pentru setări): emailul, până când e plătit și, dacă are, accesul cadou. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  // în probă, a plătit și a închis pagina înainte să se întoarcă: contul se deschide la prima intrare
  if (s?.demo && accountsOn()) await gasestePlata(s.email.toLowerCase()).catch((err) => console.error("Plată de găsit:", err));
  const giftUntil = s?.email && accountsOn() && !isOwnerEmail(s.email) ? await giftFor(s.email.toLowerCase()) : 0;
  const d = s?.demo && accountsOn() ? await demoAl(request).catch(() => null) : null;
  const [apple, retragere, inchis] =
    s?.email && accountsOn()
      ? await Promise.all([
          stareaApple(s.email.toLowerCase()).catch(() => null),
          // prima dată întreabă Stripe; dacă răspunde greu, rândul apare la următoarea deschidere
          Promise.race([
            retragerePana(s.email.toLowerCase()).catch((err) => (console.error("Retragere, termen:", err), 0)),
            new Promise<number>((r) => setTimeout(r, 2000, 0)),
          ]),
          // sesiunea ține minte data de la intrare; dacă între timp s-a retras sau accesul i s-a oprit, nu mai e plătit
          accesInchis(request).then((r) => r !== null, () => false),
        ])
      : [null, 0, false];
  return Response.json({
    mode: fulgerMode(),
    email: s?.email ?? null,
    paidUntil: inchis ? 0 : (s?.paidUntil ?? 0),
    giftUntil,
    plata: stripeOn(),
    admin: !!s?.email && isOwnerEmail(s.email),
    // Pro rămas după un abonament terminat se potrivește aici, înainte să-l arătăm
    pro: accountsOn() ? await proAcum(s?.email) : false,
    proPret: proLabel(),
    proBani: proBani(),
    demo: d ? { ...d.stare, max: DEMO } : null,
    /** Abonamentul activ e luat din App Store (se gestionează din iPhone). */
    apple: !!apple && apple.pana > Date.now(),
    /** Până în ce zi se mai poate retrage din contract (abonament de pe site, primele 14 zile); 0 = rândul nu apare. */
    retragere,
  });
}
