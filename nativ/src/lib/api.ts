// Legătura cu serverul lui Fulger. Aceleași conturi ca pe site: email și parolă, Google sau Apple.
// Sesiunea (semnată de server) stă în spațiul securizat al telefonului și pleacă în antet la fiecare cerere.
import Constants from "expo-constants";
import { fetch as streamFetch } from "expo/fetch";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { uitaPlanul, type Profile } from "./profil";
import { C } from "./theme";

export const API: string = (Constants.expoConfig?.extra?.api as string) ?? "https://www.fulger.app";
const SESIUNE_KEY = "fulger-sesiune";

export type Turn = { role: "user" | "assistant"; content: string; images?: string[] };
export type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };
export type Metode = { email: boolean; google: boolean; apple: boolean; appleNativ?: boolean };

let sesiune: string | null = null;
/** Sesiunea a fost citită din spațiul securizat (o singură dată, la pornire). */
let citita = false;
/** „Ține-mă minte”: oprit = sesiunea stă doar cât e deschisă aplicația (ca un cookie fără termen pe site). */
let pastreaza = true;
const METODE_KEY = "fulger-metode-v1";
/** Sesiunea se poate citi și cu telefonul blocat (după prima deblocare de la pornire): un apel poate porni
 *  aplicația în fundal cu ecranul blocat, iar ea trebuie să știe că ești în cont. */
const PASTRARE = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
/** Citirea a eșuat (telefonul încă blocat de la pornire): nu știm dacă ești în cont, mai încercăm. */
let necitita = false;

const auth = (): Record<string, string> => (sesiune ? { "x-fulger-sesiune": sesiune } : {});
const NATIV = { "x-fulger-nativ": "1" };

async function tine(v: string) {
  sesiune = v;
  citita = true;
  necitita = false;
  if (pastreaza) await SecureStore.setItemAsync(SESIUNE_KEY, v, PASTRARE).catch(() => {});
  else await SecureStore.deleteItemAsync(SESIUNE_KEY).catch(() => {});
}

/** Sesiune nouă de la server (după plată sau la pornirea demo-ului). */
export const tineSesiune = (v: string) => tine(v);

type Continut = { e?: unknown; d?: unknown };
function continut(): Continut {
  try {
    const p = (sesiune ?? "").split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    // atob dă octeți, nu litere: un email cu diacritice trebuie citit ca UTF-8, altfel n-ar mai fi același cu cel de pe server.
    const text = decodeURIComponent(Array.from(atob(p), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""));
    return (JSON.parse(text) as Continut) ?? {};
  } catch {
    return {};
  }
}

/** Emailul contului, citit din sesiune: se știe pe loc, și fără internet. Doar cât să alegem ce ține telefonul; cine ești hotărăște serverul. */
export function emailSesiune(): string | null {
  const { e } = continut();
  return typeof e === "string" && e ? e.toLowerCase() : null;
}

/** Sesiunea e pornită din „Încearcă gratis” (dacă mai e în probă spune serverul). */
export const sesiuneDeProba = () => continut().d === 1;

/** Intrare nouă (poate alt cont, și când sesiunea de dinainte s-a pierdut fără „Ieși”): abonamentul ținut minte nu mai e al lui. */
function intra(v: string) {
  uitaPlanul();
  return tine(v);
}

async function citeste() {
  if (citita) return;
  try {
    sesiune = await SecureStore.getItemAsync(SESIUNE_KEY);
    citita = true;
    necitita = false;
    // Sesiunile salvate înainte se citeau doar cu telefonul deblocat: le mutăm o dată în noul fel.
    if (sesiune) void SecureStore.setItemAsync(SESIUNE_KEY, sesiune, PASTRARE).catch(() => {});
  } catch {
    // Telefonul e blocat de la pornire (aplicația pornită în fundal de un apel): nu înseamnă că ai ieșit din cont.
    necitita = true;
  }
}

/** Sesiunea n-a putut fi citită la pornire (telefon blocat): `sesiuneSalvata` trebuie chemată din nou la deblocare. */
export const sesiuneNecitita = () => necitita;

