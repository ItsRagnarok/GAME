import "server-only";
import { findUser, setPaid, setPro, type User } from "./conturi";
import { q } from "./d1";
import { laPlata } from "./invita";
import { potrivestePro } from "./pro";
import { checkout, getCheckout, getSub, paidUntilOf, stripe, stripeOn, type Checkout, type Sub } from "./stripe";
import { noteazaPlata } from "./vizite";

// Plățile începute pe site. Ținem minte fiecare pagină de plată deschisă, ca abonamentul să pornească și la cine
// plătește, dar nu se mai întoarce pe site (a închis pagina, i-a picat netul), și ca nimeni să nu plătească de două ori.

const CHEIE = "plati-deschise";
const ZI = 86_400_000;
type Deschisa = { id: string; t: number };

async function deschise(email: string): Promise<Deschisa[]> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [email, CHEIE]);
  try {
    const v = JSON.parse(r?.value ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.id === "string") : [];
  } catch {
    return [];
  }
}

const tine = (email: string, l: Deschisa[]) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [email, CHEIE, JSON.stringify(l.slice(-10))]);

const subDin = (c: Checkout) => (c.subscription && typeof c.subscription === "object" ? c.subscription : null);
const terminat = (sub: Sub | null) => !!sub && ["canceled", "unpaid", "incomplete_expired"].includes(sub.status);
const inceput = (s: Sub) => s.created ?? s.start_date ?? 0;

/** Oprește pe loc un abonament; unul deja oprit sau inexistent e în regulă. */
async function opreste(id: string) {
  await stripe("DELETE", `subscriptions/${id}`).catch((err) => {
    if (!/No such subscription|canceled/i.test(String(err))) throw err;
  });
}

/**
 * O plată terminată la Stripe: deschide contul. Întoarce până când e plătit, sau 0 dacă abonamentul ei nu mai e activ.
 * Dacă omul are deja alt abonament activ, rămâne cel mai nou, iar celălalt se oprește, ca să nu fie taxat de două ori.
 */
export async function inregistreazaPlata(id: string, c: Checkout, email: string): Promise<number> {
  const sub = subDin(c);
  if (terminat(sub)) return 0;
  const u = await findUser(email);
  if (sub && u?.stripe_sub && u.stripe_sub !== sub.id) {
    const celalalt = await getSub(u.stripe_sub).catch((err) => {
      if (/Stripe 404/.test(String(err))) return null;
      throw err;
    });
    if (celalalt && paidUntilOf(celalalt) > Date.now()) {
      const nou = inceput(sub) >= inceput(celalalt);
      await opreste(nou ? celalalt.id : sub.id);
      console.error(`Plată dublă: abonamentul ${nou ? celalalt.id : sub.id} a fost oprit; banii lui se dau înapoi din Stripe.`);
      if (!nou) return paidUntilOf(celalalt);
    }
  }
  const pana = paidUntilOf(sub) || Date.now() + 31 * ZI;
  await setPaid(email, c.customer, sub?.id ?? (typeof c.subscription === "string" ? c.subscription : null), pana);
  if (c.metadata?.plan === "pro") await setPro(email, true);
  // Fulger simplu nu lasă pornit un Pro rămas de la un abonament terminat
  if (sub && paidUntilOf(sub) > Date.now()) await potrivestePro(email, { sub }).catch((err) => console.error("Fulger Pro:", err));
  await noteazaPlata(`stripe:${id}`);
  await laPlata(email).catch((err) => console.error("Invitație răsplătită:", err));
  return pana;
}

/** A plătit și n-am aflat? Întreabă Stripe de paginile de plată deschise de el. Întoarce până când e plătit (0 = nimic). */
export async function gasestePlata(email: string): Promise<number> {
  if (!stripeOn()) return 0;
  const l = await deschise(email);
  if (!l.length) return 0;
  const raman: Deschisa[] = [];
  let pana = 0;
  for (const p of l) {
    const c = await getCheckout(p.id).catch((err) => (/Stripe 404/.test(String(err)) ? null : undefined));
    if (c === undefined) {
      raman.push(p); // Stripe n-a răspuns: o mai căutăm data viitoare
      continue;
    }
    if (c?.status === "open") raman.push(p);
    else if (c?.status === "complete" && c.client_reference_id === email) {
      pana = Math.max(pana, await inregistreazaPlata(p.id, c, email));
      // plătită: o ținem, ca la ștergerea contului să-i oprim abonamentul
      raman.push(p);
    }
  }
  if (raman.length !== l.length) await tine(email, raman);
  return pana;
}

/** Are deja un abonament plătit (nu doar acces cadou)? */
const platit = (u: User | null) => !!u && Number(u.paid_until) > Date.now();

/**
 * Deschide pagina de plată. Cine are deja abonament (sau tocmai a plătit și n-am aflat) ajunge în chat, nu la încă o plată.
 * Paginile de plată deschise înainte se închid: rămâne bună doar ultima.
 */
export async function deschidePlata(email: string, origin: string, o: { promo?: string | null; pro?: boolean; en?: boolean; app?: boolean } = {}): Promise<string> {
  const acasa = `${origin}/api/plata/verifica`;
  if (platit(await findUser(email)) || (await gasestePlata(email)) > Date.now()) return acasa;
  const vechi = await deschise(email);
  for (const p of vechi) await stripe("POST", `checkout/sessions/${p.id}/expire`).catch(() => {}); // deja închisă
  // a apucat să plătească pe una chiar acum
  if (vechi.length && (await gasestePlata(email)) > Date.now()) return acasa;
  const u = await findUser(email);
  const c = await checkout(email, origin, u?.stripe_customer ?? null, o.promo ?? null, o.pro === true, o.en === true, o.app === true);
  await tine(email, [...(await deschise(email)), { id: c.id, t: Date.now() }]);
  return c.url;
}

/** La ștergerea contului: oprește toate abonamentele lui și închide paginile de plată rămase deschise. Aruncă eroare dacă nu poate. */
export async function opresteTot(email: string, u: User) {
  const subs = new Set<string>(u.stripe_sub ? [u.stripe_sub] : []);
  for (const p of await deschise(email)) {
    await stripe("POST", `checkout/sessions/${p.id}/expire`).catch(() => {});
    const c = await getCheckout(p.id).catch((err) => {
      if (/Stripe 404/.test(String(err))) return null;
      throw err;
    });
    const s = c?.client_reference_id === email ? c.subscription : null;
    if (s) subs.add(typeof s === "string" ? s : s.id);
  }
  for (const id of subs) await opreste(id);
}
