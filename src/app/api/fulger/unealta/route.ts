import { accountOf, fulgerAllowed } from "@/lib/auth";
import { runTool, toolCtx } from "@/lib/conexiuni";
import { cleanConv } from "@/lib/memorie";
import { originOf } from "@/lib/push";

export const maxDuration = 60;

// În apel, vocea cere o unealtă (memento, mailuri, calendar); telefonul o trimite aici și îi dă înapoi răspunsul.
const VOCE = new Set(["aminteste", "mementouri", "gmail_cauta", "gmail_citeste", "calendar_vezi", "calendar_adauga"]);

export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "");
  if (!VOCE.has(name)) return Response.json({ text: "Unealta asta nu e în apel." });
  const ctx = await toolCtx(await accountOf(request.headers), cleanConv(body?.conv), originOf(request));
  const r = await runTool(name, body?.input ?? {}, ctx);
  return Response.json({ text: r.error ? `Nu a mers: ${r.text}` : r.text });
}
