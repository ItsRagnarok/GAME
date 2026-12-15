import { emailAllowed, isOwnerEmail, sessionEmail } from "@/lib/auth";
import { cleanEmail, findUser } from "@/lib/conturi";
import { q } from "@/lib/d1";
import { stripe, stripeOn } from "@/lib/stripe";

/** Din panoul de admin: șterge definitiv un cont, cu mesajele, memoria și setările lui; oprește și abonamentul. */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  if (!email || emailAllowed(email)) return Response.json({ error: "Contul ăsta nu se poate șterge." }, { status: 400 });
  const u = await findUser(email);
  if (!u) return Response.json({ ok: true });
  // abonamentul se oprește pe loc, ca să nu mai fie taxat
  if (u.stripe_sub && stripeOn()) {
    try {
      await stripe("DELETE", `subscriptions/${u.stripe_sub}`);
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      if (!/No such subscription|canceled/i.test(m)) {
        console.error("Ștergere cont, abonament:", err);
        return Response.json({ error: "Nu am putut opri abonamentul în Stripe. Contul nu a fost șters." }, { status: 502 });
      }
    }
  }
  for (const t of ["messages", "memories", "settings"]) await q(`DELETE FROM ${t} WHERE account = ?`, [email]);
  await q("DELETE FROM users WHERE email = ?", [email]);
  return Response.json({ ok: true });
}
