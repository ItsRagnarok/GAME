import { Capacitor } from "@capacitor/core";

/**
 * Vibrațiile lui Fulger. În aplicație (iPhone și Android) folosesc motorul de haptice al
 * telefonului, cu atingeri fine; pe site merg doar pe Android (iPhone nu lasă site-urile să vibreze).
 * Merg împreună cu sunetele: fiecare sunet are vibrația lui, în același moment.
 */
export type FelVibratie =
  // momentele din chat
  | "trimite"
  | "raspuns"
  | "singur"
  | "gest"
  | "apelDa"
  | "apelNu"
  | "eroare"
  | "lung"
  // lângă sunete
  | "atingere"
  | "tick"
  | "succes"
  | "trasnet"
  | "bubuit"
  | "scanteie"
  | "incarca"
  | "supra"
  | "pocnet";
export type Intensitate = "fina" | "medie" | "puternica";

const CHEIE = "fulger-vibratii";
const CHEIE_K = "fulger-vibratii-k";

export function vibratiiPornite(): boolean {
  try {
    return localStorage.getItem(CHEIE) !== "0";
  } catch {
    return true;
  }
}
export function setVibratii(on: boolean) {
  try {
    localStorage.setItem(CHEIE, on ? "1" : "0");
  } catch {}
}
export function intensitateAleasa(): Intensitate {
  try {
    const v = localStorage.getItem(CHEIE_K);
    return v === "fina" || v === "puternica" ? v : "medie";
  } catch {
    return "medie";
  }
}
export function setIntensitate(i: Intensitate) {
  try {
    localStorage.setItem(CHEIE_K, i);
  } catch {}
}

type Haptics = {
  impact(o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void>;
  notification(o: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void>;
  vibrate(o: { duration: number }): Promise<void>;
  selectionStart(): Promise<void>;
  selectionChanged(): Promise<void>;
  selectionEnd(): Promise<void>;
};
type Cap = { registerPlugin?: (n: string) => unknown; PluginHeaders?: { name: string }[]; isPluginAvailable?: (n: string) => boolean };

let plugin: Haptics | null | undefined;
function nativ(): Haptics | null {
  if (plugin !== undefined) return plugin;
  if (typeof window === "undefined") return null;
  const cap = Capacitor as unknown as Cap;
  const are = cap.PluginHeaders?.some((h) => h.name === "Haptics") || cap.isPluginAvailable?.("Haptics");
  plugin = are && cap.registerPlugin ? (cap.registerPlugin("Haptics") as Haptics) : null;
  return plugin;
}

/** Unde merg vibrațiile pe telefonul ăsta. */
export function undeVibreaza(): "aplicatie" | "site" | "nu" {
  if (nativ()) return "aplicatie";
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && /Android/i.test(navigator.userAgent)) return "site";
  return "nu";
}

type Stil = "LIGHT" | "MEDIUM" | "HEAVY";
const TREPTE: Stil[] = ["LIGHT", "MEDIUM", "HEAVY"];
/** Un stil urcat sau coborât după intensitatea aleasă (fină: o treaptă mai jos, puternică: una mai sus). */
const stil = (baza: Stil, i: Intensitate): Stil => TREPTE[Math.max(0, Math.min(2, TREPTE.indexOf(baza) + (i === "fina" ? -1 : i === "puternica" ? 1 : 0)))];
const K = { fina: 0.7, medie: 1, puternica: 1.7 } as const;
const TIPAR: Record<FelVibratie, number[]> = {
  trimite: [30],
  raspuns: [22],
  singur: [35, 110, 35],
  gest: [18],
  apelDa: [50],
  apelNu: [35, 90, 60],
  eroare: [70, 90, 70],
  lung: [500],
  atingere: [20],
  tick: [12],
  succes: [25, 70, 40],
  trasnet: [80],
  bubuit: [60, 60, 120],
  scanteie: [10],
  incarca: [18],
  supra: [40, 60, 40],
  pocnet: [35],
};
/** Cele care vin des (scântei, tras cu degetul): cel mult una la atâtea milisecunde. */
const RAR: Partial<Record<FelVibratie, number>> = { scanteie: 70, tick: 90, incarca: 120, raspuns: 400 };
const ultima: Partial<Record<FelVibratie, number>> = {};
const dupa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Vibrează. Fără intensitate dată: folosește alegerea din Setări și nu face nimic dacă sunt oprite. */
export async function vibreaza(fel: FelVibratie, forta?: Intensitate) {
  if (typeof window === "undefined") return;
  if (!forta && !vibratiiPornite()) return;
  const i = forta ?? intensitateAleasa();
  const acum = Date.now();
  const rar = RAR[fel];
  if (rar && acum - (ultima[fel] ?? 0) < rar) return;
  ultima[fel] = acum;
  const h = nativ();
  try {
    if (h) {
      switch (fel) {
        case "trimite":
        case "atingere":
          return await h.impact({ style: stil("MEDIUM", i) });
        case "raspuns":
        case "scanteie":
        case "incarca":
          return await h.impact({ style: stil("LIGHT", i) });
        case "pocnet":
          return await h.impact({ style: stil("MEDIUM", i) });
        case "trasnet":
          return await h.impact({ style: "HEAVY" });
        case "bubuit":
          await h.impact({ style: stil("MEDIUM", i) });
          await dupa(90);
          return await h.impact({ style: "HEAVY" });
        case "supra":
        case "singur":
          await h.impact({ style: stil("MEDIUM", i) });
          await dupa(130);
          return await h.impact({ style: stil("MEDIUM", i) });
        case "gest":
        case "tick":
          await h.selectionStart();
          await h.selectionChanged();
          return await h.selectionEnd();
        case "apelDa":
        case "succes":
          return await h.notification({ type: "SUCCESS" });
        case "apelNu":
          await h.impact({ style: stil("LIGHT", i) });
          await dupa(110);
          return await h.impact({ style: "HEAVY" });
        case "eroare":
          return await h.notification({ type: "ERROR" });
        case "lung":
          return await h.vibrate({ duration: 500 });
      }
    }
    if (undeVibreaza() === "site") navigator.vibrate(TIPAR[fel].map((v, n) => (n % 2 ? v : Math.max(4, Math.round(v * K[i])))));
  } catch {
    // O vibrație ratată nu trebuie să strice nimic.
  }
}
