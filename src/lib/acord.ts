import "server-only";
import { q } from "./d1";
import { memoryOn } from "./memorie";

// Acordurile unui cont, cerute în aplicația de telefon la contul nou (două alegeri separate):
// - Termenii (obligatoriu ca să folosească aplicația);
// - trimiterea mesajelor, pozelor și vocii la furnizorii externi de inteligență artificială (Apple 5.1.2(i), GDPR):
//   se poate da mai târziu și se poate retrage oricând din Setări.
// Fiecare cu data lui, ca dovadă. Se țin pe cont, deci se cer o singură dată, pe orice telefon.
// Acordul pentru date are și un rând pentru fiecare schimbare („acord-ai:<clipa>”), ca retragerea să nu șteargă dovada
// că a fost dat: când, ce a ales și la ce text.
const DATE = "acord-ai";
const TERMENI = "acord-termeni";
/** Varianta Termenilor acceptată (data „Actualizat” din public/termeni.html): se schimbă odată cu ei. */
const TERMENI_DIN = "2026-12-22";
/** Varianta textului prin care se cere acordul pentru date (în aplicație și pe site): se schimbă odată cu el. */
const ACORD_DIN = "2026-12-22";

export type Acorduri = {
  /** true = de acord cu trimiterea datelor; false = nu a fost de acord sau și-a retras acordul; null = încă neîntrebat. */
  acord: boolean | null;
  /** A acceptat Termenii pe ecranul de la contul nou. */
  termeni: boolean;
  /** false = nu e bază de date sau n-a răspuns: alegerea rămâne doar în telefon. */
  salvat: boolean;
};

const da = (v: string | undefined): boolean | null => {
  if (!v) return null;
  try {
    return (JSON.parse(v) as { da?: unknown }).da === true;
  } catch {
    return null;
  }
};

export async function acorduri(account: string): Promise<Acorduri> {
  if (!memoryOn()) return { acord: null, termeni: false, salvat: false };
  try {
    const rows = await q<{ key: string; value: string }>("SELECT key, value FROM settings WHERE account = ? AND key IN (?, ?)", [account, DATE, TERMENI]);
    const v = (k: string) => da(rows.find((r) => r.key === k)?.value);
    return { acord: v(DATE), termeni: v(TERMENI) === true, salvat: true };
  } catch (err) {
    console.error("Acord:", err);
    return { acord: null, termeni: false, salvat: false };
  }
}

/**
 * Ține minte alegerile trimise (doar pe ele). Termenii doar se acceptă; dacă nu mai e de acord cu ei, își șterge contul.
 * `varsta` = de câte milisecunde a ales (telefonul poate trimite târziu, când revine internetul).
 * `din` = la ce text a răspuns, dacă nu e cel de acum.
 * Un „da” mai vechi decât o retragere deja primită nu o mai schimbă; retragerea se primește mereu.
 */
export async function tineAcorduri(account: string, a: { acord?: boolean; termeni?: boolean; varsta?: number; din?: string }) {
  const la = Math.round(Date.now() - (Number.isFinite(a.varsta) ? Math.max(0, a.varsta as number) : 0));
  const randuri: [string, string][] = [];
  if (typeof a.acord === "boolean") {
    randuri.push([DATE, JSON.stringify({ da: a.acord, la })]);
    randuri.push([`${DATE}:${la}`, JSON.stringify({ da: a.acord, la, din: a.din ?? ACORD_DIN })]);
    // Alegerea de dinaintea istoricului (un singur rând, fără copie) intră și ea în istoric, înainte să fie înlocuită.
    // Dacă nu reușește, alegerea nouă se salvează oricum: o retragere nu așteaptă după dovadă.
    await q(
      `INSERT INTO settings (account, key, value)
       SELECT account, ? || ':' || json_extract(value, '$.la'), value FROM settings
       WHERE account = ? AND key = ? AND json_extract(value, '$.la') IS NOT NULL
       ON CONFLICT (account, key) DO NOTHING`,
      [DATE, account, DATE],
    ).catch((err) => console.error("Acord, istoric:", err));
  }
  if (a.termeni) randuri.push([TERMENI, JSON.stringify({ da: true, la, din: TERMENI_DIN })]);
  if (!randuri.length) return;
  await q(
    `INSERT INTO settings (account, key, value) VALUES ${randuri.map(() => "(?, ?, ?)").join(", ")} ON CONFLICT (account, key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE NOT (excluded.key = ? AND json_extract(excluded.value, '$.da') = 1 AND COALESCE(json_extract(settings.value, '$.da'), 1) = 0
       AND COALESCE(json_extract(settings.value, '$.la'), 0) > json_extract(excluded.value, '$.la'))`,
    [...randuri.flatMap(([k, v]) => [account, k, v]), DATE],
  );
}

/**
 * Și-a retras acordul (sau n-a fost de acord) ca mesajele lui să ajungă la furnizori: nimic nu mai pleacă, nici ce
 * pornește singur (Chogni, apelurile, paza mailului). Conturile neîntrebate (de pe site) nu sunt oprite.
 * Aruncă dacă baza de date nu răspunde: cine lucrează în fundal se oprește și el atunci.
 */
export async function acordRetras(account: string, ms = 4000): Promise<boolean> {
  if (!memoryOn()) return false;
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, DATE], ms);
  return da(r?.value) === false;
}

export const FARA_ACORD = "Nu-ți pot răspunde fără acordul tău pentru trimiterea mesajelor.";

/** Răspunsul pentru cererile pornite de om (chat, apel, vocal, citit). Null = poate. Dacă baza de date nu răspunde, nu-l oprim. */
export async function refuzAcord(account: string, cheie?: "error" | "eroare"): Promise<Response | null> {
  if (!(await acordRetras(account, 1500).catch(() => false))) return null;
  return cheie ? Response.json({ [cheie]: FARA_ACORD }, { status: 409 }) : new Response(FARA_ACORD, { status: 409 });
}
