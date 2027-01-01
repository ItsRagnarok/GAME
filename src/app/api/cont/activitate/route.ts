import { activitatea } from "@/lib/activitate";
import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { cleanEmail } from "@/lib/conturi";

/** Fișa unui client pentru admin: când a intrat, cât a stat, ce emailuri i-au plecat. */
export async function GET(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul vede asta." }, { status: 403 });
  const email = cleanEmail(new URL(request.url).searchParams.get("email"));
  if (!email) return Response.json({ error: "Lipsește emailul." }, { status: 400 });
  try {
    return Response.json(await activitatea(email), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Activitate client:", err);
    return Response.json({ error: "Nu am putut citi acum. Mai încearcă." }, { status: 502 });
  }
}
