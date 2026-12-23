// Acordurile contului, două alegeri separate:
// - Termenii: se acceptă o dată, la contul nou, imediat după prima intrare;
// - trimiterea mesajelor, pozelor și vocii la furnizorii externi de inteligență artificială (Apple 5.1.2(i), GDPR): fără el
//   aplicația se deschide, dar nu pleacă nimic; se dă și se retrage oricând din Setări.
// Se țin pe cont, pe server (o singură întrebare, pe orice telefon), și în telefon, ca să știm de la prima clipă.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { cere, emailSesiune } from "./api";
import { limbaDinCont } from "./limba";
import { scoateTelefonul } from "./notificari";
import { CHEIE_ACORD_CONT, generatiePlan, planDePeDisc } from "./profil";

/** Acordul pentru date: „?” = încă nu știm; true = de acord; false = nu (n-a bifat sau și l-a retras). */
export type Acord = "?" | boolean;
/** Ecranul de acord: „nou” = contul n-a fost întrebat niciodată (obligatoriu); „date” = redeschis din rândul de sub chat. */
export type EcranAcordului = false | "nou" | "date";

/** Ce știm despre contul de acum. `acord: null` = n-a fost întrebat niciodată. */
type Stare = { acord: "?" | boolean | null; termeni: boolean };
/** Alegeri făcute pe telefon care n-au ajuns încă la server (fără internet): pleacă la următoarea ocazie. `la` = când a ales. */
type Netrimis = { acord?: boolean; termeni?: true; la?: number };
/** `vechi`: de acord într-o aplicație mai veche, pe telefonul ăsta; încă nu știm dacă o știe și serverul. */
type Local = { acord: boolean | null; termeni: boolean; netrimis?: Netrimis; vechi?: true };

let stare: Stare = { acord: "?", termeni: false };
let netrimis: Netrimis | null = null;
let vechi = false;
/** Ultima încercare de a trimite alegerile n-a reușit. */
let esuat = false;
/** Redeschis de om din rândul de sub chat. */
let deschis = false;
let cont: string | null = null;
/** Intrarea în cont de care ține starea (crește la fiecare intrare și ieșire, vezi profil.ts). */
let intrare = generatiePlan();
/** Crește când uităm tot (alt cont, cont șters): ce era pe drum pentru cel de dinainte nu mai scrie nimic. */
let epoca = 0;
/** Crește la fiecare alegere făcută pe telefon: un răspuns de la server plecat înainte de ea nu o mai schimbă. */
let alegeri = 0;
/** Crește când o alegere ajunge la server. */
let trimise = 0;
/** Am citit de pe server ce a ales contul (altfel mai încercăm, din ce în ce mai rar). */
let citit = false;
let cititLa = 0;
let incercari = 0;
let ceas: ReturnType<typeof setTimeout> | undefined;
/** Mai veche de atât, alegerea se citește din nou la revenirea în aplicație (poate a retras-o de pe alt telefon). */
const PROASPAT = 3 * 60_000;

const listeners = new Set<() => void>();
const anunta = () => listeners.forEach((l) => l());
const cheieVeche = (email: string) => `fulger-acord-ai:${email.toLowerCase()}`;
const cheie = (email: string) => `fulger-acord-v2:${email.toLowerCase()}`;

const acordul = (): Acord => (stare.acord === "?" ? "?" : stare.acord === true);
/** Contul neîntrebat vede ecranul singur; cel care a ales deja, doar dacă îl redeschide. */
const ecranul = (): EcranAcordului => (stare.acord === null && !stare.termeni ? "nou" : deschis && stare.acord !== true ? "date" : false);

export const acordDat = () => stare.acord === true;

/** Acordul abia dat n-a ajuns încă pe server: ce ar pleca acum ar fi refuzat. */
export const acordPeDrum = () => stare.acord === true && netrimis?.acord === true;
/** Înainte de orice trimitere: dacă acordul e încă pe drum, îl lasă să ajungă (cel mult 5 secunde). */
export async function acordAjuns(): Promise<void> {
  if (acordPeDrum()) await Promise.race([trimiteAcordul(), new Promise<void>((r) => setTimeout(r, 5000))]);
}

/** Nimic din ce știam nu mai e al contului de acum. */
function uita() {
  epoca++;
  clearTimeout(ceas);
  cont = null;
  stare = { acord: "?", termeni: false };
  netrimis = null;
  vechi = false;
  esuat = false;
  deschis = false;
  citit = false;
  cititLa = 0;
  incercari = 0;
}

