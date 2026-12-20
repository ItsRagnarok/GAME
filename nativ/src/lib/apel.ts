// „Fulger te sună” cât e deschisă aplicația, ca în A.O. (fulger.tsx: ringRef, answer, leaveNote).
// Un apel vine cu motivul, conversația și ora; dacă e proaspăt sună (ecranul „te-suna”), altfel rămâne în chat „Te-am sunat”.
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { cere } from "./api";
import { adaugaMesaj } from "./chogni";
import { switchConv } from "./conv";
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
/** Pentru ecranele de apel: `useEffect(ecranDeApel, [])`. */
export function ecranDeApel() {
  ecrane++;
  return () => void ecrane--;
}

/** Lasă în conversația lui un rând de la Fulger (ex. „Te-am sunat”). */
export const lasaNota = (c: ConvId, text: string) => adaugaMesaj(text, c);

/** A răspuns: trece în conversația apelului și pornește apelul cu motivul lui (el începe cu asta). */
export function raspunde(a: Apel, inlocuieste = false) {
  if (a.conv !== get().conv && get().convs.includes(a.conv)) switchConv(a.conv);
  const dest = { pathname: "/apel" as const, params: { motiv: a.motiv, conv: a.conv } };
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

/** Notificările „Fulger te sună” (cu `apel` în date) cât e deschisă aplicația sau când o deschizi din ele. Întoarce oprirea. */
export function ascultaApeluri(): () => void {
  const vazute = new Set<string>();
  const din = (n: Notifications.Notification) => {
    if (vazute.has(n.request.identifier)) return;
    const a = toApel(n.request.content.data as Record<string, unknown> | null);
    if (!a) return;
    vazute.add(n.request.identifier);
    primesteApel(a);
  };
  const s1 = Notifications.addNotificationReceivedListener(din);
  const s2 = Notifications.addNotificationResponseReceivedListener((r) => din(r.notification));
  return () => {
    s1.remove();
    s2.remove();
  };
}
