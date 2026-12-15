import { accountOf, fulgerAllowed } from "@/lib/auth";
import { cleanConv } from "@/lib/memorie";
import { originOf, publishLater } from "@/lib/push";

/** „Mai târziu” pe ecranul de apel: te sună din nou peste o oră (dacă e tot între 9 și 21). */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const motiv = typeof body?.motiv === "string" ? body.motiv.trim().slice(0, 160) : "";
  if (!motiv) return Response.json({ error: "Lipsește motivul." }, { status: 400 });
  try {
    await publishLater(`${originOf(request)}/api/fulger/apel/suna`, { account: await accountOf(request.headers), motiv, conv: cleanConv(body?.conv) }, 3600);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Apel mai târziu:", err);
    return Response.json({ error: "Nu am putut programa. Mai încearcă." }, { status: 502 });
  }
}
