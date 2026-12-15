import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { cleanEmail, findUser, setPro } from "@/lib/conturi";

/** Din admin: pornește sau oprește Fulger Pro pentru un cont (fără plată, de exemplu pentru teste). */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  if (!email || !(await findUser(email))) return Response.json({ error: "Contul nu există." }, { status: 404 });
  await setPro(email, !!body?.on);
  return Response.json({ ok: true, pro: !!body?.on });
}
