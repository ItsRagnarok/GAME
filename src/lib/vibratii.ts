import { Capacitor } from "@capacitor/core";

/**
 * Vibrațiile lui Fulger. În aplicație (iPhone și Android) folosesc motorul de haptice al
 * telefonului, cu atingeri fine; pe site merg doar pe Android (iPhone nu lasă site-urile să vibreze).
 */
export type FelVibratie = "trimite" | "raspuns" | "singur" | "gest" | "apelDa" | "apelNu" | "eroare" | "lung";
export type Intensitate = "fina" | "medie" | "puternica";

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

const STIL = { fina: "LIGHT", medie: "MEDIUM", puternica: "HEAVY" } as const;
const MAI_USOR = { fina: "LIGHT", medie: "LIGHT", puternica: "MEDIUM" } as const;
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
};
const dupa = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function vibreaza(fel: FelVibratie, i: Intensitate = "medie") {
  const h = nativ();
  try {
    if (h) {
      switch (fel) {
        case "trimite":
          return await h.impact({ style: STIL[i] });
        case "raspuns":
          return await h.impact({ style: MAI_USOR[i] });
        case "singur":
          await h.impact({ style: STIL[i] });
          await dupa(130);
          return await h.impact({ style: STIL[i] });
        case "gest":
          await h.selectionStart();
          await h.selectionChanged();
          return await h.selectionEnd();
        case "apelDa":
          return await h.notification({ type: "SUCCESS" });
        case "apelNu":
          await h.impact({ style: MAI_USOR[i] });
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
