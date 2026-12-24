"use client";

// Ce știe telefonul despre „Consumul tău”: procentul lunii și alegerea dintre Pro și Pro V3.2.
// Ținut minte, ca inelul și alegerea să apară din prima, fără să aștepte serverul. În aplicația nativă: nativ/src/lib/consum.ts.

import { useSyncExternalStore } from "react";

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

export const CONSUM_KEY = "fulger-consum";
/** Cardul de la 90%: o dată pe lună (ține luna în care s-a arătat). */
export const CARD90_KEY = "fulger-consum-90";

let stare: ConsumScurt | null | undefined;
let lung: ConsumLung | null = null;
const asculta = new Set<() => void>();
const anunta = () => asculta.forEach((f) => f());

function dinTelefon(): ConsumScurt | null {
  try {
    const d = JSON.parse(localStorage.getItem(CONSUM_KEY) || "null") as ConsumScurt | null;
    if (!d || typeof d.folosit !== "number" || typeof d.revine !== "number") return null;
    // Între timp a început altă lună: s-a luat de la zero.
    return d.revine > Date.now() ? d : { ...d, folosit: 0, v32: 0 };
  } catch {
    return null;
  }
}
const acum = () => (stare === undefined ? (stare = dinTelefon()) : stare);

function tine(d: ConsumScurt | null) {
  stare = d;
  try {
    if (d) localStorage.setItem(CONSUM_KEY, JSON.stringify(d));
    else localStorage.removeItem(CONSUM_KEY);
  } catch {}
  anunta();
}

/** Alt cont pe același telefon: ce era al celui dinainte nu mai apare nicio clipă. */
export function uitaConsum() {
  lung = null;
  deSalvat = null;
  salvari++;
  ultima = 0;
  tine(null);
}

/** Alegerea făcută pe ecran și încă nesalvată pe server: un răspuns pornit înainte n-o dă înapoi. */
let deSalvat: Varianta | null = null;
let salvari = 0;
let ultima = 0;

const scurt = (d: ConsumScurt): ConsumScurt => ({ pro: d.pro, alegere: d.alegere, varianta: d.varianta, folosit: d.folosit, v32: d.v32, revine: d.revine, faraLimita: d.faraLimita, azi: d.azi, zi: d.zi });

async function ia<T extends ConsumScurt>(url: string): Promise<T | null> {
  const n = salvari;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("consum");
  const d = (await res.json()) as T & { arata?: boolean };
  if (d.arata === false) {
    lung = null;
    tine(null);
    return null;
  }
  const v = d.pro && d.alegere ? (deSalvat ?? (n === salvari ? d.varianta : (acum()?.varianta ?? d.varianta))) : null;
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
    const res = await fetch("/api/fulger/consum", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ varianta: v }), keepalive: true }).catch(() => null);
    if (!res || res.status >= 500) continue;
    if (n !== salvari) return;
    deSalvat = null;
    salvari++; // și un răspuns pornit cât se salva poate fi cel vechi
    return;
  }
}

/** Alege Pro sau Pro V3.2. Se vede pe loc; pe server ajunge singur (și cu fiecare mesaj). */
export function alegeVarianta(v: Varianta) {
  const d = acum();
  if (!d?.pro || !d.alegere) return;
  deSalvat = v;
  salvari++;
  if (lung) lung = { ...lung, varianta: v };
  tine({ ...d, varianta: v });
  void salveaza(v, salvari);
}

/** Ce trimite chatul cu fiecare mesaj; null când n-are ce alege. */
export const variantaAcum = (): Varianta | null => acum()?.varianta ?? null;

/** Cardul de la 90%: doar pe Pro V3.2, o dată pe lună. */
export const arataCard90 = (d: ConsumScurt | null) => {
  if (!d || d.varianta !== "v32" || d.folosit < 90 || d.folosit >= 100 || d.faraLimita) return false;
  try {
    return localStorage.getItem(CARD90_KEY) !== String(d.revine);
  } catch {
    return false;
  }
};
export function gataCard90() {
  try {
    localStorage.setItem(CARD90_KEY, String(acum()?.revine ?? 0));
  } catch {}
  // aceeași valoare, alt obiect: cine ascultă se redesenează
  if (stare) stare = { ...stare };
  anunta();
}

const aboneaza = (f: () => void) => {
  asculta.add(f);
  return () => void asculta.delete(f);
};
/** null: încă nu știm sau n-are ce vedea (demo). */
export const useConsum = () => useSyncExternalStore(aboneaza, acum, () => null);
