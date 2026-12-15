import "server-only";
import { createSign } from "node:crypto";

// Notificări native pe Android prin Firebase Cloud Messaging (API v1).
// În Vercel: FIREBASE_SERVICE_ACCOUNT = tot fișierul JSON al contului de serviciu din Firebase.

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

function account(): ServiceAccount | null {
  try {
    const a = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "null");
    return a?.project_id && a?.client_email && a?.private_key ? a : null;
  } catch {
    return null;
  }
}

export const fcmOn = () => !!account();

const b64u = (s: string | Buffer) => Buffer.from(s).toString("base64url");

let cached: { token: string; until: number } | null = null;
async function accessToken(a: ServiceAccount): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64u(
    JSON.stringify({
      iss: a.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = createSign("RSA-SHA256")
    .update(`${head}.${claims}`)
    .sign(a.private_key.replace(/\\n/g, "\n"));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64u(sig)}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;
  if (!res.ok || !data?.access_token)
    throw new Error(`Google OAuth ${res.status}`);
  cached = {
    token: data.access_token,
    until: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

/** Trimite notificarea pe telefon. Întoarce false dacă telefonul nu mai are tokenul ăsta (aplicația ștearsă). */
/** nativ = aplicația are ecranul de apel: trimitem doar date, ca ea să sune pe tot ecranul (fără notificarea obișnuită). */
export async function sendFcm(
  token: string,
  title: string,
  body: string,
  data: Record<string, string> = {},
  apel = false,
  nativ = false,
): Promise<boolean> {
  const a = account();
  if (!a) throw new Error("Lipsește FIREBASE_SERVICE_ACCOUNT.");
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${await accessToken(a)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        message: nativ
          ? {
              token,
              data: { ...data, title, body },
              android: { priority: "high", ttl: "120s" },
            }
          : {
              token,
              notification: { title, body },
              data,
              android: {
                priority: "high",
                // un apel care nu e preluat în 2 minute nu mai are rost să sune
                ttl: apel ? "120s" : "21600s",
                notification: {
                  channel_id: apel ? "apeluri" : "mesaje",
                  icon: "ic_stat_fulger",
                  color: "#C6FF4A",
                  default_sound: true,
                  ...(apel
                    ? {
                        tag: "fulger-apel",
                        visibility: "PUBLIC",
                        notification_priority: "PRIORITY_MAX",
                        default_vibrate_timings: false,
                        vibrate_timings: [
                          "0.8s",
                          "0.6s",
                          "0.8s",
                          "0.6s",
                          "0.8s",
                        ],
                      }
                    : {}),
                },
              },
            },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (res.ok) return true;
  const err = await res.text();
  if (res.status === 404 || err.includes("UNREGISTERED")) return false;
  throw new Error(`FCM ${res.status}: ${err.slice(0, 200)}`);
}
