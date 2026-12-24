import { createECDH, createHash, createHmac, timingSafeEqual } from "node:crypto";
import { apnsOn, EroareApns, sendApns, sendVoip, TimpDepasit } from "@/lib/apns";
import { fcmOn, sendFcm } from "@/lib/fcm";
import webpush from "web-push";
import type { FulgerTurn } from "./fulger";
import type { Profile } from "./fulger-profil";

// Notificări reale: când închizi aplicația, serverul programează (prin QStash) o „trezire”.
// La trezire, Fulger decide dacă îți scrie; dacă da, primești o notificare push pe telefon.
// Nu e nevoie de bază de date: tot ce trebuie știut călătorește în mesajul programat.

/** Când taci: îți scrie o singură dată, apoi așteaptă să revii tu (ideile vin prin Chogni). */
export const MAX_UNANSWERED = 1;
const LABEL = "fulger-trezire";

/** Fiecare cont are trezirile lui (ca să le anulăm doar pe ale lui). „eu” păstrează eticheta veche.
 *  Cele pentru iPhone au eticheta lor: site-ul doar deschis (care își anulează trezirile) nu le atinge. */
type Unde = "iphone" | "web";
async function labelFor(account: string | undefined, unde: Unde): Promise<string> {
  if (unde === "iphone") return `${await labelFor(account, "web")}-iphone`;
  if (!account || account === "eu") return LABEL;
  const h = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(account))), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${LABEL}-${h.slice(0, 16)}`;
}

export type WebPushSub = { endpoint: string; keys: { p256dh: string; auth: string } };
/** Aplicația Android: tokenul Firebase în loc de abonamentul web push. */
/** apel = aplicația are ecranul de apel nativ: apelul vine ca mesaj de date și sună pe tot telefonul. */
export type FcmSub = { fcm: string; apel?: number };
/** Aplicația nativă pe iPhone (AN): tokenul APNs al telefonului.
 *  voip = tokenul PushKit (construcțiile noi): apelul sună ca unul adevărat, cu ecranul de apel al telefonului.
 *  mut = a oprit notificările din Setările lui Fulger: vine doar apelul (dacă i-a dat voie), restul rămâne în chat. */
export type ApnsSub = { apns: string; voip?: string; mut?: true };
export type PushSub = WebPushSub | FcmSub | ApnsSub;
const isFcm = (s: PushSub): s is FcmSub => typeof (s as FcmSub).fcm === "string";
const isApns = (s: PushSub): s is ApnsSub => typeof (s as ApnsSub).apns === "string";

/** Ce ține minte o trezire programată. */
export type WakePlan = {
  sub: PushSub;
  history: FulgerTurn[];
  /** Când a scris omul ultima oară (ms). */
  lastUserAt: number;
  unanswered: number;
  /** Cum l-a configurat omul din meniu. */
  profile?: Profile;
  /** Conversația în care îi scrie. */
  conv?: string;
  /** De câte ori s-a trezit deja, ca lanțul să nu meargă la nesfârșit. */
  wakes?: number;
  /** Când s-a programat prima oară (ms, ceasul serverului): dacă omul a scris după, planul e vechi și se oprește. */
  programat?: number;
  /** Al cui e (emailul contului sau „eu”), pentru memorie. */
  account?: string;
  /** Mesajul e deja în chat, dar notificarea n-a plecat (Apple n-a răspuns): trezirea asta doar o trimite din nou. */
  retrimite?: { mesaj: string; at: number };
};

/** După atâtea treziri (sau 3 zile de tăcere) se oprește și așteaptă să revii tu. */
export const MAX_WAKES = 40;
export const MAX_AWAY_MS = 10 * 24 * 3600 * 1000;

export const qstashBase = () => (process.env.QSTASH_URL || "https://qstash.upstash.io").replace(/\/+$/, "");

/** Cheile VAPID: din variabile, sau derivate stabil din tokenul QStash (ca să nu mai fie un secret de pus în Vercel). */
export function vapidKeys(): { publicKey: string; privateKey: string } | null {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  const seed = process.env.VAPID_SECRET || process.env.QSTASH_TOKEN;
  if (!seed) return null;
  const d = createHmac("sha256", seed).update("fulger-vapid-v1").digest();
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(d);
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: d.toString("base64url") };
}

export function pushReady(): boolean {
  return !!(process.env.QSTASH_TOKEN && process.env.QSTASH_CURRENT_SIGNING_KEY && vapidKeys());
}

export function isPushSub(v: unknown): v is PushSub {
  const f = v as FcmSub;
  if (f && typeof f.fcm === "string") return f.fcm.length > 20 && f.fcm.length < 4096 && fcmOn();
  const a = v as ApnsSub;
  if (a && typeof a.apns === "string")
    return /^[0-9a-f]{32,200}$/i.test(a.apns) && (a.voip === undefined || (typeof a.voip === "string" && /^[0-9a-f]{32,200}$/i.test(a.voip))) && apnsOn();
  const s = v as WebPushSub;
  return (
    !!s &&
    typeof s.endpoint === "string" &&
    s.endpoint.startsWith("https://") &&
    s.endpoint.length < 1000 &&
    typeof s.keys?.p256dh === "string" &&
    typeof s.keys?.auth === "string"
  );
}

/** Programează o trezire peste `delaySec` secunde. */
export async function scheduleWake(destination: string, plan: WakePlan, delaySec: number): Promise<string> {
  const delay = Math.min(7 * 24 * 3600 - 60, Math.max(5, Math.round(delaySec)));
  const res = await fetch(`${qstashBase()}/v2/publish/${destination}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.QSTASH_TOKEN}`,
      "content-type": "application/json",
      "Upstash-Delay": `${delay}s`,
      "Upstash-Label": await labelFor(plan.account, isApns(plan.sub) ? "iphone" : "web"),
      "Upstash-Retries": "2",
    },
    body: JSON.stringify({ ...plan, programat: plan.programat ?? Date.now() } satisfies WakePlan),
  });
  if (!res.ok) throw new Error(`QStash ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { messageId: string }).messageId;
}

