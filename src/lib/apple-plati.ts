import "server-only";
import { noteazaPlata } from "./vizite";
import { Environment, SignedDataVerifier, type JWSTransactionDecodedPayload } from "@apple/app-store-server-library";
import { q } from "./d1";
import { findUser, isPro, setPaid } from "./conturi";
import { potrivestePro } from "./pro";

// Abonamentele cumpărate din aplicația de iPhone (App Store).
// Aplicația ne trimite tranzacția semnată de Apple; o verificăm (lanțul până la rădăcina Apple) și deschidem contul.
// Reînnoirile, oprirea și banii dați înapoi vin singure, prin notificările serverului App Store (V2).

export const BUNDLE_ID = "ro.fulger.nativ";
/** Cele două abonamente, din același grup („Fulger”) în App Store Connect. */
export const PRODUS = { fulger: "fulger_lunar", pro: "fulger_pro_lunar" } as const;
const PRODUSE: string[] = Object.values(PRODUS);

/** Apple Root CA - G3 (public; amprenta SHA-256 63:34:3A:BF:…:91:79). */
const RADACINA = Buffer.from("MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==", "base64");

/** ID-ul numeric al aplicației din App Store Connect: cerut doar pentru verificarea în producție. */
const appAppleId = () => Number(process.env.APPLE_APP_ID) || undefined;

let verificatori: SignedDataVerifier[] | null = null;
function toti(): SignedDataVerifier[] {
  if (verificatori) return verificatori;
  const v = [new SignedDataVerifier([RADACINA], true, Environment.SANDBOX, BUNDLE_ID)];
  const id = appAppleId();
  if (id) v.unshift(new SignedDataVerifier([RADACINA], true, Environment.PRODUCTION, BUNDLE_ID, id));
  return (verificatori = v);
}

/** Verifică cu fiecare mediu (producție, apoi sandbox: TestFlight și verificarea Apple). */
async function incearca<T>(f: (v: SignedDataVerifier) => Promise<T>): Promise<T | null> {
  for (const v of toti()) {
    try {
      return await f(v);
    } catch {
      /* următorul mediu */
    }
  }
  return null;
}

export const verificaTranzactia = (jws: string) => incearca((v) => v.verifyAndDecodeTransaction(jws));

// ---------- Legătura tranzacție → cont (în settings, fără tabele noi) ----------

const LEGATURI = "apple";
async function contulAbonamentului(otid: string): Promise<string | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [LEGATURI, `otid:${otid}`]).catch(() => []);
  return r?.value ?? null;
}
async function leaga(otid: string, email: string) {
  await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [LEGATURI, `otid:${otid}`, email]);
}

export type StareApple = { produs: string; pana: number; otid: string; mediu: string };
async function tineStarea(email: string, s: StareApple) {
  await q("INSERT INTO settings (account, key, value) VALUES (?, 'apple-abonament', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [email, JSON.stringify(s)]);
}
export async function stareaApple(email: string): Promise<StareApple | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'apple-abonament'", [email]).catch(() => []);
  try {
    return r ? (JSON.parse(r.value) as StareApple) : null;
  } catch {
    return null;
  }
}

/** Ce înseamnă tranzacția pentru cont: până când e plătit și dacă e Pro. */
async function aplica(email: string, t: JWSTransactionDecodedPayload) {
  const pana = t.revocationDate ? Math.min(t.revocationDate, Date.now()) : (t.expiresDate ?? 0);
  const inainte = await stareaApple(email);
  // nu dăm înapoi o stare mai nouă cu una mai veche (notificările pot veni în altă ordine);
  // bani dați înapoi pentru o lună trecută nu opresc luna plătită acum (nici Pro-ul ei)
  const sfarsit = t.revocationDate ? (t.expiresDate ?? Infinity) : pana;
  if (inainte && inainte.otid === t.originalTransactionId && inainte.pana > sfarsit) return;
  await tineStarea(email, { produs: t.productId ?? "", pana, otid: t.originalTransactionId ?? "", mediu: String(t.environment ?? "") });
  const u = await findUser(email);
  // plata de pe site (Stripe) poate ține mai mult: nu o scurtăm
  const platitPeSite = u?.stripe_sub && u.paid_until > pana ? u.paid_until : 0;
  await setPaid(email, null, null, Math.max(pana, platitPeSite));
  // Pro după toate abonamentele de acum: și când tranzacția a expirat sau a fost anulată (ex. sandbox-ul verificării Apple)
  await potrivestePro(email, { u }).catch((err) => console.error("Fulger Pro (App Store):", err));
}

export type Rezultat = { ok: true; pana: number; pro: boolean } | { ok: false; error: string; status: number };

/** Din aplicație: tranzacția cumpărată (sau restaurată) de omul conectat. */
export async function dinAplicatie(email: string, jws: string): Promise<Rezultat> {
  const t = await verificaTranzactia(jws);
  if (!t || !t.originalTransactionId || !t.productId || !PRODUSE.includes(t.productId)) return { ok: false, error: "Nu am putut verifica plata la Apple. Mai încearcă.", status: 400 };
  const al = await contulAbonamentului(t.originalTransactionId);
  if (al && al !== email) return { ok: false, error: "Abonamentul acestui cont Apple e deja folosit pe alt cont Fulger.", status: 409 };
  if (!al) await leaga(t.originalTransactionId, email);
  await aplica(email, t);
  // Plata nouă se vede și la Vizite; probele din TestFlight nu.
  if (!al && t.environment === "Production") await noteazaPlata(`apple:${t.originalTransactionId}`);
  const pana = t.revocationDate ? 0 : (t.expiresDate ?? 0);
  return { ok: true, pana, pro: await isPro(email) };
}

/** De la Apple: reînnoire, oprire, bani dați înapoi, schimbare între Fulger și Pro. */
export async function dinNotificare(signedPayload: string): Promise<boolean> {
  const n = await incearca((v) => v.verifyAndDecodeNotification(signedPayload));
  if (!n) return false;
  const jws = n.data?.signedTransactionInfo;
  if (!jws) return true; // ex. TEST: nimic de schimbat
  const t = await verificaTranzactia(jws);
  if (!t?.originalTransactionId) return true;
  const email = await contulAbonamentului(t.originalTransactionId);
  if (email) await aplica(email, t);
  return true;
}
