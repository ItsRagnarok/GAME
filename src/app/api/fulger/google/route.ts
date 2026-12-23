import { adrese, paza, schimbaAdresa } from "@/lib/adrese";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { calendarul, googleOn, scoateCalendar, scoateGmail } from "@/lib/google";

// Pentru aplicațiile de dinaintea meniului cu mai multe adrese (până la construcția 69): Gmail și Calendar ca o singură legătură.
// Meniul nou folosește /api/fulger/conexiuni.

const gmailuri = async (account: string) => (await adrese(account)).filter((a) => a.fel === "gmail");

export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!googleOn()) return Response.json({ pornit: false });
  const account = await accountOf(request.headers);
  const [g, c] = await Promise.all([gmailuri(account), calendarul(account)]);
  return Response.json(
    { pornit: true, conectat: g.length > 0 || !!c, email: g[0]?.email ?? c?.email ?? null, gmail: g.length > 0, calendar: !!c, paza: g.some((a) => a.watch) },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  for (const a of await gmailuri(await accountOf(request.headers))) await schimbaAdresa(a, paza(a, body?.paza === true));
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  for (const a of await gmailuri(account)) await scoateGmail(a);
  await scoateCalendar(account);
  return Response.json({ ok: true });
}