/** Trimite ceva (prin QStash) spre `destination` peste `delaySec` secunde. */
export async function publishLater(destination: string, body: unknown, delaySec: number): Promise<void> {
  if (!process.env.QSTASH_TOKEN) throw new Error("Lipsește QSTASH_TOKEN.");
  const res = await fetch(`${qstashBase()}/v2/publish/${destination}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.QSTASH_TOKEN}`,
      "content-type": "application/json",
      "Upstash-Delay": `${Math.max(5, Math.round(delaySec))}s`,
      "Upstash-Retries": "2",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`QStash ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** Anulează trezirile programate ale contului: ale iPhone-ului, ale celorlalte sau (fără „unde”) pe toate. */
export async function cancelWakes(account?: string, unde?: Unde): Promise<void> {
  await Promise.all(
    (unde ? [unde] : (["iphone", "web"] as const)).map(async (u) => {
      const res = await fetch(`${qstashBase()}/v2/messages?label=${await labelFor(account, u)}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${process.env.QSTASH_TOKEN}` },
      });
      if (!res.ok && res.status !== 404) throw new Error(`QStash ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }),
  );
}

/** Verifică semnătura cu care QStash își semnează cererile (JWT HS256). */
export function verifyQstash(signature: string | null, body: string): boolean {
  if (!signature) return false;
  const [h, p, s] = signature.split(".");
  if (!h || !p || !s) return false;
  const given = Buffer.from(s, "base64url");
  const keys = [process.env.QSTASH_CURRENT_SIGNING_KEY, process.env.QSTASH_NEXT_SIGNING_KEY].filter((k): k is string => !!k);
  const signed = keys.some((k) => {
    const want = createHmac("sha256", k).update(`${h}.${p}`).digest();
    return want.length === given.length && timingSafeEqual(want, given);
  });
  if (!signed) return false;
  try {
    const claims = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    if (claims.iss !== "Upstash") return false;
    if (typeof claims.exp === "number" && now > claims.exp + 60) return false;
    if (typeof claims.nbf === "number" && now < claims.nbf - 60) return false;
    const hash = createHash("sha256").update(body).digest("base64url");
    return String(claims.body ?? "").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_") === hash;
  } catch {
    return false;
  }
}

/** body = rândul din notificare; content = mesajul întreg pentru chat (dacă e altul decât body). */
/** conv = în ce conversație intră mesajul. */
export type PushPayload = { title: string; body: string; at: number; content?: string; conv?: string; apel?: string };

/** Doar ce folosim din abonamentul trimis de telefon (nu ținem câmpuri străine, de orice mărime). */
export function curataSub(s: PushSub): PushSub {
  if (isApns(s)) return { apns: s.apns, ...(s.voip ? { voip: s.voip } : {}), ...(s.mut === true ? { mut: true as const } : {}) };
  return s;
}

