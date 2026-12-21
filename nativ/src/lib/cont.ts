// Ce vede omul în Setări și în Conexiuni: abonamentul, invitațiile, limba, conexiunile și ștergerea contului.
// Aceleași rute ca site-ul; sesiunea pleacă în antet la fiecare cerere.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API, cere } from "./api";

export type Raspuns<T> = { ok: true; d: T } | { ok: false; error: string };

async function json<T>(path: string, init?: { method: string; body?: unknown }): Promise<Raspuns<T>> {
  try {
    const res = await cere(path, init ? { method: init.method, headers: { "content-type": "application/json" }, body: init.body === undefined ? undefined : JSON.stringify(init.body) } : {});
    const d = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (res.status === 401) return { ok: false, error: "Sesiunea a expirat. Ieși și intră din nou." };
    if (!res.ok) return { ok: false, error: d?.error || "Nu a mers acum. Mai încearcă." };
    return { ok: true, d };
  } catch {
    return { ok: false, error: "Nu mă pot conecta. Verifică internetul." };
  }
}

// ---------- Abonamentul (doar starea: fără cumpărare în aplicație) ----------

export type Plan = { email: string | null; pro: boolean; pana: number; /** Până când ține accesul cadou de 30 de minute (0 = nu are). */ cadou: number; admin: boolean; /** Are abonament plătit acum (se oprește dacă își șterge contul). */ platit: boolean; /** Abonamentul e luat din App Store. */ apple: boolean };

export async function planul(): Promise<Plan | null> {
  const r = await json<{ email?: unknown; pro?: unknown; paidUntil?: unknown; giftUntil?: unknown; admin?: unknown; apple?: unknown }>("/api/auth/eu");
  if (!r.ok) return null;
  const n = (v: unknown) => (typeof v === "number" && v > 0 ? v : 0);
  return {
    email: typeof r.d.email === "string" ? r.d.email.toLowerCase() : null,
    pro: !!r.d.pro,
    pana: Math.max(n(r.d.paidUntil), n(r.d.giftUntil)),
    cadou: n(r.d.giftUntil),
    admin: !!r.d.admin,
    platit: n(r.d.paidUntil) > Date.now(),
    apple: !!r.d.apple,
  };
}

const LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
/** Panoul de admin (doar proprietarul): un link semnat, valabil un minut, care îl deschide deja conectat. */
export async function linkAdmin(): Promise<string | null> {
  const r = await json<{ url?: unknown }>("/api/auth/admin", { method: "POST" });
  return r.ok && typeof r.d.url === "string" ? r.d.url : null;
}

export const dataLunga = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${LUNI[d.getMonth()]} ${d.getFullYear()}`;
};

/** „Fulger Pro, activ până pe 3 ianuarie 2027” sau o frază neutră. */
export function textPlan(p: Plan): { titlu: string; activ: boolean } {
  const nume = p.pro ? "Fulger Pro" : "Fulger";
  // Peste 20 de ani: e cont fără termen.
  if (p.apple && p.pana > Date.now()) return { titlu: `Se reînnoiește pe ${dataLunga(p.pana)} · App Store`, activ: true };
  if (p.pana > Date.now() && p.pana < Date.now() + 20 * 365 * 86_400_000) return { titlu: `${nume}, activ până pe ${dataLunga(p.pana)}`, activ: true };
  if (p.pana > Date.now() || p.pro || p.admin) return { titlu: `${nume}, activ`, activ: true };
  return { titlu: "Abonamentul nu e activ pe acest cont.", activ: false };
}

// ---------- Invită un prieten ----------

export type Invita = { cod: string | null; adusi?: number; abonati?: number; zile?: number };
const INVITA_CHEIE = "fulger-invita";

/** Ce știm din ultima dată (ca secțiunea să apară pe loc). */
export async function invitaStiut(): Promise<Invita | null> {
  try {
    return JSON.parse((await AsyncStorage.getItem(INVITA_CHEIE)) || "null");
  } catch {
    return null;
  }
}

export async function invita(): Promise<Invita | null> {
  const r = await json<Invita>("/api/fulger/invita");
  if (!r.ok) return null;
  void AsyncStorage.setItem(INVITA_CHEIE, JSON.stringify(r.d)).catch(() => {});
  return r.d;
}

export const linkInvitatie = (cod: string) => `https://www.fulger.app/i/${cod}`;
export const textInvitatie = (zile: number) => `Încearcă Fulger: îți scrie primul, te sună și învață cum vorbești. Cu linkul meu ai ${zile} zile pe noi.`;

