// Ce vede omul în Setări și în Conexiuni: abonamentul, invitațiile, limba, conexiunile și ștergerea contului.
// Aceleași rute ca site-ul; sesiunea pleacă în antet la fiecare cerere.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API, cere } from "./api";
import { ziua } from "./retragere";
import { CHEIE_CONEXIUNI, generatiePlan, laUitare, planDePeDisc, stiut, tinePlan, type PlanBrut } from "./profil";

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

export type Plan = {
  email: string | null;
  pro: boolean;
  /** Până când are acces (plătit sau cadou, cel mai târziu dintre ele). */
  pana: number;
  /** Până când ține accesul cadou (invitație, cadou din admin, contul demo); 0 = nu are. Serverul îl trimite doar fără plată. */
  cadou: number;
  admin: boolean;
  /** Are abonament plătit acum (App Store sau site), nu doar cadou sau acces fără termen. Abonamentul se oprește dacă își șterge contul. */
  platit: boolean;
  /** Abonamentul e luat din App Store. */
  apple: boolean;
  /** „Plătit până la” cum îl spune sesiunea (la intrare cuprinde și cadoul). */
  platitPana: number;
  /** Primele 14 zile ale abonamentului luat de pe site: o clipă din ultima zi în care se poate retrage din contract; 0 = nu e cazul. */
  retragere: number;
};

/** Peste 20 de ani: e cont fără termen, nu un abonament. */
const FARA_TERMEN = 20 * 365 * 86_400_000;

/** Planul judecat acum (datele pot fi de data trecută: ce a expirat între timp nu mai e activ). */
function dinBrut(b: PlanBrut): Plan {
  const acum = Date.now();
  const cadou = b.giftUntil > acum ? b.giftUntil : 0;
  return {
    email: b.email,
    pro: b.pro,
    pana: Math.max(b.paidUntil, b.giftUntil),
    cadou,
    admin: b.admin,
    // Sesiunea pune și cadoul în „plătit până la”; cu cadou activ, serverul spune că nu e plătit.
    platit: b.apple || (b.paidUntil > acum && b.paidUntil < acum + FARA_TERMEN && !cadou),
    apple: b.apple,
    platitPana: b.paidUntil,
    retragere: b.retragere && !b.apple && ziua(acum) <= ziua(b.retragere) ? b.retragere : 0,
  };
}

export async function planul(): Promise<Plan | null> {
  const gen = generatiePlan();
  const r = await json<{ email?: unknown; pro?: unknown; paidUntil?: unknown; giftUntil?: unknown; admin?: unknown; apple?: unknown; retragere?: unknown }>("/api/auth/eu");
  // Între timp a ieșit din cont: răspunsul e al contului de dinainte.
  if (!r.ok || gen !== generatiePlan()) return null;
  const n = (v: unknown) => (typeof v === "number" && v > 0 ? v : 0);
  const b: PlanBrut = {
    email: typeof r.d.email === "string" ? r.d.email.toLowerCase() : null,
    pro: !!r.d.pro,
    paidUntil: n(r.d.paidUntil),
    giftUntil: n(r.d.giftUntil),
    admin: !!r.d.admin,
    apple: !!r.d.apple,
    retragere: n(r.d.retragere),
  };
  // Ținut minte (Setările apar data viitoare direct așa).
  tinePlan(b, gen);
  return dinBrut(b);
}

/** E planul contului intrat acum? (Emailul, când îl știm; la ieșirea din cont planul se uită oricum.) */
const alLui = (b: PlanBrut | null, email: string | null): b is PlanBrut => !!b && (!email || !b.email || b.email === email.toLowerCase());

/** Planul de data trecută, fără să așteptăm serverul (citit din telefon la pornirea aplicației). */
export function planStiut(email: string | null): Plan | null {
  const b = stiut.plan;
  return alLui(b, email) ? dinBrut(b) : null;
}

