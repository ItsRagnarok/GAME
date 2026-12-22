import "server-only";
import { stareaApple } from "./apple-plati";
import { findUser, setPaid, type User } from "./conturi";
import { q } from "./d1";
import { anuntRetragere, cerereEmail, retragereEmail } from "./email";
import { potrivestePro } from "./pro";
import { publishLater } from "./push";
import { nrZi, ultimaZi, clipaZilei, type Abonament } from "./retragere-text";
import { getSub, planulSub, stripe, stripeOn, type Sub } from "./stripe";

// Retragerea din contract în primele 14 zile (OUG 34/2014, articolele 9-14 și butonul cerut de articolul 11^1).
// Doar pentru abonamentele de pe site (Stripe); la cele din App Store banii îi dă Apple.
//
// Cum merge: calculăm suma din ce spune Stripe, scriem declarația în baza de date (ca dovadă, cu data și ora), apoi pe rând:
// oprim abonamentul, dăm banii înapoi, închidem accesul plătit, trimitem emailul. Fiecare pas făcut se notează, iar ce n-a
// mers se reia singur (QStash), fără să se facă ceva de două ori. Dacă serverul cade la jumătate, o trezire pusă din timp o termină.
//
// Cât dăm înapoi: din fiecare plată a abonamentului păstrăm partea pentru zilele folosite, pe zile, din prețul plătit
// (hotărârea CJUE C-641/19, PE Digital). Un procent fix nu e permis.

const CONT = "retrageri";
const ZI = 86_400_000;
/** Cât păstrăm declarațiile, ca dovadă (scrie și în Politica de confidențialitate). */
const PASTRARE = 3 * 365 * ZI;

/** O plată a abonamentului și cât dăm înapoi din ea. */
type Plata = {
  factura: string;
  pi?: string;
  ch?: string;
  platit: number;
  inapoi: number;
  /** Cât era deja dat înapoi, de mână, când s-a retras. */
  dat?: number;
  /** ID-ul rambursării din Stripe; „manual” dacă ai dat-o tu de mână între timp. */
  refund?: string;
};

export type Retragere = {
  /** ID-ul abonamentului din Stripe; la cererile de pe pagina fără cont, „c_…”. */
  id: string;
  cum: "cont" | "pagina";
  /** verificare: cerere de pe pagina fără cont, o verifică adminul; lucru: se fac pașii; gata; inchisa: rezolvată altfel de admin. */
  stare: "verificare" | "lucru" | "gata" | "inchisa";
  cont: string;
  nume: string;
  /** Unde trimitem confirmarea. */
  email: string;
  en: boolean;
  abonament: Abonament;
  /** Prima plată (0 = nu știm încă). */
  pornit: number;
  /** Când a trimis declarația. */
  cand: number;
  moneda: string;
  platit: number;
  folosit: number;
  inapoi: number;
  zile: number;
  din: number;
  plati: Plata[];
  // pașii făcuți
  oprit?: boolean;
  inchis?: boolean;
  mail?: boolean;
  /** Ce i-am scris ultima oară proprietarului. */
  anunt?: "problema" | "renunt" | "gata";
  incercari?: number;
  eroare?: string;
  /** Reluarea n-a putut fi programată: o ia plasa. */
  nereluata?: 1;
  /** Cineva lucrează la ea până la clipa asta (ca două cereri să nu facă același pas). */
  lucru?: number;
};

const citeste = async (id: string): Promise<Retragere | null> => {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [CONT, id]);
  return r ? (JSON.parse(r.value) as Retragere) : null;
};
const scrie = (r: Retragere) => q("UPDATE settings SET value = ? WHERE account = ? AND key = ?", [JSON.stringify(r), CONT, r.id]);
/** Notează declarația. false dacă există deja una pentru același abonament. */
async function noteaza(r: Retragere): Promise<boolean> {
  const rows = await q<{ key: string }>("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO NOTHING RETURNING key", [CONT, r.id, JSON.stringify(r)]);
  return rows.length > 0;
}

// ---------- Cine se poate retrage și până când ----------

const inceputSub = (s: Sub) => (s.start_date ?? s.created ?? 0) * 1000;