// ---------- Limba (pe server: răspunsurile lui și apelul) ----------

export type Limba = "ro" | "en";
const LIMBA_CHEIE = "fulger-limba";

export async function limbaStiuta(): Promise<Limba> {
  return (await AsyncStorage.getItem(LIMBA_CHEIE).catch(() => null)) === "en" ? "en" : "ro";
}

export async function limba(): Promise<Limba | null> {
  const r = await json<{ limba?: string }>("/api/fulger/limba");
  if (!r.ok) return null;
  const l: Limba = r.d.limba === "en" ? "en" : "ro";
  void AsyncStorage.setItem(LIMBA_CHEIE, l).catch(() => {});
  return l;
}

export async function schimbaLimba(l: Limba): Promise<boolean> {
  const r = await json<{ limba?: string }>("/api/fulger/limba", { method: "POST", body: { limba: l } });
  if (r.ok) void AsyncStorage.setItem(LIMBA_CHEIE, l).catch(() => {});
  return r.ok;
}

// ---------- Ajută-l să învețe ----------

export async function antrenare(): Promise<boolean | null> {
  const r = await json<{ acord?: boolean | null }>("/api/fulger/antrenare");
  return r.ok ? !!r.d.acord : null;
}
/** Pentru note în chat: null = încă neîntrebat (apare întrebarea), undefined = nu am putut afla. */
export async function antrenareCerut(): Promise<boolean | null | undefined> {
  const r = await json<{ acord?: boolean | null }>("/api/fulger/antrenare");
  return r.ok ? (typeof r.d.acord === "boolean" ? r.d.acord : null) : undefined;
}
export async function setAntrenare(acord: boolean) {
  await json("/api/fulger/antrenare", { method: "PUT", body: { acord } });
}

// ---------- Conexiuni ----------

export type Status = { chatgpt: boolean; calendar: boolean; notion: boolean; calendarEmail: string | null };
export type GoogleSt = { pornit: boolean; conectat?: boolean; email?: string | null; gmail?: boolean; calendar?: boolean; paza?: boolean };
export type MailSt = { pornit: boolean; conectat?: boolean; email?: string | null; server?: string | null; paza?: boolean };

export const conexiuni = () => json<Status>("/api/fulger/conexiuni").then((r) => (r.ok ? r.d : null));
export const google = () => json<GoogleSt>("/api/fulger/google").then((r) => (r.ok ? r.d : null));
export const mail = () => json<MailSt>("/api/fulger/mail").then((r) => (r.ok ? r.d : null));
export const pazaGoogle = (paza: boolean) => json("/api/fulger/google", { method: "POST", body: { paza } });
export const pazaMail = (paza: boolean) => json("/api/fulger/mail", { method: "PATCH", body: { paza } });
export const scoateGoogle = () => json("/api/fulger/google", { method: "DELETE" });
export const scoateMail = () => json("/api/fulger/mail", { method: "DELETE" });

/** Adresa la care omul îi dă voie lui Fulger în contul Google (se deschide în browserul din aplicație). */
export async function linkGoogle(): Promise<string | null> {
  try {
    const res = await cere("/api/fulger/google/conecteaza?json=1");
    // Dacă nu e pornit, serverul trimite înapoi la o pagină (nu JSON).
    const d = (await res.json().catch(() => null)) as { url?: unknown } | null;
    return typeof d?.url === "string" && d.url.startsWith("https://") ? d.url : null;
  } catch {
    return null;
  }
}

/** Mailul de firmă: încercăm să intrăm cu emailul și parola. */
export async function conecteazaMail(email: string, parola: string, server: string): Promise<{ ok: boolean; mesaj?: string }> {
  const r = await json<{ ok?: boolean; mesaj?: string }>("/api/fulger/mail", { method: "POST", body: { email, parola, server } });
  if (!r.ok) return { ok: false, mesaj: r.error };
  return r.d.ok ? { ok: true } : { ok: false, mesaj: r.d.mesaj ?? "N-a mers. Mai încearcă." };
}

// ---------- Ștergerea contului ----------

export async function stergeContul(): Promise<Raspuns<unknown>> {
  return json("/api/cont/sterge", { method: "POST", body: { eu: true } });
}

export const PAGINA_CONFIDENTIALITATE = `${API}/confidentialitate`;
export { json as cereJson };
