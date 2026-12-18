import { accountOf, fulgerAllowed } from "@/lib/auth";
import { q } from "@/lib/d1";
import { memoryOn } from "@/lib/memorie";

/** Ce ți-a scris Fulger singur (sau Chogni) cât ai lipsit, ca să apară în chat și pe telefonul unde n-a venit notificarea. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ msgs: [] });
  const since = Number(new URL(request.url).searchParams.get("since")) || Date.now() - 3 * 86_400_000;
  const account = await accountOf(request.headers);
  const rows = await q<{ content: string; kind: string; conv: string; created_at: string }>(
    "SELECT content, kind, conv, created_at FROM messages WHERE account = ? AND role = 'assistant' AND kind IN ('nudge','chogni') AND created_at > ? AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY id LIMIT 20",
    [account, new Date(Math.max(since, Date.now() - 7 * 86_400_000)).toISOString()],
  ).catch(() => []);
  return Response.json({ msgs: rows.map((r) => ({ content: r.content, kind: r.kind, conv: r.conv, at: Date.parse(r.created_at) })) });
}