/** Ce metode de intrare a spus serverul ultima dată (ca ecranul de intrare să apară imediat). */
async function metodeSalvate(): Promise<Metode | null> {
  const t = await AsyncStorage.getItem(METODE_KEY).catch(() => null);
  if (!t) return null;
  try {
    const m = JSON.parse(t) as Metode;
    return typeof m?.email === "boolean" ? m : null;
  } catch {
    return null;
  }
}

/** Serverul a refuzat cererea (protecția de boți). */
export const BLOCKED = "Serverul a refuzat cererea. Mai încearcă puțin mai târziu.";
export const FARA_ABONAMENT = "Abonamentul tău nu e activ acum.";
/** Textul serverului când acordul pentru date nu e dat (src/lib/acord.ts). */
export const FARA_ACORD = "Nu-ți pot răspunde fără acordul tău pentru trimiterea mesajelor.";
export const EXPIRAT = "Sesiunea a expirat. Ieși și intră din nou.";

/** La pornire, fără internet: e salvată o sesiune? Plus metodele de intrare de data trecută. Nu așteaptă serverul. */
export async function sesiuneSalvata(): Promise<{ intrat: boolean; metode: Metode | null }> {
  // Consumul știut intră și el în pornire: inelul din chat și alegerea sunt acolo din primul cadru.
  const [, metode] = await Promise.all([citeste(), metodeSalvate(), import("./consum").then((m) => m.consumCitit).catch(() => {})]);
  return { intrat: !!sesiune, metode };
}

/**
 * Sesiunea reînnoită de server (plus ce metode de intrare sunt). Nu așteaptă mai mult de `ms`:
 * fără răspuns la timp sau fără internet, rămâi intrat cu ce ai („offline”).
 */
export async function loadSession(ms = 3000): Promise<{ intrat: boolean; email: string | null; metode: Metode | null; offline?: boolean }> {
  await citeste();
  const cu = sesiune;
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(`${API}/api/cont/aplicatie`, { headers: { ...auth() }, signal: stop.signal });
    const d = (await r.json()) as { intrat: boolean; email?: string; sesiune?: string; metode?: Metode };
    if (d.metode) void AsyncStorage.setItem(METODE_KEY, JSON.stringify(d.metode)).catch(() => {});
    // Între timp ai ieșit sau ai intrat în alt cont: răspunsul ăsta nu mai e despre tine.
    if (sesiune !== cu) return { intrat: !!sesiune, email: null, metode: d.metode ?? null, offline: true };
    if (d.intrat && d.sesiune) await tine(d.sesiune);
    else if (sesiune) await logout();
    return { intrat: !!d.intrat, email: d.email ?? null, metode: d.metode ?? null };
  } catch {
    return { intrat: !!sesiune, email: null, metode: await metodeSalvate(), offline: true };
  } finally {
    clearTimeout(t);
  }
}

export type Rezultat = { ok: true; plata: boolean } | { ok: false; error: string };

