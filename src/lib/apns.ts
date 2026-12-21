import "server-only";
import { createPrivateKey, sign } from "node:crypto";
import { connect } from "node:http2";

// Notificări pe iPhone (aplicația nativă, AN) direct prin Apple (APNs), cu aplicația închisă.
// În Vercel: APNS_KEY_ID și APNS_KEY_P8 (cheia .p8 cu „Apple Push Notifications service” bifat).
// Dacă lipsesc, folosește cheia de la „Continuă cu Apple” (APPLE_KEY_ID / APPLE_PRIVATE_KEY),
// dacă pe ea e bifat și APNs. Echipa: APPLE_TEAM_ID.

const TOPIC = process.env.APNS_TOPIC || "ro.fulger.nativ";
const TEAM = () => process.env.APPLE_TEAM_ID || "5D6KVM68NZ";

function cheie(): { id: string; p8: string } | null {
  const id = process.env.APNS_KEY_ID || process.env.APPLE_KEY_ID;
  const p8 = process.env.APNS_KEY_P8 || process.env.APPLE_PRIVATE_KEY;
  return id && p8 ? { id, p8: p8.replace(/\\n/g, "\n") } : null;
}

export const apnsOn = () => !!cheie();

const b64u = (s: string | Buffer) => Buffer.from(s).toString("base64url");

// Apple vrea același token reînnoit cel mult o dată la 20 de minute și cel puțin o dată pe oră.
let jwt: { token: string; pana: number } | null = null;
function token(): string {
  if (jwt && jwt.pana > Date.now()) return jwt.token;
  const k = cheie();
  if (!k) throw new Error("Lipsește cheia APNs.");
  const pem = k.p8.includes("BEGIN") ? k.p8 : `-----BEGIN PRIVATE KEY-----\n${k.p8}\n-----END PRIVATE KEY-----`;
  const cap = b64u(JSON.stringify({ alg: "ES256", kid: k.id }));
  const corp = b64u(JSON.stringify({ iss: TEAM(), iat: Math.floor(Date.now() / 1000) }));
  const semn = sign("sha256", Buffer.from(`${cap}.${corp}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  jwt = { token: `${cap}.${corp}.${b64u(semn)}`, pana: Date.now() + 40 * 60_000 };
  return jwt.token;
}

type Raspuns = { status: number; motiv?: string };

function trimite(gazda: string, device: string, payload: string, prioritate: string): Promise<Raspuns> {
  return new Promise((resolve, reject) => {
    const s = connect(`https://${gazda}`);
    const gata = (r: Raspuns | Error) => {
      s.close();
      if (r instanceof Error) reject(r);
      else resolve(r);
    };
    s.on("error", gata);
    s.setTimeout(10_000, () => gata(new Error("APNs: timp depășit")));
    const req = s.request({
      ":method": "POST",
      ":path": `/3/device/${device}`,
      authorization: `bearer ${token()}`,
      "apns-topic": TOPIC,
      "apns-push-type": "alert",
      "apns-priority": prioritate,
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 6 * 3600),
      "content-type": "application/json",
    });
    let status = 0;
    let text = "";
    req.setEncoding("utf8");
    req.on("response", (h) => void (status = Number(h[":status"])));
    req.on("data", (c: string) => void (text += c));
    req.on("end", () => {
      let motiv: string | undefined;
      try {
        motiv = text ? (JSON.parse(text) as { reason?: string }).reason : undefined;
      } catch {}
      gata({ status, motiv });
    });
    req.on("error", gata);
    req.end(payload);
  });
}

/**
 * Trimite notificarea pe iPhone. Întoarce false dacă telefonul nu mai are tokenul ăsta (aplicația ștearsă).
 * Construcțiile din App Store și TestFlight merg prin serverul principal; cele de test, prin sandbox.
 */
export async function sendApns(device: string, title: string, body: string, data: Record<string, string> = {}): Promise<boolean> {
  const payload = JSON.stringify({
    aps: {
      alert: { title, body },
      sound: "default",
      "thread-id": data.conv || "main",
    },
    // Datele, și sus și în „body” (cum le citește aplicația).
    ...data,
    body: data,
  });
  let r = await trimite("api.push.apple.com", device, payload, "10");
  if (r.status === 400 && r.motiv === "BadDeviceToken") r = await trimite("api.sandbox.push.apple.com", device, payload, "10");
  if (r.status === 200) return true;
  if (r.status === 410 || r.motiv === "Unregistered" || r.motiv === "BadDeviceToken") return false;
  if (r.status === 403 && r.motiv === "ExpiredProviderToken") jwt = null;
  throw new Error(`APNs ${r.status} ${r.motiv ?? ""}`);
}
