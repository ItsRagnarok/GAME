import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { scrieSold } from "@/lib/consum";

/** Din admin: soldul pe care îl vezi acum în consolă, în dolari. De aici se numără în jos. */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const usd = Number(String(body?.usd ?? "").replace(",", "."));
  if (!Number.isFinite(usd) || usd < 0 || usd > 100000) return Response.json({ error: "Scrie o sumă, de exemplu 50." }, { status: 400 });
  await scrieSold(Math.round(usd * 100) / 100);
  return Response.json({ ok: true });
}
