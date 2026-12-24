import "server-only";
import { isOwnerEmail } from "./auth";
import { q } from "./d1";
import { findUser, isPro, setPro, type User } from "./conturi";
import { baniSub, getSub, paidUntilOf, planulSub, stripeOn, type Sub } from "./stripe";

// Fulger Pro ține cât ține un abonament Pro plătit (App Store sau site).
// Îl oprim doar cu dovadă: abonamentul Pro s-a terminat sau abonamentul plătit acum e Fulger simplu.
// Nu-l oprim la proprietar, la Pro pornit din admin și cât timp Pro e plătit în altă parte.
// Accesul cadou (invitații, minute din admin, contul demo) nu dă Pro.

const ADMIN = "pro-admin";
const STRIPE = "stripe-abonament";
/** Ținută de apple-plati.ts: { produs, pana, otid, mediu }. */
const APPLE = "apple-abonament";
/** PRODUS.pro din apple-plati.ts (scris aici ca să nu se importe unul pe altul). */
const APPLE_PRO = "fulger_pro_lunar";

/** `bani`: cât plătește pe lună; din el știe buget.ts dacă e la prețul de lansare sau la cel nou. */
type StareStripe = { sub: string; plan: "pro" | "fulger" | null; pana: number; bani?: number };
/** pro / fulger: plătit acum; pro-gata / gata: terminat; "?": nu știm acum; null: n-are. */
type Sursa = "pro" | "fulger" | "pro-gata" | "gata" | "?" | null;

const pune = (email: string, key: string, value: string) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [email, key, value]);

async function dovezi(email: string) {
  const rows = await q<{ key: string; value: string }>("SELECT key, value FROM settings WHERE account = ? AND key IN (?, ?, ?)", [email, ADMIN, APPLE, STRIPE]);
  const m = new Map(rows.map((r) => [r.key, r.value]));
  function json<T>(k: string): T | null {
    try {
      return JSON.parse(m.get(k) ?? "null") as T | null;
    } catch {
      return null;
    }
  }
  return {
    admin: m.get(ADMIN) === "1",
    /** Proprietarul și-a oprit singur Pro din admin: abonamentul de probă din TestFlight nu i-l mai pornește. */
    oprit: m.get(ADMIN) === "0",
    apple: json<{ produs?: string; pana?: number }>(APPLE),
    stripe: json<StareStripe>(STRIPE),
    /** Textul citit, pentru oprire: oprim doar dacă n-a venit între timp altceva. */
    brut: { apple: m.get(APPLE) ?? "", stripe: m.get(STRIPE) ?? "" },
  };
}

/**
 * Oprește Pro doar dacă dovezile din care am hotărât sunt tot acolo: o plată (App Store, site)
 * sau un Pro din admin venite chiar acum, într-o cerere de alături, câștigă.
 */
const opreste = (email: string, sub: string, apple: string, stripe: string) =>
  q(
    "UPDATE users SET pro = 0 WHERE email = ? AND pro = 1 AND COALESCE(stripe_sub, '') = ? AND COALESCE((SELECT value FROM settings WHERE account = ? AND key = ?), '') = ? AND COALESCE((SELECT value FROM settings WHERE account = ? AND key = ?), '') = ? AND NOT EXISTS (SELECT 1 FROM settings WHERE account = ? AND key = ?)",
    [email, sub, email, APPLE, apple, email, STRIPE, stripe, email, ADMIN],
  );

/** Abonamentul de la Stripe; dacă Stripe nu-l are deloc (404, ex. unul de test), e ca terminat. null: nu știm acum. */
const subLaStripe = (id: string): Promise<Sub | null> =>
  getSub(id).catch((err) => (/Stripe 404/.test(String(err)) ? { id, status: "lipsa", customer: "" } : null));

/** Abonamentul Stripe: activ (cu planul lui) sau terminat. */
const dinSub = (s: StareStripe, now: number): Sursa => (s.pana > now ? (s.plan ?? "?") : s.plan === "pro" ? "pro-gata" : "gata");

/**
 * Trebuie să fie pe Pro acum? Hotărăște din dovezi și schimbă steagul doar când are de ce.
 * `sub`: abonamentul Stripe tocmai adus de la Stripe; fără el, ce am ținut minte
 * (sau îl aducem o singură dată, doar când de el depinde oprirea; `laStripe: false` nu-l aduce deloc).
 * Întoarce true dacă l-a pornit, false dacă l-a oprit, nimic dacă a rămas cum era.
 */
