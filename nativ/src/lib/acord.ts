// Acordul pentru furnizorii externi de inteligență artificială (cerut de Apple, regula 5.1.2(i)):
// înainte de primul mesaj, omul află că mesajele, pozele și mesajele vocale pleacă la ei ca să-i poată răspunde.
// Se ține pe cont, pe server (o singură întrebare, pe orice telefon), și în telefon, ca să știm de la prima clipă.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { cere } from "./api";

/** „?” = încă nu știm; true = de acord; false = n-a fost de acord (încă). */
export type Acord = "?" | boolean;

let acord: Acord = "?";
/** A ales „Nu acum”: nu mai deschidem singuri ecranul până nu-l cere el. */
let amanat = false;
let cont: string | null = null;
/** Crește la fiecare alegere făcută pe telefon: un răspuns de la server plecat înainte de ea nu o mai schimbă. */
let alegeri = 0;
const listeners = new Set<() => void>();
const anunta = () => listeners.forEach((l) => l());
const cheie = (email: string | null) => `fulger-acord-ai:${(email ?? "").toLowerCase()}`;

export const acordAI = () => acord;
export const acordDat = () => acord === true;

export function useAcord(): { acord: Acord; amanat: boolean } {
  const k = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${String(acord)}|${amanat ? 1 : 0}`,
  );
  const [a, b] = k.split("|");
  return { acord: a === "?" ? "?" : a === "true", amanat: b === "1" };
}

async function server(): Promise<{ acord: boolean | null; salvat: boolean } | null> {
  try {
    const res = await cere("/api/fulger/acord");
    if (!res.ok) return null;
    const d = (await res.json()) as { acord?: unknown; salvat?: unknown };
    return { acord: typeof d.acord === "boolean" ? d.acord : null, salvat: d.salvat === true };
  } catch {
    return null;
  }
}

async function trimite(da: boolean) {
  await cere("/api/fulger/acord", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: da }) }).catch(() => null);
}

/** Află ce a ales contul ăsta (întâi din telefon, apoi de pe server). */
export async function incarcaAcord(email: string | null) {
  if (cont !== email) {
    cont = email;
    acord = "?";
    amanat = false;
    anunta();
  }
  const n = alegeri;
  const local = (await AsyncStorage.getItem(cheie(email)).catch(() => null)) === "1";
  if (cont !== email || n !== alegeri) return;
  if (local && acord === "?") {
    acord = true;
    anunta();
  }
  const s = await server();
  if (cont !== email || n !== alegeri) return;
  if (!s) {
    // Fără internet sau fără răspuns: rămâne ce știe telefonul.
    if (acord === "?") acord = local;
  } else if (s.acord === true) {
    acord = true;
    void AsyncStorage.setItem(cheie(email), "1").catch(() => {});
  } else if (s.acord === false) {
    acord = false;
    void AsyncStorage.removeItem(cheie(email)).catch(() => {});
  } else {
    // Serverul nu știe încă: dacă a fost de acord pe telefonul ăsta, îl trecem și pe cont.
    if (local && s.salvat) void trimite(true);
    acord = local;
  }
  anunta();
}

/** „Sunt de acord”. */
export function daAcord() {
  alegeri++;
  acord = true;
  amanat = false;
  void AsyncStorage.setItem(cheie(cont), "1").catch(() => {});
  void trimite(true);
  anunta();
}

/** „Nu acum”: nu se poate scrie până nu redeschide ecranul și e de acord. */
export function amanaAcord() {
  amanat = true;
  anunta();
}

/** Redeschide ecranul (din rândul de sub chat). Ecranul e un strat al chatului, așa că apare de fiecare dată. */
export function cereDinNouAcord() {
  amanat = false;
  anunta();
}
