import { session, sessionCookie } from "@/lib/auth";
import { isSecure } from "@/lib/abonament";
import { setPaid, setPro } from "@/lib/conturi";
import { getCheckout, paidUntilOf, type Sub } from "@/lib/stripe";
import { laPlata } from "@/lib/invita";
import { potrivestePro } from "@/lib/pro";
import { noteazaPlata } from "@/lib/vizite";

/** Pro după abonamentul tocmai plătit: Fulger simplu nu lasă pornit un Pro rămas de la un abonament terminat. */
const proDupaPlata = (email: string, sub: Sub | null) =>
  sub && paidUntilOf(sub) > Date.now() ? potrivestePro(email, { sub }).catch((err) => console.error("Fulger Pro:", err)) : undefined;

/** Linkul de întoarcere rămâne bun și după ce abonamentul s-a oprit (ex. s-a retras și și-a primit banii): atunci nu mai deschide nimic. */
const terminat = (sub: Sub | null) => !!sub && ["canceled", "unpaid", "incomplete_expired"].includes(sub.status);

/** Stripe se întoarce aici după plată: verificăm la Stripe și deschidem contul. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = (path: string, cookie?: string) =>
    new Response(null, { status: 303, headers: { location: new URL(path, url).toString(), ...(cookie ? { "set-cookie": cookie } : {}) } });
  const s = await session(request.headers);
  const id = url.searchParams.get("id");
  if (!id) return to(s ? "/plata" : "/login");
  if (!s) {
    // a plătit din linkul din email, pe un telefon unde nu era logat: deschidem contul și îl logăm
    try {
      const c = await getCheckout(id);
      const email = c.client_reference_id?.toLowerCase();
      if (c.status !== "complete" || !email) return to("/login");
      const sub = typeof c.subscription === "object" ? (c.subscription as Sub | null) : null;
      if (terminat(sub)) return to("/login");
      const until = paidUntilOf(sub) || Date.now() + 31 * 86_400_000;
      await setPaid(email, c.customer, sub?.id ?? (typeof c.subscription === "string" ? c.subscription : null), until);
      if (c.metadata?.plan === "pro") await setPro(email, true);
      await proDupaPlata(email, sub);
      await noteazaPlata(`stripe:${id}`);
      await laPlata(email).catch((err) => console.error("Invitație răsplătită:", err));
      return to("/chat?bun-venit=1", await sessionCookie({ email, paidUntil: until, remember: true }, isSecure(request)));
    } catch (err) {
      console.error("După plată (din email):", err);
      return to("/login");
    }
  }
  try {
    const c = await getCheckout(id);
    const email = s.email.toLowerCase();
    if (c.status !== "complete" || c.client_reference_id !== email) return to("/plata?eroare=1");
    const sub = typeof c.subscription === "object" ? (c.subscription as Sub | null) : null;
    if (terminat(sub)) return to("/plata");
    const until = paidUntilOf(sub) || Date.now() + 31 * 86_400_000;
    await setPaid(email, c.customer, sub?.id ?? (typeof c.subscription === "string" ? c.subscription : null), until);
    if (c.metadata?.plan === "pro") await setPro(email, true);
    await proDupaPlata(email, sub);
    await noteazaPlata(`stripe:${id}`);
    await laPlata(email).catch((err) => console.error("Invitație răsplătită:", err));
    return to("/chat?bun-venit=1", await sessionCookie({ ...s, demo: false, email, paidUntil: until }, isSecure(request)));
  } catch (err) {
    console.error("După plată:", err);
    return to("/plata?eroare=1");
  }
}
