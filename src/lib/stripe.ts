import "server-only";
import { LANSARE_PANA, PRET, lansare, lei } from "./preturi";

export { LANSARE_PANA, PRET, PRET_APP_STORE, lansare } from "./preturi";

// Plata prin Stripe, direct prin API (fără pachet în plus). Cheia: STRIPE_SECRET_KEY în Vercel.
// Prețurile și data la care se schimbă: preturi.ts.

export const stripeOn = () => !!process.env.STRIPE_SECRET_KEY?.trim();
/** Cât plătește acum, pe site, cine se abonează la Fulger (în bani). */
export const priceBani = () => (lansare() ? PRET.fulger.lansare : PRET.fulger.nou);
/** Cât plătește acum, pe site, cine se abonează la Fulger Pro (în bani). */
export const proBani = (l = lansare()) => (l ? PRET.pro.lansare : PRET.pro.nou);
/** Pe pagina de plată, pentru ambele abonamente; goală din 1 ianuarie. */
export const lansareNotaAmbele = () =>
  lansare() ? `Din 1 ianuarie, prețurile urcă la ${lei(PRET.fulger.nou)} și ${lei(PRET.pro.nou)}. Dacă intri acum, prețul de azi rămâne al tău.` : "";
/** În emailuri: până când ține prețul scris acolo; goală din 1 ianuarie. */
export const pretPanaCand = () =>
  lansare() ? `Preț valabil până pe 31 decembrie 2026. Din 1 ianuarie 2027: ${lei(PRET.fulger.nou)} pe lună. Dacă intri acum, prețul de azi rămâne al tău.` : "";
/** Fraza despre prețul de lansare; goală din 1 ianuarie. */
export const lansareNota = (pro = false) =>
  lansare() ? `Din 1 ianuarie, prețul urcă la ${lei(pro ? PRET.pro.nou : PRET.fulger.nou)}. Dacă intri acum, prețul de azi rămâne al tău.` : "";

type Pret = { id: string; active?: boolean; currency?: string; unit_amount?: number | null; recurring?: { interval?: string; interval_count?: number } | null };
/**
 * Prețul din Stripe pentru un abonament: cel din Vercel (făcut de mână în Stripe, cu poză), doar dacă are exact suma cerută;
 * altfel cel găsit după cheie, iar dacă nu există, îl facem o dată.
 */
async function pretStripe(key: string, bani: number, nume: string, descriere: string, stiut?: string): Promise<string> {
  if (stiut?.trim()) {
    const p = await stripe<Pret>("GET", `prices/${stiut.trim()}`).catch(() => null);
    if (p?.active && p.currency === "ron" && p.unit_amount === bani && p.recurring?.interval === "month" && (p.recurring.interval_count ?? 1) === 1) return p.id;
  }
  const found = await stripe<{ data: Pret[] }>("GET", "prices", { lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]?.unit_amount === bani) return found.data[0].id;
  const product = await stripe<{ id: string }>("POST", "products", { name: nume, description: descriere });
  return (await stripe<{ id: string }>("POST", "prices", { product: product.id, currency: "ron", unit_amount: bani, recurring: { interval: "month" }, lookup_key: key, transfer_lookup_key: true })).id;
}
/** Prețul Pro de acum (75 lei la lansare, apoi 249,99 lei pe lună). */
export const proPrice = (l = lansare()) =>
  l
    ? pretStripe("fulger_pro_lunar", PRET.pro.lansare, "Fulger Pro", "Abonament lunar, cu modelul mai puternic", process.env.STRIPE_PRO_PRICE_ID)
    : pretStripe("fulger_pro_lunar_24999", PRET.pro.nou, "Fulger Pro", "Abonament lunar, cu modelul mai puternic");
/** Prețul Fulger de acum (25 lei la lansare, apoi 99,99 lei pe lună). */
export const fulgerPrice = () =>
  lansare()
    ? pretStripe("fulger_lunar_25", PRET.fulger.lansare, "Fulger", "Abonament lunar", process.env.STRIPE_PRICE_ID)
    : pretStripe("fulger_lunar_9999", PRET.fulger.nou, "Fulger", "Abonament lunar");

