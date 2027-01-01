import Link from "next/link";
import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { isOwnerEmail, emailAllowed, sessionEmail } from "@/lib/auth";
import { q } from "@/lib/d1";
import { statistici } from "@/lib/antrenare";
import { CadouButon } from "./cadou-buton";
import { ProButon } from "./pro-buton";
import { StergeButon } from "./sterge-buton";
import { Reimprospatare } from "./reimprospatare";
import { TestApel } from "./test-apel";
import { DemoApple } from "./demo-apple";
import { ProbaVibratii } from "./proba-vibratii";
import { Animatii } from "./animatii";
import { FileTab } from "./file-tab";
import { Posta } from "./posta";
import { Fisiere } from "./fisiere";
import { ActivitateClient } from "./activitate";
import { Vizite } from "./vizite";
import { FiltruOameni } from "./filtru-oameni";
import { PRET_LANSARE, priceBani, proBani, stripe, stripeOn } from "@/lib/stripe";
import { stareConsum, stareCredit, stareVoce, type StareCredit, type Voce } from "@/lib/consum";
import { ConsumCont, ConsumDetaliat } from "./consum-detaliat";
import { SoldForm } from "./sold-form";
import { Retrageri } from "./retrageri";
import { deRezolvat, parasita } from "@/lib/retragere";
import { baniText, dataText, numeAbonament, oraText, termenBani, zileText } from "@/lib/retragere-text";
import { MasurarePanou } from "./masurare-panou";
import { ExamenPanou } from "./examen-panou";
import { rezumat } from "@/lib/masurare";
import { cheltuitLuna, cuLimitaMare, limitaLunii } from "@/lib/buget";
import { modeleleAcum } from "@/lib/variante";

export const metadata: Metadata = { title: "Fulger · Admin", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0E0E0D", viewportFit: "cover" };

type Row = { email: string; created_at: string; stripe_customer: string | null; stripe_sub: string | null; paid_until: number; gift_until: number; last_seen: number; pro: number };
type LiveSub = { status: string; start_date?: number; cancel_at_period_end?: boolean; cancel_at?: number | null; current_period_end?: number; items?: { data?: { current_period_end?: number; price?: { unit_amount?: number | null } }[] } };
/** O factură din Stripe: prima plată, reînnoire sau diferența la trecerea pe Pro. */
type Inv = { id: string; created: number; total: number; amount_paid: number; status: string | null; billing_reason: string | null };
const MOTIV: Record<string, string> = {
  subscription_create: "Prima plată",
  subscription_cycle: "Reînnoire lunară",
  subscription_update: "Schimbare de abonament",
};
const motiv = (i: Inv) => (i.billing_reason === "subscription_update" && i.total > 0 ? "Upgrade la Pro (diferența)" : MOTIV[i.billing_reason ?? ""] ?? "Plată");
const leiDin = (bani: number) => `${(bani / 100).toLocaleString("ro-RO", { maximumFractionDigits: 2 })} lei`;
type Stare = { label: string; tone: "on" | "warn" | "off" | "free"; detail: string };

const zi = (ms: number) => new Date(ms).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", year: "numeric" });
const ora = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" });
const TZ = "Europe/Bucharest";
/** Ziua locală (YYYY-MM-DD), ca „azi” și „ieri” să fie după ora României. */
const ziLoc = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
const ziRel = (ms: number) => {
  const d = ziLoc(ms);
  if (d === ziLoc(Date.now())) return "azi";
  if (d === ziLoc(Date.now() - 86_400_000)) return "ieri";
  return `pe ${new Date(ms).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" })}`;
};
const NOU_MS = 48 * 3_600_000;
const cand = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "acum";
  if (m < 60) return `acum ${m} min`;
  if (m < 1440) return `acum ${Math.round(m / 60)} h`;
  return zi(ms);
};

function stare(u: Row, sub: LiveSub | null | undefined): Stare {
  if (emailAllowed(u.email)) return { label: isOwnerEmail(u.email) ? "Admin" : "Gratuit", tone: "free", detail: "Intră fără plată" };
  const end = (sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? 0) * 1000 || u.paid_until;
  if (sub) {
    if (sub.status === "active" || sub.status === "trialing")
      return sub.cancel_at_period_end
        ? { label: "Se oprește", tone: "warn", detail: `Activ până pe ${zi(end)}, apoi se oprește` }
        : { label: "Activ", tone: "on", detail: `Se reînnoiește pe ${zi(end)}` };
    if (sub.status === "past_due" || sub.status === "unpaid") return { label: "Plată eșuată", tone: "warn", detail: "Stripe încearcă din nou cardul" };
    if (sub.status === "canceled") return { label: "Oprit", tone: "off", detail: u.paid_until ? `A fost activ până pe ${zi(u.paid_until)}` : "Abonament oprit" };
    return { label: sub.status, tone: "off", detail: "Abonament neterminat" };
  }
  if (u.paid_until > Date.now()) return { label: "Activ", tone: "on", detail: `Plătit până pe ${zi(u.paid_until)}` };
  if (u.stripe_sub) return { label: "Necunoscut", tone: "off", detail: "Nu am putut întreba Stripe acum" };
  return { label: "Neplătit", tone: "off", detail: "Și-a făcut cont, n-a plătit" };
}

