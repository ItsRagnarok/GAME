// Vibrațiile lui Fulger, ca pe site (Setări › Vibrații): pornite sau oprite și cât de tare.
// Fiecare moment din aplicație are felul lui de vibrație; aici se hotărăște cum se simte.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";

export type FelVibratie =
  // momentele din chat
  | "trimite"
  | "raspuns"
  | "singur"
  | "gest"
  | "apelDa"
  | "apelNu"
  | "eroare"
  | "copiat"
  | "sterge"
  // lângă animații
  | "atingere"
  | "tick"
  | "succes"
  | "trasnet"
  | "pocnet"
  // fulgerul din chatul gol
  | "scanteie"
  | "incarca"
  | "bubuit"
  | "supra";
export type Intensitate = "fina" | "medie" | "puternica";

const CHEIE = "fulger-vibratii";
const CHEIE_K = "fulger-vibratii-k";

let pornite = true;
let intensitate: Intensitate = "medie";

/** La pornire, înainte de primul ecran. */
export async function incarcaVibratii() {
  const [on, k] = await Promise.all([AsyncStorage.getItem(CHEIE).catch(() => null), AsyncStorage.getItem(CHEIE_K).catch(() => null)]);
  pornite = on !== "0";
  intensitate = k === "fina" || k === "puternica" ? k : "medie";
}

export const vibratiiPornite = () => pornite;
export const intensitateAleasa = () => intensitate;

export function setVibratii(on: boolean) {
  pornite = on;
  void AsyncStorage.setItem(CHEIE, on ? "1" : "0").catch(() => {});
}
export function setIntensitate(i: Intensitate) {
  intensitate = i;
  void AsyncStorage.setItem(CHEIE_K, i).catch(() => {});
}

const S = Haptics.ImpactFeedbackStyle;
type Stil = Haptics.ImpactFeedbackStyle;
const TREPTE: Stil[] = [S.Light, S.Medium, S.Heavy];
/** Fină: o treaptă mai jos; puternică: una mai sus (ca pe site). */
const stil = (baza: Stil, i: Intensitate): Stil => {
  const k = TREPTE.indexOf(baza);
  if (k < 0) return i === "fina" ? S.Soft : i === "puternica" ? S.Rigid : baza;
  return TREPTE[Math.max(0, Math.min(2, k + (i === "fina" ? -1 : i === "puternica" ? 1 : 0)))];
};

/** Cele care vin des: cel mult una la atâtea milisecunde. */
const RAR: Partial<Record<FelVibratie, number>> = { scanteie: 70, tick: 90, incarca: 120, raspuns: 400, supra: 260, bubuit: 300, trasnet: 120 };
const ultima: Partial<Record<FelVibratie, number>> = {};
const dupa = (ms: number) => new Promise((r) => setTimeout(r, ms));
const impact = (s: Stil) => Haptics.impactAsync(s);

/** Vibrează. Fără intensitate dată: folosește alegerea din Setări și nu face nimic dacă sunt oprite. */
export async function vibreaza(fel: FelVibratie, forta?: Intensitate) {
  if (!forta && !pornite) return;
  const i = forta ?? intensitate;
  const acum = Date.now();
  const rar = RAR[fel];
  if (rar && acum - (ultima[fel] ?? 0) < rar) return;
  ultima[fel] = acum;
  try {
    switch (fel) {
      case "trimite":
      case "atingere":
      case "pocnet":
        return await impact(stil(S.Medium, i));
      case "raspuns":
        return await impact(stil(S.Light, i));
      case "trasnet":
        return await impact(S.Heavy);
      case "scanteie":
        return await impact(stil(S.Light, i));
      case "incarca":
        return await impact(stil(S.Medium, i));
      case "bubuit":
        await impact(S.Heavy);
        await dupa(90);
        return await impact(S.Heavy);
      case "supra":
        await impact(S.Heavy);
        await dupa(70);
        await impact(stil(S.Medium, i));
        await dupa(70);
        return await impact(S.Heavy);
      case "singur":
        await impact(stil(S.Medium, i));
        await dupa(130);
        return await impact(stil(S.Medium, i));
      case "gest":
      case "tick":
        return await Haptics.selectionAsync();
      case "apelDa":
      case "succes":
      case "copiat":
        return await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case "sterge":
        return await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      case "apelNu":
        await impact(stil(S.Light, i));
        await dupa(110);
        return await impact(S.Heavy);
      case "eroare":
        return await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  } catch {
    // O vibrație ratată nu trebuie să strice nimic.
  }
}
