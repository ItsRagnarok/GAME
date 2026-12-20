// Legătura cu serverul lui Fulger. Aceleași conturi ca pe site: email și parolă, Google sau Apple.
// Sesiunea (semnată de server) stă în spațiul securizat al telefonului și pleacă în antet la fiecare cerere.
import Constants from "expo-constants";
import { fetch as streamFetch } from "expo/fetch";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import type { Profile } from "./profil";

export const API: string = (Constants.expoConfig?.extra?.api as string) ?? "https://www.fulger.app";
const SESIUNE_KEY = "fulger-sesiune";

export type Turn = { role: "user" | "assistant"; content: string };
export type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };
export type Metode = { email: boolean; google: boolean; apple: boolean };

let sesiune: string | null = null;

const auth = (): Record<string, string> => (sesiune ? { "x-fulger-sesiune": sesiune } : {});
const NATIV = { "x-fulger-nativ": "1" };

async function tine(v: string) {
  sesiune = v;
  await SecureStore.setItemAsync(SESIUNE_KEY, v).catch(() => {});
}

/** Serverul a refuzat cererea (protecția de boți). */
export const BLOCKED = "Serverul a refuzat cererea. Mai încearcă puțin mai târziu.";
export const FARA_ABONAMENT = "Abonamentul tău nu e activ acum.";
export const EXPIRAT = "Sesiunea a expirat. Ieși și intră din nou.";

/** La pornire: sesiunea salvată și, dacă e internet, una reînnoită (plus ce metode de intrare sunt). */
export async function loadSession(): Promise<{ intrat: boolean; email: string | null; metode: Metode | null }> {
  sesiune = await SecureStore.getItemAsync(SESIUNE_KEY).catch(() => null);
  try {
    const r = await fetch(`${API}/api/cont/aplicatie`, { headers: { ...auth() } });
    const d = (await r.json()) as { intrat: boolean; email?: string; sesiune?: string; metode?: Metode };
    if (d.intrat && d.sesiune) await tine(d.sesiune);
    else if (sesiune) await logout();
    return { intrat: !!d.intrat, email: d.email ?? null, metode: d.metode ?? null };
  } catch {
    // Fără internet: rămâi intrat cu ce ai.
    return { intrat: !!sesiune, email: null, metode: null };
  }
}

export type Rezultat = { ok: true; plata: boolean } | { ok: false; error: string };

/** Intrare cu email și parolă. */
export async function loginEmail(email: string, parola: string): Promise<Rezultat> {
  const res = await fetch(`${API}/api/cont/intra`, {
    method: "POST",
    headers: { "content-type": "application/json", ...NATIV },
    body: JSON.stringify({ email, parola, tine: true }),
  }).catch(() => null);
  if (!res) return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  if (res.status === 403) return { ok: false, error: BLOCKED };
  const d = (await res.json().catch(() => ({}))) as { sesiune?: string; next?: string; error?: string };
  if (!res.ok || !d.sesiune) return { ok: false, error: d.error || "Nu am putut intra acum. Mai încearcă." };
  await tine(d.sesiune);
  return { ok: true, plata: d.next === "/plata" };
}

let anulat = false;

