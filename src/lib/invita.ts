import "server-only";
import { q } from "./d1";
import { findUser, setGift } from "./conturi";
import { isOwnerEmail } from "./auth";
import { priceBani, proBani, stripe, stripeOn } from "./stripe";

// Invită un prieten: prietenul primește 7 zile de Fulger pe noi; când se abonează, cel care l-a adus primește o lună pe noi.
// Totul stă în tabelul settings: „invita-cod” (codul fiecăruia), „invitat-de” (cine l-a adus), „invitat-rasplatit” (luna dată).

export const ZILE_PRIETEN = 7;
const MAX_INVITATI = 20;
const ZI = 86_400_000;

const pune = (account: string, key: string, value: string) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO NOTHING", [account, key, value]);
const ia = async (account: string, key: string) =>
  (await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, key]))[0]?.value ?? null;

export const codBun = (c: unknown): c is string => typeof c === "string" && /^[a-z0-9]{6,12}$/.test(c);

/** Codul de invitație al omului (îl face prima oară când e cerut). */
export async function codPentru(email: string): Promise<string> {
  const are = await ia(email, "invita-cod");
  if (are) return are;
  const cod = crypto.randomUUID().replace(/-/g, "").slice(0, 7);
  await pune(email, "invita-cod", cod);
  return (await ia(email, "invita-cod")) ?? cod;
}

async function emailDinCod(cod: string) {
  const [r] = await q<{ account: string }>("SELECT account FROM settings WHERE key = 'invita-cod' AND value = ?", [cod]);
  return r?.account ?? null;
}

export async function stareInvitatii(email: string) {
  const [a] = await q<{ n: number }>("SELECT count(*) AS n FROM settings WHERE key = 'invitat-de' AND value = ?", [email]);
  const [b] = await q<{ n: number }>("SELECT count(*) AS n FROM settings WHERE key = 'invitat-rasplatit' AND value = ?", [email]);
  return { cod: await codPentru(email), adusi: Number(a?.n ?? 0), abonati: Number(b?.n ?? 0) };
}

/** Cont nou venit cu un link de invitație: 7 zile pe noi, dacă cel care l-a invitat are abonament. Întoarce până când. */
export async function laContNou(email: string, cod: string): Promise<number> {
  const din = await emailDinCod(cod);
  if (!din || din === email) return 0;
  const u = await findUser(din);
  if (!u || (!isOwnerEmail(din) && u.paid_until <= Date.now())) return 0;
  const [n] = await q<{ n: number }>("SELECT count(*) AS n FROM settings WHERE key = 'invitat-de' AND value = ?", [din]);
  if (Number(n?.n ?? 0) >= MAX_INVITATI) return 0;
  await pune(email, "invitat-de", din);
  const until = Date.now() + ZILE_PRIETEN * ZI;
  await setGift(email, until);
  return until;
}

/** Prima plată a unui om invitat: cel care l-a adus primește o lună (o singură dată pentru fiecare prieten). */
export async function laPlata(email: string) {
  const din = await ia(email, "invitat-de");
  if (!din || (await ia(email, "invitat-rasplatit"))) return;
  await pune(email, "invitat-rasplatit", din);
  const u = await findUser(din);
  if (!u) return;
  if (u.stripe_customer && u.stripe_sub && stripeOn()) {
    // O lună scăzută din următoarea factură, cât plătește el acum.
    const sub = await stripe<{ items?: { data?: { price?: { unit_amount?: number } }[] } }>("GET", `subscriptions/${u.stripe_sub}`).catch(() => null);
    const bani = sub?.items?.data?.[0]?.price?.unit_amount || (u.pro ? proBani() : priceBani());
    await stripe("POST", `customers/${u.stripe_customer}/balance_transactions`, {
      amount: -bani,
      currency: "ron",
      description: "O lună pe noi: ai adus un prieten în Fulger",
    });
    return;
  }
  await setGift(din, Math.max(Number(u.gift_until) || 0, Date.now()) + 30 * ZI);
}
