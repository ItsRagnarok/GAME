import "server-only";

// Baza de date D1 din contul Cloudflare, prin API-ul REST. Fără cele trei setări, d1On() e fals.

function env() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const db = process.env.FULGER_D1_ID?.trim();
  const token = process.env.CLOUDFLARE_D1_TOKEN?.trim();
  return account && db && token ? { account, db, token } : null;
}

export const d1On = () => env() !== null;

export type Row = Record<string, unknown>;

export async function q<T extends Row = Row>(sql: string, params: unknown[] = [], timeoutMs = 4000): Promise<T[]> {
  const e = env();
  if (!e) throw new Error("Baza de date nu e legată (CLOUDFLARE_ACCOUNT_ID, FULGER_D1_ID, CLOUDFLARE_D1_TOKEN).");
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${e.account}/d1/database/${e.db}/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${e.token}`, "content-type": "application/json" },
    body: JSON.stringify({ sql, params }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as { success?: boolean; errors?: { message: string }[]; result?: { results?: T[] }[] } | null;
  if (!res.ok || !data?.success) throw new Error(`D1: ${res.status} ${data?.errors?.map((x) => x.message).join("; ") ?? ""}`.trim());
  return data.result?.[0]?.results ?? [];
}
