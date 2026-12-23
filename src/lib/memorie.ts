import "server-only";

// Memoria lui Fulger: o bază de date D1 în contul Cloudflare al omului.
// Păstrează mesajele și ce a învățat Fulger despre om. Dacă baza nu e legată încă, totul merge ca înainte, fără memorie.

import { d1On, q } from "./d1";
import { CONV_IDS, convDin, type ConvId } from "./conversatii";
import { maxRaspuns } from "./mail-bloc";

/** Contul principal (intrat cu codul); fiecare cont nou are memoria lui, după email. */
export const OWNER = "eu";

export const memoryOn = d1On;

/** Ce știe Fulger despre om, cele mai noi primele. Gol dacă memoria nu e legată sau nu răspunde repede. */
export async function memories(account: string, limit = 80): Promise<string[]> {
  if (!memoryOn()) return [];
  try {
    const rows = await q<{ text: string }>("SELECT text FROM memories WHERE account = ? ORDER BY updated_at DESC LIMIT ?", [account, limit], 1500);
    return rows.map((r) => r.text);
  } catch (err) {
    console.error(err);
    return [];
  }
}

/** Cât ține cache-ul pe partea omului (CACHE din fulger.ts); o oră când omul revine la 5–60 de minute (oOra). */
const CALD_MS = 5 * 60_000;
const CALD_ORA_MS = 60 * 60_000;
/** Citim câteva rânduri peste limită: unul împins afară de unul nou e tot al omului, nu a fost scos. */
const PESTE = 30;

/**
 * Stilul pentru chat. Cât conversația e încă în cache, instrucțiunile păstrează exact rândurile de data trecută („fix”),
 * iar ce a prins între timp („noi”) stă lângă oră, ca să nu se plătească iar toată conversația. După o pauză, sau dacă
 * un rând a fost scos, intră toate în instrucțiuni, ca de obicei. „id” = rândurile din „fix”, de ținut minte cu tineStil.
 */
export async function stilPentruChat(account: string, limit = 80): Promise<{ toate: string[]; fix: string[]; noi: string[]; id: number[] }> {
  if (!memoryOn()) return { toate: [], fix: [], noi: [], id: [] };
  try {
    const rows = await q<{ id: number; text: string; cald: string | null }>(
      "SELECT id, text, (SELECT value FROM settings WHERE account = ? AND key = 'stil-cald') AS cald FROM memories WHERE account = ? ORDER BY updated_at DESC LIMIT ?",
      [account, account, limit + PESTE],
      1500,
    );
    const primele = rows.slice(0, limit);
    const toate = primele.map((r) => r.text);
    const dupaId = new Map(rows.map((r) => [Number(r.id), r.text]));
    const cald = stilCald(rows[0]?.cald);
    if (cald && Date.now() - cald.la < (cald.ora ? CALD_ORA_MS : CALD_MS) && cald.id.every((i) => dupaId.has(i))) {
      const vechi = new Set(cald.id);
      return { toate, fix: cald.id.map((i) => dupaId.get(i)!), noi: primele.filter((r) => !vechi.has(Number(r.id))).map((r) => r.text), id: cald.id };
    }
    return { toate, fix: toate, noi: [], id: primele.map((r) => Number(r.id)) };
  } catch (err) {
    console.error(err);
    return { toate: [], fix: [], noi: [], id: [] };
  }
}

function stilCald(v: string | null | undefined): { id: number[]; la: number; ora: boolean } | null {
  try {
    const c = JSON.parse(v ?? "null") as { id?: unknown; la?: unknown; ora?: unknown } | null;
    return c && Array.isArray(c.id) && c.id.length && typeof c.la === "number" ? { id: c.id.map(Number), la: c.la, ora: c.ora === true } : null;
  } catch {
    return null;
  }
}

