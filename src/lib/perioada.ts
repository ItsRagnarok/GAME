import "server-only";
import { inceput } from "./consum";
import { q } from "./d1";

// Luna fiecărui cont, de la plată la plată: cine a plătit pe 12 are limita lui până pe 12 luna viitoare, apoi se ia de la zero.
// Cine n-are un abonament plătit (proprietarul, accesul cadou, contul de verificare) merge pe luna din calendar.

const ZI = 86_400_000;
export type Perioada = { de: number; pana: number; /** Câte zile are, 28–31: porția unei zile e limita împărțită la ele. */ zile: number };

/** Prima zi a lunii viitoare, ora României (ms). */
export function lunaViitoare(): number {
  const l = new Date(inceput(true) + 40 * ZI);
  const off = Date.parse(l.toLocaleString("en-US", { timeZone: "Europe/Bucharest" })) - Date.parse(l.toLocaleString("en-US", { timeZone: "UTC" }));
  const b = new Date(l.getTime() + off);
  return Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 1) - off;
}

/** Cu `n` luni mai târziu (sau mai devreme), aceeași zi și oră; 31 devine ultima zi a unei luni mai scurte. */
export function peste(ms: number, n: number): number {
  const d = new Date(ms), zi = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(zi, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

const fa = (de: number, pana: number): Perioada => ({ de, pana, zile: Math.min(31, Math.max(28, Math.round((pana - de) / ZI))) });
export const lunaCalendar = (): Perioada => fa(inceput(true), lunaViitoare());

export type RandPerioada = { email: string; stripe_sub: string | null; paid_until: number; apple: string | null };
const COLOANE = "u.email, u.stripe_sub, u.paid_until, (SELECT value FROM settings WHERE account = u.email AND key = 'apple-abonament') AS apple";

/** Perioada plătită acum, din ce știm despre abonament. */
export function dinRand(r: RandPerioada | undefined, acum = Date.now()): Perioada {
  if (!r) return lunaCalendar();
  let pana = 0;
  try {
    const a = JSON.parse(r.apple ?? "null") as { pana?: number; mediu?: string } | null;
    // Sandbox (TestFlight, verificarea Apple): acolo o „lună” ține minute sau o zi, deci mergem pe calendar.
    if (a && (a.pana ?? 0) > acum) {
      if (a.mediu !== "Production") return lunaCalendar();
      pana = a.pana!;
    }
  } catch {}
  // Pe site, paid_until are o zi în plus (cât Stripe mai încearcă plata): vezi paidUntilOf.
  if (!pana && r.stripe_sub && r.paid_until > acum) pana = r.paid_until - ZI;
  if (!pana) return lunaCalendar();
  // în ziua în plus a început deja luna nouă
  if (pana <= acum) return fa(pana, peste(pana, 1));
  return fa(peste(pana, -1), pana);
}

/** Ținută minte un minut: o cere fiecare mesaj. */
const stiute = new Map<string, { p: Perioada; la: number }>();
export async function perioada(account: string): Promise<Perioada> {
  if (account === "eu") return lunaCalendar();
  const s = stiute.get(account);
  if (s && Date.now() - s.la < 60_000 && s.p.pana > Date.now()) return s.p;
  try {
    const [r] = await q<RandPerioada>(`SELECT ${COLOANE} FROM users u WHERE u.email = ?`, [account]);
    const p = dinRand(r);
    if (stiute.size > 2000) stiute.clear();
    stiute.set(account, { p, la: Date.now() });
    return p;
  } catch (err) {
    console.error("Perioada:", err);
    return s?.p ?? lunaCalendar();
  }
}

/** Conturile a căror lună nu e cea din calendar (pentru admin). */
export async function perioadeProprii(): Promise<Map<string, Perioada>> {
  const rows = await q<RandPerioada>(`SELECT ${COLOANE} FROM users u WHERE u.paid_until > ?`, [Date.now()], 6000).catch(() => []);
  const cal = lunaCalendar().de;
  return new Map(rows.map((r) => [r.email.toLowerCase(), dinRand(r)] as const).filter(([, p]) => p.de !== cal));
}
