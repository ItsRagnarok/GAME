import { session, sessionValue } from "@/lib/auth";
import { dinAplicatie } from "@/lib/apple-plati";
import { paidUntilFor } from "@/lib/abonament";

// Aplicația de iPhone trimite aici tranzacția semnată de Apple, după cumpărare sau la „Restaurează”.
// Răspunsul aduce și sesiunea nouă (cu „plătit până la”), ca aplicația să intre imediat în chat.
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s?.email) return Response.json({ error: "Intră în cont mai întâi." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { jws?: unknown } | null;
  const jws = typeof body?.jws === "string" ? body.jws.trim() : "";
  if (!jws || jws.length > 20_000) return Response.json({ error: "Lipsește plata." }, { status: 400 });
  const email = s.email.toLowerCase();
  const r = await dinAplicatie(email, jws);
  if (!r.ok) return Response.json({ error: r.error }, { status: r.status });
  const paidUntil = await paidUntilFor(email);
  return Response.json(
    { ok: true, pro: r.pro, pana: paidUntil, sesiune: await sessionValue({ ...s, email, paidUntil, remember: true, nativ: true }) },
    { headers: { "cache-control": "no-store" } },
  );
}
