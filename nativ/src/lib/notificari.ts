// Notificările de pe server pe iPhone (Chogni, mementourile, mailurile importante, „Fulger te sună”),
// care vin prin Apple și cu aplicația închisă. Telefonul își trimite adresa (tokenul) la server.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { cere } from "./api";

let trimis: string | null = null;

/** Doar dacă telefonul a dat deja voie la notificări (nu întreabă aici). */
export async function inregistreazaIphone(): Promise<void> {
  if (Platform.OS !== "ios") return;
  try {
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) return;
    const t = await Notifications.getDevicePushTokenAsync();
    const token = typeof t.data === "string" ? t.data : null;
    if (!token || token === trimis) return;
    const r = await cere("/api/fulger/chogni", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sub: { apns: token } }),
    });
    if (r.ok) trimis = token;
  } catch {
    // Fără internet sau fără semnătura pentru notificări (construcțiile de test): încearcă la următoarea pornire.
  }
}