/** Ține minte ce rânduri de stil au plecat în instrucțiuni și când (doar numerele lor, nu textul). ora = au plecat cu cache de o oră. */
export async function tineStil(account: string, id: number[], la: number, ora = false) {
  if (!memoryOn() || !id.length) return;
  await q("INSERT INTO settings (account, key, value) VALUES (?, 'stil-cald', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, JSON.stringify({ id, la, ...(ora ? { ora } : {}) })]);
}

/** Blocul pentru instrucțiuni: ce ții minte despre om. */
export function memoryText(list: string[]) {
  if (!list.length) return "";
  return `Cum vorbește și cum se poartă omul, din conversațiile voastre (vorbește cu el în felul ăsta; nu le înșira și nu spune că „ai în memorie”):\n${list.map((m) => `- ${m}`).join("\n")}`;
}

/** Conversațiile separate: „main” (prima), apoi „a2”…„a5” (Fulger: 2, Fulger Pro: 5). */
export const CONVS = CONV_IDS;
export type Conv = ConvId;
export const cleanConv = convDin;

/** Șterge tot ce ține de o conversație (mesajele ei). Stilul învățat rămâne, el ține de om, nu de conversație. */
export async function deleteConv(account: string, conv: Conv): Promise<number> {
  if (!memoryOn()) return 0;
  await q("DELETE FROM messages WHERE account = ? AND conv = ?", [account, conv]);
  // Și ce s-a întâmplat cu mailurile scrise în ea (trimite-mail.ts).
  await q("DELETE FROM settings WHERE account = ? AND key >= ? AND key < ?", [account, `trimis:${conv}:`, `trimis:${conv};`]).catch(() => {});
  // Nucleul de memorie se reface fără ea (stilul rămâne).
  await q("DELETE FROM settings WHERE account = ? AND key = 'nucleu'", [account]).catch(() => {});
  return markWiped(account, conv);
}

/** Când a fost ștearsă ultima oară fiecare conversație: telefoanele și browserele șterg și ele ce au mai vechi. */
export async function wipedAt(account: string): Promise<Partial<Record<Conv, number>>> {
  if (!memoryOn()) return {};
  try {
    const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'sters'", [account]);
    const v = row ? JSON.parse(row.value) : {};
    const out: Partial<Record<Conv, number>> = {};
    for (const c of CONVS) if (typeof v?.[c] === "number") out[c] = v[c];
    return out;
  } catch {
    return {};
  }
}

export async function markWiped(account: string, conv: Conv): Promise<number> {
  const at = Date.now();
  const v = { ...(await wipedAt(account)), [conv]: at };
  await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'sters', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value",
    [account, JSON.stringify(v)],
  );
  return at;
}

/** Salvează un schimb de mesaje. Întoarce câte mesaje sunt în total (ca să știm când să învețe). */
export async function saveExchange(account: string, user: string | string[], reply: string, kind = "chat", conv: Conv = "main"): Promise<number> {
  if (!memoryOn() || !reply.trim()) return 0;
  // Mai multe mesaje trimise la rând, la care a răspuns o dată: fiecare rămâne mesajul lui.
  const ale = (Array.isArray(user) ? user : [user]).filter((t, i, l) => l.length === 1 || t.trim());
  // Omul a scris: ce gândise Fulger dinainte pentru mai târziu nu mai apare, în nicio conversație.
  await q("DELETE FROM messages WHERE account = ? AND kind = 'nudge' AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')", [account]).catch(() => {});
  await q(`INSERT INTO messages (account, conv, role, content, kind) VALUES ${ale.map(() => "(?, ?, 'user', ?, ?), ").join("")}(?, ?, 'assistant', ?, ?)`, [
    ...ale.flatMap((t) => [account, conv, t.slice(0, 8000), kind]), account, conv, reply.slice(0, maxRaspuns(reply)), kind,
  ]);
  const [row] = await q<{ n: number }>("SELECT count(*) AS n FROM messages WHERE account = ?", [account]);
  return Number(row?.n ?? 0);
}

/** Salvează un mesaj scris de Fulger din proprie inițiativă. */
export async function saveOwn(account: string, text: string, kind = "nudge", conv: Conv = "main", cand?: Date) {
  if (!memoryOn() || !text.trim()) return;
  // Gândit dinainte (aplicația din telefon): îl datăm la ora la care apare, ca să nu se vadă mai devreme pe alt dispozitiv.
  if (cand && cand.getTime() > Date.now() + 5000) {
    await q("INSERT INTO messages (account, conv, role, content, kind, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)", [account, conv, text.slice(0, 8000), kind, cand.toISOString()]);
    return;
  }
  await q("INSERT INTO messages (account, conv, role, content, kind) VALUES (?, ?, 'assistant', ?, ?)", [account, conv, text.slice(0, 8000), kind]);
}

/** Uită tot stilul învățat (din Personalizează). */
export async function forgetStyle(account: string) {
  if (!memoryOn()) return;
  await q("DELETE FROM memories WHERE account = ?", [account]);
}

/** Adaugă ce a învățat și scoate ce nu mai e adevărat. */
export async function updateMemories(account: string, add: string[], remove: string[]) {
  if (!memoryOn()) return;
  for (const t of remove.slice(0, 10)) await q("DELETE FROM memories WHERE account = ? AND text = ?", [account, t]);
  for (const t of add.slice(0, 10)) {
    await q(
      "INSERT INTO memories (account, text) VALUES (?, ?) ON CONFLICT (account, text) DO UPDATE SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
      [account, t.slice(0, 400)],
    );
  }
}
