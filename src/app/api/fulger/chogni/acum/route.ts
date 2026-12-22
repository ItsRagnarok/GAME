import { accesInchis } from "@/lib/abonament";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { cleanSetari, runChogni } from "@/lib/chogni";
import { originOf } from "@/lib/push";

export const maxDuration = 120;

/** „Încearcă acum”: Chogni se uită pe loc, cu setările din ecran, și răspunde direct (fără notificare). */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const inchis = await accesInchis(request);
  if (inchis) return inchis;
  const body = await request.json().catch(() => null);
  const s = cleanSetari(body);
  try {
    const d = await runChogni(await accountOf(request.headers), originOf(request), { push: false, force: { subiect: s.subiect, fel: s.fel, conv: s.conv, scrieIn: s.scrieIn, mod: s.mod, ora: s.ora, ore: s.ore } });
    return Response.json(d);
  } catch (err) {
    console.error("Chogni acum:", err);
    return Response.json({ error: "Nu a mers acum. Mai încearcă." }, { status: 502 });
  }
}
