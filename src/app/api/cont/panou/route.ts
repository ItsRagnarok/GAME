import { emailAllowed, isOwnerEmail, sessionEmail } from "@/lib/auth";
import type { StareApple } from "@/lib/apple-plati";
import { statistici } from "@/lib/antrenare";
import { cheltuitLuna, cuLimitaMare, limitaLunii } from "@/lib/buget";
import { NUME_SISTEM, SISTEM, stareConsum, stareCredit, stareVoce, type Consum } from "@/lib/consum";
import { q } from "@/lib/d1";
import { MODELE } from "@/lib/fulger";
import { MODEL as MODEL_ATELIER } from "@/lib/agent-runtime";
import { LLM_APEL } from "@/lib/apel";
import { PRET_LANSARE, PRET_APP_STORE, priceBani, proBani, stripe, stripeOn } from "@/lib/stripe";

// Panoul admin pentru aplicația nativă (AN): aceleași cifre ca pagina /admin, ca date.
// Doar conturile de admin.

type Row = { email: string; created_at: string; stripe_customer: string | null; stripe_sub: string | null; paid_until: number; gift_until: number; last_seen: number; pro: number };
type LiveSub = { status: string; start_date?: number; cancel_at_period_end?: boolean; current_period_end?: number; items?: { data?: { current_period_end?: number; price?: { unit_amount?: number | null } }[] } };
type Inv = { id: string; created: number; total: number; amount_paid: number; status: string | null; billing_reason: string | null };
type Ton = "on" | "warn" | "off" | "free";

const TZ = "Europe/Bucharest";
const ziLoc = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
const zi = (ms: number) => new Date(ms).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const MOTIV: Record<string, string> = { subscription_create: "Prima plată", subscription_cycle: "Reînnoire lunară", subscription_update: "Schimbare de abonament" };
const motiv = (i: Inv) => (i.billing_reason === "subscription_update" && i.total > 0 ? "Upgrade la Pro (diferența)" : MOTIV[i.billing_reason ?? ""] ?? "Plată");

function stare(u: Row, sub: LiveSub | null | undefined, apple: { pana: number; produs: string } | null): { label: string; ton: Ton; detaliu: string } {
  if (emailAllowed(u.email)) return { label: isOwnerEmail(u.email) ? "Admin" : "Gratuit", ton: "free", detaliu: "Intră fără plată" };
  if (apple && apple.pana > Date.now()) return { label: "Activ", ton: "on", detaliu: `App Store, se reînnoiește pe ${zi(apple.pana)}` };
  const end = (sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? 0) * 1000 || u.paid_until;
  if (sub) {
    if (sub.status === "active" || sub.status === "trialing")
      return sub.cancel_at_period_end ? { label: "Se oprește", ton: "warn", detaliu: `Activ până pe ${zi(end)}, apoi se oprește` } : { label: "Activ", ton: "on", detaliu: `Se reînnoiește pe ${zi(end)}` };
    if (sub.status === "past_due" || sub.status === "unpaid") return { label: "Plată eșuată", ton: "warn", detaliu: "Stripe încearcă din nou cardul" };
    if (sub.status === "canceled") return { label: "Oprit", ton: "off", detaliu: u.paid_until ? `A fost activ până pe ${zi(u.paid_until)}` : "Abonament oprit" };
    return { label: sub.status, ton: "off", detaliu: "Abonament neterminat" };
  }
  if (u.paid_until > Date.now()) return { label: "Activ", ton: "on", detaliu: `Plătit până pe ${zi(u.paid_until)}` };
  if (u.gift_until > Date.now()) return { label: "Cadou", ton: "free", detaliu: `Acces cadou până pe ${zi(u.gift_until)}` };
  if (u.stripe_sub) return { label: "Necunoscut", ton: "off", detaliu: "Nu am putut întreba Stripe acum" };
  return { label: "Neplătit", ton: "off", detaliu: "Și-a făcut cont, n-a plătit" };
}

/** Partea comună ținută pregătită nu e un om: aplicația îi arată numele, nu cheia. */
function cuNume(c: Consum): Consum {
  const g = <T extends { cheie: string }>(l: T[]) => l.map((x) => (x.cheie === SISTEM ? { ...x, cheie: NUME_SISTEM } : x));
  return { ...c, perCine: g(c.perCine), perCineCe: g(c.perCineCe), perCineModel: g(c.perCineModel) };
}

