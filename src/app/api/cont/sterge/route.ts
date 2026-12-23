import { emailAllowed, isOwnerEmail, sessionEmail } from "@/lib/auth";
import { revocaApple } from "@/lib/apple";
import { cleanSetari, scheduleChogni } from "@/lib/chogni";
import { cleanEmail, findUser } from "@/lib/conturi";
import { q } from "@/lib/d1";
import { scoateTot } from "@/lib/google";
import { cancelWakes } from "@/lib/push";
import { stripe, stripeOn } from "@/lib/stripe";

/**
 * Șterge definitiv un cont, cu mesajele, memoria și setările lui; oprește și abonamentul.
 * - Din panoul de admin: { email } (doar adminul).
 * - Din aplicație, pentru contul tău: { eu: true } șterge contul cu care ești intrat (cerut de Apple).
 */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  const body = await request.json().catch(() => null);
  const eu = body?.eu === true;
  if (!me || (!eu && !isOwnerEmail(me))) return Response.json({ error: eu ? "Intră din nou în cont." : "Doar adminul poate face asta." }, { status: eu ? 401 : 403 });
  const email = cleanEmail(eu ? me : body?.email);
  if (!email || (eu ? isOwnerEmail(email) : emailAllowed(email))) return Response.json({ error: "Contul ăsta nu se poate șterge." }, { status: 400 });
  const u = await findUser(email);
  if (!u) {
    // Șters deja, dar un telefon rămas intrat a mai putut lega ceva între timp: nu rămâne nicio parolă la noi.
    await scoateTot(email);
    for (const t of ["messages", "memories", "settings"]) await q(`DELETE FROM ${t} WHERE account = ?`, [email]);
    return Response.json({ ok: true });
  }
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
  // Nici Chogni, nici mesajele programate (au conversația în ele) nu mai pornesc pentru un cont care nu mai există.
  await Promise.all([
    cancelWakes(email).catch(() => {}),
    eu ? scheduleChogni(email, { ...cleanSetari(null), on: false }, "").catch(() => {}) : null,
  ]);
  // Intrat cu Apple din iPhone: Apple uită legătura cu Fulger (cerut de Apple la ștergere).
  await revocaApple(email).catch((err) => console.error("Ștergere cont, Apple:", err));
  // Adresele de mail și calendarul: le uităm, cu parole cu tot, și îi dăm înapoi lui Google accesul.
  await scoateTot(email);
  for (const t of ["messages", "memories", "settings"]) await q(`DELETE FROM ${t} WHERE account = ?`, [email]);
  await q("DELETE FROM users WHERE email = ?", [email]);
  return Response.json({ ok: true });
}
