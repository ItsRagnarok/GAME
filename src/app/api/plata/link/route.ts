import { linkOk } from "@/lib/auth";
import { findUser } from "@/lib/conturi";
import { REDUCERE_COD } from "@/lib/email";
import { limbaCont } from "@/lib/limba";
import { deschidePlata } from "@/lib/plati";
import { promoCode, stripeOn } from "@/lib/stripe";

/** Linkul din email: deschide plata Stripe cu emailul contului și, la nevoie, codul de reducere pus. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = (where: string) => new Response(null, { status: 303, headers: { location: new URL(where, url).toString() } });
  const email = (url.searchParams.get("e") ?? "").toLowerCase();
  const r = url.searchParams.get("r") === "1" ? "1" : "0";
  if (!email || !(await linkOk(`${email}|${r}`, url.searchParams.get("s"))) || !stripeOn()) return to("/login");
  try {
    const u = await findUser(email);
    if (!u) return to("/login");
    if (u.paid_until > Date.now()) return to("/login");
    let promo: string | null = null;
    if (r === "1") promo = await promoCode(REDUCERE_COD).catch((err) => (console.error("Cod reducere:", err), null));
    const pay = await deschidePlata(email, url.origin, { promo, en: (await limbaCont(email).catch(() => "ro")) === "en" });
    return to(pay);
  } catch (err) {
    console.error("Link plată:", err);
    return to("/login");
  }
}
