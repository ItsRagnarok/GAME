import "server-only";
import { q } from "./d1";
import { isPro } from "./conturi";
import { inceput } from "./consum";
import { secundeApel } from "./apel";
import { eInDemo } from "./demo";
import { lunaCalendar, perioada, perioadeProprii } from "./perioada";
import { PRET } from "./preturi";
import { potrivestePro } from "./pro";
import { baniSub, getSub, planulSub, stripeOn } from "./stripe";

// Bugetul lunar de AI al fiecărui cont, invizibil: omul obișnuit nu ajunge la el.
// Luna merge de la plată la plată (perioada.ts). Cine trece de el primește un mesaj că Fulger revine la următoarea plată (sau trece pe Pro).
// Proprietarul („eu”) n-are limită.

export const BUGET_USD = { fulger: 3, pro: 10 } as const;
/** Pentru cine plătește prețul de acum (site sau App Store). Prețul de lansare și accesul cadou rămân la BUGET_USD. */
export const BUGET_USD_NOU = { fulger: 8, pro: 25 } as const;
/** Câte apeluri vocale pe zi (Pro: oricâte, în limita minutelor lunii; proprietarul: fără limită). */
export const APELURI_PE_ZI = { fulger: 5 } as const;
/** Minute de apel vocal pe lună (proprietarul: fără limită). Apelurile le plătim separat, pe minut. */
export const MINUTE_APEL_LUNA = { fulger: 10, pro: 30 } as const;

/** Mesajul când s-au terminat minutele de apel ale lunii. */
export function mesajMinute(pro: boolean, revine: number): string {
  const data = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long" }).format(new Date(revine));
  return pro
    ? `Ai vorbit cele ${MINUTE_APEL_LUNA.pro} de minute de apel ale lunii. Poți suna iar pe ${data}. În chat vorbim în continuare.`
    : `Ai vorbit cele ${MINUTE_APEL_LUNA.fulger} minute de apel ale lunii. Cu Fulger Pro ai ${MINUTE_APEL_LUNA.pro} de minute, altfel poți suna iar pe ${data}. În chat vorbim în continuare.`;
}

/** Câte apeluri vocale a pornit azi contul. */
export async function apeluriAzi(account: string): Promise<number> {
  const [r] = await q<{ n: number }>("SELECT COUNT(*) AS n FROM consum_ai WHERE cine = ? AND ce LIKE 'Apel vocal%' AND ts >= ?", [account, inceput(false)]).catch(() => [{ n: 0 }]);
  return Number(r?.n ?? 0);
}

/** ultim: când a plecat ultima cerere de chat a contului, luna asta (0: niciuna sau nu știm); ultimOra: partea omului a plecat atunci cu cache de o oră. */
export type Buget = { cheltuit: number; buget: number; peste: boolean; revine: number; pro: boolean; ultim: number; ultimOra: boolean };

type Platitor = { email: string; stripe_sub: string | null; apple: string | null; stripe: string | null };
/** Conturile plătite acum, cu ce știm despre abonament: apple-plati.ts și pro.ts îl țin în settings. */
const PLATITORI =
  "SELECT u.email, u.stripe_sub, (SELECT value FROM settings WHERE account = u.email AND key = 'apple-abonament') AS apple, (SELECT value FROM settings WHERE account = u.email AND key = 'stripe-abonament') AS stripe FROM users u WHERE u.paid_until > ?";

function json<T>(s: string | null): T | null {
  try {
    return JSON.parse(s ?? "null") as T | null;
  } catch {
    return null;
  }
}

const ePretNou = (bani: number, pro: boolean) => bani >= PRET[pro ? "pro" : "fulger"];

/** Plătește prețul nou? În App Store da, mereu; pe site, după suma abonamentului (null: n-o știm). */
function laPretNou(r: Platitor): boolean | null {
  if ((json<{ pana?: number }>(r.apple)?.pana ?? 0) > Date.now()) return true;
  const s = json<{ sub?: string; plan?: string | null; bani?: number }>(r.stripe);
  if (!s || s.sub !== r.stripe_sub || typeof s.bani !== "number") return null;
  return ePretNou(s.bani, s.plan === "pro");
}

/** Limita lunii, în dolari. */
export const limitaLunii = (pro: boolean, mare: boolean) => (mare ? BUGET_USD_NOU : BUGET_USD)[pro ? "pro" : "fulger"];

/** Conturile cu limita mare (pentru admin). */
export async function cuLimitaMare(): Promise<Set<string>> {
  const rows = await q<Platitor>(PLATITORI, [Date.now()], 6000).catch(() => []);
  return new Set(rows.filter((r) => laPretNou(r) !== false).map((r) => r.email.toLowerCase()));
}

/** Are contul limita mare? Dacă nu putem afla (baza de date sau Stripe nu răspund), da: nu oprim un om care a plătit. */
async function areLimitaMare(account: string): Promise<boolean> {
  try {
    const [r] = await q<Platitor>(`${PLATITORI} AND u.email = ?`, [Date.now(), account]);
    if (!r) return false;
    const stiut = laPretNou(r);
    if (stiut !== null || !r.stripe_sub || !stripeOn()) return stiut ?? true;
    // abonat dinainte să ținem minte suma: o cerem o dată de la Stripe și o păstrăm
    const sub = await getSub(r.stripe_sub);
    await potrivestePro(account, { sub }).catch((err) => console.error("Fulger Pro:", err));
    const bani = baniSub(sub);
    return bani === undefined || ePretNou(bani, planulSub(sub) === "pro");
  } catch (err) {
    console.error("Limita lunii:", err);
    return true;
  }
}