/** Cum a plecat: voip = a sunat ca un apel adevărat; alert = notificarea iPhone-ului; fcm / web = celelalte.
 *  `voipMort` = tokenul VoIP nu mai e bun (de scos din abonament); `motivVoip` = de ce n-a plecat ca apel. */
export type Livrare = { viu: boolean; canal: "voip" | "alert" | "fcm" | "web"; voipMort?: boolean; motivVoip?: string };

/** Apelul prin VoIP, cu o a doua încercare la o eroare trecătoare a lui Apple. „nesigur” = Apple n-a răspuns la timp
 *  după ce primise mesajul: poate a sunat deja, deci fără notificare în plus (ar suna și ar apărea și bannerul). */
async function apelVoip(device: string, apel: { apel: string; conv: string; at: number }): Promise<{ r: "ok" | "mort" | "nesigur" | "eroare"; motiv?: string }> {
  for (let i = 0; ; i++) {
    try {
      return (await sendVoip(device, apel)) ? { r: "ok" } : { r: "mort", motiv: "token VoIP expirat" };
    } catch (err) {
      console.error("Apel VoIP:", err);
      if (err instanceof TimpDepasit && err.conectat) return { r: "nesigur" };
      const trecator = err instanceof EroareApns && (err.status >= 500 || err.status === 429 || err.motiv === "ExpiredProviderToken");
      if (i === 0 && trecator) continue;
      return { r: "eroare", motiv: err instanceof Error ? err.message : String(err) };
    }
  }
}

/** Trimite notificarea. Întoarce false dacă abonamentul nu mai există (telefonul a renunțat la el). */
export async function sendPush(sub: PushSub, payload: PushPayload, origin: string): Promise<boolean> {
  return (await sendPushCanal(sub, payload, origin)).viu;
}

/** Ca sendPush, dar spune și pe ce cale a plecat (pentru proba din admin și pentru tokenul VoIP mort). */
export async function sendPushCanal(sub: PushSub, payload: PushPayload, origin: string): Promise<Livrare> {
  if (isApns(sub)) {
    if (sub.mut && !payload.apel) return { viu: true, canal: "alert" };
    // Un apel, pe un iPhone cu apelul nativ: sună ca un apel adevărat (PushKit + CallKit).
    // Dacă nu merge (token VoIP vechi, eroare la Apple), măcar notificarea „Fulger te sună”.
    let voipMort: boolean | undefined;
    let motivVoip: string | undefined;
    if (payload.apel && sub.voip) {
      const v = await apelVoip(sub.voip, { apel: payload.apel, conv: payload.conv ?? "main", at: payload.at });
      if (v.r === "ok" || v.r === "nesigur") return { viu: true, canal: "voip" };
      voipMort = v.r === "mort";
      motivVoip = v.motiv;
    }
    // false doar dacă și tokenul de notificări e mort (atunci abonamentul chiar nu mai e bun).
    const viu = await sendApns(sub.apns, payload.title, payload.body, {
      at: String(payload.at),
      conv: payload.conv ?? "main",
      ...(payload.apel ? { apel: payload.apel } : {}),
    });
    return { viu, canal: "alert", voipMort, motivVoip };
  }
  if (isFcm(sub))
    return { canal: "fcm", viu: await sendFcm(
      sub.fcm,
      payload.title,
      payload.body,
      { at: String(payload.at), conv: payload.conv ?? "main", ...(payload.apel ? { apel: payload.apel } : {}) },
      !!payload.apel,
      !!payload.apel && sub.apel === 1,
    ) };
  const keys = vapidKeys();
  if (!keys) throw new Error("Lipsesc cheile pentru notificări.");
  try {
    await webpush.sendNotification(sub, JSON.stringify(payload), {
      vapidDetails: { subject: origin.startsWith("https://") ? origin : "mailto:contact@fulger.app", publicKey: keys.publicKey, privateKey: keys.privateKey },
      TTL: 6 * 3600,
      urgency: "high",
    });
    return { viu: true, canal: "web" };
  } catch (err) {
    if (err instanceof webpush.WebPushError && (err.statusCode === 404 || err.statusCode === 410)) return { viu: false, canal: "web" };
    throw err;
  }
}

/** Adresa publică a aplicației, din cererea curentă. */
export function originOf(request: Request): string {
  const h = request.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? new URL(request.url).host;
  const proto = h.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  // domeniul vechi nu mai există: trezirile și mementourile bat mereu la adresa nouă
  if (host.endsWith("electrofield.ro")) return "https://www.fulger.app";
  return `${proto}://${host}`;
}
