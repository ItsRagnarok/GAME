// Acordurile contului, două alegeri separate:
// - Termenii: se acceptă o dată, la contul nou, imediat după prima intrare;
// - trimiterea mesajelor, pozelor și vocii la furnizorii externi de inteligență artificială (Apple 5.1.2(i), GDPR): fără el
//   aplicația se deschide, dar nu pleacă nimic; se dă și se retrage oricând din Setări.
// Se țin pe cont, pe server (o singură întrebare, pe orice telefon), și în telefon, ca să știm de la prima clipă.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { cere } from "./api";
import { CHEIE_CONT, generatiePlan } from "./profil";

/** Acordul pentru date: „?” = încă nu știm; true = de acord; false = nu (n-a bifat sau și l-a retras). */
export type Acord = "?" | boolean;
/** Ecranul de acord: „nou” = contul n-a fost întrebat niciodată (obligatoriu); „date” = redeschis din rândul de sub chat. */
export type EcranAcordului = false | "nou" | "date";

/** Ce știm despre contul de acum. `acord: null` = n-a fost întrebat niciodată. */
type Stare = { acord: "?" | boolean | null; termeni: boolean };
/** Alegeri făcute pe telefon care n-au ajuns încă la server (fără internet): pleacă la următoarea ocazie. */
type Netrimis = { acord?: boolean; termeni?: true };
type Local = { acord: boolean | null; termeni: boolean; netrimis?: Netrimis };

let stare: Stare = { acord: "?", termeni: false };
let netrimis: Netrimis | null = null;
/** Redeschis de om din rândul de sub chat. */
let deschis = false;
let cont: string | null = null;
/** Intrarea în cont de care ține starea (crește la fiecare intrare și ieșire, vezi profil.ts). */
let intrare = generatiePlan();
/** Crește la fiecare alegere făcută pe telefon: un răspuns de la server plecat înainte de ea nu o mai schimbă. */
let alegeri = 0;
/** Crește când o alegere ajunge la server. */
let trimise = 0;
/** Am citit de pe server ce a ales contul (altfel mai încercăm, din ce în ce mai rar). */
let citit = false;
let incercari = 0;

const listeners = new Set<() => void>();
const anunta = () => listeners.forEach((l) => l());
const cheieVeche = (email: string) => `fulger-acord-ai:${email.toLowerCase()}`;
const cheie = (email: string) => `fulger-acord-v2:${email.toLowerCase()}`;

const acordul = (): Acord => (stare.acord === "?" ? "?" : stare.acord === true);
/** Contul neîntrebat vede ecranul singur; cel care a ales deja, doar dacă îl redeschide. */
const ecranul = (): EcranAcordului => (stare.acord === null && !stare.termeni ? "nou" : deschis && stare.acord !== true ? "date" : false);

export const acordDat = () => stare.acord === true;

