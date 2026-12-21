import "server-only";
import { q } from "./d1";
import { isPro } from "./conturi";
import { inceput } from "./consum";
import { secundeApel } from "./apel";

// Bugetul lunar de AI al fiecărui cont, invizibil: omul obișnuit nu ajunge la el.
// Cine trece de el primește un mesaj că Fulger revine luna viitoare (sau trece pe Pro).
// Proprietarul („eu”) n-are limită.

export const BUGET_USD = { fulger: 3, pro: 10 } as const;
/** Câte apeluri vocale pe zi (Pro: oricâte, în limita minutelor lunii; proprietarul: fără limită). */
export const APELURI_PE_ZI = { fulger: 5 } as const;
/** Minute de apel vocal pe lună (proprietarul: fără limită). Apelurile le plătim separat, pe minut. */
export const MINUTE_APEL_LUNA = { fulger: 10, pro: 30 } as const;

/** Mesajul când s-au terminat minutele de apel ale lunii. */
export function mesajMinute(pro: boolean): string {
  const data = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long" }).format(new Date(lunaViitoare()));
  return pro
    ? `Ai vorbit cele ${MINUTE_APEL_LUNA.pro} de minute de apel ale lunii. Poți suna iar pe ${data}. În chat vorbim în continuare.`
    : `Ai vorbit cele ${MINUTE_APEL_LUNA.fulger} minute de apel ale lunii. Cu Fulger Pro ai ${MINUTE_APEL_LUNA.pro} de minute, altfel poți suna iar pe ${data}. În chat vorbim în continuare.`;
}

/** Câte apeluri vocale a pornit azi contul. */
export async function apeluriAzi(account: string): Promise<number> {
  const [r] = await q<{ n: number }>("SELECT COUNT(*) AS n FROM consum_ai WHERE cine = ? AND ce LIKE 'Apel vocal%' AND ts >= ?", [account, inceput(false)]).catch(() => [{ n: 0 }]);
  return Number(r?.n ?? 0);
}

export type Buget = { cheltuit: number; buget: number; peste: boolean; revine: number; pro: boolean };

/** Prima zi a lunii viitoare, ora României (ms). */
function lunaViitoare(): number {
  const l = new Date(inceput(true) + 40 * 86_400_000);
  const off = Date.parse(l.toLocaleString("en-US", { timeZone: "Europe/Bucharest" })) - Date.parse(l.toLocaleString("en-US", { timeZone: "UTC" }));
  const b = new Date(l.getTime() + off);
  return Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 1) - off;
}

export async function stareBuget(account: string, pro?: boolean): Promise<Buget> {
  const isP = pro ?? (account !== "eu" && (await isPro(account)));
  const buget = isP ? BUGET_USD.pro : BUGET_USD.fulger;
  if (account === "eu") return { cheltuit: 0, buget: Infinity, peste: false, revine: 0, pro: isP };
  const [r] = await q<{ s: number }>("SELECT COALESCE(SUM(usd), 0) AS s FROM consum_ai WHERE cine = ? AND ts >= ?", [account, inceput(true)]).catch(() => [{ s: 0 }]);
  const cheltuit = Number(r?.s ?? 0);
  return { cheltuit, buget, peste: cheltuit >= buget, revine: lunaViitoare(), pro: isP };
}

/** Bugetul tuturor conturilor, luna asta (pentru admin). */
export async function cheltuitLuna(): Promise<Map<string, number>> {
  const rows = await q<{ cine: string; s: number }>("SELECT cine, SUM(usd) AS s FROM consum_ai WHERE ts >= ? GROUP BY cine", [inceput(true)]).catch(() => []);
  return new Map(rows.map((r) => [r.cine, Number(r.s)]));
}

export function mesajBuget(b: Buget): string {
  const data = new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long" }).format(new Date(b.revine));
  return b.pro
    ? `Ai vorbit foarte mult cu Fulger luna asta și ai ajuns la limita lunii. Fulger revine pe ${data}.`
    : `Ai vorbit mult cu Fulger luna asta. Treci pe Fulger Pro ca să continui acum, sau Fulger revine pe ${data}.`;
}

/** Câte secunde de apel mai are contul luna asta (proprietarul: fără limită) și dacă vorbește acum în alt apel. */
export async function secundeRamase(account: string, pro: boolean): Promise<{ ramas: number; deschis: boolean }> {
  if (account === "eu") return { ramas: Infinity, deschis: false };
  const limita = (pro ? MINUTE_APEL_LUNA.pro : MINUTE_APEL_LUNA.fulger) * 60;
  const { secunde, deschis } = await secundeApel(account, inceput(true));
  return { ramas: Math.max(0, limita - secunde), deschis };
}
