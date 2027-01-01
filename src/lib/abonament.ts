import "server-only";
import { emailAllowed, session, sessionCookie, type Session } from "./auth";
import { findUser, setPaid } from "./conturi";
import { limbaDinCerere } from "./limba";
import { gasestePlata } from "./plati";
import { potrivestePro } from "./pro";
import { getSub, paidUntilOf, stripeOn } from "./stripe";

/** Până când e plătit contul: din baza de date și, dacă a trecut luna, întrebăm din nou Stripe. */
export async function paidUntilFor(email: string): Promise<number> {
  const u = await findUser(email);
  if (!u) return 0;
  // accesul cadou (30 de minute din admin) deschide contul ca o plată, până expiră
  const gift = u.gift_until > Date.now() ? u.gift_until : 0;
  if (u.paid_until > Date.now() || !u.stripe_sub || !stripeOn()) {
    // Pro rămas după un abonament terminat (ex. App Store, fără notificări): îl potrivim din ce știm
    if (u.pro === 1) await potrivestePro(email, { u }).catch((err) => console.error("Fulger Pro:", err));
    return Math.max(u.paid_until, gift);
  }
  const sub = await getSub(u.stripe_sub).catch(() => null);
  const until = paidUntilOf(sub);
  if (until !== u.paid_until) await setPaid(email, u.stripe_customer, u.stripe_sub, until);
  // abonamentul s-a terminat sau și-a schimbat planul: Pro după el (fără răspuns de la Stripe nu schimbăm nimic)
  // la orice abonament activ, și la Fulger simplu: așa ținem minte cât plătește (buget.ts)
  if (sub && (u.pro === 1 || until > Date.now())) await potrivestePro(email, { u, sub }).catch((err) => console.error("Fulger Pro:", err));
  return Math.max(until, gift);
}

/**
 * Accesul s-a închis între timp (s-a retras din contract, și-a șters contul), deși sesiunea de pe telefon spune că e plătit?
 * Doar pentru cererile care costă; dacă baza de date nu răspunde, îl lăsăm.
 */
export async function accesInchis(request: Request, json = false): Promise<Response | null> {
  const s = await session(request.headers);
  if (!s || (s.paidUntil <= Date.now() && !s.demo) || emailAllowed(s.email)) return null;
  const u = await findUser(s.email.toLowerCase()).catch(() => undefined);
  if (u === undefined || (u && Math.max(Number(u.paid_until), Number(u.gift_until)) > Date.now())) return null;
  // în probă, contul are limitele lui (demo.ts); o sesiune de probă rămasă de la un cont șters nu mai deschide nimic
  if (u && s.demo && u.demo_start) return null;
  // aplicația nativă își traduce singură textul
  const m = !s.nativ && limbaDinCerere(request.headers) === "en" ? "Your subscription isn't active right now." : "Abonamentul tău nu e activ acum.";
  const h = new Headers({ "cache-control": "no-store" });
  // cookie-ul ia data adevărată, ca la următoarea deschidere să ajungă la alegerea abonamentului
  if (!s.nativ) h.set("set-cookie", await sessionCookie({ ...s, demo: false, paidUntil: 0 }, isSecure(request)));
  return json ? Response.json({ error: m }, { status: 402, headers: h }) : new Response(m, { status: 402, headers: h });
}

/** Până când ține accesul cadou al contului (0 = nu are), și dacă are abonament plătit separat. */
export async function giftFor(email: string): Promise<number> {
  const u = await findUser(email).catch(() => null);
  return u && u.gift_until > Date.now() && u.paid_until <= Date.now() ? u.gift_until : 0;
}

export const isSecure = (request: Request) => new URL(request.url).protocol === "https:";

/** Sesiunea cererii, cu „plătit până la” proaspăt; și cookie-ul nou de pus în răspuns. */
export async function freshSession(request: Request): Promise<{ s: Session; cookie: string } | null> {
  const s = await session(request.headers);
  if (!s) return null;
  const email = s.email.toLowerCase();
  let paidUntil = await paidUntilFor(email);
  // a plătit pe site, dar nu s-a mai întors de la Stripe: aflăm acum
  if (paidUntil <= Date.now() && !emailAllowed(email)) paidUntil = (await gasestePlata(email).catch((err) => (console.error("Plată de găsit:", err), 0))) || paidUntil;
  const fresh = { ...s, paidUntil, ...(paidUntil > Date.now() ? { demo: false } : {}) };
  return { s: fresh, cookie: await sessionCookie(fresh, isSecure(request)) };
}
