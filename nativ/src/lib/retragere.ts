// Retragerea din contract în primele 14 zile, pentru abonamentele luate de pe site (serverul: /api/plata/retragere).
// Datele se scriu după ora României, iar sumele ca pe site (src/lib/retragere-text.ts), fără să depindem de limbile telefonului.
import { cere, tineSesiune } from "./api";

export type Abonament = "fulger" | "pro";
export type Bani = { email: string; abonament: Abonament; pornit: number; moneda: string; platit: number; folosit: number; inapoi: number; zile: number; din: number };
export type Facut = { email: string; abonament: Abonament; cand: number; oprit: boolean; trimis: boolean; inapoi: number; moneda: string; termen: number };
/** De ce nu se mai poate retrage (sau nu de aici). */
export type Nu = { motiv: "fara" | "apple" | "oprit" | "trecut"; pana: number };
export type Raspuns<T> = { fel: "ok"; d: T } | { fel: "nu"; nu: Nu } | { fel: "eroare"; text: string; camp?: "nume" | "email" };

const FARA_NET = "Nu m-am putut conecta. Mai încearcă.";
/** Trimisă, dar fără răspuns: poate a ajuns. A doua apăsare e sigură (serverul întoarce aceeași retragere). */
const FARA_RASPUNS = "Nu știm dacă a ajuns. Apasă din nou, nu se face de două ori.";

async function intreaba<T>(init?: { method: string; headers: Record<string, string>; body: string }): Promise<Raspuns<T>> {
  // Fără termen, o conexiune moartă ar ține omul blocat pe „Se trimite…”. Trimiterea are timp cât lucrează serverul cu plata.
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), init ? 60_000 : 15_000);
  const fara = init ? FARA_RASPUNS : FARA_NET;
  try {
    const r = await cere("/api/plata/retragere", { ...init, signal: stop.signal });
    const d = (await r.json().catch(() => null)) as (T & { motiv?: Nu["motiv"]; pana?: number; error?: string; camp?: string }) | null;
    if (r.ok && d) return { fel: "ok", d };
    if (d?.motiv) return { fel: "nu", nu: { motiv: d.motiv, pana: d.pana ?? 0 } };
    return { fel: "eroare", text: d?.error ?? fara, ...(d?.camp === "nume" || d?.camp === "email" ? { camp: d.camp } : {}) };
  } catch {
    return { fel: "eroare", text: fara };
  } finally {
    clearTimeout(t);
  }
}

/** Ce a plătit, câte zile a folosit și cât primește înapoi. */
export const citesteRetragerea = () => intreaba<Bani>();

/** „Confirmați retragerea”. A doua apăsare (fără răspuns la prima) nu face nimic de două ori: serverul întoarce aceeași retragere. */
export async function trimiteRetragerea(nume: string, email: string): Promise<Raspuns<Facut>> {
  const r = await intreaba<Facut & { sesiune?: string }>({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nume, email }) });
  // Accesul s-a schimbat: sesiunea nouă vine în răspuns.
  if (r.fel === "ok" && r.d.sesiune) await tineSesiune(r.d.sesiune);
  return r;
}

// ---------- Textele ----------

const ZI = 86_400_000;
const LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const LUNI_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Ceasul României: ora 2 iarna, 3 vara (din ultima duminică din martie până în ultima din octombrie, la 1:00 UTC). */
function local(ms: number) {
  const an = new Date(ms).getUTCFullYear();
  const duminica = (luna: number) => {
    const u = new Date(Date.UTC(an, luna + 1, 0, 1));
    return u.getTime() - u.getUTCDay() * ZI;
  };
  const vara = ms >= duminica(2) && ms < duminica(9);
  return new Date(ms + (vara ? 3 : 2) * 3600_000);
}

/** Ziua din calendarul României, ca număr: ca să știm dacă ultima zi a trecut. */
export const ziua = (ms: number) => Math.floor(local(ms).getTime() / ZI);

/** „4 ianuarie” sau „4 ianuarie 2027” (în engleză „January 4, 2027”). */
export function dataText(ms: number, en = false, an = true) {
  const d = local(ms);
  const zi = d.getUTCDate(), l = d.getUTCMonth(), a = d.getUTCFullYear();
  return en ? `${LUNI_EN[l]} ${zi}${an ? `, ${a}` : ""}` : `${zi} ${LUNI[l]}${an ? ` ${a}` : ""}`;
}

export function oraText(ms: number) {
  const d = local(ms);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** „1.234,50 lei” (în engleză „1,234.50 lei”). */
export function baniText(bani: number, moneda = "ron", en = false) {
  const [intreg, rest] = (Math.round(bani) / 100).toFixed(2).split(".");
  const n = `${intreg.replace(/\B(?=(\d{3})+$)/g, en ? "," : ".")}${en ? "." : ","}${rest}`;
  return moneda.toLowerCase() === "ron" ? `${n} lei` : `${n} ${moneda.toUpperCase()}`;
}

/** „4 zile folosite din 31”. */
export function zileText(zile: number, din: number, en = false) {
  if (en) return `${zile} ${zile === 1 ? "day" : "days"} used out of ${din}`;
  return zile === 1 ? `O zi folosită din ${din}` : `${zile} ${zile % 100 >= 1 && zile % 100 < 20 ? "" : "de "}zile folosite din ${din}`;
}

export const numeAbonament = (a: Abonament) => (a === "pro" ? "Fulger Pro" : "Fulger");
