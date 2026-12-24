// Notificările de pe server pe iPhone (Chogni, mementourile, mailurile importante, „Fulger te sună”),
// care vin prin Apple și cu aplicația închisă. Telefonul își trimite adresa (tokenul) la server.
// Construcțiile noi trimit și tokenul VoIP: cu el, apelul lui Fulger sună ca un apel adevărat.
import { getRecordingPermissionsAsync } from "expo-audio";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { asculta, tokenVoip } from "../../modules/fulger-apel";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { cere } from "./api";

/** Notificările oprite din Setările lui Fulger (nu din ale telefonului): serverul trimite doar apelurile. */
const CHEIE_MUT = "fulger-notif-oprite";
export async function oprescNotificarile(on: boolean) {
  await (on ? AsyncStorage.setItem(CHEIE_MUT, "1") : AsyncStorage.removeItem(CHEIE_MUT)).catch(() => {});
  await inregistreazaIphone();
}

/** Ce am trimis deja serverului (tokenul de notificări și cel VoIP), ca să nu-l trimitem de două ori. */
let trimis: string | null = null;
/** O singură înregistrare o dată: alta cerută între timp rulează după ea (ordinea contează la server). */
let inZbor: Promise<void> | null = null;
let iarasi = false;
let fortatIarasi = false;

/** Doar dacă telefonul a dat deja voie la notificări (nu întreabă aici).
 *  `fortat`: trimite chiar dacă a mai trimis la fel (ex. proba de apel din admin, ca serverul să aibă telefonul ăsta). */
export function inregistreazaIphone(fortat = false): Promise<void> {
  if (Platform.OS !== "ios") return Promise.resolve();
  if (inZbor) {
    iarasi = true;
    fortatIarasi = fortatIarasi || fortat;
    return inZbor;
  }
  inZbor = (async () => {
    let f = fortat;
    do {
      iarasi = false;
      await inregistreaza(f);
      f = fortatIarasi;
      fortatIarasi = false;
    } while (iarasi);
  })().finally(() => {
    inZbor = null;
  });
  return inZbor;
}

async function inregistreaza(fortat: boolean): Promise<void> {
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return;
    const t = await Notifications.getDevicePushTokenAsync();
    const token = typeof t.data === "string" ? t.data : null;
    if (!token) return;
    // Apelul adevărat doar cu microfonul permis: din ecranul blocat iPhone-ul nu poate cere voie, iar fără microfon
    // apelul ar fi mut. Până atunci apelul vine ca notificare și cere microfonul în aplicație.
    const mic = await getRecordingPermissionsAsync().catch(() => null);
    const voip = mic?.granted ? await tokenVoip() : null;
    const mut = (await AsyncStorage.getItem(CHEIE_MUT).catch(() => null)) === "1";
    const cheie = `${token}|${voip ?? ""}|${mut ? 1 : 0}`;
    if (cheie === trimis && !fortat) return;
    const r = await cere("/api/fulger/chogni", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sub: { apns: token, ...(voip ? { voip } : {}), ...(mut ? { mut } : {}) } }),
    });
    if (r.ok) trimis = cheie;
  } catch {
    // Fără internet sau fără semnătura pentru notificări (construcțiile de test): încearcă la următoarea pornire.
  }
}

/** Înainte să ieși din cont: serverul nu mai trimite pe telefonul ăsta mesajele contului (le-ar citi cine intră după tine). */
export async function scoateTelefonul(): Promise<void> {
  // Și ce era pus deja în telefon (Android).
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  if (Platform.OS !== "ios") return;
  try {
    await inZbor;
    const t = await Notifications.getDevicePushTokenAsync();
    if (typeof t.data !== "string") return;
    await cere("/api/fulger/chogni", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ apns: t.data }) });
    trimis = null;
  } catch {
    // Fără internet: dacă intră alt cont pe telefon, serverul mută singur adresa la el.
  }
}

/** Ai ieșit din cont: următorul cont își trimite din nou adresa. */
export function uitaInregistrarea() {
  trimis = null;
}

/** Tokenul VoIP vine de la iOS uneori după pornire (sau se schimbă): atunci îl trimitem din nou. Întoarce oprirea. */
export function ascultaTokenVoip(): () => void {
  return asculta("token", () => void inregistreazaIphone());
}
