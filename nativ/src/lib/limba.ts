// Limba aplicației AN: când contul e pe engleză, textele de pe ecran trec în engleză (ca pe site).
// Cheia e textul românesc exact; dicționarul vine de pe site (en-site.ts) plus ce are doar aplicația (en.ts).
// Mesajele din chat nu se traduc niciodată (T cu „brut”).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore, type ReactNode } from "react";
import { ActionSheetIOS, Alert, type AlertButton } from "react-native";
import { EXACT as EXACT_SITE, TIPARE as TIPARE_SITE } from "./en-site";
import { EXACT as EXACT_AN, TIPARE as TIPARE_AN } from "./en";

export type LimbaUi = "ro" | "en";
const CHEIE = "fulger-limba";

let lb: LimbaUi = "ro";
const asculta = new Set<() => void>();

const exact = new Map<string, string>([...Object.entries(EXACT_SITE), ...Object.entries(EXACT_AN)]);
// Tiparele aplicației întâi: sunt mai precise pentru ecranele ei.
const tipare = [...TIPARE_AN, ...TIPARE_SITE].map(([re, r]) => [new RegExp(re, "u"), r] as const);
const gasite = new Map<string, string | null>();

export const limbaUi = () => lb;

export function setLimbaUi(l: LimbaUi) {
  if (l === lb) return;
  lb = l;
  asculta.forEach((f) => f());
}

/** La pornire: limba ținută în telefon (o pune și Setările, și răspunsul serverului). */
export async function incarcaLimbaUi() {
  const v = await AsyncStorage.getItem(CHEIE).catch(() => null);
  lb = v === "en" ? "en" : "ro";
}

/** Limba aleasă în cont, când telefonul n-are încă una (aplicația abia instalată): primul ecran apare deja în ea. */
export async function limbaDinCont(l: LimbaUi) {
  const v = await AsyncStorage.getItem(CHEIE).catch(() => null);
  if (v === "ro" || v === "en") return;
  setLimbaUi(l);
  void AsyncStorage.setItem(CHEIE, l).catch(() => {});
}

export function useLimbaUi(): LimbaUi {
  return useSyncExternalStore(
    (f) => {
      asculta.add(f);
      return () => void asculta.delete(f);
    },
    () => lb,
  );
}

function cauta(k: string): string | null {
  const g = gasite.get(k);
  if (g !== undefined) return g;
  let r: string | null = exact.get(k) ?? null;
  if (r == null) for (const [re, x] of tipare) if (re.test(k)) { r = k.replace(re, x); break; }
  gasite.set(k, r);
  return r;
}

/** Textul în limba aplicației (în română rămâne cum e). Ce nu e în dicționar rămâne neschimbat. */
export function tr<S extends string | undefined | null>(s: S): S {
  if (lb !== "en" || !s) return s;
  const k = s.replace(/\s+/g, " ").trim();
  if (!k || !/\p{L}/u.test(k)) return s;
  const t = cauta(k);
  if (t == null) return s;
  return ((s.match(/^\s*/)?.[0] ?? "") + t + (s.match(/\s*$/)?.[0] ?? "")) as S;
}

/** Copiii unui text: dacă sunt doar bucăți de text, se traduc împreună (ca un singur rând); altfel, fiecare bucată în parte. */
export function trCopii(c: ReactNode): ReactNode {
  if (lb !== "en") return c;
  if (typeof c === "string") return tr(c);
  if (!Array.isArray(c)) return c;
  const simple = c.every((x) => x == null || typeof x === "boolean" || typeof x === "string" || typeof x === "number");
  if (simple) {
    const tot = c.filter((x) => typeof x === "string" || typeof x === "number").join("");
    const t = tr(tot);
    return t === tot ? c : t;
  }
  return c.map((x) => (typeof x === "string" ? tr(x) : x));
}

// Ferestrele de sistem (Alert, foaia de alegeri de pe iPhone) primesc textele traduse, fără să schimbăm fiecare loc.
let pornit = false;
export function traduceFerestrele() {
  if (pornit) return;
  pornit = true;
  const alerta = Alert.alert.bind(Alert);
  Alert.alert = (titlu: string, mesaj?: string, butoane?: AlertButton[], opt?: Parameters<typeof Alert.alert>[3]) =>
    alerta(tr(titlu), tr(mesaj), butoane?.map((b) => ({ ...b, text: tr(b.text) })), opt);
  const foaie = ActionSheetIOS.showActionSheetWithOptions.bind(ActionSheetIOS);
  ActionSheetIOS.showActionSheetWithOptions = (o, cb) => foaie({ ...o, options: o.options.map((x) => tr(x)), title: tr(o.title), message: tr(o.message) }, cb);
}
