// Ce știe aplicația despre „Consumul tău”: procentul lunii și alegerea dintre Pro și Pro V3.2.
// Citit din telefon la pornire, ca inelul și alegerea să apară din primul cadru; serverul lucrează în spate.
// Pe site: src/app/(telefon)/fulger/consum-stare.ts.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { cere, cuVarianta } from "./api";
import { CHEIE_CARD90, CHEIE_CONSUM, generatiePlan, laUitare } from "./profil";

export type Varianta = "pro" | "v32";
/** Cum îl trimite GET /api/fulger/consum?scurt=1. */
export type ConsumScurt = { pro: boolean; alegere: boolean; varianta: Varianta | null; folosit: number; v32: number; revine: number; faraLimita: boolean; /** Cât din porția de azi (lipsește la un server mai vechi). */ azi?: number; zi?: string };
export type Categorie = "conversatii" | "cautari" | "chogni" | "memorie" | "altele";
/** Cum îl trimite GET /api/fulger/consum, pentru ecranul întreg. */
export type ConsumLung = ConsumScurt & {
  pe: { k: Categorie; p: number; v32: number }[];
  ritm: { final: number } | { gata: number } | null;
  apel: { min: number | null; din: number };
  poze: { n: number; din: number };
};
export const NUME_VARIANTA: Record<Varianta, string> = { pro: "Pro", v32: "Pro V3.2" };

let stare: ConsumScurt | null = null;
let lung: ConsumLung | null = null;
/** Luna în care s-a arătat cardul de la 90%. undefined: încă nu știm, deci nu-l arătăm. */
let card90: string | undefined;
const asculta = new Set<() => void>();
const anunta = () => asculta.forEach((f) => f());

/** Alegerea făcută pe ecran și încă nesalvată pe server: un răspuns pornit înainte n-o dă înapoi. */
let deSalvat: Varianta | null = null;
let salvari = 0;
let ultima = 0;
let scris = "";

function tine(d: ConsumScurt | null) {
  stare = d;
  const s = d ? JSON.stringify(d) : "";
  if (s !== scris) {
    scris = s;
    void (d ? AsyncStorage.setItem(CHEIE_CONSUM, s) : AsyncStorage.removeItem(CHEIE_CONSUM)).catch(() => {});
  }
  anunta();
}

// La ieșirea din cont se uită tot: era al contului de dinainte (cheile de pe disc le șterge lib/profil.ts).
laUitare(() => {
  stare = lung = deSalvat = null;
  salvari++;
  ultima = 0;
  scris = "";
  card90 = "";
  anunta();
});

const genPornire = generatiePlan();
/** Se termină când am citit din telefon ce știam data trecută. */
export const consumCitit: Promise<void> = AsyncStorage.multiGet([CHEIE_CONSUM, CHEIE_CARD90])
  .then(([[, c], [, k]]) => {
    if (genPornire !== generatiePlan()) return;
    card90 = k ?? "";
    if (stare) return anunta();
    const d = JSON.parse(c || "null") as ConsumScurt | null;
    if (!d || typeof d.folosit !== "number" || typeof d.revine !== "number") return;
    scris = c ?? "";
    // Între timp a început altă lună: s-a luat de la zero.
    stare = d.revine > Date.now() ? d : { ...d, folosit: 0, v32: 0 };
    anunta();
  })
  .catch(() => {});

const scurt = (d: ConsumScurt): ConsumScurt => ({ pro: d.pro, alegere: d.alegere, varianta: d.varianta, folosit: d.folosit, v32: d.v32, revine: d.revine, faraLimita: d.faraLimita, azi: d.azi, zi: d.zi });

async function ia<T extends ConsumScurt>(cale: string): Promise<T | null> {
  const n = salvari;
  const gen = generatiePlan();
  const res = await cere(cale);
  if (!res.ok) throw new Error("consum");
  const d = (await res.json()) as T & { arata?: boolean };
  // Între timp a ieșit din cont: răspunsul e al contului de dinainte.
  if (gen !== generatiePlan()) return null;
  if (d.arata === false) {
    lung = null;
    tine(null);
    return null;
  }
  const v = d.pro && d.alegere ? (deSalvat ?? (n === salvari ? d.varianta : (stare?.varianta ?? d.varianta))) : null;
  const bun = { ...d, varianta: v };
  tine(scurt(bun));
  return bun;
}

/** Aduce procentul proaspăt, cel mult o dată pe minut (la deschidere și după răspunsuri). */
export function improspateaza(acumChiar = false) {
  if (!acumChiar && Date.now() - ultima < 60_000) return;
  ultima = Date.now();
  // O alegere făcută fără internet: mai încercăm s-o salvăm.
  if (deSalvat) void salveaza(deSalvat, salvari);
  void ia("/api/fulger/consum?scurt=1").catch(() => {});
}

/** Pentru ecranul „Consumul tău”. Aruncă dacă nu merge acum. */
export async function consumLung(): Promise<ConsumLung | null> {
  ultima = Date.now();
  lung = await ia<ConsumLung>("/api/fulger/consum");
  anunta();
  return lung;
}
/** Ecranul de data trecută, cât vine cel nou. */
export const consumLungStiut = () => lung;

async function salveaza(v: Varianta, n: number) {
  for (const pauza of [0, 2_000, 10_000]) {
    if (pauza) await new Promise((r) => setTimeout(r, pauza));
    if (n !== salvari || !deSalvat) return;
    const res = await cere("/api/fulger/consum", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ varianta: v }) }).catch(() => null);
    if (!res || res.status >= 500) continue;
    if (n !== salvari) return;
    deSalvat = null;
    salvari++; // și un răspuns pornit cât se salva poate fi cel vechi
    return;
  }
}

/** Alege Pro sau Pro V3.2. Se vede pe loc; pe server ajunge singur (și cu fiecare mesaj). */
export function alegeVarianta(v: Varianta) {
  if (!stare?.pro || !stare.alegere) return;
  deSalvat = v;
  salvari++;
  if (lung) lung = { ...lung, varianta: v };
  tine({ ...stare, varianta: v });
  void salveaza(v, salvari);
}

/** Ce trimite chatul cu fiecare mesaj; null când n-are ce alege. */
export const variantaAcum = (): Varianta | null => stare?.varianta ?? null;
cuVarianta(variantaAcum);

/** Cardul de la 90%: doar pe Pro V3.2, o dată pe lună. */
export const arataCard90 = (d: ConsumScurt | null) =>
  !!d && d.varianta === "v32" && d.folosit >= 90 && d.folosit < 100 && !d.faraLimita && card90 !== undefined && card90 !== String(d.revine);
export function gataCard90() {
  if (!stare) return;
  card90 = String(stare.revine);
  void AsyncStorage.setItem(CHEIE_CARD90, card90).catch(() => {});
  // aceeași valoare, alt obiect: cine ascultă se redesenează
  stare = { ...stare };
  anunta();
}

const aboneaza = (f: () => void) => {
  asculta.add(f);
  return () => void asculta.delete(f);
};
/** null: încă nu știm sau n-are ce vedea (demo). */
export const useConsum = () => useSyncExternalStore(aboneaza, () => stare);