/** Trece abonamentul existent pe Pro; diferența se plătește acum, proporțional cu ce a mai rămas din lună. */
export async function upgradeToPro(subId: string, l = lansare()) {
  const sub = await stripe<{ items: { data: { id: string }[] } }>("GET", `subscriptions/${subId}`);
  const item = sub.items.data[0]?.id;
  if (!item) throw new Error("Abonamentul nu are nimic în el.");
  return stripe<Sub>("POST", `subscriptions/${subId}`, {
    items: [{ id: item, price: await proPrice(l) }],
    proration_behavior: "always_invoice",
    payment_behavior: "error_if_incomplete",
    metadata: { plan: "pro" },
  });
}

export const priceLabel = () => lei(priceBani());
export const proLabel = () => lei(proBani());

type Params = Record<string, unknown>;

/** { a: { b: [1] } } → a[b][0]=1, cum vrea Stripe. */
function form(params: Params, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v))
      v.forEach((x, i) =>
        typeof x === "object"
          ? form(x as Params, `${key}[${i}]`, out)
          : out.append(`${key}[${i}]`, String(x)),
      );
    else if (typeof v === "object") form(v as Params, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe<T = Record<string, unknown>>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Params = {},
  /** Aceeași cheie = aceeași operație: o cerere repetată (ex. după o pană de rețea) nu se face de două ori. */
  cheie?: string,
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error("Lipsește STRIPE_SECRET_KEY.");
  const body = form(params);
  const query = body.toString();
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && query ? `?${query}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      ...(method === "POST"
        ? { "content-type": "application/x-www-form-urlencoded" }
        : {}),
      ...(cheie ? { "idempotency-key": cheie } : {}),
    },
    body: method === "POST" ? query : undefined,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(
      `Stripe ${res.status}: ${data?.error?.message ?? "eroare"}`,
    );
  return data as T;
}

export type Sub = {
  id: string;
  status: string;
  customer: string;
  created?: number;
  start_date?: number;
  current_period_end?: number;
  metadata?: Record<string, string> | null;
  items?: { data?: { current_period_end?: number; price?: { id?: string; unit_amount?: number | null; lookup_key?: string | null } | null }[] };
};

/** Sumele (în bani) ale prețurilor știute: de acum, de lansare, cele vechi din Vercel (35 și 125 lei) și primul Fulger (15 lei, dinainte de Pro). */
const BANI_PRO: number[] = [PRET.pro.nou, PRET.pro.lansare, 12500];
const BANI_FULGER: number[] = [PRET.fulger.nou, PRET.fulger.lansare, 3500, 1500];
const iduri = (...chei: string[]) => chei.map((k) => process.env[k]?.trim()).filter(Boolean);

/**
 * Pe ce e abonamentul: „pro”, „fulger” sau null dacă nu se poate ști.
 * Prețul hotărăște (se poate schimba după ce a fost pus plan=pro); metadata doar când prețul nu spune nimic.
 */
export function planulSub(sub: Sub | null): "pro" | "fulger" | null {
  const p = sub?.items?.data?.[0]?.price;
  if (p) {
    const bani = p.unit_amount ?? -1;
    if (p.lookup_key?.startsWith("fulger_pro_lunar") || (p.id && iduri("STRIPE_PRO_PRICE_ID", "STRIPE_PRO_PRICE_ID_NOU").includes(p.id)) || BANI_PRO.includes(bani)) return "pro";
    if (p.lookup_key?.startsWith("fulger_lunar") || (p.id && iduri("STRIPE_PRICE_ID", "STRIPE_PRICE_ID_NOU").includes(p.id)) || BANI_FULGER.includes(bani)) return "fulger";
  }
  return sub?.metadata?.plan === "pro" ? "pro" : null;
}

/** Până când e plătit abonamentul (ms), sau 0 dacă nu mai e activ. */
export function paidUntilOf(sub: Sub | null): number {
  if (!sub || !["active", "trialing", "past_due"].includes(sub.status))
    return 0;
  const end =
    sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? 0;
  // o zi în plus, cât Stripe încearcă din nou o plată care n-a mers
  return end ? end * 1000 + 86_400_000 : 0;
}

/** Cât plătește pe lună abonamentul, în bani (undefined: nu știm). */
export const baniSub = (sub: Sub | null) => sub?.items?.data?.[0]?.price?.unit_amount ?? undefined;

export const getSub = (id: string) => stripe<Sub>("GET", `subscriptions/${id}`);

/** Codul de reducere din Stripe (ex. FULGER-NOW, 20% la prima lună). Dacă nu există, îl facem. */
export async function promoCode(code: string, percent = 20): Promise<string | null> {
  const found = await stripe<{ data: { id: string }[] }>("GET", "promotion_codes", { code, active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const coupon = await stripe<{ id: string }>("POST", "coupons", { percent_off: percent, duration: "once", name: `${code} · ${percent}% prima lună` });
  try {
    return (await stripe<{ id: string }>("POST", "promotion_codes", { code, coupon: coupon.id })).id;
  } catch {
    // versiunile noi de API vor codul legat așa
    return (await stripe<{ id: string }>("POST", "promotion_codes", { code, promotion: { type: "coupon", coupon: coupon.id } })).id;
  }
}

/**
 * Lângă butonul de plată din Stripe: începerea imediată, luna care nu se rambursează și unde e butonul de retragere (Termeni, punctul 4).
 * Legea cere fraza despre retragere înainte de plată: fără ea și fără cererea de pornire imediată, nu putem păstra banii pe zilele folosite.
 */
export const ACORD_PLATA =
  "Prin plată ești de acord cu Termenii Fulger (https://www.fulger.app/termeni) și ceri ca abonamentul să pornească imediat. Luna plătită nu se rambursează, în afară de cazurile prevăzute de lege: în primele 14 zile te poți retrage din contract, din Setări sau de pe https://www.fulger.app/retragere, și plătești doar zilele folosite. Oprești abonamentul oricând, din Setări.";
const ACORD_PLATA_EN =
  "By paying, you agree to the Fulger Terms (https://www.fulger.app/termeni) and ask for your subscription to start right away. A paid month isn't refunded, except where the law requires it: in the first 14 days you can withdraw from the contract, in Settings or at https://www.fulger.app/retragere, and you pay only for the days used. Cancel anytime, from Settings.";

/** Pagina de plată deschisă la prețul de lansare nu ține peste 31 decembrie (Stripe cere cel puțin 30 de minute; altfel ține 24 de ore). */
const expira = (now = Date.now()) => (lansare(now) ? { expires_at: Math.floor(Math.min(now + 24 * 3600_000 - 60_000, Math.max(LANSARE_PANA, now + 31 * 60_000)) / 1000) } : {});

export async function checkout(
  email: string,
  origin: string,
  customer: string | null,
  promo: string | null = null,
  pro = false,
  en = false,
) {
  const priceId = pro ? await proPrice() : await fulgerPrice();
  return stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    ...(pro ? { metadata: { plan: "pro" }, subscription_data: { metadata: { plan: "pro" } } } : {}),
    client_reference_id: email,
    ...(customer ? { customer } : { customer_email: email }),
    line_items: [{ quantity: 1, price: priceId }],
    locale: en ? "en" : "ro",
    ...expira(),
    // chiar lângă butonul de plată: la ce se angajează omul (și pentru cine vine direct din email)
    custom_text: { submit: { message: en ? ACORD_PLATA_EN : ACORD_PLATA } },
    // cu reducere din email: codul e pus deja; altfel omul își poate scrie singur codul
    ...(promo ? { discounts: [{ promotion_code: promo }] } : { allow_promotion_codes: true }),
    success_url: `${origin}/api/plata/gata?id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/plata?anulat=1`,
  });
}

export const getCheckout = (id: string) =>
  stripe<{
    status: string;
    client_reference_id: string | null;
    customer: string | null;
    metadata?: Record<string, string> | null;
    subscription: Sub | string | null;
  }>("GET", `checkout/sessions/${id}`, { expand: ["subscription"] });

/** Pagina Stripe a abonamentului. Dacă în Stripe nu e încă setată, o setăm acum (o singură dată). */
export async function portal(customer: string, back: string) {
  const open = () => stripe<{ url: string }>("POST", "billing_portal/sessions", { customer, return_url: back });
  try {
    return await open();
  } catch (err) {
    if (!/configuration/i.test(String(err))) throw err;
    await stripe("POST", "billing_portal/configurations", {
      business_profile: { headline: "Fulger: abonamentul tău" },
      default_return_url: back,
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
      },
    });
    return open();
  }
}