/** Intrare cu Google sau Apple: pagina lor se deschide în browserul din aplicație, iar noi așteptăm să termini. */
export async function loginCu(cu: "google" | "apple"): Promise<Rezultat | null> {
  anulat = false;
  const n = (Crypto.randomUUID() + Crypto.randomUUID()).replace(/-/g, "").slice(0, 40);
  const r = await fetch(`${API}/api/auth/${cu}?app=${n}&json=1`, { headers: NATIV })
    .then((x) => x.json() as Promise<{ url?: string | null }>)
    .catch(() => null);
  if (!r) return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  if (!r.url) return { ok: false, error: cu === "apple" ? "Intrarea cu Apple nu e pornită încă." : "Intrarea cu Google nu e pornită încă." };
  let inchis = false;
  void WebBrowser.openBrowserAsync(r.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: "#C6FF4A", toolbarColor: "#0E0E0D", dismissButtonStyle: "cancel" })
    .then(() => (inchis = true))
    .catch(() => (inchis = true));
  // Până la 15 minute, cât e valabilă cererea. După ce închizi browserul mai întrebăm puțin (poate ai terminat chiar atunci).
  const pana = Date.now() + 15 * 60_000;
  let dupaInchis = 0;
  while (Date.now() < pana && !anulat) {
    await new Promise((ok) => setTimeout(ok, 1500));
    const a = await fetch(`${API}/api/auth/google/asteapta?n=${n}`, { headers: NATIV })
      .then((x) => x.json() as Promise<{ gata?: boolean; sesiune?: string; next?: string }>)
      .catch(() => null);
    if (a?.gata && a.sesiune) {
      await tine(a.sesiune);
      WebBrowser.dismissBrowser();
      return { ok: true, plata: a.next === "/plata" };
    }
    if (inchis && ++dupaInchis > 3) return null;
  }
  WebBrowser.dismissBrowser();
  return null;
}

export function anuleazaLogin() {
  anulat = true;
  WebBrowser.dismissBrowser();
}

/** Deschide o pagină a site-ului în browserul din aplicație (cont nou, parolă uitată). */
export function deschide(cale: string) {
  void WebBrowser.openBrowserAsync(`${API}${cale}`, { controlsColor: "#C6FF4A", toolbarColor: "#0E0E0D" }).catch(() => {});
}

export async function logout() {
  sesiune = null;
  await SecureStore.deleteItemAsync(SESIUNE_KEY).catch(() => {});
}

const ERROR_MARK = "\u0000";

/** Răspunsul lui, cuvânt cu cuvânt. onText primește tot textul de până acum. */
export async function streamReply(history: Turn[], profile: Profile, onText: (text: string) => void, signal: AbortSignal): Promise<string> {
  const res = await streamFetch(`${API}/api/fulger`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify({ history, fast: true, profile }),
    signal,
  });
  if (res.status === 401) throw new Error(EXPIRAT);
  if (res.status === 402) throw new Error(FARA_ABONAMENT);
  if (res.status === 403) throw new Error(BLOCKED);
  if (!res.ok || !res.body) throw new Error((await res.text()) || "Ceva n-a mers.");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let reply = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    reply += decoder.decode(value, { stream: true });
    const err = reply.indexOf(ERROR_MARK);
    if (err >= 0) throw new Error(reply.slice(err + 1) || "Ceva n-a mers.");
    onText(reply);
  }
  return reply;
}

/** Biletul pentru un apel vocal, plus ce trebuie să știe el (ora, profilul, chatul). */
export async function startCall(history: Turn[], profile: Profile): Promise<{ token: string; prompt: string; firstMessage: string }> {
  const res = await fetch(`${API}/api/fulger/apel`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth() },
    body: JSON.stringify({ history: history.slice(-30), profile }),
  });
  if (res.status === 403) throw new Error(BLOCKED);
  if (res.status === 401) throw new Error(EXPIRAT);
  if (res.status === 402) throw new Error(FARA_ABONAMENT);
  const d = (await res.json().catch(() => ({ error: `Eroare ${res.status}` }))) as { token?: string; prompt?: string; firstMessage?: string; error?: string };
  if (!res.ok || !d.token) throw new Error(d.error || "Nu pot porni apelul acum.");
  return { token: d.token, prompt: d.prompt ?? "", firstMessage: d.firstMessage ?? "Salut. Te aud, zi." };
}

/** Fulger decide dacă îți scrie (și ce), la momentul „at”. */
export async function decide(body: { history: Turn[]; minutesAway: number; unanswered: number; at?: number; profile: Profile }): Promise<Decision> {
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
