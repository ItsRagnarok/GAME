import { accountOf, fulgerAllowed, sessionEmail } from "@/lib/auth";
import { isPro } from "@/lib/conturi";
import { limitaPoze, pozeAzi } from "@/lib/poze";

/** Câte poze a trimis azi și câte poate în total. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  if (account === "eu") return Response.json({ folosite: 0, limita: null }, { headers: { "cache-control": "no-store" } });
  const [pro, folosite] = await Promise.all([sessionEmail(request.headers).then(isPro), pozeAzi(account)]);
  return Response.json({ folosite, limita: limitaPoze(pro) }, { headers: { "cache-control": "no-store" } });
}