export async function potrivestePro(email: string, o: { u?: User | null; sub?: Sub | null; laStripe?: boolean } = {}): Promise<boolean | undefined> {
  if (!email) return;
  const u = o.u ?? (await findUser(email));
  if (!u) return;
  // proprietarul: un Pro plătit (ex. din TestFlight) îl pornește, dar nimic de aici nu-l oprește
  if (u.pro === 1 && isOwnerEmail(email)) return;
  const d = await dovezi(email);
  const now = Date.now();
  let brutStripe = d.brut.stripe;
  /** Ține minte pe ce e abonamentul Stripe și până când (scrie doar dacă s-a schimbat). */
  const tine = async (sub: Sub): Promise<StareStripe> => {
    const s: StareStripe = { sub: sub.id, plan: planulSub(sub), pana: paidUntilOf(sub), bani: baniSub(sub) };
    const text = JSON.stringify(s);
    if (text !== brutStripe) await pune(email, STRIPE, (brutStripe = text));
    return s;
  };
  // ținem minte abonamentul și la Pro pornit din admin (buget.ts are nevoie de preț); doar pornirea și oprirea nu-l privesc
  const adus = o.sub && o.sub.id === u.stripe_sub ? await tine(o.sub) : null;
  if (d.admin || (d.oprit && isOwnerEmail(email))) return;
  const ap = d.apple;
  const apple: Sursa = !ap?.produs ? null : (ap.pana ?? 0) > now ? (ap.produs === APPLE_PRO ? "pro" : "fulger") : ap.produs === APPLE_PRO ? "pro-gata" : "gata";
  let stripe: Sursa = null;
  if (u.stripe_sub) {
    // ținut minte și încă valabil: activ, sau terminat când l-am văzut (dacă luna știută a trecut, poate s-a reînnoit)
    const stiut = d.stripe?.sub === u.stripe_sub && (d.stripe.pana > now || d.stripe.pana === 0) ? d.stripe : null;
    if (adus) stripe = dinSub(adus, now);
    else if (stiut) stripe = dinSub(stiut, now);
    // App Store spune să-l oprim, dar nu știm ce e pe site: întrebăm Stripe o dată (apoi ținem minte)
    else if (o.laStripe !== false && u.pro === 1 && (apple === "fulger" || apple === "pro-gata") && stripeOn()) {
      const sub = await subLaStripe(u.stripe_sub);
      stripe = sub ? dinSub(await tine(sub), now) : "?";
    } else stripe = "?";
  }
  const surse = [apple, stripe];
  if (surse.includes("pro")) {
    if (u.pro === 1) return;
    await setPro(email, true);
    return true;
  }
  if (u.pro === 1 && !surse.includes("?") && (surse.includes("fulger") || surse.includes("pro-gata"))) {
    await opreste(email, u.stripe_sub ?? "", d.brut.apple, brutStripe);
    console.log(`Fulger Pro: ${email} nu mai e pe Pro (App Store: ${apple ?? "-"}, site: ${stripe ?? "-"}).`);
    return false;
  }
}

/**
 * După trecerea pe Pro (cardul e deja taxat): ține minte abonamentul nou. Dacă nu se poate scrie, nici a doua oară,
 * ștergem ce știam despre cel vechi: altfel „Fulger simplu” rămas acolo ar opri Pro la următoarea deschidere.
 */
export async function tineAbonamentul(email: string, sub: Sub) {
  const o = () => potrivestePro(email, { sub });
  try {
    await o().catch(() => new Promise((r) => setTimeout(r, 400)).then(o));
  } catch (err) {
    console.error("Fulger Pro:", err);
    await q("DELETE FROM settings WHERE account = ? AND key = ?", [email, STRIPE]).catch((e) => console.error("Fulger Pro:", e));
  }
}

/** E pe Pro acum? Ca isPro, dar întâi potrivește un Pro rămas după un abonament terminat. */
export async function proAcum(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  const e = email.toLowerCase();
  const u = await findUser(e).catch(() => null);
  if (u?.pro !== 1) return false;
  // cerere deasă (la fiecare deschidere a aplicației): fără drum la Stripe; ce nu știm rămâne cum e
  const r = await potrivestePro(e, { u, laStripe: false }).catch((err) => (console.error("Fulger Pro:", err), undefined));
  return r === false ? isPro(e) : true;
}

/** Din admin: Pro pornit de mână rămâne (nu-l oprește sfârșitul unui abonament) până îl oprește tot adminul. */
export async function proDinAdmin(email: string, on: boolean) {
  // semnul de admin întâi, ca o verificare făcută chiar acum să nu-l oprească pe loc
  if (on) await pune(email, ADMIN, "1");
  await setPro(email, on);
  if (on) return;
  // la proprietar rămâne oprit până îl pornește tot el; la ceilalți hotărăște din nou abonamentul
  if (isOwnerEmail(email)) await pune(email, ADMIN, "0");
  else await q("DELETE FROM settings WHERE account = ? AND key = ?", [email, ADMIN]);
}
