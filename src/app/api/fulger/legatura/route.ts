import { after } from "next/server";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { strangeFapte } from "@/lib/fapte";
import { memoryOn } from "@/lib/memorie";
import { legatura, marcheaza, raspunde } from "@/lib/legatura";

/** Cât te știe Fulger, provocarea de azi, nivelul și rezumatul de duminică. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json(null);
  try {
    return Response.json(await legatura(await accountOf(request.headers)));
  } catch (err) {
    console.error("Legătura:", err);
    return Response.json(null);
  }
}

/** {fac:"raspuns", id, text} · {fac:"ascunde"} · {fac:"nivel", nivel} · {fac:"rezumat"} */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json(null);
  const b = (await request.json().catch(() => ({}))) as { fac?: string; id?: string; text?: string; nivel?: number };
  const account = await accountOf(request.headers);
  try {
    if (b.fac === "raspuns" && typeof b.id === "string") {
      await raspunde(account, b.id, String(b.text ?? ""));
      after(() => strangeFapte(account)); // răspunsul ajunge și la „Ce știe despre tine”
    }
    else if (b.fac === "ascunde" || b.fac === "rezumat") await marcheaza(account, b.fac);
    else if (b.fac === "nivel") await marcheaza(account, "nivel", Number(b.nivel));
    else return Response.json({ error: "Nu știu ce să fac." }, { status: 400 });
    return Response.json(await legatura(account));
  } catch (err) {
    console.error("Legătura:", err);
    return Response.json({ error: "N-a mers." }, { status: 500 });
  }
}
