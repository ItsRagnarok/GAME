import { sessionCookie, session } from "@/lib/auth";
import { isSecure } from "@/lib/abonament";
import { findUser, setPaid, setPro } from "@/lib/conturi";
import { limbaCont } from "@/lib/limba";
import { deschidePlata } from "@/lib/plati";
import { paidUntilOf, proBani, proLabel, stripeOn, upgradeToPro } from "@/lib/stripe";
import { tineAbonamentul } from "@/lib/pro";

/**
 * „Treci la Fulger Pro”: dacă are deja abonament, îl mutăm pe Pro (plătește acum doar diferența pe ce a rămas din lună);
 * dacă nu, deschidem plata Stripe direct pentru Pro.
 */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră mai întâi în cont." }, { status: 401 });
  if (!stripeOn()) return Response.json({ error: "Plata nu e pornită încă." }, { status: 503 });
  const email = s.email.toLowerCase();
  // Prețul văzut de om pe ecran. La trecerea pe Pro cardul e taxat direct, fără pagina Stripe: dacă prețul s-a schimbat
  // între timp (aplicație rămasă deschisă) sau nu știm ce a văzut, nu luăm nimic și îi arătăm prețul de acum.
  const corp = await request.json().catch(() => null);
  const vazut = corp?.bani;
  const altPret = () =>
    Response.json({ error: `Prețul s-a schimbat: Fulger Pro e acum ${proLabel()} pe lună. Nu s-a luat nicio plată.`, pret: proLabel(), bani: proBani() }, { status: 409 });
  try {
    const u = await findUser(email);
    if (u?.pro === 1) return Response.json({ ok: true, pro: true });
    if (u?.stripe_sub && u.paid_until > Date.now()) {
      if (vazut !== proBani()) return altPret();
      const sub = await upgradeToPro(u.stripe_sub);
      const until = paidUntilOf(sub) || u.paid_until;
      await setPaid(email, u.stripe_customer, u.stripe_sub, until);
      await setPro(email, true);
      // ținem minte abonamentul (acum Pro), ca la sfârșitul lui Pro să se oprească singur
      await tineAbonamentul(email, sub);
      console.log(`Fulger Pro: ${email} a trecut pe Pro.`);
      return Response.json({ ok: true, pro: true }, { headers: { "set-cookie": await sessionCookie({ ...s, paidUntil: until }, isSecure(request)) } });
    }
    if (typeof vazut === "number" && vazut !== proBani()) return altPret();
    const url = await deschidePlata(email, new URL(request.url).origin, { app: corp?.app === 1, pro: true, en: (await limbaCont(email).catch(() => "ro")) === "en" });
    return Response.json({ url, ...(url.endsWith("/api/plata/verifica") ? { platit: true } : {}) });
  } catch (err) {
    console.error("Fulger Pro:", err);
    const card = /card|payment|incomplete/i.test(String(err));
    return Response.json({ error: card ? "Plata pentru diferență n-a mers. Verifică cardul din Abonament." : "Nu am putut trece pe Pro. Mai încearcă." }, { status: 500 });
  }
}
