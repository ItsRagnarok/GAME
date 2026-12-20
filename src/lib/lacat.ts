import { Capacitor } from "@capacitor/core";

/**
 * Blocarea cu Face ID, în aplicația de iPhone. Pe site sau într-o aplicație mai veche nu există:
 * atunci `lacat()` dă null și în Setări nu apare nimic.
 * Pornirea blocării se ține minte în telefon (localStorage), ca să știm de la prima clipă dacă e blocat.
 */
type Lacat = {
  disponibil(): Promise<{ are: boolean; tip: "faceid" | "touchid" | "cod" | "nimic"; ascunde: boolean }>;
  deblocheaza(o: { motiv: string }): Promise<{ ok: boolean; cod: number }>;
  ascunde(o: { on: boolean }): Promise<void>;
};
type Cap = { registerPlugin?: (n: string) => unknown; PluginHeaders?: { name: string }[]; isPluginAvailable?: (n: string) => boolean };

let plugin: Lacat | null | undefined;
export function lacat(): Lacat | null {
  if (plugin !== undefined) return plugin;
  if (typeof window === "undefined") return null;
  const cap = Capacitor as unknown as Cap;
  const are = cap.PluginHeaders?.some((h) => h.name === "Lacat") || cap.isPluginAvailable?.("Lacat");
  plugin = are && cap.registerPlugin ? (cap.registerPlugin("Lacat") as Lacat) : null;
  return plugin;
}

const CHEIE = "fulger-lacat";
/** După cât timp plecat din aplicație o blocăm din nou. */
export const BLOCHEAZA_DUPA_MS = 5 * 60_000;

export const lacatPornit = () => {
  try {
    return !!lacat() && localStorage.getItem(CHEIE) === "1";
  } catch {
    return false;
  }
};
export const setLacat = (on: boolean) => {
  try {
    if (on) localStorage.setItem(CHEIE, "1");
    else localStorage.removeItem(CHEIE);
  } catch {}
};

/** Cum îi spunem pe ecran: Face ID, Touch ID sau codul telefonului. */
export const numeLacat = (tip: string) => (tip === "faceid" ? "Face ID" : tip === "touchid" ? "Touch ID" : "codul telefonului");
