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
  return `Ce ții minte despre om din conversațiile voastre de până acum (folosește firesc, când e cazul; nu le înșira și nu spune că „ai în memorie”):\n${list.map((m) => `- ${m}`).join("\n")}`;
}

/** Salvează un schimb de mesaje. Întoarce câte mesaje sunt în total (ca să știm când să învețe). */
export async function saveExchange(account: string, user: string, reply: string, kind = "chat"): Promise<number> {
  if (!memoryOn() || !reply.trim()) return 0;
  await q("INSERT INTO messages (account, role, content, kind) VALUES (?, 'user', ?, ?), (?, 'assistant', ?, ?)", [
    account, user.slice(0, 8000), kind, account, reply.slice(0, 8000), kind,
  ]);
  const [row] = await q<{ n: number }>("SELECT count(*) AS n FROM messages WHERE account = ?", [account]);
  return Number(row?.n ?? 0);
}

/** Salvează un mesaj scris de Fulger din proprie inițiativă. */
export async function saveOwn(account: string, text: string, kind = "nudge") {
  if (!memoryOn() || !text.trim()) return;
  await q("INSERT INTO messages (account, role, content, kind) VALUES (?, 'assistant', ?, ?)", [account, text.slice(0, 8000), kind]);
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
