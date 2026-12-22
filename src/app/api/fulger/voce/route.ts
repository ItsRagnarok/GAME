import { accountOf, fulgerAllowed } from "@/lib/auth";
import { refuzAcord } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { noteazaEveniment } from "@/lib/consum";
import { deCitit, spune, VoceError } from "@/lib/voce";

export const maxDuration = 60;

/** Răspunsul lui Fulger citit cu vocea lui, când omul apasă „Ascultă”.
 *  GET ?t=…: pagina îl pune direct în player, ca să pornească imediat ce apeși (și pe iPhone). */
export async function GET(request: Request) {
  return citeste(request, new URL(request.url).searchParams.get("t") ?? "");
}
export async function POST(request: Request) {
  const j = (await request.json().catch(() => null)) as { text?: unknown; pas?: unknown } | null;
  // raport de la butonul „Ascultă” când nu a mers, ca să vedem la ce pas
  if (typeof j?.pas === "string") {
    console.error("Ascultă client:", j.pas.slice(0, 300), "|", (request.headers.get("user-agent") ?? "").slice(0, 120));
    return new Response(null, { status: 204 });
  }
  return citeste(request, typeof j?.text === "string" ? j.text : "");
}

async function citeste(request: Request, brut: string) {
  if (!(await fulgerAllowed(request))) {
    console.error("Voce: neautorizat");
    return new Response("Neautorizat", { status: 401 });
  }
  const [inchis, faraAcord] = await Promise.all([accesInchis(request), accountOf(request.headers).then((a) => refuzAcord(a, "eroare"))]);
  if (inchis ?? faraAcord) return (inchis ?? faraAcord)!;
  const text = deCitit(brut);
  console.log("Voce: citesc", text.length, "caractere");
  if (!text) return Response.json({ eroare: "Nu e nimic de citit." }, { status: 400 });
  try {
    const res = await spune(text);
    void noteazaEveniment(await accountOf(request.headers), "Răspuns citit", "voce · citit", { caractere: text.length });
    return new Response(res.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
  } catch (e) {
    console.error("Voce:", e instanceof Error ? e.message : e);
    const status = e instanceof VoceError ? e.status : 502;
    return Response.json({ eroare: e instanceof Error ? e.message : "Nu a mers. Mai încearcă." }, { status });
  }
}
