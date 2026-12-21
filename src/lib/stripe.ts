import "server-only";

// Plata prin Stripe, direct prin API (fără pachet în plus). Cheia: STRIPE_SECRET_KEY în Vercel.
// Prețuri (din 21 decembrie 2026): pe site Fulger 99 lei, Fulger Pro 249 lei pe lună.
// În App Store, Apple are doar prețuri care se termină în ,99: 99,99 lei și 249,99 lei (PRET_APP_STORE).
// Cine s-a abonat înainte, la prețul de lansare (25 / 75 lei), își păstrează prețul (Stripe ține prețul abonamentului).

export const stripeOn = () => !!process.env.STRIPE_SECRET_KEY?.trim();
/** Perioada prețurilor de lansare s-a încheiat: abonamentele noi sunt la prețul întreg. */
export const lansare = (_now = Date.now()) => false;
/** „lansare”: prețul vechi, ținut de cine s-a abonat până acum; „nou”: prețul de acum. În bani. */
export const PRET = { fulger: { lansare: 2500, nou: 9900 }, pro: { lansare: 7500, nou: 24900 } } as const;
/** Prețurile din App Store (în bani), cum le-am pus în App Store Connect. */
export const PRET_APP_STORE = { fulger: 9999, pro: 24999 } as const;
/** Cât plătește acum cine se abonează la Fulger (în bani). */
export const priceBani = () => PRET.fulger.nou;
/** Cât plătește acum cine se abonează la Fulger Pro (în bani). */
export const proBani = () => PRET.pro.nou;
const lei = (bani: number) => `${(bani / 100).toLocaleString("ro-RO")} lei`;
/** Pe pagina de plată, pentru ambele abonamente (gol: fără preț de lansare acum). */
export const lansareNotaAmbele = () =>
  lansare() ? `Prețuri de lansare, apoi ${lei(PRET.fulger.nou)} și ${lei(PRET.pro.nou)}. Dacă intri acum, le păstrezi.` : "";
/** Fraza despre prețul de lansare (goală acum). */
export const lansareNota = (pro = false) =>
  lansare() ? `Preț de lansare, apoi ${lei(pro ? PRET.pro.nou : PRET.fulger.nou)}. Dacă intri acum, îl păstrezi.` : "";

/**
 * Prețul din Stripe pentru un abonament, găsit după cheie; dacă nu există, îl facem o dată.
 * (Prețurile vechi din Vercel, STRIPE_PRICE_ID și celelalte, sunt de 25/35 și 75/125 lei: nu le mai folosim.)
 */
async function pretStripe(key: string, bani: number, nume: string, descriere: string): Promise<string> {
  const found = await stripe<{ data: { id: string }[] }>("GET", "prices", { lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const product = await stripe<{ id: string }>("POST", "products", { name: nume, description: descriere });
  return (await stripe<{ id: string }>("POST", "prices", { product: product.id, currency: "ron", unit_amount: bani, recurring: { interval: "month" }, lookup_key: key })).id;
}
/** Prețul Pro (249 lei pe lună). */
export const proPrice = () => pretStripe("fulger_pro_lunar_249", PRET.pro.nou, "Fulger Pro", "Abonament lunar, cu modelul mai puternic");
/** Prețul Fulger (99 lei pe lună). */
export const fulgerPrice = () => pretStripe("fulger_lunar_99", PRET.fulger.nou, "Fulger", "Abonament lunar");

/** Trece abonamentul existent pe Pro; diferența se plătește acum, proporțional cu ce a mai rămas din lună. */
export async function upgradeToPro(subId: string) {
  const sub = await stripe<{ items: { data: { id: string }[] } }>("GET", `subscriptions/${subId}`);
  const item = sub.items.data[0]?.id;
  if (!item) throw new Error("Abonamentul nu are nimic în el.");
  return stripe<Sub>("POST", `subscriptions/${subId}`, {
    items: [{ id: item, price: await proPrice() }],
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
    if (p.lookup_key === "fulger_pro_lunar_249" || (p.id && iduri("STRIPE_PRO_PRICE_ID", "STRIPE_PRO_PRICE_ID_NOU").includes(p.id)) || BANI_PRO.includes(bani)) return "pro";
    if (p.lookup_key === "fulger_lunar_99" || (p.id && iduri("STRIPE_PRICE_ID", "STRIPE_PRICE_ID_NOU").includes(p.id)) || BANI_FULGER.includes(bani)) return "fulger";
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

export async function checkout(
  email: string,
  origin: string,
  customer: string | null,
  promo: string | null = null,
  pro = false,
) {
  const priceId = pro ? await proPrice() : await fulgerPrice();
  return stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    ...(pro ? { metadata: { plan: "pro" }, subscription_data: { metadata: { plan: "pro" } } } : {}),
    client_reference_id: email,
    ...(customer ? { customer } : { customer_email: email }),
    line_items: [{ quantity: 1, price: priceId }],
    locale: "ro",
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