/** `nesalvat`: și-a retras acordul pe telefon, dar serverul încă nu știe (fără internet). */
export function useAcord(): { acord: Acord; ecran: EcranAcordului; termeni: boolean; nesalvat: boolean } {
  const k = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${String(acordul())}|${ecranul() || ""}|${stare.termeni ? 1 : 0}|${esuat && netrimis?.acord === false ? 1 : 0}`,
  );
  const [a, e, t, n] = k.split("|");
  return { acord: a === "?" ? "?" : a === "true", ecran: (e || false) as EcranAcordului, termeni: t === "1", nesalvat: n === "1" };
}

/** Acordul e dat? Cât încă nu știm (aplicația abia pornită de un apel îl citește acum din telefon), așteaptă cel mult `ms`. */
export function asteaptaAcord(ms: number): Promise<boolean> {
  if (stare.acord !== "?") return Promise.resolve(acordDat());
  return new Promise((gata) => {
    const sfarsit = () => {
      clearTimeout(t);
      listeners.delete(f);
      gata(acordDat());
    };
    const f = () => stare.acord !== "?" && sfarsit();
    const t = setTimeout(sfarsit, ms);
    listeners.add(f);
  });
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
        ...(n && (typeof n.acord === "boolean" || n.termeni)
          ? { netrimis: { ...(typeof n.acord === "boolean" ? { acord: n.acord } : {}), ...(n.termeni ? { termeni: true as const } : {}), ...(typeof n.la === "number" ? { la: n.la } : {}) } }
          : {}),
        ...(v.vechi === true ? { vechi: true as const } : {}),
      };
    }
    // Aplicațiile mai vechi țineau doar „1” = de acord.
    return kv.get(cheieVeche(email)) === "1" ? { acord: true, termeni: false, vechi: true } : null;
  } catch {
    return null;
  }
}

function tine() {
  // Fără email încă (abia intrat) sau fără nimic aflat: nu avem ce scrie.
  if (!cont || stare.acord === "?") return;
  const l: Local = { acord: stare.acord, termeni: stare.termeni, ...(netrimis ? { netrimis } : {}), ...(vechi ? { vechi } : {}) };
  // A ieșit din cont între timp: alegerea lui rămâne, dar contul de acum nu mai e el.
  const alLui: [string, string][] = intrare === generatiePlan() ? [[CHEIE_ACORD_CONT, cont]] : [];
  void AsyncStorage.multiSet([[cheie(cont), JSON.stringify(l)], ...alLui]).catch(() => {});
  void AsyncStorage.removeItem(cheieVeche(cont)).catch(() => {});
}

/** Fără internet la pornire, emailul nu vine de la server: îl știe telefonul (imediat după actualizare, din abonamentul ținut minte). */
async function contStiut(): Promise<string | null> {
  const e = await AsyncStorage.getItem(CHEIE_ACORD_CONT).catch(() => null);
  return e || ((await planDePeDisc())?.email ?? null);
}

/** Contul s-a șters: acordurile lui dispar și din telefon. Un cont nou cu același email e întrebat din nou. */
export async function uitaAcordul(email: string | null) {
  const e = cont ?? email?.toLowerCase() ?? null;
  uita();
  anunta();
  await AsyncStorage.multiRemove([CHEIE_ACORD_CONT, ...(e ? [cheie(e), cheieVeche(e)] : [])]).catch(() => {});
}

// ---------- Pe server ----------

type Server = { acord: boolean | null; termeni: boolean; salvat: boolean; email: string | null; limba: "ro" | "en" | null };

/** O cerere cu termen: fără răspuns la timp e ca fără internet. */
async function cerere(init: { method?: string; body?: string }, ms?: number): Promise<Record<string, unknown> | null> {
  const stop = new AbortController();
  const t = ms ? setTimeout(() => stop.abort(), ms) : undefined;
  try {
    const res = await cere("/api/cont/acord", { ...init, ...(init.body ? { headers: { "content-type": "application/json" } } : {}), signal: stop.signal });
    return res.ok ? (((await res.json().catch(() => null)) as Record<string, unknown> | null) ?? {}) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function server(ms?: number): Promise<Server | null> {
  const d = await cerere({}, ms);
  if (!d) return null;
  return {
    acord: typeof d.acord === "boolean" ? d.acord : null,
    termeni: d.termeni === true,
    salvat: d.salvat === true,
    email: typeof d.email === "string" ? d.email.toLowerCase() : null,
    limba: d.limba === "ro" || d.limba === "en" ? d.limba : null,
  };
}

let trimit: Promise<void> | null = null;

/** Trimite alegerile rămase (dacă sunt). Ce s-a schimbat între timp pleacă imediat după. */
export function trimiteAcordul(): Promise<void> {
  if (trimit) return trimit;
  if (!netrimis) return Promise.resolve();
  const e = epoca;
  return (trimit = trimiteRand().finally(() => {
    trimit = null;
    // Alt cont a intrat cât se trimitea: alegerile lui pleacă acum.
    if (netrimis && e !== epoca) void trimiteAcordul();
  }));
}

/** Alegerea făcută cât se trimitea alta e sigur după ea, deși cea dintâi a ajuns la server mai târziu: pleacă drept făcută acum. */
function maiNoua() {
  if (netrimis) netrimis = { ...netrimis, la: Date.now() };
}

async function trimiteRand() {
  const e = epoca;
  while (netrimis && e === epoca && intrare === generatiePlan()) {
    const acum: Netrimis = netrimis;
    const { la, ...ales } = acum;
    // Serverul primește de cât timp a ales, nu ora telefonului: o alegere mai nouă, de pe alt telefon, rămâne cea bună.
    const d = await cerere({ method: "POST", body: JSON.stringify({ ...ales, ...(la ? { varsta: Math.max(0, Date.now() - la) } : {}) }) }, 15_000);
    if (e !== epoca) return;
    if (!d) {
      // A ales din nou între timp: încercăm și alegerea nouă.
      if (netrimis !== acum) {
        maiNoua();
        continue;
      }
      // Fără internet sau cu serverul căzut rămâne pe telefon și mai încercăm când revine (lib/conv.ts › watchNetwork).
      esuat = true;
      return anunta();
    }
    trimise++;
    if (netrimis !== acum) {
      maiNoua();
      continue;
    }
    netrimis = null;
    vechi = false;
    esuat = false;
    // Ce e în vigoare pe cont (serverele mai vechi nu spun: rămâne ce a ales aici).
    if (d.salvat === true && typeof d.acord === "boolean") {
      stare = { acord: d.acord, termeni: stare.termeni || d.termeni === true };
      citit = true;
      cititLa = Date.now();
    }
    tine();
    anunta();
  }
}

/** Înainte de ieșirea din cont, cât sesiunea e bună, cel mult 2 secunde: o alegere netrimisă mai are o șansă, iar mesajele contului nu mai vin pe telefonul ăsta. */
export const trimiteInainteDeIesire = () => Promise.race([Promise.all([trimiteAcordul(), scoateTelefonul()]).then(() => {}), new Promise<void>((r) => setTimeout(r, 2000))]);

/** O alegere nouă: pe ecran și în telefon pe loc, pe server în fundal. */
function alege(n: { acord: boolean; termeni?: true }) {
  alegeri++;
  stare = { acord: n.acord, termeni: stare.termeni || !!n.termeni };
  netrimis = { ...netrimis, ...n, la: Date.now() };
  vechi = false;
  esuat = false;
  deschis = false;
  tine();
  anunta();
  void trimiteAcordul();
}

/**
 * Află ce a ales contul de acum: întâi din telefon, apoi de pe server. `ms` = abia a intrat în cont: așteaptă serverul cel
 * mult atât, ca ecranul de acord să apară odată cu primul ecran.
 */
export async function incarcaAcord(email: string | null, ms?: number): Promise<void> {
  const em = email?.toLowerCase() || null;
  const g = generatiePlan();
  if (g !== intrare || (cont && em && cont !== em)) {
    // Alt cont (sau altă intrare).
    uita();
    intrare = g;
    anunta();
  }
  let e = epoca;
  const n = alegeri;
  const tr = trimise;
  // O alegere făcută între timp (sau ajunsă la server între timp) e mai nouă decât ce am citit noi.
  const depasit = () => e !== epoca || g !== generatiePlan() || n !== alegeri || tr !== trimise;
  if (!cont) {
    // Emailul e și în sesiune. Fără el, abia intrat, contul îl spune doar serverul: ce ținea telefonul poate fi al celui de dinainte.
    const c = em ?? emailSesiune() ?? (ms ? null : await contStiut());
    if (depasit()) return;
    if (c) await alCui(c);
    if (depasit()) return;
  }
  const s = await server(ms);
  if (depasit()) return;
  if (!s) {
    // Fără răspuns rămâne ce știe telefonul. Abia intrat și nu știm nimic: întrebăm (alegerea pleacă la server când se poate).
    if (stare.acord === "?" && ms) stare = { acord: null, termeni: false };
    if (netrimis) esuat = true;
    anunta();
    return maiIncearca();
  }
  citit = s.salvat;
  if (citit) cititLa = Date.now();
  // Serverul spune că e alt cont decât credea telefonul: niciun acord al unuia nu trece la celălalt.
  if (s.email && cont && cont !== s.email) {
    uita();
    citit = s.salvat;
    e = epoca;
  }
  if (!cont && s.email) await alCui(s.email);
  if (s.limba) await limbaDinCont(s.limba);
  if (depasit()) return;
  if (s.salvat) {
    // Ce a ales pe telefon și n-a ajuns încă la server e mai nou decât ce știe serverul. La fel, acordul dat pe telefonul
    // ăsta într-o aplicație mai veche: îl trecem și pe cont. Orice altceva știa telefonul și serverul nu mai știe e al
    // unui cont șters și făcut din nou: se întreabă iar.
    if (!netrimis && vechi && s.acord === null) netrimis = { acord: true };
    vechi = false;
    stare = { acord: netrimis?.acord ?? s.acord, termeni: s.termeni || !!netrimis?.termeni };
  } else if (stare.acord === "?") stare = { acord: null, termeni: false };
  // Dat între timp de pe alt telefon: ecranul redeschis aici nu mai are rost (nici mai târziu, dacă îl retrage de acolo).
  if (stare.acord === true) deschis = false;
  tine();
  anunta();
  void trimiteAcordul();
  maiIncearca();
}

/** Serverul n-a răspuns (sau baza lui de date): mai întrebăm, din ce în ce mai rar. */
function maiIncearca() {
  clearTimeout(ceas);
  if (citit || incercari >= 6) return;
  const g = generatiePlan();
  ceas = setTimeout(() => void (g === generatiePlan() && !citit && incarcaAcord(cont)), 5000 * 2 ** incercari++);
}

/** Știm al cui e contul: ce ținea telefonul pentru el, dacă n-a ales nimic între timp. */
async function alCui(email: string) {
  const e = epoca;
  const v = await citeste(email);
  // Acordul dintr-o aplicație mai veche se ia doar odată cu sesiunea rămasă de acolo. După o intrare nouă, contul poate fi
  // șters și făcut din nou cu același email: hotărăște serverul.
  const l = v?.vechi && intrare !== 0 ? null : v;
  if (cont || e !== epoca) return;
  cont = email;
  if (l && typeof stare.acord !== "boolean") {
    stare = { acord: l.acord, termeni: l.termeni };
    netrimis = l.netrimis ?? null;
    vechi = !!l.vechi;
  }
  tine();
  anunta();
}

/** La revenirea în aplicație: ce n-a plecat pleacă acum, iar dacă n-am mai întrebat serverul de câteva minute, îl întrebăm din nou. */
export function reiaAcord(email: string | null) {
  void trimiteAcordul();
  if (citit && Date.now() - cititLa < PROASPAT) return;
  incercari = 0;
  void incarcaAcord(email);
}

/** Serverul spune că acordul nu mai e dat (retras de pe alt telefon): citim din nou ce știe el. */
export function acordRefuzat() {
  citit = false;
  incercari = 0;
  void incarcaAcord(cont);
}

// ---------- Alegerile ----------

/** „Continuă” pe ecranul contului nou: Termenii acceptați și, dacă a bifat, acordul pentru date. */
export const accepta = (date: boolean) => alege({ termeni: true, acord: date });
/** Acordul pentru date, dat pe ecranul redeschis (din rândul de sub chat sau din Setări). */
export const daAcord = () => alege({ acord: true });
/** Retras din Setări: din clipa asta nu mai pleacă nimic. */
export const retrageAcord = () => alege({ acord: false });

/** Închide ecranul redeschis („Nu acum”). Cel de la contul nou nu se poate închide așa. */
export function amanaAcord() {
  deschis = false;
  anunta();
}

/** Redeschide ecranul (din rândul de sub chat, din Setări, sau când încearcă să scrie ori să sune fără acord). */
export function cereDinNouAcord() {
  if (stare.acord === true) return;
  // Încă nu știm ce a ales (serverul n-a răspuns): alege acum.
  if (stare.acord === "?") stare = { acord: null, termeni: false };
  deschis = true;
  anunta();
}
