import { accountOf, fulgerAllowed } from "@/lib/auth";
import { disconnect, getConn, googleOn, hasCalendar, hasGmail, setWatch } from "@/lib/google";

/** Starea conexiunii Google a omului. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!googleOn()) return Response.json({ pornit: false });
  const c = await getConn(await accountOf(request.headers));
  return Response.json(
    { pornit: true, conectat: !!c, email: c?.email ?? null, gmail: hasGmail(c), calendar: hasCalendar(c), paza: c?.watch ?? false },
    { headers: { "cache-control": "no-store" } },
  );
}

/** Pornește sau oprește „spune-mi când vine un mail important”. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  await setWatch(await accountOf(request.headers), body?.paza === true);
  return Response.json({ ok: true });
}

/** Deconectează Google: îi luăm accesul și ștergem cheia. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  await disconnect(await accountOf(request.headers));
  return Response.json({ ok: true });
}