export async function GET(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul vede panoul." }, { status: 403 });

  const [luna, users, activity, invata, credit, voce, consum, pezi, appleRows, mare] = await Promise.all([
    cheltuitLuna(),
    q<Row>("SELECT email, created_at, stripe_customer, stripe_sub, paid_until, gift_until, last_seen, pro FROM users ORDER BY created_at DESC, email ASC", [], 6000),
    q<{ account: string; n: number; last: string }>("SELECT account, count(*) AS n, max(created_at) AS last FROM messages GROUP BY account", [], 6000).catch(() => []),
    statistici().catch(() => ({ bune: 0, slabe: 0, cuText: 0 })),
    stareCredit().catch(() => null),
    stareVoce(),
    stareConsum().then(cuNume).catch(() => null),
    q<{ d: string; n: number }>("SELECT substr(created_at, 1, 10) AS d, count(*) AS n FROM messages WHERE created_at >= date('now', '-13 days') GROUP BY d", [], 6000).catch(() => []),
    q<{ account: string; value: string }>("SELECT account, value FROM settings WHERE key = 'apple-abonament'", [], 6000).catch(() => []),
    cuLimitaMare(),
  ]);

  const subs = new Map<string, LiveSub | null>();
  const invs = new Map<string, Inv[]>();
  const apple = new Map<string, StareApple>();
  for (const r of appleRows) {
    try {
      apple.set(r.account.toLowerCase(), JSON.parse(r.value) as StareApple);
    } catch {}
  }
  await Promise.all([
    ...(stripeOn()
      ? [
          ...users.filter((u) => u.stripe_sub).map((u) => stripe<LiveSub>("GET", `subscriptions/${u.stripe_sub}`).then((s) => subs.set(u.email, s)).catch(() => subs.set(u.email, null))),
          ...users
            .filter((u) => u.stripe_customer)
            .map((u) =>
              stripe<{ data: Inv[] }>("GET", "invoices", { customer: u.stripe_customer, limit: 24 })
                .then((r) => invs.set(u.email, r.data.filter((i) => i.status !== "draft")))
                .catch(() => invs.set(u.email, [])),
            ),
        ]
      : []),
  ]);

  /** Abonamentul pe scurt (ca pe site): de când, următoarea plată, upgrade. La App Store știm doar până când e plătit. */
  const abonament = (pro: boolean, bani: number, sub: LiveSub | null, inv: Inv[], ap: StareApple | null) => {
    if (ap && ap.pana > Date.now()) return { prin: "apple" as const, viu: true, prima: 0, urmatoare: ap.pana, seOpreste: false, lansare: false, upgrade: 0 };
    if (!sub && !inv.length) return null;
    const viu = !!sub && ["active", "trialing", "past_due"].includes(sub.status);
    const end = (sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? 0) * 1000;
    const prima = sub?.start_date ? sub.start_date * 1000 : inv.length ? inv[inv.length - 1].created * 1000 : 0;
    const up = inv.find((i) => i.billing_reason === "subscription_update" && i.total > 0);
    return { prin: "stripe" as const, viu, prima, urmatoare: end, seOpreste: !!sub?.cancel_at_period_end, lansare: bani === PRET_LANSARE[pro ? "pro" : "fulger"], upgrade: up ? up.created * 1000 : 0 };
  };

  const act = new Map(activity.map((a) => [a.account, a]));
  const ONLINE_MS = 2.5 * 60_000;
  const NOU_MS = 48 * 3_600_000;
  const creat = (u: Row) => Date.parse(u.created_at) || 0;
  // Oamenii în ordinea înscrierii: cel mai nou cont sus, la egalitate după mail. Online/„Nou” nu mută pe nimeni.
  users.sort((a, b) => creat(b) - creat(a) || (a.email < b.email ? -1 : a.email > b.email ? 1 : 0));

  const oameni = users.map((u) => {
    const sub = u.stripe_sub ? subs.get(u.email) : undefined;
    const ap = apple.get(u.email.toLowerCase()) ?? null;
    const s = stare(u, sub, ap);
    const a = act.get(isOwnerEmail(u.email) ? "eu" : u.email.toLowerCase());
    const bani = sub?.items?.data?.[0]?.price?.unit_amount ?? (u.pro === 1 ? proBani() : priceBani());
    const inv = invs.get(u.email) ?? [];
    const cont = isOwnerEmail(u.email) ? "eu" : u.email.toLowerCase();
    return {
      email: u.email,
      tu: isOwnerEmail(u.email),
      liber: emailAllowed(u.email),
      pro: u.pro === 1,
      creat: creat(u),
      vazut: u.last_seen || 0,
      online: Date.now() - (u.last_seen || 0) < ONLINE_MS,
      nou: Date.now() - creat(u) < NOU_MS,
      mesaje: Number(a?.n) || 0,
      ultimMesaj: a?.last ? Date.parse(a.last) : 0,
      stare: s,
      platesteStripe: !!u.stripe_sub && (s.ton === "on" || s.label === "Se oprește"),
      platesteApple: !!ap && ap.pana > Date.now(),
      bani: ap && ap.pana > Date.now() ? (ap.produs === "fulger_pro_lunar" ? PRET_APP_STORE.pro : PRET_APP_STORE.fulger) : bani,
      cadouPana: u.gift_until || 0,
      stripeClient: u.stripe_customer,
      buget: isOwnerEmail(u.email) ? null : { luna: luna.get(cont) ?? 0, max: limitaLunii(u.pro === 1, mare.has(cont)) },
      plati: inv.map((i) => ({ id: i.id, cand: i.created * 1000, motiv: motiv(i), bani: i.status === "paid" ? i.amount_paid : i.total, status: i.status })),
      abon: abonament(u.pro === 1, bani, sub ?? null, inv, ap),
    };
  });

  const zileI = Array.from({ length: 14 }, (_, i) => ziLoc(Date.now() - (13 - i) * 86_400_000));
  const inscPeZi = new Map<string, number>();
  for (const u of users) inscPeZi.set(ziLoc(creat(u)), (inscPeZi.get(ziLoc(creat(u))) ?? 0) + 1);
  const inscrieri = zileI.map((d) => inscPeZi.get(d) ?? 0);
  const lunaAsta = ziLoc(Date.now()).slice(0, 7);
  const zile = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10));
  const peZi = new Map(pezi.map((r) => [r.d, Number(r.n) || 0]));
  const platitori = oameni.filter((o) => o.platesteStripe || o.platesteApple);

  const plati = oameni
    .flatMap((o) => o.plati.filter((p) => p.status === "paid" && p.bani > 0).map((p) => ({ ...p, email: o.email })))
    .sort((x, y) => y.cand - x.cand)
    .slice(0, 20);

  return Response.json({
    acum: Date.now(),
    conturi: users.length,
    online: oameni.filter((o) => o.online).length,
    mesajePeZi: zile.map((d) => peZi.get(d) ?? 0),
    inscrieri,
    inscrieriRecent: oameni.filter((o) => o.nou).length,
    inscrieriLuna: users.filter((u) => ziLoc(creat(u)).startsWith(lunaAsta)).length,
    platesc: platitori.length,
    venitLei: platitori.reduce((s, o) => s + o.bani, 0) / 100,
    credit,
    voce: "eroare" in voce ? { eroare: voce.eroare } : voce,
    invata,
    consum: consum ? { perCine: consum.perCine.slice(0, 12), perCe: consum.perCe.slice(0, 12), perModel: consum.perModel.slice(0, 8) } : null,
    // Consumul întreg (ca pe site, la „Pe ce se duce creditul” și pe cardul fiecărui cont); `tu` = cheile care sunt adminul.
    consumTot: consum
      ? {
          ...consum,
          tu: [...new Set([...consum.perCine.map((g) => g.cheie), ...consum.ultimele.map((a) => a.cine)])].filter((c) => c === "eu" || isOwnerEmail(c)),
        }
      : null,
    // Ce model rulează acum (doar adminul vede asta).
    modele: [
      ["Chat Fulger", MODELE.fulger],
      ["Chat Fulger Pro", `${MODELE.pro} · rapid când merge`],
      ["Chogni", MODELE.fulger],
      ["Îți scrie singur, învață stilul, nucleu, paza mailului", MODELE.fundal],
      ["Apel vocal Fulger (plătit din ElevenLabs)", LLM_APEL.fulger],
      ["Apel vocal Fulger Pro (plătit din ElevenLabs)", LLM_APEL.pro],
      ["Atelier", MODEL_ATELIER],
    ] as [string, string][],
    plati,
    oameni,
  });
}
