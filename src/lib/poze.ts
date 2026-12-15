import "server-only";
import { q } from "./d1";

/** Câte poze poate trimite pe zi: Fulger 5, Fulger Pro 30. */
export const LIMITA_POZE = { fulger: 5, pro: 30 } as const;
export const limitaPoze = (pro: boolean) => (pro ? LIMITA_POZE.pro : LIMITA_POZE.fulger);
/** Cel mult atâtea poze într-un singur mesaj. */
export const POZE_PE_MESAJ = 4;

/** Ziua de azi, după ora României (limita se reface la miezul nopții). */
export const ziua = (now = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const OK = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
/** O poză are cel mult ~2,5 MB în base64 (telefonul o micșorează înainte, de obicei sub 400 KB). */
const MAX = 2_500_000;

/** Pozele valide dintr-un mesaj (data URL), cel mult POZE_PE_MESAJ. */
export function cleanImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is string => typeof x === "string" && x.length <= MAX && OK.test(x)).slice(0, POZE_PE_MESAJ);
}

/** Câte poze a trimis azi. */
export async function pozeAzi(account: string): Promise<number> {
  const [r] = await q<{ n: number }>("SELECT n FROM poze_zi WHERE account = ? AND zi = ?", [account, ziua()]).catch(() => []);
  return Number(r?.n) || 0;
}

/** Ia `cate` poze din limita de azi. false dacă nu mai are destule. */
export async function iaPoze(account: string, cate: number, pro: boolean): Promise<boolean> {
  const lim = limitaPoze(pro);
  if (cate > lim) return false;
  const rows = await q<{ n: number }>(
    "INSERT INTO poze_zi (account, zi, n) VALUES (?, ?, ?) ON CONFLICT(account, zi) DO UPDATE SET n = n + excluded.n WHERE n + excluded.n <= ? RETURNING n",
    [account, ziua(), cate, lim],
  );
  return rows.length > 0;
}

/** Dă înapoi pozele, dacă răspunsul n-a mers deloc. */
export async function daInapoiPoze(account: string, cate: number) {
  await q("UPDATE poze_zi SET n = MAX(0, n - ?) WHERE account = ? AND zi = ?", [cate, account, ziua()]).catch(() => {});
}
