import "server-only";

// Memoria lui Fulger: o bază de date D1 în contul Cloudflare al omului.
// Păstrează mesajele și ce a învățat Fulger despre om. Dacă baza nu e legată încă, totul merge ca înainte, fără memorie.

const ACCOUNT = "eu"; // contul principal; celelalte conturi vin mai târziu

function env() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const db = process.env.FULGER_D1_ID?.trim();
  const token = process.env.CLOUDFLARE_D1_TOKEN?.trim();
  return account && db && token ? { account, db, token } : null;
}

export const memoryOn = () => env() !== null;

type Row = Record<string, unknown>;

async function q<T extends Row = Row>(sql: string, params: unknown[] = [], timeoutMs = 4000): Promise<T[]> {
  const e = env();
  if (!e) return [];
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${e.account}/d1/database/${e.db}/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${e.token}`, "content-type": "application/json" },
    body: JSON.stringify({ sql, params }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as { success?: boolean; errors?: { message: string }[]; result?: { results?: T[] }[] } | null;
  if (!res.ok || !data?.success) throw new Error(`Memorie: ${res.status} ${data?.errors?.map((x) => x.message).join("; ") ?? ""}`.trim());
  return data.result?.[0]?.results ?? [];
}

/** Ce știe Fulger despre om, cele mai noi primele. Gol dacă memoria nu e legată sau nu răspunde repede. */
export async function memories(limit = 80): Promise<string[]> {
  try {
    const rows = await q<{ text: string }>("SELECT text FROM memories WHERE account = ? ORDER BY updated_at DESC LIMIT ?", [ACCOUNT, limit], 1500);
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
export async function saveExchange(user: string, reply: string, kind = "chat"): Promise<number> {
  if (!memoryOn() || !reply.trim()) return 0;
  await q("INSERT INTO messages (account, role, content, kind) VALUES (?, 'user', ?, ?), (?, 'assistant', ?, ?)", [
    ACCOUNT, user.slice(0, 8000), kind, ACCOUNT, reply.slice(0, 8000), kind,
  ]);
  const [row] = await q<{ n: number }>("SELECT count(*) AS n FROM messages WHERE account = ?", [ACCOUNT]);
  return Number(row?.n ?? 0);
}

/** Salvează un mesaj scris de Fulger din proprie inițiativă. */
export async function saveOwn(text: string, kind = "nudge") {
  if (!memoryOn() || !text.trim()) return;
  await q("INSERT INTO messages (account, role, content, kind) VALUES (?, 'assistant', ?, ?)", [ACCOUNT, text.slice(0, 8000), kind]);
}

/** Adaugă ce a învățat și scoate ce nu mai e adevărat. */
export async function updateMemories(add: string[], remove: string[]) {
  if (!memoryOn()) return;
  for (const t of remove.slice(0, 10)) await q("DELETE FROM memories WHERE account = ? AND text = ?", [ACCOUNT, t]);
  for (const t of add.slice(0, 10)) {
    await q(
      "INSERT INTO memories (account, text) VALUES (?, ?) ON CONFLICT (account, text) DO UPDATE SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
      [ACCOUNT, t.slice(0, 400)],
    );
  }
}
