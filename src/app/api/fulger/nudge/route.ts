import { passwordOk } from "@/lib/auth";
import { cleanHistory, decideNudge, explain } from "@/lib/fulger";

export const maxDuration = 60;

/** Omul n-a mai scris: Fulger decide dacă îi scrie și când se mai uită. */
export async function POST(request: Request) {
  if (!passwordOk(request.headers.get("authorization"))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  if (!history.length) return Response.json({ error: "Nu există încă o conversație." }, { status: 400 });
  const minutesAway = Math.max(0, Number(body?.minutesAway) || 0);
  const unanswered = Math.max(0, Math.min(10, Number(body?.unanswered) || 0));
  try {
    return Response.json(await decideNudge(history, minutesAway, unanswered));
  } catch (err) {
    console.error(err);
    return Response.json({ error: explain(err) }, { status: 502 });
  }
}
