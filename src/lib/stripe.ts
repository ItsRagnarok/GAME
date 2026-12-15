import "server-only";

// Plata prin Stripe, direct prin API (fără pachet în plus). Cheia: STRIPE_SECRET_KEY în Vercel.
// Prețuri de lansare până la 1 februarie 2027 (ora României): Fulger 25 lei, Fulger Pro 75 lei.
// De atunci: 35 lei și 125 lei. Cine s-a abonat înainte își păstrează prețul (Stripe ține prețul abonamentului).

export const stripeOn = () => !!process.env.STRIPE_SECRET_KEY?.trim();
export const LANSARE_PANA = Date.parse("2027-02-01T00:00:00+02:00");
export const lansare = (now = Date.now()) => now < LANSARE_PANA;
export const PRET = { fulger: { lansare: 2500, nou: 3500 }, pro: { lansare: 7500, nou: 12500 } } as const;
/** Cât plătește acum cine se abonează la Fulger (în bani). */
export const priceBani = () => Number(process.env.FULGER_PRET_BANI) || (lansare() ? PRET.fulger.lansare : PRET.fulger.nou);
/** Cât plătește acum cine se abonează la Fulger Pro (în bani). */
export const proBani = () => (lansare() ? PRET.pro.lansare : PRET.pro.nou);
const lei = (bani: number) => `${(bani / 100).toLocaleString("ro-RO")} lei`;
/** Pe pagina de plată, pentru ambele abonamente; goală după 1 februarie. */
export const lansareNotaAmbele = () =>
  lansare() ? `Prețuri de lansare până la 1 februarie, apoi ${lei(PRET.fulger.nou)} și ${lei(PRET.pro.nou)}. Dacă intri acum, le păstrezi.` : "";
/** Fraza despre prețul de lansare; goală după 1 februarie. */
export const lansareNota = (pro = false) =>
  lansare() ? `Preț de lansare până la 1 februarie, apoi ${lei(pro ? PRET.pro.nou : PRET.fulger.nou)}. Dacă intri acum, îl păstrezi.` : "";
/** Prețul Pro în Stripe: unul pentru lansare (75 lei), altul după 1 februarie (125 lei). */
const proKey = () => (lansare() ? "fulger_pro_lunar" : "fulger_pro_lunar_125");

/** Prețul Pro: STRIPE_PRO_PRICE_ID din Vercel (cel făcut de tine în Stripe, cu poza); altfel îl facem noi o dată. */
export async function proPrice(): Promise<string> {
  const own = (lansare() ? process.env.STRIPE_PRO_PRICE_ID : process.env.STRIPE_PRO_PRICE_ID_NOU)?.trim();
  if (own) return own;
  const key = proKey();
  const found = await stripe<{ data: { id: string }[] }>("GET", "prices", { lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const product = await stripe<{ id: string }>("POST", "products", { name: "Fulger Pro", description: "Abonament lunar, cu modelul cel mai puternic" });
  return (await stripe<{ id: string }>("POST", "prices", { product: product.id, currency: "ron", unit_amount: proBani(), recurring: { interval: "month" }, lookup_key: key })).id;
}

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
  pro = false,
) {
  const proId = pro ? await proPrice() : null;
  // prețul normal din Stripe: STRIPE_PRICE_ID la lansare, STRIPE_PRICE_ID_NOU după 1 februarie; altfel îl dăm de aici
  const normalId = (lansare() ? process.env.STRIPE_PRICE_ID : process.env.STRIPE_PRICE_ID_NOU)?.trim();
  return stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    ...(pro ? { metadata: { plan: "pro" }, subscription_data: { metadata: { plan: "pro" } } } : {}),
    client_reference_id: email,
    ...(customer ? { customer } : { customer_email: email }),
    line_items: [
      proId
        ? { quantity: 1, price: proId }
        : normalId
        ? { quantity: 1, price: normalId }
        : {
            quantity: 1,
            price_data: {
              currency: "ron",
              unit_amount: priceBani(),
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
