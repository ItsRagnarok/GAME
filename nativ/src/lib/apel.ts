// „Fulger te sună” cât e deschisă aplicația, ca în A.O. (fulger.tsx: ringRef, answer, leaveNote).
// Un apel vine cu motivul, conversația și ora; dacă e proaspăt sună (ecranul „te-suna”), altfel rămâne în chat „Te-am sunat”.
// Pe iPhone (construcțiile noi) apelul sună ca unul adevărat, cu ecranul de apel al telefonului (CallKit):
// la răspuns intri direct în apel; ce n-ai preluat rămâne în chat „Te-am sunat”.
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { AppState } from "react-native";
import * as Nativ from "../../modules/fulger-apel";
import { cere } from "./api";
import { adaugaMesaj } from "./chogni";
import { switchConv } from "./conv";
import { blocheazaLaRevenire } from "./lacat";
import { esteConv, get, type ConvId } from "./store";

export type Apel = { motiv: string; conv: ConvId; at: number; respins?: boolean; raspunde?: boolean };

/** Ce vine de la server (notificare, „data”) → un apel, sau nimic dacă nu e un apel. */
export function toApel(d: Record<string, unknown> | undefined | null): Apel | null {
  const m = d ? (d.apel ?? d.motiv) : null;
  if (typeof m !== "string" || !m.trim()) return null;
  return { motiv: m.slice(0, 200), conv: esteConv(d?.conv) ? d.conv : "main", at: Number(d?.at) || Date.now(), respins: !!d?.respins, raspunde: !!d?.raspunde };
}

/** Câte ecrane de apel (cel care sună, apelul însuși) sunt deschise: cât e unul, alt apel nu-l întrerupe. */
let ecrane = 0;
/** Pentru ecranele de apel: `useEffect(ecranDeApel, [])`. Cât e deschis unul, nici apelul nativ nu-l întrerupe. */
export function ecranDeApel() {
  ecrane++;
  Nativ.seteazaOcupat(true);
  return () => {
    ecrane--;
    Nativ.seteazaOcupat(ecrane > 0);
  };
}

/** Lasă în conversația lui un rând de la Fulger (ex. „Te-am sunat”). */
export const lasaNota = (c: ConvId, text: string) => adaugaMesaj(text, c);

/** A răspuns: trece în conversația apelului și pornește apelul cu motivul lui (el începe cu asta).
 *  `nativ`: id-ul apelului răspuns din ecranul de apel al iPhone-ului; ecranul din aplicație ține pasul cu el. */
export function raspunde(a: Apel, inlocuieste = false, nativ?: string, proba = false) {
  if (a.conv !== get().conv && get().convs.includes(a.conv)) switchConv(a.conv);
  const dest = { pathname: "/apel" as const, params: { motiv: a.motiv, conv: a.conv, ...(nativ != null ? { nativ: "1", apelId: nativ } : {}), ...(proba ? { demo: "chogni" } : {}) } };
  if (inlocuieste) router.replace(dest);
  else router.push(dest);
}

/** „Mai târziu”: te sună din nou peste o oră (serverul programează). */
export function maiTarziu(a: Apel) {
  void cere("/api/fulger/apel/mai-tarziu", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ motiv: a.motiv, conv: a.conv }) }).catch(() => {});
  lasaNota(a.conv, `Bine, te sun peste o oră. Voiam să-ți zic: ${a.motiv}`);
}

// „Răspunde cu mesaj”: chatul își deschide tastatura. Chatul ascultă cu `laCerereaDeScris`.
const scrie = new Set<() => void>();
let deScris = false;
export function cereSaScrie() {
  deScris = true;
  scrie.forEach((f) => f());
}
/** Pentru chat: `fn` se cheamă (o dată) când cineva cere să deschidă tastatura. Întoarce oprirea. */
export function laCerereaDeScris(fn: () => void): () => void {
  const f = () => {
    if (!deScris) return;
    deScris = false;
    fn();
  };
  scrie.add(f);
  f();
  return () => void scrie.delete(f);
}

/** Un apel de la el: dacă e proaspăt sună, dacă l-ai respins sau a trecut, rămâne în chat „Te-am sunat”. */
export function primesteApel(a: Apel) {
  if (ecrane > 0) return;
  if (a.respins || Date.now() - a.at > 120_000) return lasaNota(a.conv, `Te-am sunat: ${a.motiv}`);
  if (a.raspunde) return raspunde(a);
  ecrane++; // până se deschide ecranul, să nu sune de două ori
  setTimeout(() => void ecrane--, 1500);
  router.push({ pathname: "/te-suna", params: { motiv: a.motiv, conv: a.conv, at: String(a.at) } });
}

