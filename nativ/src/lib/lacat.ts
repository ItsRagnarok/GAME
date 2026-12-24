// Siguranța, ca în aplicația de iPhone de dinainte: blocarea cu Face ID (sau Touch ID, sau codul telefonului)
// și ascunderea conversației în lista de aplicații. Alegerile stau în telefon.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

export type TipLacat = "faceid" | "touchid" | "cod" | "nimic";

const CHEIE = "fulger-lacat";
const CHEIE_ASCUNDE = "fulger-ascunde";
/** După cât timp plecat din aplicație o blocăm din nou. */
export const BLOCHEAZA_DUPA_MS = 5 * 60_000;

let pornit = false;
let ascunde = false;
const listeners = new Set<() => void>();
const anunta = () => listeners.forEach((l) => l());

/** La pornire, înainte de primul ecran (ca să știm de la prima clipă dacă e blocat). */
export async function incarcaLacat() {
  const [a, b] = await Promise.all([AsyncStorage.getItem(CHEIE).catch(() => null), AsyncStorage.getItem(CHEIE_ASCUNDE).catch(() => null)]);
  pornit = a === "1";
  ascunde = b === "1";
}

export const lacatPornit = () => pornit;
export const ascundePornit = () => ascunde;

// Un apel preluat din ecranul de apel al iPhone-ului cât Fulger era în fundal: la următoarea deschidere
// cere fața (dacă blocarea e pornită), oricât de puțin a trecut. Apelul continuă sub ecranul blocat.
let dupaApel = false;
export function blocheazaLaRevenire() {
  dupaApel = true;
}
/** O singură dată: spune dacă trebuie blocat acum și uită cererea. */
export function iaBlocareaDupaApel(): boolean {
  const v = dupaApel;
  dupaApel = false;
  return v;
}

export function setLacat(on: boolean) {
  pornit = on;
  void AsyncStorage.setItem(CHEIE, on ? "1" : "0").catch(() => {});
  anunta();
}
export function setAscunde(on: boolean) {
  ascunde = on;
  void AsyncStorage.setItem(CHEIE_ASCUNDE, on ? "1" : "0").catch(() => {});
  anunta();
}

/** Alegerile de siguranță; componenta se redesenează când se schimbă. */
export function useSiguranta(): { lacat: boolean; ascunde: boolean } {
  const k = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${pornit ? 1 : 0}${ascunde ? 1 : 0}`,
  );
  return { lacat: k[0] === "1", ascunde: k[1] === "1" };
}

/** Ce poate telefonul: Face ID, Touch ID, doar codul sau nimic. */
export async function disponibil(): Promise<TipLacat> {
  try {
    const [hw, inrolat, nivel, tipuri] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    if (hw && inrolat) {
      if (tipuri.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return "faceid";
      if (tipuri.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return "touchid";
    }
    return nivel !== LocalAuthentication.SecurityLevel.NONE ? "cod" : "nimic";
  } catch {
    return "nimic";
  }
}

/** Cum îi spunem pe ecran. */
export const numeLacat = (tip: TipLacat) => (Platform.OS === "android" && tip !== "cod" && tip !== "nimic" ? (tip === "faceid" ? "recunoașterea feței" : "amprenta") : tip === "faceid" ? "Face ID" : tip === "touchid" ? "Touch ID" : "codul telefonului");

/** Rezultatul: ok, anulat de om (fără „greșit”) sau nereușit. */
export type Verificare = "ok" | "anulat" | "gresit";

/** Cere fața (sau codul telefonului, dacă Face ID nu merge). */
export async function deblocheaza(motiv: string): Promise<Verificare> {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: motiv,
      cancelLabel: "Anulează",
      fallbackLabel: "Folosește codul",
      disableDeviceFallback: false,
    });
    if (r.success) return "ok";
    return r.error === "user_cancel" || r.error === "system_cancel" || r.error === "app_cancel" ? "anulat" : "gresit";
  } catch {
    return "gresit";
  }
}

// Cât e blocat (ecranul cu Face ID e sus), ferestrele care se deschid singure în chat (rezumatul, acordul, turul) așteaptă.
let blocatAcum = false;
const ascultaBlocat = new Set<() => void>();
export function setBlocatAcum(v: boolean) {
  if (v === blocatAcum) return;
  blocatAcum = v;
  ascultaBlocat.forEach((l) => l());
}
export function useBlocat(): boolean {
  return useSyncExternalStore(
    (l) => {
      ascultaBlocat.add(l);
      return () => ascultaBlocat.delete(l);
    },
    () => blocatAcum,
  );
}
