import "server-only";
import { createPrivateKey, sign } from "node:crypto";
import { connect } from "node:http2";

// Notificări pe iPhone (aplicația nativă, AN) direct prin Apple (APNs), cu aplicația închisă.
// Apelul lui Fulger pleacă prin VoIP (PushKit): telefonul sună ca la un apel adevărat (CallKit).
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
/** alert = notificarea obișnuită; voip = apelul (PushKit), pe subiectul „<bundle>.voip”. */
type Fel = "alert" | "voip";

/** Apple a răspuns cu o eroare (status și motivul lui, ex. 403 TopicDisallowed). */
export class EroareApns extends Error {
  readonly status: number;
  readonly motiv: string | undefined;
  constructor(status: number, motiv: string | undefined, fel: Fel) {
    super(`APNs${fel === "voip" ? " VoIP" : ""} ${status} ${motiv ?? ""}`.trim());
    this.status = status;
    this.motiv = motiv;
  }
}

/** Apple n-a răspuns la timp. `conectat`: legătura era făcută, deci mesajul poate să fi ajuns. */
export class TimpDepasit extends Error {
  readonly conectat: boolean;
  constructor(conectat: boolean) {
    super("APNs: timp depășit");
    this.conectat = conectat;
  }
}

function trimite(gazda: string, device: string, payload: string, prioritate: string, fel: Fel = "alert"): Promise<Raspuns> {
  return new Promise((resolve, reject) => {
    let jeton: string;
    try {
      // Înainte de legătură: dacă cheia nu e bună, nu rămâne o legătură deschisă.
      jeton = token();
    } catch (err) {
      return reject(err);
    }
    const s = connect(`https://${gazda}`);
    let conectat = false;
    s.once("connect", () => void (conectat = true));
    const gata = (r: Raspuns | Error) => {
      // La timp depășit, legătura agățată se taie (close ar aștepta după ea).
      if (r instanceof TimpDepasit) s.destroy();
      else s.close();
      if (r instanceof Error) reject(r);
      else resolve(r);
    };
    s.on("error", gata);
    s.setTimeout(10_000, () => gata(new TimpDepasit(conectat)));
    const req = s.request({
      ":method": "POST",
      ":path": `/3/device/${device}`,
      authorization: `bearer ${jeton}`,
      "apns-topic": fel === "voip" ? `${TOPIC}.voip` : TOPIC,
      "apns-push-type": fel,
      "apns-priority": prioritate,
      // Un apel ține cel mult 50 de secunde (telefonul fără semnal o clipă îl primește când revine; mai târziu
      // aplicația nu-l mai sună, îl lasă în chat „Te-am sunat”). Notificările așteaptă 6 ore.
      "apns-expiration": String(Math.floor(Date.now() / 1000) + (fel === "voip" ? 50 : 6 * 3600)),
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
  return livreaza(device, payload, "alert");
}

/**
 * Apelul pe iPhone ca un apel adevărat: un mesaj VoIP pe care aplicația îl dă la CallKit (sună tot telefonul,
 * cu ecranul de apel). Întoarce false dacă tokenul VoIP nu mai e bun.
 */
export async function sendVoip(device: string, apel: { apel: string; conv: string; at: number }): Promise<boolean> {
  return livreaza(device, JSON.stringify(apel), "voip");
}

async function livreaza(device: string, payload: string, fel: Fel): Promise<boolean> {
  let r = await trimite("api.push.apple.com", device, payload, "10", fel);
  if (r.status === 400 && r.motiv === "BadDeviceToken") r = await trimite("api.sandbox.push.apple.com", device, payload, "10", fel);
  if (r.status === 200) return true;
  if (r.status === 410 || r.motiv === "Unregistered" || r.motiv === "BadDeviceToken") return false;
  if (r.status === 403 && r.motiv === "ExpiredProviderToken") jwt = null;
  throw new EroareApns(r.status, r.motiv, fel);
}
