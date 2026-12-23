import "server-only";
import { d1On, q } from "./d1";
import { LLM_APEL } from "./apel";
import { MODELE, type Fel } from "./fulger";

// Ce răspunde în chat: Fulger, iar cu Fulger Pro omul alege între Pro (pentru zi cu zi) și Pro V3.2 (pentru lucruri grele).
// Cine are alegerea și cine e pe Fulger cel nou se schimbă din admin, după ce trece examenul: nimeni, doar proprietarul sau toți.

/** Ce alege omul cu Fulger Pro. */
export type Varianta = "pro" | "v32";
export const eVarianta = (x: unknown): x is Varianta => x === "pro" || x === "v32";

export type Cui = "nimeni" | "eu" | "toti";
export const eCui = (x: unknown): x is Cui => x === "nimeni" || x === "eu" || x === "toti";
/** alegere = Pro / Pro V3.2; standard = Fulger simplu cel nou (mesajele simple pe modelul mic). */
export type Pornit = { alegere: Cui; standard: Cui };
const CHEI = { alegere: "alegere_v32", standard: "fulger_nou" } as const satisfies Record<keyof Pornit, string>;
/** Cât n-a hotărât adminul: alegerea o vede doar proprietarul, Fulger simplu rămâne cum era. */
const IMPLICIT: Pornit = { alegere: "eu", standard: "nimeni" };
/** Dacă nu putem citi: ca înainte, pentru toți. */
const CA_INAINTE: Pornit = { alegere: "nimeni", standard: "nimeni" };

let tinut: { v: Pornit; t: number } | null = null;

/** Direct din baza de date; aruncă dacă nu se poate citi (adminul nu trebuie să vadă altceva decât e). */
export async function citestePornit(): Promise<Pornit> {
  const rows = await q<{ k: string; v: string }>("SELECT k, v FROM setari WHERE k IN (?, ?)", [CHEI.alegere, CHEI.standard]);
  const m = new Map(rows.map((r) => [r.k, r.v]));
  const din = (care: keyof Pornit): Cui => {
    const x = m.get(CHEI[care]);
    return eCui(x) ? x : IMPLICIT[care];
  };
  tinut = { v: { alegere: din("alegere"), standard: din("standard") }, t: Date.now() };
  return tinut.v;
}

/** `strict`: aruncă dacă nu se poate citi și nici nu știm de dinainte. */
export async function pornit(strict = false): Promise<Pornit> {
  if (!d1On()) return CA_INAINTE;
  if (tinut && Date.now() - tinut.t < 30_000) return tinut.v;
  try {
    return await citestePornit();
  } catch (err) {
    if (strict && !tinut) throw err;
    console.error("Variante:", err);
    return tinut?.v ?? CA_INAINTE;
  }
}

export async function schimbaPornit(care: keyof Pornit, cui: Cui) {
  await q("INSERT INTO setari (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [CHEI[care], cui]);
  tinut = null;
}

export const are = (cui: Cui, account: string) => cui === "toti" || (cui === "eu" && account === "eu");

/** Ce a ales contul (`lipsa`, dacă n-a ales nimic). E pe server, ca să fie la fel pe toate telefoanele. `strict`: aruncă dacă nu se poate citi. */
export async function variantaAleasa(account: string, lipsa: Varianta = "pro", strict = false): Promise<Varianta> {
  if (!d1On()) return lipsa;
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'varianta'", [account]).catch((err) => {
    if (strict) throw err;
    return [];
  });
  return eVarianta(r?.value) ? r.value : lipsa;
}

export const puneVarianta = (account: string, v: Varianta) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, 'varianta', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, v]);

/** Cum răspunde chatul pentru contul ăsta. `varianta` e null când omul n-are ce alege (Fulger simplu sau alegerea oprită). */
export function felulChatului(account: string, pro: boolean, aleasa: Varianta, p: Pornit): { fel: Fel; varianta: Varianta | null } {
  if (!pro) return { fel: are(p.standard, account) ? "fulger-nou" : "fulger", varianta: null };
  if (!are(p.alegere, account)) return { fel: "v32", varianta: null };
  return { fel: aleasa, varianta: aleasa };
}

/** Pentru admin: ce model rulează acum, unde. */
export async function modeleleAcum(): Promise<[string, string][]> {
  const p = await pornit();
  const cine = (c: Cui) => (c === "eu" ? " (doar tu)" : "");
  return [
    ...(p.standard !== "toti" ? [["Chat Fulger", MODELE.fulger] as [string, string]] : []),
    ...(p.standard !== "nimeni"
      ? ([
          [`Chat Fulger, varianta nouă${cine(p.standard)}`, MODELE.nou],
          [`Chat Fulger, varianta nouă, mesajele simple${cine(p.standard)}`, MODELE.fundal],
        ] as [string, string][])
      : []),
    ...(p.alegere !== "nimeni" ? [[`Chat Pro${cine(p.alegere)}`, MODELE.nou] as [string, string]] : []),
    [p.alegere === "toti" ? "Chat Pro V3.2" : p.alegere === "eu" ? "Chat Pro V3.2 (la restul: Chat Pro)" : "Chat Fulger Pro", `${MODELE.pro} · rapid când merge`],
    ["Chogni", MODELE.fulger],
    ["Îți scrie singur, învață stilul, nucleu, paza mailului", MODELE.fundal],
    ["Apel vocal Fulger (plătit din ElevenLabs)", LLM_APEL.fulger],
    ["Apel vocal Fulger Pro (plătit din ElevenLabs)", LLM_APEL.pro],
  ];
}