export function useAcord(): { acord: Acord; ecran: EcranAcordului; termeni: boolean } {
  const k = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${String(acordul())}|${ecranul() || ""}|${stare.termeni ? 1 : 0}`,
  );
  const [a, e, t] = k.split("|");
  return { acord: a === "?" ? "?" : a === "true", ecran: (e || false) as EcranAcordului, termeni: t === "1" };
}

// ---------- În telefon ----------

async function citeste(email: string): Promise<Local | null> {
  try {
    const kv = new Map(await AsyncStorage.multiGet([cheie(email), cheieVeche(email)]));
    const v = JSON.parse(kv.get(cheie(email)) || "null") as Local | null;
    if (v && typeof v === "object") {
      const n = v.netrimis && typeof v.netrimis === "object" ? v.netrimis : undefined;
      return {
        acord: typeof v.acord === "boolean" ? v.acord : null,
        termeni: v.termeni === true,
        ...(n && (typeof n.acord === "boolean" || n.termeni) ? { netrimis: { ...(typeof n.acord === "boolean" ? { acord: n.acord } : {}), ...(n.termeni ? { termeni: true as const } : {}) } } : {}),
      };
    }
    // Aplicațiile mai vechi țineau doar „1” = de acord.
    return kv.get(cheieVeche(email)) === "1" ? { acord: true, termeni: false } : null;
  } catch {
    return null;
  }
}

function tine() {
  // Fără email încă (abia intrat) sau fără nimic aflat: nu avem ce scrie.
  if (!cont || stare.acord === "?") return;
  const l: Local = { acord: stare.acord, termeni: stare.termeni, ...(netrimis ? { netrimis } : {}) };
  void AsyncStorage.multiSet([[cheie(cont), JSON.stringify(l)], [CHEIE_CONT, cont]]).catch(() => {});
  void AsyncStorage.removeItem(cheieVeche(cont)).catch(() => {});
}

// ---------- Pe server ----------

type Server = { acord: boolean | null; termeni: boolean; salvat: boolean; email: string | null };

async function server(ms?: number): Promise<Server | null> {
  const stop = new AbortController();
  const t = ms ? setTimeout(() => stop.abort(), ms) : undefined;
  try {
    const res = await cere("/api/cont/acord", { signal: stop.signal });
    if (!res.ok) return null;
    const d = (await res.json()) as { acord?: unknown; termeni?: unknown; salvat?: unknown; email?: unknown };
    return {
      acord: typeof d.acord === "boolean" ? d.acord : null,
      termeni: d.termeni === true,
      salvat: d.salvat === true,
      email: typeof d.email === "string" ? d.email.toLowerCase() : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

let trimit = false;
/** Trimite alegerile rămase. Ce s-a schimbat între timp pleacă imediat după. */
async function trimite() {
  if (trimit || !netrimis) return;
  trimit = true;
  const g = intrare;
  try {
    while (netrimis && g === intrare && g === generatiePlan()) {
      const acum: Netrimis = netrimis;
      const res = await cere("/api/cont/acord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(acum) }).catch(() => null);
      if (g !== intrare) return;
      // Fără internet sau cu serverul căzut rămâne pe telefon și mai încercăm la următoarea deschidere.
      if (!res?.ok) return;
      trimise++;
      if (netrimis === acum) {
        netrimis = null;
        tine();
      }
    }
  } finally {
    trimit = false;
    // Alt cont a intrat cât se trimitea: alegerile lui pleacă acum.
    if (netrimis && g !== intrare) void trimite();
  }
}

/** O alegere nouă: pe ecran și în telefon pe loc, pe server în fundal. */
function alege(n: Netrimis) {
  alegeri++;
  stare = { acord: typeof n.acord === "boolean" ? n.acord : stare.acord, termeni: stare.termeni || !!n.termeni };
  netrimis = { ...netrimis, ...n };
  deschis = false;
  tine();
  anunta();
  void trimite();
}

/**
 * Află ce a ales contul de acum: întâi din telefon, apoi de pe server. `ms` = abia a intrat în cont: așteaptă serverul cel
 * mult atât, ca ecranul de acord să apară odată cu primul ecran.
 */
export async function incarcaAcord(email: string | null, ms?: number): Promise<void> {
  const em = email?.toLowerCase() || null;
  const g = generatiePlan();
  if (g !== intrare || (cont && em && cont !== em)) {
    // Alt cont (sau altă intrare): nimic din ce știam nu mai e al lui.
    intrare = g;
    cont = null;
    stare = { acord: "?", termeni: false };
    netrimis = null;
    deschis = false;
    citit = false;
    incercari = 0;
    anunta();
  }
  const n = alegeri;
  const tr = trimise;
  // O alegere făcută între timp (sau ajunsă la server între timp) e mai nouă decât ce am citit noi.
  const vechi = () => g !== intrare || g !== generatiePlan() || n !== alegeri || tr !== trimise;
  // Fără internet la pornire, emailul nu vine de la server: îl știe telefonul.
  if (!cont) {
    const e = em ?? (await AsyncStorage.getItem(CHEIE_CONT).catch(() => null));
    if (vechi()) return;
    if (e) await alCui(e);
    if (vechi()) return;
  }
  const s = await server(ms);
  if (vechi()) return;
  if (!s) {
    // Fără răspuns rămâne ce știe telefonul. Abia intrat și nu știm nimic: întrebăm (alegerea pleacă la server când se poate).
    if (stare.acord === "?" && ms) stare = { acord: null, termeni: false };
    anunta();
    if (!citit && incercari < 6) setTimeout(() => void (g === generatiePlan() && !citit && incarcaAcord(cont)), 5000 * 2 ** incercari++);
    return;
  }
  citit = true;
  if (!cont && s.email) await alCui(s.email);
  if (vechi()) return;
  if (s.salvat) {
    // Ce a ales pe telefon și n-a ajuns încă la server e mai nou decât ce știe serverul.
    const deTrimis: Netrimis = { ...netrimis };
    // De acord pe telefonul ăsta cu o aplicație mai veche, iar serverul nu știa: îl trecem și pe cont.
    if (s.acord === null && deTrimis.acord === undefined && stare.acord === true) deTrimis.acord = true;
    if (!s.termeni && !deTrimis.termeni && stare.termeni) deTrimis.termeni = true;
    stare = { acord: deTrimis.acord ?? s.acord, termeni: s.termeni || !!deTrimis.termeni };
    netrimis = deTrimis.acord !== undefined || deTrimis.termeni ? deTrimis : null;
  } else if (stare.acord === "?") stare = { acord: null, termeni: false };
  tine();
  anunta();
  void trimite();
}

/** Știm al cui e contul: ce ținea telefonul pentru el, dacă n-a ales nimic între timp. */
async function alCui(email: string) {
  const l = await citeste(email);
  if (cont) return;
  cont = email;
  if (l && stare.acord === "?") {
    stare = { acord: l.acord, termeni: l.termeni };
    netrimis = l.netrimis ?? null;
  }
  tine();
  anunta();
}

/** La revenirea în aplicație: ce n-a plecat pleacă acum, iar dacă serverul n-a răspuns, îl întrebăm din nou. */
export function reiaAcord(email: string | null) {
  if (netrimis) void trimite();
  if (!citit) {
    incercari = 0;
    void incarcaAcord(email);
  }
}

/** Serverul spune că acordul nu mai e dat (retras de pe alt telefon): citim din nou ce știe el. */
export function acordRefuzat() {
  citit = false;
  void incarcaAcord(cont);
}

// ---------- Alegerile ----------

/** „Continuă” pe ecranul contului nou: Termenii acceptați și, dacă a bifat, acordul pentru date. */
export const accepta = (date: boolean) => alege({ termeni: true, acord: date });
/** Acordul pentru date, dat din rândul de sub chat sau din Setări. */
export const daAcord = () => alege({ acord: true });
/** Retras din Setări: din clipa asta nu mai pleacă nimic. */
export const retrageAcord = () => alege({ acord: false });

/** Închide ecranul redeschis („Nu acum”). Cel de la contul nou nu se poate închide așa. */
export function amanaAcord() {
  deschis = false;
  anunta();
}

/** Redeschide ecranul (din rândul de sub chat, sau când încearcă să scrie ori să sune fără acord). */
export function cereDinNouAcord() {
  if (stare.acord === true) return;
  // Încă nu știm ce a ales (serverul n-a răspuns): alege acum.
  if (stare.acord === "?") stare = { acord: null, termeni: false };
  deschis = true;
  anunta();
}