/** Notificările „Fulger te sună” (cu `apel` în date) cât e deschisă aplicația sau când o deschizi din ele. Întoarce oprirea.
 *  Le folosesc construcțiile fără apel nativ și serverul, când apelul adevărat n-a putut pleca. */
const vazute = new Set<string>();
export function ascultaApeluri(): () => void {
  const din = (n: Notifications.Notification) => {
    if (vazute.has(n.request.identifier)) return false;
    const a = toApel(n.request.content.data as Record<string, unknown> | null);
    if (!a) return false;
    vazute.add(n.request.identifier);
    primesteApel(a);
    return true;
  };
  const s1 = Notifications.addNotificationReceivedListener(din);
  const s2 = Notifications.addNotificationResponseReceivedListener((r) => din(r.notification));
  // Aplicația pornită chiar de atingerea notificării: răspunsul a venit înainte să ascultăm.
  try {
    const r = Notifications.getLastNotificationResponse();
    if (r && din(r.notification)) Notifications.clearLastNotificationResponse();
  } catch {}
  return () => {
    s1.remove();
    s2.remove();
  };
}

// ---------- apelul nativ (iPhone, CallKit) ----------

/** Ce apeluri ratate am scris deja în chat (să nu apară de două ori). */
const notate = new Set<string>();

/** Apelurile pe care nu le-ai preluat (ratate, respinse, venite în „Nu deranja”): rămân în chat „Te-am sunat”. */
async function noteazaRatate() {
  for (const r of await Nativ.ratate()) {
    const id = String(r?.id ?? "");
    const motiv = typeof r?.motiv === "string" ? r.motiv.trim() : "";
    if (!motiv || !id || notate.has(id)) continue;
    notate.add(id);
    lasaNota(esteConv(r.conv) ? r.conv : "main", `Te-am sunat: ${motiv.slice(0, 200)}`);
  }
}

/** Ai răspuns din ecranul de apel al iPhone-ului: intri direct în apel, fără ecranul care sună. */
async function intraInApel() {
  const a = await Nativ.raspunsInAsteptare();
  if (!a) return;
  const id = String(a.id ?? "");
  const motiv = typeof a.motiv === "string" ? a.motiv.trim() : "";
  try {
    if (!motiv) throw new Error("fără motiv");
    // Fulger era în fundal (sau închis, telefonul blocat): la următoarea deschidere cere fața, dacă blocarea e pornită.
    // Cu Fulger deschis în față nu: banda de apel îl face doar „inactiv” o clipă.
    if (AppState.currentState === "background") blocheazaLaRevenire();
    raspunde({ motiv: motiv.slice(0, 200), conv: esteConv(a.conv) ? a.conv : "main", at: Number(a.at) || Date.now() }, false, id);
  } catch {
    // N-a putut deschide apelul: nici ecranul de apel al telefonului nu rămâne deschis, în tăcere.
    Nativ.incheieApelNativ(id);
  }
}

/** Apelurile native: la pornire (apelul răspuns cât aplicația se deschidea, cele ratate) și pe urmă. Întoarce oprirea.
 *  Doar cu aplicația gata și cu tine în cont; până atunci telefonul le ține minte. */
export function ascultaApeluriNative(): () => void {
  if (!Nativ.areApelNativ) return () => {};
  void intraInApel();
  void noteazaRatate();
  const opriri = [Nativ.asculta("raspuns", () => void intraInApel()), Nativ.asculta("ratat", () => void noteazaRatate())];
  return () => opriri.forEach((f) => f());
}

/** Nu ești în cont: apelul răspuns n-are unde să ajungă (se închide imediat, nu după tăcere), iar cele ratate
 *  nu se scriu în contul în care intri după. Întoarce oprirea. */
export function respingeApeluriNative(): () => void {
  if (!Nativ.areApelNativ) return () => {};
  const curata = async () => {
    const a = await Nativ.raspunsInAsteptare();
    if (a) Nativ.incheieApelNativ(String(a.id ?? ""));
    await Nativ.ratate();
  };
  void curata();
  const opriri = [Nativ.asculta("raspuns", () => void curata()), Nativ.asculta("ratat", () => void Nativ.ratate())];
  return () => opriri.forEach((f) => f());
}