/** Când a pornit abonamentul Stripe al contului (0 dacă s-a retras deja din el). Îl întrebăm pe Stripe o singură dată, apoi îl ținem minte. */
async function inceput(email: string, sub: string): Promise<number> {
  const rows = await q<{ account: string; value: string }>("SELECT account, value FROM settings WHERE (account = ? AND key = 'stripe-inceput') OR (account = ? AND key = ?)", [email, CONT, sub]);
  if (rows.some((r) => r.account === CONT)) return 0;
  try {
    const s = JSON.parse(rows[0]?.value ?? "null") as { sub: string; de: number } | null;
    if (s?.sub === sub && s.de > 0) return s.de;
  } catch {}
  const de = inceputSub(await getSub(sub));
  if (de) await q("INSERT INTO settings (account, key, value) VALUES (?, 'stripe-inceput', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [email, JSON.stringify({ sub, de })]);
  return de;
}

/** Pentru Setări: până în ce zi se mai poate retrage (o clipă din ziua aceea); 0 dacă nu e cazul. */
export async function retragerePana(email: string): Promise<number> {
  const u = await findUser(email);
  if (!u?.stripe_sub || u.paid_until <= Date.now() || !stripeOn()) return 0;
  const de = await inceput(email, u.stripe_sub);
  if (!de) return 0;
  const n = ultimaZi(de);
  return nrZi(Date.now()) <= n ? clipaZilei(n) : 0;
}

export type Calcul = Pick<Retragere, "id" | "abonament" | "pornit" | "moneda" | "platit" | "folosit" | "inapoi" | "zile" | "din" | "plati"> & { pana: number };
export type Refuz = { motiv: "fara" | "apple" | "oprit" | "trecut"; pana?: number };

type Factura = {
  id: string;
  created: number;
  currency: string;
  amount_paid: number;
  /** Rândurile facturii: fiecare cu perioada plătită (secunde). */
  lines?: { data?: { period?: { start?: number; end?: number } | null }[] } | null;
  payment_intent?: string | { id: string } | null;
  charge?: string | { id: string } | null;
};
type Rambursare = { id: string; amount: number; status: string | null; metadata?: Record<string, string> | null };
const idul = (v?: string | { id: string } | null) => (typeof v === "string" ? v : v?.id);
const tinta = (p: Plata) => (p.pi ? { payment_intent: p.pi } : p.ch ? { charge: p.ch } : null);
const bune = (r: { data: Rambursare[] }) => r.data.filter((x) => x.status !== "failed" && x.status !== "canceled");

/** Plata facturii: câmpul vechi (payment_intent / charge) sau lista de plăți, după versiunea API-ului din cont. */
async function plataFacturii(f: Factura): Promise<Pick<Plata, "pi" | "ch">> {
  const pi = idul(f.payment_intent);
  if (pi) return { pi };
  const ch = idul(f.charge);
  if (ch) return { ch };
  const l = await stripe<{ data: { payment?: { payment_intent?: string | { id: string }; charge?: string | { id: string } } }[] }>("GET", "invoice_payments", { invoice: f.id, status: "paid", limit: 1 });
  const p = l.data[0]?.payment;
  return { pi: idul(p?.payment_intent), ch: idul(p?.charge) };
}

/** Ce primește înapoi dacă declarația e trimisă la clipa `la`. Banii și datele vin direct din Stripe. */
export async function calcul(email: string, la = Date.now(), u?: User | null): Promise<Calcul | Refuz> {
  u ??= await findUser(email);
  if (!u?.stripe_sub || !stripeOn()) {
    const a = await stareaApple(email).catch(() => null);
    return { motiv: a && a.pana > Date.now() ? "apple" : "fara" };
  }
  const sub = await getSub(u.stripe_sub);
  if (!["active", "trialing", "past_due"].includes(sub.status)) return { motiv: "oprit" };
  const pornit = inceputSub(sub);
  // cererea e mai veche decât abonamentul de acum: era pentru altul, care s-a terminat
  if (la < pornit) return { motiv: "oprit" };
  const ultima = ultimaZi(pornit);
  if (nrZi(la) > ultima) return { motiv: "trecut", pana: clipaZilei(ultima) };
  const sfarsit = (sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? 0) * 1000;
  const azi = nrZi(la);
  /** Zilele folosite și zilele plătite cu o factură. Ziua retragerii se numără; o plată luată după retragere se dă înapoi toată. */
  const zilele = (f?: Factura) => {
    const de = nrZi(Math.max(pornit, (f?.created ?? 0) * 1000));
    // sfârșitul lunii plătite cu factura asta (nu al celei de acum, dacă abonamentul s-a reînnoit între timp)
    const pana = Math.max(0, ...(f?.lines?.data ?? []).map((l) => (l.period?.end ?? 0) * 1000)) || sfarsit;
    const din = Math.max(1, nrZi(pana) - de);
    return { din, zile: Math.min(din, Math.max(0, azi - de + 1)) };
  };
  const facturi = (await stripe<{ data: Factura[] }>("GET", "invoices", { subscription: sub.id, status: "paid", limit: 100 })).data.filter((f) => f.amount_paid > 0);
  const plati = await Promise.all(
    facturi.map(async (f): Promise<Plata & { ramas: number }> => {
      const p: Plata = { factura: f.id, ...(await plataFacturii(f)), platit: f.amount_paid, inapoi: 0 };
      const t = tinta(p);
      // ce s-a dat deja înapoi de mână, din Stripe, nu se mai dă o dată
      const dat = t ? bune(await stripe<{ data: Rambursare[] }>("GET", "refunds", { ...t, limit: 100 })).reduce((s, x) => s + x.amount, 0) : 0;
      const { zile, din } = zilele(f);
      const ramas = Math.max(0, f.amount_paid - dat);
      return { ...p, ...(dat ? { dat } : {}), ramas, inapoi: Math.max(0, ramas - Math.round((f.amount_paid * zile) / din)) };
    }),
  );
  const platit = plati.reduce((s, p) => s + p.ramas, 0);
  const inapoi = plati.reduce((s, p) => s + p.inapoi, 0);
  return {
    id: sub.id,
    abonament: planulSub(sub) ?? (u.pro === 1 ? "pro" : "fulger"),
    pornit,
    pana: clipaZilei(ultima),
    moneda: facturi[0]?.currency ?? "ron",
    platit,
    folosit: platit - inapoi,
    inapoi,
    ...zilele(facturi.reduce<Factura | undefined>((a, f) => (a && a.created <= f.created ? a : f), undefined)),
    plati: plati.map(({ ramas: _, ...p }) => p),
  };
}

// ---------- Retragerea ----------

type Om = { nume: string; email: string; en: boolean };

/** Omul din cont apasă „Confirmați retragerea”. A doua apăsare găsește declarația deja scrisă și o arată pe aceea. */
export async function retrage(cont: string, om: Om, origin: string, o: { cand?: number; cum?: Retragere["cum"] } = {}): Promise<Retragere | Refuz> {
  const u = await findUser(cont);
  const veche = u?.stripe_sub ? await citeste(u.stripe_sub) : null;
  if (veche) return termina(veche, origin);
  const cand = o.cand ?? Date.now();
  const c = await calcul(cont, cand, u);
  if ("motiv" in c) return c;
  const { pana: _, ...bani } = c;
  return porneste({ ...bani, ...om, cont, cand, cum: o.cum ?? "cont", stare: "lucru" }, origin);
}

const REIA = "/api/plata/retragere/reia";
/** Peste cât timp mai încercăm ce n-a mers (secunde). */
const PAUZE = [120, 600, 3600, 6 * 3600, 12 * 3600, 24 * 3600, 24 * 3600];
/** Cât ține o încercare rezervată, ca să nu lucreze doi la aceeași retragere. */
const REZERVAT = 90_000;

/** Plasa de siguranță: peste 5 minute terminăm retragerea dacă serverul a căzut la jumătate. Dacă s-a făcut tot (sau nu s-a scris nimic), nu face nimic. */
const plasa = (id: string, origin: string) => publishLater(origin + REIA, { id, plasa: true }, 300).catch((err) => console.error(`Retragere ${id}, plasa:`, err));

/** Scrie declarația și face pașii. Plasa se pune înainte: dacă răspunsul bazei de date se pierde pe drum, tot se termină. */
async function porneste(r: Retragere, origin: string): Promise<Retragere> {
  await plasa(r.id, origin);
  await noteaza(r).catch(async (err) => {
    if (!(await citeste(r.id).catch(() => null))) throw err;
  });
  return termina(r, origin);
}

/** Declarația e deja scrisă: dacă baza de date nu răspunde chiar acum, omul o vede primită, iar pașii îi face plasa. */
const termina = async (r: Retragere, origin: string) => (await continua(r.id, origin).catch((err) => (console.error(`Retragere ${r.id}:`, err), null))) ?? r;

/** Mai e de lucru la ea și cineva o ține rezervată (lucrează chiar acum sau a căzut la jumătate). */
export const rezervata = (r: Retragere) => (r.stare === "lucru" || r.stare === "verificare") && (r.lucru ?? 0) > Date.now();

/** Face pașii rămași. Sigur de chemat oricând și de oricâte ori. `dinPlasa`: doar dacă nu e deja în reluările obișnuite. */
export async function continua(id: string, origin: string, dinPlasa = false): Promise<Retragere | null> {
  const acum = Date.now();
  const [luat] = await q<{ value: string }>(
    "UPDATE settings SET value = json_set(value, '$.lucru', ?) WHERE account = ? AND key = ? AND json_extract(value, '$.stare') IN ('lucru', 'verificare') AND COALESCE(json_extract(value, '$.lucru'), 0) < ? AND (? = 0 OR json_extract(value, '$.eroare') IS NULL OR json_extract(value, '$.lucru') IS NOT NULL OR json_extract(value, '$.nereluata') = 1) RETURNING value",
    [acum + REZERVAT, CONT, id, acum, dinPlasa ? 1 : 0],
  );
  if (!luat) return citeste(id);
  const r = JSON.parse(luat.value) as Retragere;
  const necazuri: string[] = [];
  const pas = async (nume: string, f: () => Promise<unknown>) => {
    try {
      await f();
      await scrie(r);
      return true;
    } catch (err) {
      console.error(`Retragere ${id}, ${nume}:`, err);
      necazuri.push(`${nume}: ${err instanceof Error ? err.message : err}`);
      return false;
    }
  };

  if (r.stare === "lucru") {
    if (!r.oprit)
      await pas("oprirea abonamentului", async () => {
        await stripe("DELETE", `subscriptions/${r.id}`).catch((err) => {
          if (!/No such subscription|canceled/i.test(String(err))) throw err;
        });
        r.oprit = true;
      });
    for (const p of r.plati)
      if (p.inapoi > 0 && !p.refund)
        await pas("banii înapoi", async () => {
          const t = tinta(p);
          if (!t) throw new Error(`nu găsesc plata facturii ${p.factura}`);
          const date = bune(await stripe<{ data: Rambursare[] }>("GET", "refunds", { ...t, limit: 100 }));
          // făcută deja într-o încercare la care n-a mai ajuns răspunsul?
          const facuta = date.find((x) => x.metadata?.retragere === r.id);
          // dată de tine, din Stripe, după ce s-a retras? Atunci dăm doar ce mai lipsește
          const deMana = date.filter((x) => x.metadata?.retragere !== r.id).reduce((s, x) => s + x.amount, 0) - (p.dat ?? 0);
          if (!facuta && deMana >= p.inapoi) {
            p.refund = "manual";
            return;
          }
          const d =
            facuta ??
            (await stripe<Rambursare>("POST", "refunds", { ...t, amount: p.inapoi - Math.max(0, deMana), reason: "requested_by_customer", metadata: { retragere: r.id } }, `retragere-${r.id}-${p.factura}-${r.incercari ?? 0}`));
          if (d.status === "failed" || d.status === "canceled") throw new Error(`Stripe n-a putut trimite banii (${d.status})`);
          p.refund = d.id;
        });
    if (r.oprit && !r.inchis)
      await pas("închiderea accesului", async () => {
        const u = await findUser(r.cont);
        // cont șters sau cu alt abonament între timp: nu-i umblăm la acces
        if (u?.stripe_sub === r.id) {
          const a = await stareaApple(r.cont);
          await setPaid(r.cont, null, null, a && a.pana > Date.now() ? a.pana : 0);
          await potrivestePro(r.cont, { sub: { id: r.id, status: "canceled", customer: "", metadata: { plan: r.abonament } } });
          await inchideCereri(r).catch((err) => console.error(`Retragere ${id}, cererile:`, err));
        }
        r.inchis = true;
      });
  }
  if (!r.mail)
    await pas("emailul de confirmare", async () => {
      const trimis = r.stare === "verificare" ? await cerereEmail(r) : await retragereEmail(r);
      if (!trimis) throw new Error("emailul nu e pornit pe server");
      r.mail = true;
    });

  if (necazuri.length) {
    r.eroare = necazuri.join(" · ").slice(0, 500);
    const pauza = PAUZE[r.incercari ?? 0];
    r.incercari = (r.incercari ?? 0) + 1;
    delete r.nereluata;
    if (pauza)
      await publishLater(origin + REIA, { id }, pauza).catch((err) => {
        console.error(`Retragere ${id}, reluarea:`, err);
        r.nereluata = 1;
      });
  } else {
    delete r.eroare;
    delete r.nereluata;
    if (r.stare === "lucru") r.stare = "gata";
  }
  const pana = r.lucru;
  delete r.lucru;
  await scrie(r).catch((err) => {
    console.error(`Retragere ${id}, starea:`, err);
    // în baza de date a rămas rezervată: cine a chemat-o vede asta și o reia
    if (r.stare === "gata") r.stare = "lucru";
    r.lucru = pana;
  });
  return r;
}

/** Cererile trimise de același om de pe pagina fără cont, din ziua retragerii sau de după: nu mai au ce aștepta. Una mai veche rămâne la admin: poate i se cuvine mai mult. */
async function inchideCereri(r: Retragere) {
  const rows = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND json_extract(value, '$.stare') = 'verificare' AND json_extract(value, '$.cont') = ?", [CONT, r.cont]);
  const ale = rows.map((x) => JSON.parse(x.value) as Retragere).filter((c) => nrZi(c.cand) >= nrZi(r.cand));
  await Promise.all(ale.map((c) => q("UPDATE settings SET value = json_set(value, '$.stare', 'gata') WHERE account = ? AND key = ?", [CONT, c.id])));
}

/**
 * Îi spune proprietarului: o dată când s-a terminat (sau a venit o cerere de verificat), o dată dacă ceva nu merge
 * și încă o dată dacă nu mai încercăm singuri. Întâi notăm că îi scriem, ca două cereri deodată să nu-i scrie de două ori.
 */
export async function anunta(r: Retragere) {
  // încă se lucrează la ea (anunță cine termină) sau ai închis-o tu din admin
  if ((r.stare === "lucru" && !r.eroare) || r.stare === "inchisa") return;
  const renunt = !!r.eroare && (r.incercari ?? 0) > PAUZE.length;
  const ce = !r.eroare ? "gata" : renunt ? "renunt" : "problema";
  const inainte = ce === "problema" ? ["problema", "renunt", "gata"] : [ce];
  try {
    const luat = await q<{ key: string }>(
      `UPDATE settings SET value = json_set(value, '$.anunt', ?) WHERE account = ? AND key = ? AND COALESCE(json_extract(value, '$.anunt'), '') NOT IN (${inainte.map(() => "?").join(", ")}) RETURNING key`,
      [ce, CONT, r.id, ...inainte],
    );
    if (!luat.length) return;
    const [inv] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'invitat-rasplatit'", [r.cont]).catch(() => []);
    await anuntRetragere(r, renunt, inv?.value ?? "");
  } catch (err) {
    console.error(`Retragere ${r.id}, anunțul:`, err);
  }
}

// ---------- Pagina fără cont (fulger.app/retragere) ----------

const LIMITE = { ip: 5, email: 2, toate: 100 } as const;
const LIMITA = "retrageri-limita";

/** Numără cererile de azi. false dacă s-a trecut de limită (ca pagina să nu poată fi folosită la trimis emailuri în masă). */
async function ia(ce: string, cate: number): Promise<boolean> {
  const rows = await q<{ value: string }>(
    "INSERT INTO settings (account, key, value) VALUES (?, ?, '1') ON CONFLICT (account, key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT) WHERE CAST(value AS INTEGER) < ? RETURNING value",
    [LIMITA, `${nrZi(Date.now())}|${ce}`, cate],
  );
  return rows.length > 0;
}

/** Șterge declarațiile mai vechi decât spune Politica de confidențialitate și numărătoarea din zilele trecute. */
const curata = () =>
  Promise.all([
    q("DELETE FROM settings WHERE account = ? AND key NOT LIKE ?", [LIMITA, `${nrZi(Date.now())}|%`]),
    q("DELETE FROM settings WHERE account = ? AND json_extract(value, '$.cand') < ?", [CONT, Date.now() - PASTRARE]),
  ]).catch(() => {});

/** Cererea de pe pagina publică: o notăm și confirmăm primirea. Nu spunem nimic despre cont; o verifică adminul. */
export async function cerere(om: Om & { abonament: Abonament }, amprentaIp: string, origin: string): Promise<Retragere | null> {
  await curata();
  // „ana+1@…” ajunge tot la „ana@…”: aceeași limită
  if (!(await ia(`ip:${amprentaIp}`, LIMITE.ip)) || !(await ia(`email:${om.email.replace(/\+[^@]*@/, "@")}`, LIMITE.email)) || !(await ia("toate", LIMITE.toate))) return null;
  const r: Retragere = {
    id: `c_${crypto.randomUUID()}`,
    cum: "pagina",
    stare: "verificare",
    cont: om.email,
    ...om,
    pornit: 0,
    cand: Date.now(),
    moneda: "ron",
    platit: 0,
    folosit: 0,
    inapoi: 0,
    zile: 0,
    din: 0,
    plati: [],
  };
  return porneste(r, origin);
}

/** Pentru admin: cererile de verificat (cu ce ar primi omul înapoi) și cele la care ceva încă nu merge. */
export async function deRezolvat(): Promise<{ r: Retragere; c: Calcul | Refuz | null }[]> {
  void curata();
  const rows = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND json_extract(value, '$.stare') IN ('verificare', 'lucru') ORDER BY json_extract(value, '$.stare') = 'lucru' DESC, json_extract(value, '$.cand') LIMIT 20", [CONT]);
  return Promise.all(
    rows.map(async (x) => {
      const r = JSON.parse(x.value) as Retragere;
      return { r, c: r.stare === "verificare" ? await calcul(r.cont, r.cand).catch(() => null) : null };
    }),
  );
}

/** S-a oprit la jumătate și n-o mai termină nimeni: nici cine a pornit-o, nici plasa de siguranță. */
export const parasita = (r: Retragere) => r.stare === "lucru" && !r.eroare && (r.lucru ?? 0) < Date.now() && r.cand < Date.now() - 10 * 60_000;

/** Adminul confirmă o cerere de pe pagina fără cont (se face ca din cont, cu data declarației), o închide sau reia una blocată. */
export async function rezolva(id: string, ce: "confirma" | "inchide" | "reia", origin: string): Promise<Retragere | Refuz | { motiv: "pornit" | "acum" } | null> {
  const r = await citeste(id);
  if (!r) return null;
  if (ce === "reia") return continua(id, origin);
  if (ce === "inchide" && r.stare === "lucru") {
    // rezolvată de mână; dar abonamentul și accesul trebuie să fie oprite, ca să nu mai plătească
    if (!r.oprit || !r.inchis) return { motiv: "pornit" };
    if ((r.lucru ?? 0) > Date.now()) return { motiv: "acum" };
    await q("UPDATE settings SET value = json_remove(json_set(value, '$.stare', 'inchisa'), '$.eroare', '$.lucru') WHERE account = ? AND key = ?", [CONT, id]);
    return { ...r, stare: "inchisa", eroare: undefined };
  }
  if (r.stare !== "verificare") {
    // confirmată deja: arătăm cum stă retragerea pornită din ea, nu cererea
    const sub = ce === "confirma" ? (await findUser(r.cont))?.stripe_sub : null;
    return (sub && (await citeste(sub))) || r;
  }
  if (ce === "confirma") {
    const f = await retrage(r.cont, { nume: r.nume, email: r.email, en: r.en }, origin, { cand: r.cand, cum: "pagina" });
    if ("motiv" in f) return f;
    await q("UPDATE settings SET value = json_set(value, '$.stare', 'gata') WHERE account = ? AND key = ?", [CONT, id]);
    return f;
  }
  await q("UPDATE settings SET value = json_set(value, '$.stare', 'inchisa') WHERE account = ? AND key = ?", [CONT, id]);
  return { ...r, stare: "inchisa" };
}
