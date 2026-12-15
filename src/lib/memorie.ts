import "server-only";

// Memoria lui Fulger: o bază de date D1 în contul Cloudflare al omului.
// Păstrează mesajele și ce a învățat Fulger despre om. Dacă baza nu e legată încă, totul merge ca înainte, fără memorie.

import { d1On, q } from "./d1";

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

/** Blocul pentru instrucțiuni: ce ții minte despre om. */
export function memoryText(list: string[]) {
  if (!list.length) return "";
  return `Cum vorbește și cum se poartă omul, din conversațiile voastre (vorbește cu el în felul ăsta; nu le înșira și nu spune că „ai în memorie”):\n${list.map((m) => `- ${m}`).join("\n")}`;
}

/** Cel mult două conversații separate: „main” (prima) și „a2”. */
export const CONVS = ["main", "a2"] as const;
export type Conv = (typeof CONVS)[number];
export const cleanConv = (v: unknown): Conv => (v === "a2" ? "a2" : "main");

/** Șterge tot ce ține de o conversație (mesajele ei). Stilul învățat rămâne, el ține de om, nu de conversație. */
export async function deleteConv(account: string, conv: Conv) {
  if (!memoryOn()) return;
  await q("DELETE FROM messages WHERE account = ? AND conv = ?", [account, conv]);
}

/** Salvează un schimb de mesaje. Întoarce câte mesaje sunt în total (ca să știm când să învețe). */
export async function saveExchange(account: string, user: string, reply: string, kind = "chat", conv: Conv = "main"): Promise<number> {
  if (!memoryOn() || !reply.trim()) return 0;
  await q("INSERT INTO messages (account, conv, role, content, kind) VALUES (?, ?, 'user', ?, ?), (?, ?, 'assistant', ?, ?)", [
    account, conv, user.slice(0, 8000), kind, account, conv, reply.slice(0, 8000), kind,
  ]);
  const [row] = await q<{ n: number }>("SELECT count(*) AS n FROM messages WHERE account = ?", [account]);
  return Number(row?.n ?? 0);
}

/** Salvează un mesaj scris de Fulger din proprie inițiativă. */
export async function saveOwn(account: string, text: string, kind = "nudge", conv: Conv = "main") {
  if (!memoryOn() || !text.trim()) return;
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