/** Intrare (sau cont nou) cu email și parolă. „minte” = ține-mă minte (sesiunea rămâne și după ce închizi aplicația). */
async function cuParola(cale: "/api/cont/intra" | "/api/cont/nou", email: string, parola: string, minte: boolean): Promise<Rezultat> {
  const res = await fetch(`${API}${cale}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...NATIV },
    body: JSON.stringify({ email, parola, tine: minte }),
  }).catch(() => null);
  if (!res) return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  if (res.status === 403) return { ok: false, error: BLOCKED };
  const d = (await res.json().catch(() => ({}))) as { sesiune?: string; next?: string; error?: string };
  if (!res.ok || !d.sesiune) return { ok: false, error: d.error || (cale === "/api/cont/nou" ? "Nu am putut face contul acum. Mai încearcă." : "Nu am putut intra acum. Mai încearcă.") };
  pastreaza = minte;
  await intra(d.sesiune);
  return { ok: true, plata: d.next === "/plata" };
}

/** Intrare cu email și parolă. */
export const loginEmail = (email: string, parola: string, minte = true) => cuParola("/api/cont/intra", email, parola, minte);

/** Cont nou cu email și parolă; intră direct în el. */
export const loginNou = (email: string, parola: string, minte = true) => cuParola("/api/cont/nou", email, parola, minte);

/** „Continuă cu Apple” pe iPhone: fereastra de sistem (Face ID), fără pagină web. null = a renunțat. */
export async function loginAppleNativ(): Promise<Rezultat | null> {
  let token: string | null = null;
  let cod: string | null = null;
  try {
    const c = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    token = c.identityToken;
    cod = c.authorizationCode;
  } catch (e) {
    if ((e as { code?: string })?.code === "ERR_REQUEST_CANCELED") return null;
    return { ok: false, error: "Apple n-a putut porni intrarea acum. Mai încearcă." };
  }
  if (!token) return { ok: false, error: "Apple n-a trimis datele contului. Mai încearcă." };
  const res = await fetch(`${API}/api/auth/apple/nativ`, {
    method: "POST",
    headers: { "content-type": "application/json", ...NATIV },
    body: JSON.stringify({ token, cod }),
  }).catch(() => null);
  if (!res) return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  if (res.status === 403) return { ok: false, error: BLOCKED };
  const d = (await res.json().catch(() => ({}))) as { sesiune?: string; next?: string; error?: string };
  if (!res.ok || !d.sesiune) return { ok: false, error: d.error || "Nu am putut intra acum. Mai încearcă." };
  pastreaza = true;
  await intra(d.sesiune);
  return { ok: true, plata: d.next === "/plata" };
}


/** O cerere scurtă, care nu poate rămâne agățată (ex. când se pierde semnalul). */
async function cerereScurta<R>(url: string, ms: number): Promise<R | null> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return (await (await fetch(url, { headers: NATIV, signal: c.signal })).json()) as R;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Încercarea de acum: una nouă (sau „Renunță”) o oprește pe cea dinainte. */
let incercare = 0;
const inchideBrowserul = () => void WebBrowser.dismissBrowser()?.catch(() => {});

/** Intrare cu Google sau Apple: pagina lor se deschide în browserul din aplicație, iar noi așteptăm să termini.
 *  laInchis = omul a închis pagina: ecranul se eliberează imediat, iar noi mai întrebăm puțin, pe tăcute (poate a terminat chiar atunci). */
export async function loginCu(cu: "google" | "apple", laInchis?: () => void): Promise<Rezultat | null> {
  const eu = ++incercare;
  const n = (Crypto.randomUUID() + Crypto.randomUUID()).replace(/-/g, "").slice(0, 40);
  const r = await cerereScurta<{ url?: string | null }>(`${API}/api/auth/${cu}?app=${n}&json=1`, 12_000);
  if (eu !== incercare) return null;
  if (!r) return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  if (!r.url) return { ok: false, error: cu === "apple" ? "Intrarea cu Apple nu e pornită încă." : "Intrarea cu Google nu e pornită încă." };
  let inchisLa = 0;
  const inchis = () => {
    if (inchisLa || eu !== incercare) return;
    inchisLa = Date.now();
    laInchis?.();
  };
  // Pe Android browserul e altă fereastră și răspunde „deschis” pe loc: închiderea o știm când omul se întoarce în aplicație.
  let plecat = false;
  const stare = Platform.OS === "android" ? AppState.addEventListener("change", (x) => (x === "active" ? plecat && inchis() : (plecat = true))) : null;
  void WebBrowser.openBrowserAsync(r.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: C.lime, toolbarColor: C.bg, dismissButtonStyle: "cancel", createTask: false })
    .then((x) => x.type !== WebBrowser.WebBrowserResultType.OPENED && inchis())
    .catch(inchis);
  try {
    // Până la 15 minute, cât e valabilă cererea; după ce închizi pagina, încă 12 secunde.
    const pana = Date.now() + 15 * 60_000;
    while (eu === incercare && Date.now() < pana && !(inchisLa && Date.now() - inchisLa > 12_000)) {
      await new Promise((ok) => setTimeout(ok, 1500));
      if (eu !== incercare) return null;
      const a = await cerereScurta<{ gata?: boolean; sesiune?: string; next?: string }>(`${API}/api/auth/google/asteapta?n=${n}`, 8000);
      if (eu !== incercare) return null;
      if (a?.gata && a.sesiune) {
        pastreaza = true;
        await intra(a.sesiune);
        if (!inchisLa) inchideBrowserul();
        return { ok: true, plata: a.next === "/plata" };
      }
    }
    if (eu === incercare && !inchisLa) inchideBrowserul();
    return null;
  } finally {
    stare?.remove();
  }
}

/** „Renunță” sau altă cale de intrare: încercarea pornită nu mai contează. */
export function anuleazaLogin() {
  incercare++;
  inchideBrowserul();
}

/** Deschide o pagină a site-ului în browserul din aplicație (cont nou, parolă uitată). */
export function deschide(cale: string) {
  void WebBrowser.openBrowserAsync(`${API}${cale}`, { controlsColor: C.lime, toolbarColor: C.bg }).catch(() => {});
}

export async function logout() {
  sesiune = null;
  // Abonamentul ținut minte pentru Setări era al contului ăsta: nu-l mai arătăm altuia.
  uitaPlanul();
  await SecureStore.deleteItemAsync(SESIUNE_KEY).catch(() => {});
}

const ERROR_MARK = "\u0000";
const STEP_MARK = "\u0001";

/** Cererea n-a ajuns la server (fără internet, conexiune căzută). Mesajul poate pleca mai târziu. */
export class NetError extends Error {
  constructor() {
    super("Nu mă pot conecta. Verifică internetul.");
  }
}

/** Ce spune serverul când refuză (sesiune expirată, abonament, limite). */
async function refuz(res: Response): Promise<string> {
  const t = (await res.text().catch(() => "")).trim();
  if (res.status === 401) return EXPIRAT;
  if (res.status === 403) return BLOCKED;
  if (res.status === 402) {
    if (t === "DEMO_GATA") return "Ai folosit cele 3 mesaje din demo. Hai la pasul 2: sună-l pe Fulger.";
    if (t.startsWith("{")) {
      try {
        const d = JSON.parse(t) as { error?: string; eroare?: string };
        return d.eroare || d.error || FARA_ABONAMENT;
      } catch {
        return FARA_ABONAMENT;
      }
    }
    return t && t !== "Plata nu e făcută" ? t : FARA_ABONAMENT;
  }
  if (t.startsWith("{")) {
    try {
      const d = JSON.parse(t) as { error?: string; eroare?: string };
      if (d.eroare || d.error) return (d.eroare || d.error) as string;
    } catch {}
  }
  return t && t.length < 400 ? t : "Ceva n-a mers. Mai încearcă.";
}

/** O cerere cu sesiunea în antet. Fără internet aruncă NetError. */
export async function cere(path: string, init: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer>; signal?: AbortSignal } = {}) {
  try {
    return await streamFetch(`${API}${path}`, { ...init, headers: { ...(init.headers ?? {}), ...auth() } });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new NetError();
  }
}

/** Ce e ales acum (Pro sau Pro V3.2; null: n-are ce alege). O pune lib/consum.ts, care importă de aici: invers ar fi un cerc. */
let varianta: () => "pro" | "v32" | null = () => null;
export const cuVarianta = (f: typeof varianta) => void (varianta = f);

/** Setările care stau doar pe telefon (tema, notificările, vibrațiile, blocarea), ca Fulger să știe dacă îl întrebi. Le pune lib/brain.ts. */
let aici: () => Record<string, string | boolean> = () => ({});
export const cuAici = (f: typeof aici) => void (aici = f);

/** Răspunsul lui, cuvânt cu cuvânt. onText primește tot textul de până acum, onStep pașii (ce caută, unde se uită). */
export async function streamReply(
  history: Turn[],
  profile: Profile,
  conv: string,
  on: { onText: (text: string) => void; onStep: (pasi: string[]) => void },
  signal: AbortSignal,
  /** Mesajele trimise la rând, fiecare separat (în „history” sunt unul singur): așa le ține minte serverul. */
  mesaje?: { content: string; poze: number }[],
): Promise<string> {
  const res = await cere("/api/fulger", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ history, mesaje, fast: true, profile, conv, varianta: varianta(), mail: 1, insta: 1, aici: aici() }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(await refuz(res));
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let reply = "";
  let rest = "";
  const pasi: string[] = [];
  for (;;) {
    let chunk: { done: boolean; value?: Uint8Array };
    try {
      chunk = await reader.read();
    } catch (e) {
      if (signal.aborted) throw e;
      if (!reply) throw new NetError();
      throw new Error("Conexiunea s-a întrerupt. Mai încearcă.");
    }
    if (chunk.done) break;
    // Pașii vin între două semne \u0001 (ex. „web_search”); restul e textul răspunsului.
    rest += decoder.decode(chunk.value, { stream: true });
    let pasNou = false;
    for (;;) {
      const a = rest.indexOf(STEP_MARK);
      if (a < 0) {
        reply += rest;
        rest = "";
        break;
      }
      reply += rest.slice(0, a);
      const b = rest.indexOf(STEP_MARK, a + 1);
      if (b < 0) {
        rest = rest.slice(a);
        break;
      }
      const u = rest.slice(a + 1, b);
      if (u && pasi.at(-1) !== u) {
        pasi.push(u);
        pasNou = true;
      }
      rest = rest.slice(b + 1);
    }
    if (pasNou) on.onStep([...pasi]);
    const err = reply.indexOf(ERROR_MARK);
    if (err >= 0) throw new Error(reply.slice(err + 1).trim() || "Ceva n-a mers.");
    if (reply) on.onText(reply);
  }
  return reply;
}

export type ServerMsg = { role: string; content: string; kind: string; at: number };

/** Mesajele de pe server, pe conversații (scrise pe alt telefon, pe site, sau pierdute la o reinstalare). */
export async function serverConvs(): Promise<Record<string, ServerMsg[]> | null> {
  const res = await cere("/api/fulger/conversatie?mail=1").catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as { conv?: Record<string, ServerMsg[]> } | null;
  return d?.conv ?? null;
}

/** Șterge conversația și din memoria de pe server. Întoarce momentul ștergerii (ms). */
export async function deleteServerConv(conv: string): Promise<number | null> {
  const res = await cere("/api/fulger/conversatie", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ conv }) }).catch(() => null);
  const d = res?.ok ? ((await res.json().catch(() => null)) as { sters?: number } | null) : null;
  return typeof d?.sters === "number" ? d.sters : null;
}

/** Cine e intrat: emailul și dacă e pe Fulger Pro. */
export async function eu(): Promise<{ email: string | null; pro: boolean } | null> {
  const res = await cere("/api/auth/eu").catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as { email?: unknown; pro?: unknown } | null;
  return d ? { email: typeof d.email === "string" ? d.email.toLowerCase() : null, pro: !!d.pro } : null;
}

/** Setările lui Chogni (vin odată cu ștergerile) și până când a fost ștearsă fiecare conversație (și de pe alt telefon sau de pe site). */
export async function chogniServer(): Promise<{ setari: Record<string, unknown>; sters: Record<string, number> | null } | null> {
  const res = await cere("/api/fulger/chogni").catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as ({ sters?: Record<string, unknown> } & Record<string, unknown>) | null;
  if (!d || typeof d !== "object") return null;
  if (!d.sters || typeof d.sters !== "object") return { setari: d, sters: null };
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(d.sters)) if (Number(v) > 0) out[k] = Number(v);
  return { setari: d, sters: out };
}

/** Câte poze a trimis azi și câte poate (Fulger 5, Fulger Pro 30; null = fără limită). */
export async function pozeAzi(): Promise<{ folosite: number; limita: number | null } | null> {
  const res = await cere("/api/fulger/poze").catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as { folosite?: unknown; limita?: unknown } | null;
  return d && typeof d.folosite === "number" ? { folosite: d.folosite, limita: typeof d.limita === "number" ? d.limita : null } : null;
}

/** Mesajul vocal: trimite sunetul, primește textul. */
export async function transcrie(audio: Uint8Array<ArrayBuffer>, tip: string, sec: number): Promise<string> {
  const res = await cere("/api/fulger/vocal", { method: "POST", headers: { "content-type": tip, "x-durata": String(sec) }, body: audio });
  if (res.status === 401 || res.status === 402 || res.status === 403) throw new Error(await refuz(res));
  const d = (await res.json().catch(() => null)) as { text?: string; eroare?: string } | null;
  if (!res.ok || !d?.text) throw new Error(d?.eroare || "Nu am putut înțelege mesajul vocal. Mai încearcă.");
  return d.text;
}

/** Răspunsul lui citit cu vocea lui (MP3). */
export async function citesteCuVoce(text: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const res = await cere("/api/fulger/voce", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1500) }), signal });
  if (!res.ok) throw new Error(await refuz(res));
  return res.arrayBuffer();
}

/** Pozele din răspunsuri trec prin serverul nostru (multe site-uri nu le lasă afișate direct). */
export const viaServer = (u: string) => ({ uri: `${API}/api/fulger/imagine?u=${encodeURIComponent(u)}`, headers: auth() });

/** O adresă de-a noastră cu sesiunea în antet (poze în <Image>, descărcări native). */
export const cuSesiune = (path: string) => ({ uri: `${API}${path}`, headers: auth() });

/** Biletul pentru un apel vocal, plus ce trebuie să știe el (ora, profilul, chatul). */
export async function startCall(
  history: Turn[],
  profile: Profile,
  /** Te-a sunat el: de ce (el începe apelul cu asta). */
  motiv?: string,
  /** Apelul din probă: îl suni tu sau te sună Chogni. */
  demo?: "om" | "chogni",
): Promise<{ token: string; prompt: string; firstMessage: string; llm?: string; limba: "ro" | "en"; voce?: string; userId?: string; secunde?: number }> {
  const res = await fetch(`${API}/api/fulger/apel`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify({ history: history.slice(-30), profile, ...(motiv ? { motiv } : {}), ...(demo ? { demo } : {}), aici: aici() }),
  });
  if (res.status === 403) throw new Error(BLOCKED);
  if (res.status === 401) throw new Error(EXPIRAT);
  if (res.status === 402) throw new Error(await refuz(res as unknown as Response));
  const d = (await res.json().catch(() => ({ error: `Eroare ${res.status}` }))) as { token?: string; prompt?: string; firstMessage?: string; llm?: unknown; limba?: unknown; voce?: unknown; userId?: unknown; secunde?: unknown; error?: string };
  if (!res.ok || !d.token) throw new Error(d.error || "Nu pot porni apelul acum.");
  return {
    token: d.token,
    prompt: d.prompt ?? "",
    firstMessage: d.firstMessage ?? "Salut. Te aud, zi.",
    // ce model vorbește, în ce limbă și cu ce voce le hotărăște serverul (ca în A.O.)
    llm: typeof d.llm === "string" ? d.llm : undefined,
    limba: d.limba === "en" ? "en" : "ro",
    voce: typeof d.voce === "string" ? d.voce : undefined,
    // cu el se numără minutele de apel ale lunii; „secunde”: cât mai poate ține apelul ăsta
    userId: typeof d.userId === "string" ? d.userId : undefined,
    secunde: typeof d.secunde === "number" ? d.secunde : undefined,
  };
}

/** Fulger decide dacă îți scrie (și ce), la momentul „at”. */
export async function decide(body: { history: Turn[]; minutesAway: number; unanswered: number; at?: number; profile: Profile; conv?: string }): Promise<Decision> {
  const res = await fetch(`${API}/api/fulger/nudge`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify(body),
  });
  if (res.status === 403) throw new Error(BLOCKED);
  const d = (await res.json().catch(() => ({ error: `Eroare ${res.status}` }))) as Decision | { error: string };
  if ("error" in d) throw new Error(d.error);
  return d;
}
