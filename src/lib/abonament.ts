import "server-only";
import { session, sessionCookie, type Session } from "./auth";
import { findUser, setPaid } from "./conturi";
import { potrivestePro } from "./pro";
import { getSub, paidUntilOf, planulSub, stripeOn } from "./stripe";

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
  if (sub && (u.pro === 1 || (until > Date.now() && planulSub(sub) === "pro"))) await potrivestePro(email, { u, sub }).catch((err) => console.error("Fulger Pro:", err));
  return Math.max(until, gift);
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
  const fresh = { ...s, paidUntil: await paidUntilFor(s.email.toLowerCase()) };
  return { s: fresh, cookie: await sessionCookie(fresh, isSecure(request)) };
}
