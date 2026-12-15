import "server-only";

// Plata prin Stripe, direct prin API (fără pachet în plus). Cheia: STRIPE_SECRET_KEY în Vercel.
// Abonamentul: 25 lei pe lună (se poate schimba din FULGER_PRET_BANI, în bani: 2500 = 25 lei).

export const stripeOn = () => !!process.env.STRIPE_SECRET_KEY?.trim();
export const PRICE_BANI = Number(process.env.FULGER_PRET_BANI) || 2500;
export const priceLabel = () =>
  `${(PRICE_BANI / 100).toLocaleString("ro-RO")} lei`;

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
  items?: { data?: { current_period_end?: number }[] };
};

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
) {
  return stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    client_reference_id: email,
    ...(customer ? { customer } : { customer_email: email }),
    // Prețul din Stripe (STRIPE_PRICE_ID, ex. price_…), dacă l-ai făcut acolo; altfel 25 lei/lună de aici.
    line_items: [
      process.env.STRIPE_PRICE_ID?.trim()
        ? { quantity: 1, price: process.env.STRIPE_PRICE_ID.trim() }
        : {
            quantity: 1,
            price_data: {
              currency: "ron",
              unit_amount: PRICE_BANI,
              recurring: { interval: "month" },
              product_data: { name: "Fulger", description: "Abonament lunar" },
            },
          },
    ],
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