/** La fel, citit de pe disc (doar dacă nu l-am citit deja la pornire). */
export async function planStiutDePeDisc(email: string | null): Promise<Plan | null> {
  const b = await planDePeDisc();
  return alLui(b, email) ? dinBrut(b) : null;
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

/** Ce scrie pe rândul abonamentului: titlul e planul („Fulger Pro” / „Fulger”), dedesubt doar ce contează
 *  (activ, până când, de unde), fără să repete numele planului. „activ” = are acces acum. */
export function textPlan(p: Plan): { titlu: string; sub: string; activ: boolean } {
  const titlu = p.pro ? "Fulger Pro" : "Fulger";
  const acum = Date.now();
  if (p.apple) return { titlu, sub: p.pana > acum ? `Se reînnoiește pe ${dataLunga(p.pana)} · App Store` : "Activ · App Store", activ: true };
  if (p.platit) return { titlu, sub: `Activ până pe ${dataLunga(p.platitPana)}`, activ: true };
  if (p.cadou > acum) return { titlu, sub: p.cadou < acum + FARA_TERMEN ? `Acces cadou până pe ${dataLunga(p.cadou)}` : "Acces cadou, fără termen", activ: true };
  // Pro dat din admin, contul proprietarului sau acces fără termen: activ, dar nu plătește nimic.
  if (p.pro || p.admin || p.platitPana > acum) return { titlu, sub: "Activ, fără abonament plătit", activ: true };
  return { titlu, sub: "Nu ai abonament activ", activ: false };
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

/** trimite = pot pleca mailuri de pe ea, după ce apasă omul Trimite; voie = avem dreptul (la Gmail îl dă Google). */
export type Adresa = { email: string; fel: "gmail" | "firma"; paza: boolean; trimite?: boolean; voie?: boolean; expirat: boolean };
/** Adresele de mail legate, calendarul și ce se poate lega acum (google, imap). „expirat” = Fulger nu mai are acces, trebuie legat din nou. */
export type Conex = { google: boolean; imap: boolean; max: number; adrese: Adresa[]; calendarul: { email: string; expirat: boolean } | null };

let conexStiut: Conex | null = null;
/** Crește la ieșirea din cont: un răspuns cerut pentru contul de dinainte nu se mai ține minte. */
let conexRand = 0;
laUitare(() => {
  conexStiut = null;
  conexRand++;
});

/** Ce știm din ultima dată (ca ecranul să apară pe loc, și fără internet). */
export async function conexiuniStiute(): Promise<Conex | null> {
  if (conexStiut) return conexStiut;
  const rand = conexRand;
  try {
    const v = JSON.parse((await AsyncStorage.getItem(CHEIE_CONEXIUNI)) || "null") as Conex | null;
    return v && Array.isArray(v.adrese) && rand === conexRand ? v : null;
  } catch {
    return null;
  }
}

export function tineConexiuni(v: Conex) {
  conexStiut = v;
  void AsyncStorage.setItem(CHEIE_CONEXIUNI, JSON.stringify(v)).catch(() => {});
}

export async function conexiuni(): Promise<Conex | null> {
  const rand = conexRand;
  const r = await json<Conex>("/api/fulger/conexiuni");
  return r.ok && Array.isArray(r.d.adrese) && rand === conexRand ? r.d : null;
}
export const pazaAdresa = (email: string, paza: boolean) => json("/api/fulger/conexiuni", { method: "PATCH", body: { email, paza } });
export const trimiteAdresa = (email: string, trimite: boolean) => json("/api/fulger/conexiuni", { method: "PATCH", body: { email, trimite } });
export const scoateAdresa = (email: string) => json("/api/fulger/conexiuni", { method: "DELETE", body: { email } });
export const scoateCalendarul = () => json("/api/fulger/conexiuni", { method: "DELETE", body: { calendar: true } });

/** gmail = doar citește; trimite = citește și poate trimite. */
export type FelGoogle = "gmail" | "trimite" | "calendar";
/** Pagina Google unde omul îi dă voie lui Fulger, doar la mail sau doar la calendar. `n`: cu el întrebăm cum s-a terminat. */
export async function linkGoogle(fel: FelGoogle, email?: string): Promise<{ url: string; n: string } | null> {
  try {
    const res = await cere(`/api/fulger/google/conecteaza?json=1&fel=${fel}${email ? `&email=${encodeURIComponent(email)}` : ""}`);
    // Dacă nu e pornit, serverul trimite înapoi la o pagină (nu JSON).
    const d = (await res.json().catch(() => null)) as { url?: unknown; n?: unknown } | null;
    return typeof d?.url === "string" && d.url.startsWith("https://") && typeof d.n === "string" ? { url: d.url, n: d.n } : null;
  } catch {
    return null;
  }
}

/** Cum s-a terminat la Google (gmail, trimite, faratrimis, calendar, nebifat, faragmail, plin, anulat, eroare); fără `r` = încă nu. */
export async function googleGata(n: string): Promise<{ r?: string; email?: string }> {
  const r = await json<{ r?: string; email?: string }>(`/api/fulger/google/conecteaza?gata=${encodeURIComponent(n)}`);
  return r.ok ? r.d : {};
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
