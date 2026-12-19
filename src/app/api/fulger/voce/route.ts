import { accountOf, fulgerAllowed } from "@/lib/auth";
import { noteazaEveniment } from "@/lib/consum";
import { deCitit, spune, VoceError } from "@/lib/voce";

export const maxDuration = 60;

/** Răspunsul lui Fulger citit cu vocea lui, când omul apasă „Ascultă”.
 *  GET ?t=…: pagina îl pune direct în player, ca să pornească imediat ce apeși (și pe iPhone). */
export async function GET(request: Request) {
  return citeste(request, new URL(request.url).searchParams.get("t") ?? "");
}
export async function POST(request: Request) {
  const j = (await request.json().catch(() => null)) as { text?: unknown } | null;
  return citeste(request, typeof j?.text === "string" ? j.text : "");
}

async function citeste(request: Request, brut: string) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const text = deCitit(brut);
  if (!text) return Response.json({ eroare: "Nu e nimic de citit." }, { status: 400 });
  try {
    const res = await spune(text);
    void noteazaEveniment(await accountOf(request.headers), "Răspuns citit", "voce · citit", { caractere: text.length });
    return new Response(res.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (e) {
    const status = e instanceof VoceError ? e.status : 502;
    return Response.json({ eroare: e instanceof Error ? e.message : "Nu a mers. Mai încearcă." }, { status });
  }
}