const TONE: Record<Stare["tone"], string> = {
  on: "bg-[#C6FF4A] text-[#0E0E0D]",
  warn: "bg-[#3A2A10] text-[#FFB547]",
  off: "bg-[#242422] text-[#A3A39C]",
  free: "border border-[#C6FF4A]/50 text-[#C6FF4A]",
};

async function Content() {
  await connection();
  const email = await sessionEmail(await headers());
  if (!email || !isOwnerEmail(email)) redirect("/login");

  // totul deodată (nu unul după altul), ca pagina să se deschidă repede
  const [masura, luna, users, activity, invata, credit, voce, consum, pezi, vazutiRow, mare, modele] = await Promise.all([
    rezumat().catch(() => null),
    cheltuitLuna(),
    q<Row>("SELECT email, created_at, stripe_customer, stripe_sub, paid_until, gift_until, last_seen, pro FROM users ORDER BY created_at DESC, email ASC", [], 6000),
    q<{ account: string; n: number; last: string }>("SELECT account, count(*) AS n, max(created_at) AS last FROM messages GROUP BY account", [], 6000).catch(() => []),
    statistici().catch(() => ({ bune: 0, slabe: 0, cuText: 0 })),
    stareCredit().catch(() => null),
    stareVoce(),
    stareConsum().catch(() => null),
    q<{ d: string; n: number }>("SELECT substr(created_at, 1, 10) AS d, count(*) AS n FROM messages WHERE created_at >= date('now', '-13 days') GROUP BY d", [], 6000).catch(() => []),
    q<{ value: string }>("SELECT value FROM settings WHERE account = 'eu' AND key = 'admin-noi-vazuti'").catch(() => []),
    cuLimitaMare(),
    modeleleAcum(),
  ]);
  const subs = new Map<string, LiveSub | null>();
  const invs = new Map<string, Inv[]>();
  if (stripeOn())
    await Promise.all([
      ...users
        .filter((u) => u.stripe_sub)
        .map((u) =>
          stripe<LiveSub>("GET", `subscriptions/${u.stripe_sub}`)
            .then((s) => subs.set(u.email, s))
            .catch(() => subs.set(u.email, null)),
        ),
      // istoricul plăților fiecăruia, din Stripe (ultimele 24)
      ...users
        .filter((u) => u.stripe_customer)
        .map((u) =>
          stripe<{ data: Inv[] }>("GET", "invoices", { customer: u.stripe_customer, limit: 24 })
            .then((r) => invs.set(u.email, r.data.filter((i) => i.status !== "draft")))
            .catch(() => invs.set(u.email, [])),
        ),
    ]);
  const act = new Map(activity.map((a) => [a.account, a]));
  const rows = users.map((u) => {
    const s = stare(u, u.stripe_sub ? subs.get(u.email) : undefined);
    const a = act.get(isOwnerEmail(u.email) ? "eu" : u.email.toLowerCase());
    // cât plătește de fapt: prețul din abonamentul lui (cine a intrat la lansare îl păstrează; altfel, prețul de acum)
    const bani = subs.get(u.email)?.items?.data?.[0]?.price?.unit_amount ?? (u.pro === 1 ? proBani() : priceBani());
    return { u, s, a, bani, sub: subs.get(u.email) ?? null, inv: invs.get(u.email) ?? [] };
  });
  // online = a dat semn de viață în ultimele 2 minute; e doar bulina, nu schimbă ordinea
  const ONLINE_MS = 2.5 * 60_000;
  const isOn = (u: Row) => Date.now() - (u.last_seen || 0) < ONLINE_MS;
  // ordinea înscrierii: cel mai nou cont sus, la egalitate după mail (la fel ca în aplicație)
  const creat = (u: Row) => Date.parse(u.created_at) || 0;
  rows.sort((x, y) => creat(y.u) - creat(x.u) || (x.u.email < y.u.email ? -1 : x.u.email > y.u.email ? 1 : 0));
  const recent = (u: Row) => Date.now() - creat(u) < NOU_MS;
  // „Nou” până îl vezi: prima dată când apare în admin se notează; mai rămâne „Nou” 10 minute, apoi dispare.
  const vazuti: Record<string, number> = (() => {
    try {
      return JSON.parse(vazutiRow[0]?.value ?? "{}");
    } catch {
      return {};
    }
  })();
  const VAZUT_MS = 10 * 60_000;
  const eNou = (u: Row) => recent(u) && (!vazuti[u.email] || Date.now() - vazuti[u.email] < VAZUT_MS);
  const noi = rows.filter((r) => eNou(r.u)).length;
  const inscrisiRecent = rows.filter((r) => recent(r.u)).length;
  const deNotat = rows.filter((r) => recent(r.u) && !vazuti[r.u.email]);
  if (deNotat.length) {
    const nou: Record<string, number> = {};
    for (const r of rows) if (recent(r.u)) nou[r.u.email] = vazuti[r.u.email] ?? Date.now();
    await q(
      "INSERT INTO settings (account, key, value) VALUES ('eu', 'admin-noi-vazuti', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value",
      [JSON.stringify(nou)],
    ).catch(() => {});
  }
  // înscrieri pe zi, 14 zile, după ora României
  const zileI = Array.from({ length: 14 }, (_, i) => ziLoc(Date.now() - (13 - i) * 86_400_000));
  const inscPeZi = new Map<string, number>();
  for (const u of users) inscPeZi.set(ziLoc(creat(u)), (inscPeZi.get(ziLoc(creat(u))) ?? 0) + 1);
  const bare = zileI.map((d) => inscPeZi.get(d) ?? 0);
  const bMax = Math.max(1, ...bare);
  const inAzi = bare[13];
  const inIeri = bare[12];
  const in7 = bare.slice(7).reduce((a, b) => a + b, 0);
  const lunaAsta = ziLoc(Date.now()).slice(0, 7);
  const inLuna = users.filter((u) => ziLoc(creat(u)).startsWith(lunaAsta)).length;
  const online = rows.filter((r) => isOn(r.u)).length;
  const paying = rows.filter((r) => (r.s.tone === "on" || r.s.label === "Se oprește") && !!r.u.stripe_sub);
  const active = rows.filter((r) => r.s.tone === "on" || r.s.label === "Se oprește").length;
  const lei = paying.reduce((sum, r) => sum + r.bani, 0) / 100;

  // mesaje pe zi, ultimele 14 zile (pentru graficul de sus)
  const zile = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10));
  const peZi = new Map(pezi.map((r) => [r.d, Number(r.n) || 0]));
  const serie = zile.map((d) => peZi.get(d) ?? 0);
  const azi = serie.at(-1) ?? 0;
  const vMax = Math.max(1, ...serie);
  const puncte = serie.map((v, i) => `${((i / 13) * 300).toFixed(1)},${(44 - (v / vMax) * 38).toFixed(1)}`).join(" ");
  const onlineRows = rows.filter((r) => isOn(r.u));
  // plățile tuturor, cele mai noi primele
  const plati = rows
    .flatMap((r) => r.inv.filter((i) => i.amount_paid > 0).map((i) => ({ i, email: r.u.email })))
    .sort((x, y) => y.i.created - x.i.created)
    .slice(0, 20);
  const c = credit;
  const cProc = c?.sold ? Math.max(0, Math.min(1, (c.ramas ?? 0) / c.sold)) : 0;
  const cPutin = !!c && (c.gol || (c.ramas != null && c.sold != null && (c.ramas < 5 || cProc < 0.15)));
  const v = "eroare" in voce ? null : voce;
  const vRamas = v ? Math.max(0, v.limita - v.folosit) : 0;
  const vProc = v && v.limita ? Math.max(0, Math.min(1, vRamas / v.limita)) : 0;
  const tile = "rounded-[18px] border border-[#222220] bg-[#141413] p-3.5";

  return (
    <div className="fg-app fixed inset-0 overflow-y-auto bg-[#0B0B0A]">
      <main className="mx-auto min-h-dvh w-full max-w-[880px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-16 font-sans text-[#F4F4F1]">
        <header className="flex items-center gap-1 py-1">
          <Link href="/chat" aria-label="Înapoi" className="-ml-2 grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <h1 className="flex-1 text-[22px] font-bold tracking-tight">Admin</h1>
          <a href="/admin" aria-label="Reîncarcă" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
            </svg>
          </a>
        </header>
        <Reimprospatare />

        {/* are termen (14 zile), așa că stă sus, orice filă ai deschide */}
        <Suspense fallback={null}>
          <DeRetras />
        </Suspense>

        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
        <section className="rounded-[22px] border border-[#222220] bg-[radial-gradient(130%_120%_at_100%_0%,rgba(198,255,74,.14),transparent_60%),#141413] p-4">
          <p className="flex items-center gap-2 text-[13px] text-[#A3A39C]">
            <span className="relative flex size-2.5" aria-hidden>
              {online > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-[#C6FF4A] opacity-60" />}
              <span className={`relative size-2.5 rounded-full ${online > 0 ? "bg-[#C6FF4A]" : "bg-[#4A4A46]"}`} />
            </span>
            Online acum
          </p>
          <p className="mt-1 flex items-baseline gap-2.5">
            <span className="text-[52px] leading-none font-bold tracking-tight tabular-nums">{online}</span>
            <span className="text-[14px] text-[#A3A39C]">din {users.length} conturi</span>
          </p>
          {onlineRows.length > 0 && (
            <div className="mt-3 flex">
              {onlineRows.slice(0, 8).map((r, i) => (
                <span
                  key={r.u.email}
                  title={r.u.email}
                  className={`-ml-2 grid size-[30px] place-items-center rounded-full border-2 border-[#141413] text-[12.5px] font-bold first:ml-0 ${i === 0 ? "bg-[#2A3A10] text-[#C6FF4A]" : "bg-[#2A2A28]"}`}
                >
                  {r.u.email.charAt(0).toUpperCase()}
                </span>
              ))}
            </div>
          )}
          <svg viewBox="0 0 300 46" preserveAspectRatio="none" className="mt-3 h-[46px] w-full" aria-label="Mesaje pe zi, ultimele 14 zile">
            <polygon points={`0,46 ${puncte} 300,46`} fill="rgba(198,255,74,.10)" />
            <polyline points={puncte} fill="none" stroke="#C6FF4A" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="mt-1 flex justify-between text-[13px] text-[#A3A39C]">
            <span>Mesaje pe zi, 14 zile</span>
            <span className="font-semibold text-[#F4F4F1] tabular-nums">{azi} azi</span>
          </p>
        </section>

        <section className="flex flex-col rounded-[22px] border border-[#3A4A1C] bg-[#141413] p-4">
          <p className="flex items-center gap-2 text-[13px] text-[#A3A39C]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C6FF4A" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <circle cx="9" cy="8" r="4" />
              <path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" />
            </svg>
            Înscrieri noi
          </p>
          <div className="mt-1 flex items-end gap-4">
            <p className="flex items-baseline gap-2.5">
              <span className="text-[52px] leading-none font-bold tracking-tight text-[#C6FF4A] tabular-nums">{inscrisiRecent}</span>
              <span className="text-[14px] text-[#A3A39C]">în ultimele 2 zile</span>
            </p>
            <div className="flex h-[52px] flex-1 items-end gap-1" role="img" aria-label="Înscrieri pe zi, ultimele 14 zile">
              {bare.map((n, i) => (
                <span
                  key={i}
                  title={`${zileI[i]}: ${n}`}
                  className={`flex-1 rounded-[3px] ${n ? (i >= 12 ? "bg-[#C6FF4A]" : "bg-[#7FA330]") : "bg-[#2A2A28]"}`}
                  style={{ height: n ? `${Math.max(8, (n / bMax) * 52)}px` : "3px" }}
                />
              ))}
            </div>
          </div>
          <div className="mt-auto flex flex-wrap gap-2 pt-3">
            {(
              [
                ["Azi", inAzi],
                ["Ieri", inIeri],
                ["7 zile", in7],
                ["Luna asta", inLuna],
              ] as const
            ).map(([l, n]) => (
              <span key={l} className="rounded-full bg-[#1C1C1B] px-2.5 py-1 text-[12px] text-[#CFCFC8]">
                {l} <b className="text-[#F4F4F1] tabular-nums">{n}</b>
              </span>
            ))}
          </div>
        </section>
        </div>

        <section className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className={tile}>
            <p className="text-[12.5px] text-[#A3A39C]">Plătesc</p>
            <p className="mt-0.5 text-[24px] leading-tight font-bold tabular-nums">{paying.length}</p>
            <p className="text-[12px] text-[#6E6E68]">din {users.length} conturi</p>
          </div>
          <div className={tile}>
            <p className="text-[12.5px] text-[#A3A39C]">Venit lunar</p>
            <p className="mt-0.5 text-[24px] leading-tight font-bold tabular-nums">{lei.toLocaleString("ro-RO")} lei</p>
            <p className="text-[12px] text-[#6E6E68]">
              {paying.length} {paying.length === 1 ? "abonament" : "abonamente"}
            </p>
          </div>
          <div className={tile}>
            <p className="text-[12.5px] text-[#A3A39C]">Credit răspunsuri</p>
            <p className={`mt-0.5 text-[24px] leading-tight font-bold tabular-nums ${c?.gol ? "text-[#FF6B5A]" : cPutin ? "text-[#FFB547]" : ""}`}>
              {!c ? "—" : c.gol ? usd(0) : c.ramas != null ? usd(c.ramas) : usd(c.total)}
            </p>
            {c?.sold != null && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#262624]">
                <i className={`block h-full ${c.gol ? "bg-[#FF6B5A]" : cPutin ? "bg-[#FFB547]" : "bg-[#C6FF4A]"}`} style={{ width: `${(c.gol ? 0 : cProc) * 100}%` }} />
              </div>
            )}
          </div>
          <div className={tile}>
            <p className="text-[12.5px] text-[#A3A39C]">Voce pentru apeluri</p>
            <p className="mt-0.5 text-[24px] leading-tight font-bold tabular-nums">{v ? vRamas.toLocaleString("ro-RO") : "—"}</p>
            {v && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#262624]">
                <i className={`block h-full ${vProc < 0.15 ? "bg-[#FFB547]" : "bg-[#C6FF4A]"}`} style={{ width: `${vProc * 100}%` }} />
              </div>
            )}
          </div>
        </section>

        <FileTab labels={["Oameni", "Vizite", "Bani", "Consum", "Mail", "Fișiere", "Unelte", "Animații"]}>
          <FiltruOameni total={rows.length} noi={noi}>
            {rows.length === 0 && <p className="p-5 text-[#A3A39C]">Niciun cont încă.</p>}
            {rows.map(({ u, s, a, bani, sub, inv }) => (
              <details key={u.email} data-nou={eNou(u) ? "" : undefined} className={`group border-[#222220] [&+&]:border-t ${eNou(u) ? "bg-[#171A12]" : ""}`}>
                <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
                  <span className={`relative grid size-9 shrink-0 place-items-center rounded-full text-[14px] font-bold ${eNou(u) ? "bg-[#2B3A12] text-[#C6FF4A]" : "bg-[#262624]"}`}>
                    {u.email.charAt(0).toUpperCase()}
                    {isOn(u) && <span className="absolute -right-0.5 -bottom-0.5 size-[11px] rounded-full border-2 border-[#141413] bg-[#C6FF4A]" />}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold">
                      <span className="truncate">{isOwnerEmail(u.email) ? `${u.email} (tu)` : u.email}</span>
                      {u.pro === 1 && <span className="shrink-0 rounded border border-[#C6FF4A] px-1 text-[10px] leading-[15px] font-bold text-[#C6FF4A]">PRO</span>}
                    </span>
                    <span className="truncate text-[12.5px] text-[#A3A39C]">
                      <span className={eNou(u) ? "text-[#E2FF9E]" : ""}>
                        înscris {ziRel(creat(u))}, {ora(creat(u))}
                      </span>{" "}
                      · {isOn(u) ? "online acum" : u.last_seen ? (Date.now() - u.last_seen < 86_400_000 ? `activ ${cand(u.last_seen)}` : `activ ${ziRel(u.last_seen)}`) : "nevăzut încă"} · {a?.n ?? 0} mesaje
                    </span>
                  </span>
                  {eNou(u) && <span className="shrink-0 rounded-full bg-[#C6FF4A] px-2.5 py-1 text-[11.5px] font-bold text-[#0E0E0D]">Nou</span>}
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${TONE[s.tone]}`}>{s.label}</span>
                </summary>
                <div className="border-t border-[#222220] bg-[#111110] px-3.5 pt-1 pb-4">
                  <p className="mt-2 text-[13px] text-[#A3A39C]">
                    {s.detail}
                    {!isOn(u) && u.last_seen ? ` · văzut la ${ora(u.last_seen)}` : ""}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] sm:grid-cols-4">
                    <div>
                      <dt className="text-[#8C8C85]">Cont făcut</dt>
                      <dd className="mt-0.5">{zi(Date.parse(u.created_at))}</dd>
                    </div>
                    <div>
                      <dt className="text-[#8C8C85]">Abonament</dt>
                      <dd className="mt-0.5">{emailAllowed(u.email) ? "Fără plată" : u.stripe_sub ? `${u.pro === 1 ? "Pro · " : ""}${(bani / 100).toLocaleString("ro-RO")} lei / lună` : u.pro === 1 ? "Pro, fără plată" : "Niciunul"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#8C8C85]">Ultimul mesaj</dt>
                      <dd className="mt-0.5">{a?.last ? cand(Date.parse(a.last)) : "Niciodată"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#8C8C85]">Mesaje</dt>
                      <dd className="mt-0.5 tabular-nums">{a?.n ?? 0}</dd>
                    </div>
                  </dl>
                  {!isOwnerEmail(u.email) && <ActivitateClient email={u.email.toLowerCase()} />}
                  <ConsumCont d={consum} cont={isOwnerEmail(u.email) ? "eu" : u.email.toLowerCase()} />
                  <Buget luna={isOwnerEmail(u.email) ? null : (luna.get(u.email.toLowerCase()) ?? 0)} buget={limitaLunii(u.pro === 1, mare.has(u.email.toLowerCase()))} />
                  {(sub || inv.length > 0) && <Abonament pro={u.pro === 1} bani={bani} sub={sub} inv={inv} />}
                  {!emailAllowed(u.email) && s.tone !== "on" && s.label !== "Se oprește" && <CadouButon email={u.email} until={u.gift_until} />}
                  <ProButon email={u.email} pro={u.pro === 1} />
                  {u.stripe_customer && (
                    <a
                      href={`https://dashboard.stripe.com/customers/${u.stripe_customer}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex min-h-11 items-center text-[13px] font-medium text-[#C6FF4A] hover:underline"
                    >
                      Vezi în Stripe →
                    </a>
                  )}
                  {!emailAllowed(u.email) && <StergeButon email={u.email} platit={!!u.stripe_sub && (s.tone === "on" || s.label === "Se oprește" || s.label === "Plată eșuată")} />}
                </div>
              </details>
            ))}
          </FiltruOameni>

          <Vizite />

          <section>
            <div className="overflow-hidden rounded-[18px] border border-[#222220] bg-[#141413]">
              {plati.length === 0 && <p className="p-4 text-[14px] text-[#A3A39C]">Nicio plată încă.</p>}
              {plati.map(({ i, email }) => (
                <div key={i.id} className="flex items-center gap-3 border-[#222220] px-3.5 py-3 [&+&]:border-t">
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <span className="text-[14.5px] font-semibold">{motiv(i)}</span>
                    <span className="truncate text-[12.5px] text-[#A3A39C]">
                      {email} · {zi(i.created * 1000)}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{leiDin(i.amount_paid)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 px-1.5 text-[12.5px] text-[#6E6E68]">Starea și plățile vin direct de la Stripe.</p>
            <BaniAI credit={credit} voce={voce} />
          </section>

          <section>
            <ConsumDetaliat d={consum} modele={modele} />
            <div className="mt-3 rounded-[18px] border border-[#222220] bg-[#141413] p-4">
              <p className="font-semibold">Ce strânge Fulger ca să învețe</p>
              <p className="mt-1 text-[14px] text-[#A3A39C] tabular-nums">
                {invata.bune} bune · {invata.slabe} slabe · {invata.cuText} cu mesaj (anonim, cu acord)
              </p>
              <Link href="/fulger/admin/note" className="mt-3 inline-flex min-h-10 items-center rounded-full border border-[#2A2A28] px-3.5 text-[13px] font-medium text-[#CFCFC8]">
                Vezi notele
              </Link>
            </div>
            <ExamenPanou />
          </section>

          <section>
            <Posta />
          </section>

          <section>
            <Fisiere />
          </section>

          <section>
            <TestApel />
            <DemoApple />
            <ProbaVibratii />
            <MasurarePanou r={masura} />
          </section>

          <section>
            <Animatii />
          </section>
        </FileTab>
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Incarcare />}>
      <Content />
    </Suspense>
  );
}

/** Abonamentul clientului: ce are, de când, când îi trage banii data viitoare și tot ce a plătit (cu upgrade-uri). */
function Abonament({ pro, bani, sub, inv }: { pro: boolean; bani: number; sub: LiveSub | null; inv: Inv[] }) {
  const viu = !!sub && ["active", "trialing", "past_due"].includes(sub.status);
  const end = (sub?.items?.data?.[0]?.current_period_end ?? sub?.current_period_end ?? 0) * 1000;
  const prima = sub?.start_date ? sub.start_date * 1000 : inv.length ? inv[inv.length - 1].created * 1000 : 0;
  const lansare = bani === PRET_LANSARE[pro ? "pro" : "fulger"];
  const upgrade = inv.find((i) => i.billing_reason === "subscription_update" && i.total > 0);
  return (
    <div className="mt-3 border-t border-[#222220] pt-3 text-[13px]">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        <div>
          <dt className="text-[#8C8C85]">Are acum</dt>
          <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 font-semibold">
            {pro ? "Fulger Pro" : "Fulger"} · {leiDin(bani)}
            {lansare && <span className="rounded-md bg-[#232321] px-1.5 text-[11px] leading-[18px] font-medium text-[#C6FF4A]">preț de lansare</span>}
          </dd>
        </div>
        <div>
          <dt className="text-[#8C8C85]">Abonat prima dată</dt>
          <dd className="mt-0.5">{prima ? `${zi(prima)} · ${ora(prima)}` : "—"}</dd>
        </div>
        <div>
          <dt className="text-[#8C8C85]">Următoarea plată</dt>
          <dd className="mt-0.5">{!viu ? "Niciuna (oprit)" : sub?.cancel_at_period_end ? `Niciuna: se oprește pe ${zi(end)}` : end ? `${zi(end)} · ${leiDin(bani)}` : "—"}</dd>
        </div>
        <div>
          <dt className="text-[#8C8C85]">Upgrade</dt>
          <dd className="mt-0.5">{upgrade ? `La Pro pe ${zi(upgrade.created * 1000)}` : pro ? "Pro de la început" : "Niciunul"}</dd>
        </div>
      </dl>
      {inv.length > 0 && (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-[#CFCFC8]">Istoric plăți ({inv.length})</summary>
          <ul className="flex flex-col divide-y divide-[#222220] rounded-2xl border border-[#222220]">
            {inv.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{motiv(i)}</span>
                  <span className="block text-[#8C8C85]">
                    {zi(i.created * 1000)} · {ora(i.created * 1000)}
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block font-semibold">{leiDin(i.status === "paid" ? i.amount_paid : i.total)}</span>
                  {i.status !== "paid" && <span className="block text-[12px] text-[#FF8A7A]">{i.status === "open" ? "neplătită încă" : i.status === "void" ? "anulată" : i.status}</span>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Cât mai e de cheltuit: creditul pentru răspunsuri și creditele de voce. */
function BaniAI({ credit, voce }: { credit: StareCredit | null; voce: Voce }) {
  const c = credit;
  const procent = c?.sold ? Math.max(0, Math.min(1, (c.ramas ?? 0) / c.sold)) : 0;
  const putin = !!c && c.ramas != null && c.sold != null && (c.ramas < 5 || procent < 0.15);
  const v = "eroare" in voce ? null : voce;
  const vRamas = v ? Math.max(0, v.limita - v.folosit) : 0;
  const vProc = v && v.limita ? Math.min(1, v.folosit / v.limita) : 0;
  return (
    <section className="mt-3 grid gap-3 sm:grid-cols-2">
      <div className={`rounded-3xl border p-4 ${c?.gol ? "border-[#FF6B5A]/60 bg-[#1E1311]" : "border-[#222220] bg-[#141413]"}`}>
        <p className="text-[13px] text-[#A3A39C]">Credit pentru răspunsuri · Anthropic</p>
        {!c ? (
          <p className="mt-2 text-[14px] text-[#A3A39C]">Nu pot citi acum.</p>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[13px] text-[#A3A39C]">Rămas</p>
                <p className={`text-3xl font-bold tracking-tight tabular-nums ${c.gol ? "text-[#FF6B5A]" : putin ? "text-[#FFB547]" : ""}`}>
                  {c.gol ? usd(0) : c.ramas != null ? usd(c.ramas) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[13px] text-[#A3A39C]">Consumat{c.sold != null ? " din sold" : ""}</p>
                <p className="text-3xl font-bold tracking-tight tabular-nums">{usd(c.sold != null ? c.dinSold : c.total)}</p>
              </div>
            </div>
            {c.sold != null && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#232321]">
                <i className={`block h-full origin-left ${c.gol ? "bg-[#FF6B5A]" : putin ? "bg-[#FFB547]" : "bg-[#C6FF4A]"}`} style={{ transform: `scaleX(${c.gol ? 0 : procent})` }} />
              </div>
            )}
            {c.gol && <p className="mt-3 text-[14px] font-semibold text-[#FF6B5A]">S-a terminat. Fulger nu poate răspunde nimănui până încarci.</p>}
            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#2A2A28] pt-3 text-[13px] tabular-nums">
              <div>
                <dt className="text-[#8C8C85]">Azi</dt>
                <dd className="mt-0.5 font-semibold">{usd(c.azi)}</dd>
              </div>
              <div>
                <dt className="text-[#8C8C85]">Luna asta</dt>
                <dd className="mt-0.5 font-semibold">{usd(c.luna)}</dd>
              </div>
              <div>
                <dt className="text-[#8C8C85]">{c.sold != null ? "Sold scris" : "Total"}</dt>
                <dd className="mt-0.5 font-semibold">{usd(c.sold ?? c.total)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[12px] text-[#8C8C85]">
              {c.sold != null ? `Sold scris pe ${zi(c.soldTs)}. ` : "Scrie o dată soldul din consolă și de aici îl număr în jos. "}
              Calculat din ce consumă Fulger; suma exactă e în consolă.
            </p>
          </>
        )}
        <SoldForm gol={!!c?.gol} />
      </div>

      <div className="rounded-3xl border border-[#222220] bg-[#141413] p-4">
        <p className="text-[13px] text-[#A3A39C]">Voce pentru apeluri · ElevenLabs{v?.plan ? ` · ${v.plan}` : ""}</p>
        {!v ? (
          <p className="mt-2 text-[14px] text-[#A3A39C]">{"eroare" in voce ? voce.eroare : ""}</p>
        ) : (
          <>
            <p className={`mt-1 text-3xl font-bold tracking-tight tabular-nums ${vProc > 0.85 ? "text-[#FFB547]" : ""}`}>{vRamas.toLocaleString("ro-RO")}</p>
            <p className="text-[13px] text-[#A3A39C]">credite rămase</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#232321]">
              <i className={`block h-full origin-left ${vProc > 0.85 ? "bg-[#FFB547]" : "bg-[#C6FF4A]"}`} style={{ transform: `scaleX(${vProc})` }} />
            </div>
            <p className="mt-2 text-[13px] text-[#A3A39C] tabular-nums">
              Folosit {v.folosit.toLocaleString("ro-RO")} din {v.limita.toLocaleString("ro-RO")} ({Math.round(vProc * 100)}%)
            </p>
            {v.reset > 0 && <p className="mt-1 text-[13px] text-[#8C8C85]">Se reîncarcă pe {zi(v.reset)}</p>}
          </>
        )}
      </div>
    </section>
  );
}

/** Bugetul lunar de AI al contului: cât a consumat luna asta din cât are voie. */
function Buget({ luna, buget }: { luna: number | null; buget: number }) {
  if (luna === null) return <p className="mt-2 text-[12px] text-[#8C8C85]">Buget lunar: fără limită (admin)</p>;
  const f = Math.min(1, luna / buget);
  const culoare = f >= 1 ? "#FF6B6B" : f >= 0.8 ? "#FFB547" : "#C6FF4A";
  return (
    <div className="mt-2">
      <p className="text-[12px] text-[#8C8C85]">
        Buget lunar AI: <span className="font-mono text-[#C9C9C2]">${luna.toFixed(2)}</span> din ${buget}
        {f >= 1 ? " · limită atinsă" : ""}
      </p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#2A2A28]">
        <div className="h-full rounded-full" style={{ width: `${f * 100}%`, background: culoare }} />
      </div>
    </div>
  );
}

/** Cât se adună datele (Stripe, consum): ecranul apare imediat, cu forma paginii. */
function Incarcare() {
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0B0B0A]" aria-busy="true" aria-label="Se încarcă panoul">
      <div className="mx-auto w-full max-w-[880px] px-5 pt-[max(24px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between py-2">
          <span className="h-5 w-16 animate-pulse rounded-full bg-[#1A1A19]" />
          <span className="h-11 w-28 animate-pulse rounded-full bg-[#1A1A19]" />
        </div>
        <div className="mt-6 flex items-center gap-3">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden className="animate-pulse" style={{ fill: "#C6FF4A" }}>
            <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />
          </svg>
          <span className="text-[15px] text-[#A3A39C]">Se adună cifrele…</span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-24 animate-pulse rounded-2xl bg-[#141413]" style={{ animationDelay: `${i * 120}ms` }} />
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <span key={i} className="mt-3 block h-36 animate-pulse rounded-2xl bg-[#141413]" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </div>
  );
}

const DE_CE = {
  fara: "Nu am găsit un abonament pe site la emailul ăsta. Poate a scris altă adresă sau și-a șters contul: caută emailul în Stripe. Dacă prima plată e din cele 14 zile, dă-i banii de acolo. Apoi scrie-i.",
  apple: "Abonamentul lui e din App Store. Scrie-i să ceară banii la reportaproblem.apple.com.",
  oprit: "Abonamentul pentru care a trimis cererea e deja oprit. Verifică în Stripe dacă are ceva de primit, apoi scrie-i.",
  trecut: "A trimis cererea după cele 14 zile. Scrie-i că nu se mai poate retrage, dar își poate opri oricând abonamentul din Setări.",
} as const;

/** Cererile de pe fulger.app/retragere, de verificat, și retragerile la care ceva n-a mers. */
async function DeRetras() {
  const lista = await deRezolvat().catch(() => []);
  // o retragere pornită chiar acum își face pașii singură
  const deAratat = lista.filter(({ r }) => r.stare === "verificare" || r.eroare || parasita(r));
  if (!deAratat.length) return null;
  return (
    <Retrageri
      lista={deAratat.map(({ r, c }) => ({
        id: r.id,
        cont: r.cont,
        nume: r.nume,
        abonament: numeAbonament(r.abonament),
        trimisa: `${dataText(r.cand)}, ${oraText(r.cand)}`,
        termen: dataText(termenBani(r.cand)),
        blocata: r.stare === "lucru",
        gasit: !!c && !("motiv" in c),
        stare:
          r.stare === "lucru"
            ? r.eroare
              ? `Nu a mers: ${r.eroare}`
              : "S-a oprit la jumătate. Apasă „Încearcă din nou”: face doar ce a rămas."
            : !c
              ? "Nu am putut întreba Stripe acum. Reîncarcă pagina."
              : "motiv" in c
                ? DE_CE[c.motiv]
                : `${numeAbonament(c.abonament)}, pornit pe ${dataText(c.pornit)}. A plătit ${baniText(c.platit, c.moneda)}, ${zileText(c.zile, c.din)}. Primește înapoi ${baniText(c.inapoi, c.moneda)}.`,
      }))}
    />
  );
}