/** Limita la care se oprește de fapt contul. La proprietar, care n-are limită, cea de la prețul de acum: doar ca procentul să aibă un sens. */
export const limitaAdevarata = async (account: string, pro: boolean) => limitaLunii(pro, account === "eu" || (await areLimitaMare(account)));

export async function stareBuget(account: string, pro?: boolean): Promise<Buget> {
  const isP = pro ?? (account !== "eu" && (await isPro(account)));
  if (account === "eu") return { cheltuit: 0, buget: Infinity, peste: false, revine: 0, pro: isP, ultim: 0, ultimOra: false };
  const luna = await perioada(account);
  const [r] = await q<{ s: number; u: number | null; o: number | null }>(
    `SELECT COALESCE(SUM(usd), 0) AS s, MAX(CASE WHEN ce IN ('Chat','Chat Pro') THEN ts - COALESCE(ms, 0) END) AS u,
      MAX(CASE WHEN ce IN ('Chat','Chat Pro') AND det LIKE '%"cache_ora":true%' THEN ts - COALESCE(ms, 0) END) AS o
     FROM consum_ai WHERE cine = ? AND ts >= ?`,
    [account, luna.de],
  ).catch(() => [{ s: 0, u: null, o: null }]);
  const cheltuit = Number(r?.s ?? 0);
  // ce preț plătește contează abia după limita mică: până acolo nu mai întrebăm nimic la fiecare mesaj
  const mare = cheltuit >= limitaLunii(isP, false) && (await areLimitaMare(account));
  const buget = limitaLunii(isP, mare);
  return { cheltuit, buget, peste: cheltuit >= buget, revine: luna.pana, pro: isP, ultim: Number(r?.u ?? 0), ultimOra: r?.o != null && r.o === r.u };
}

/** Cât a folosit fiecare cont din luna lui, de la plată la plată (pentru admin). */
export async function cheltuitLuna(): Promise<Map<string, number>> {
  const cal = lunaCalendar().de;
  const [rows, proprii] = await Promise.all([
    q<{ cine: string; s: number }>("SELECT cine, SUM(usd) AS s FROM consum_ai WHERE ts >= ? GROUP BY cine", [cal]).catch(() => []),
    perioadeProprii(),
  ]);
  const out = new Map(rows.map((r) => [r.cine, Number(r.s)]));
  const lista = [...proprii];
  // câte 40 odată: baza primește cel mult 100 de valori într-o cerere
  await Promise.all(
    Array.from({ length: Math.ceil(lista.length / 40) }, async (_, i) => {
      const parte = lista.slice(i * 40, i * 40 + 40);
      const r = await q<{ cine: string; s: number }>(
        `SELECT cine, SUM(usd) AS s FROM consum_ai WHERE ${parte.map(() => "(cine = ? AND ts >= ?)").join(" OR ")} GROUP BY cine`,
        parte.flatMap(([cine, p]) => [cine, p.de]),
      ).catch(() => null);
      if (!r) return;
      const s = new Map(r.map((x) => [x.cine, Number(x.s)]));
      for (const [cine] of parte) out.set(cine, s.get(cine) ?? 0);
    }),
  );
  return out;
}

export function mesajBuget(b: Buget): string {
  const data = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long" }).format(new Date(b.revine));
  return b.pro
    ? `Ai vorbit foarte mult cu Fulger luna asta și ai ajuns la limita lunii. Fulger revine pe ${data}.`
    : `Ai vorbit mult cu Fulger luna asta. Treci pe Fulger Pro ca să continui acum, sau Fulger revine pe ${data}.`;
}

/** Câte secunde de apel mai are contul luna asta (proprietarul: fără limită) și dacă vorbește acum în alt apel. */
export async function secundeRamase(account: string, pro: boolean): Promise<{ ramas: number; deschis: boolean; revine: number }> {
  if (account === "eu") return { ramas: Infinity, deschis: false, revine: 0 };
  const luna = await perioada(account);
  const limita = (pro ? MINUTE_APEL_LUNA.pro : MINUTE_APEL_LUNA.fulger) * 60;
  const { secunde, deschis } = await secundeApel(account, luna.de);
  return { ramas: Math.max(0, limita - secunde), deschis, revine: luna.pana };
}

/**
 * De ce n-ar putea vorbi la telefon la ora `la`, dacă îl suni tu (null: poate). Aceleași reguli ca la pornirea apelului: altfel sună, omul răspunde și primește o eroare.
 * Bugetul și minutele se socotesc pe lună, apelurile pe zi: pentru mai târziu le are din nou.
 */
export async function deCeNuVorbeste(account: string, la = Date.now()): Promise<"demo" | "buget" | "minute" | "azi" | "altul" | null> {
  if (account === "eu") return null;
  if (await eInDemo(account)) return "demo"; // cele două apeluri din demo sunt pentru tur
  const acum = Date.now();
  const zi = (t: number) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
  if (la >= (await perioada(account)).pana) return null; // până atunci se ia de la zero
  const pro = await isPro(account).catch(() => false);
  const [b, min, azi] = await Promise.all([stareBuget(account, pro), secundeRamase(account, pro), !pro && zi(la) === zi(acum) ? apeluriAzi(account) : 0]);
  if (b.peste) return "buget";
  if (min.ramas < 60) return "minute";
  if (azi >= APELURI_PE_ZI.fulger) return "azi";
  return min.deschis && la - acum < 60_000 ? "altul" : null;
}
