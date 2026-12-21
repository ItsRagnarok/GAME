import { sessionCookie, session } from "@/lib/auth";
import { isSecure } from "@/lib/abonament";
import { findUser, setPaid, setPro } from "@/lib/conturi";
import { checkout, paidUntilOf, stripeOn, upgradeToPro } from "@/lib/stripe";
import { potrivestePro } from "@/lib/pro";

/**
 * „Treci la Fulger Pro”: dacă are deja abonament, îl mutăm pe Pro (plătește acum doar diferența pe ce a rămas din lună);
 * dacă nu, deschidem plata Stripe direct pentru Pro.
 */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră mai întâi în cont." }, { status: 401 });
  if (!stripeOn()) return Response.json({ error: "Plata nu e pornită încă." }, { status: 503 });
  const email = s.email.toLowerCase();
  try {
    const u = await findUser(email);
    if (u?.pro === 1) return Response.json({ ok: true, pro: true });
    if (u?.stripe_sub && u.paid_until > Date.now()) {
      const sub = await upgradeToPro(u.stripe_sub);
      const until = paidUntilOf(sub) || u.paid_until;
      await setPaid(email, u.stripe_customer, u.stripe_sub, until);
      await setPro(email, true);
      // ținem minte abonamentul (acum Pro), ca la sfârșitul lui Pro să se oprească singur
      await potrivestePro(email, { sub }).catch((err) => console.error("Fulger Pro:", err));
      console.log(`Fulger Pro: ${email} a trecut pe Pro.`);
      return Response.json({ ok: true, pro: true }, { headers: { "set-cookie": await sessionCookie({ ...s, paidUntil: until }, isSecure(request)) } });
    }
    const { url } = await checkout(email, new URL(request.url).origin, u?.stripe_customer ?? null, null, true);
    return Response.json({ url });
  } catch (err) {
    console.error("Fulger Pro:", err);
    const card = /card|payment|incomplete/i.test(String(err));
    return Response.json({ error: card ? "Plata pentru diferență n-a mers. Verifică cardul din Abonament." : "Nu am putut trece pe Pro. Mai încearcă." }, { status: 500 });
  }
}
