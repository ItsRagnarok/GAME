// Retragerea din contract: calendarul celor 14 zile și felul în care scriem banii și datele.
// Fără nimic de server aici: îl folosesc și ecranul din aplicație, și emailurile.

const TZ = "Europe/Bucharest";
const ZI = 86_400_000;

export type Abonament = "fulger" | "pro";
export const numeAbonament = (a: Abonament) => (a === "pro" ? "Fulger Pro" : "Fulger");

/** Numărul zilei (de la 1 ianuarie 1970), după calendarul României. */
export const nrZi = (ms: number) => Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms)}T00:00:00Z`) / ZI;

/** Paștele ortodox (calendarul gregorian), ca număr de zi. */
function paste(an: number) {
  const d = (19 * (an % 19) + 15) % 30;
  const e = (2 * (an % 4) + 4 * (an % 7) - d + 34) % 7;
  return Date.UTC(an, Math.floor((d + e + 114) / 31) - 1, ((d + e + 114) % 31) + 1 + 13) / ZI;
}
/** Sărbătorile legale cu dată fixă (lună-zi). */
const FIXE = ["1-1", "1-2", "1-6", "1-7", "1-24", "5-1", "6-1", "8-15", "11-30", "12-1", "12-25", "12-26"];
function nelucratoare(n: number) {
  const d = new Date(n * ZI);
  if (d.getUTCDay() === 0 || d.getUTCDay() === 6 || FIXE.includes(`${d.getUTCMonth() + 1}-${d.getUTCDate()}`)) return true;
  // Vinerea Mare, Paștele și Rusaliile
  return [-2, 0, 1, 49, 50].includes(n - paste(d.getUTCFullYear()));
}

/**
 * Ultima zi în care se poate retrage: a 14-a zi după prima plată, toată ziua. Dacă e zi liberă, termenul trece
 * la următoarea zi lucrătoare (Regulamentul 1182/71, articolul 3 alineatul 4).
 */
export function ultimaZi(prima: number) {
  let n = nrZi(prima) + 14;
  while (nelucratoare(n)) n++;
  return n;
}
/** O clipă din mijlocul zilei `n`, ca să o putem scrie ca dată. */
export const clipaZilei = (n: number) => n * ZI + ZI / 2;

/** În cât timp dăm banii înapoi: 14 zile de la declarație. */
export const termenBani = (cand: number) => cand + 14 * ZI;

const LOC = (en: boolean) => (en ? "en-US" : "ro-RO");
/** „4 ianuarie” sau „4 ianuarie 2027”. */
export const dataText = (ms: number, en = false, an = true) => new Date(ms).toLocaleDateString(LOC(en), { timeZone: TZ, day: "numeric", month: "long", ...(an ? { year: "numeric" } : {}) });
export const oraText = (ms: number, en = false) => new Date(ms).toLocaleTimeString(LOC(en), { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
export function baniText(bani: number, moneda = "ron", en = false) {
  const n = (bani / 100).toLocaleString(LOC(en), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return moneda.toLowerCase() === "ron" ? `${n} lei` : `${n} ${moneda.toUpperCase()}`;
}
/** „4 zile folosite din 31”. */
export function zileText(zile: number, din: number, en = false) {
  if (en) return `${zile} ${zile === 1 ? "day" : "days"} used out of ${din}`;
  return zile === 1 ? `O zi folosită din ${din}` : `${zile} ${zile % 100 >= 1 && zile % 100 < 20 ? "" : "de "}zile folosite din ${din}`;
}
/** Declarația, cu cuvintele omului (merge în email, ca dovadă). */
export const declaratia = (a: Abonament, pornit: number, en = false) =>
  en
    ? `I withdraw from the contract for the ${numeAbonament(a)} subscription${pornit ? `, started on ${dataText(pornit, true)}` : ""}.`
    : `Mă retrag din contractul pentru abonamentul ${numeAbonament(a)}${pornit ? `, pornit pe ${dataText(pornit)}` : ""}.`;

/** Numele: doar litere, spații, liniuțe, apostrof și punct de inițială. Fără linkuri, că ajunge într-un email. */
export function numeCurat(v: unknown): string {
  const s = typeof v === "string" ? v.normalize("NFC").replace(/\s+/g, " ").trim() : "";
  return s.length <= 80 && /^\p{L}[\p{L}\p{M} .'’-]+$/u.test(s) && !/\.\S/.test(s) ? s : "";
}
