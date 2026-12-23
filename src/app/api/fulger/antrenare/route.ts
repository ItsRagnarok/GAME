import { accountOf, fulgerAllowed, sessionEmail } from "@/lib/auth";
import { adrese } from "@/lib/adrese";
import { acord, salveaza, setAcord, type Nota } from "@/lib/antrenare";
import { isPro } from "@/lib/conturi";
import { calendarul } from "@/lib/google";
import { dinCasuta } from "@/lib/mail-bloc";

/** Dacă omul a fost de acord să ajute la îmbunătățirea Fulger (null = încă n-a fost întrebat). */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  try {
    return Response.json({ acord: await acord(await accountOf(request.headers)) });
  } catch {
    return Response.json({ acord: null });
  }
}

export async function PUT(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.acord !== "boolean") return Response.json({ error: "Lipsește alegerea." }, { status: 400 });
  try {
    await setAcord(await accountOf(request.headers), body.acord);
    return Response.json({ ok: true });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}

/** O notă (👍/👎) pentru un răspuns. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const b = await request.json().catch(() => null);
  if (b?.nota !== 1 && b?.nota !== -1) return Response.json({ error: "Notă greșită." }, { status: 400 });
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const n: Nota = {
    nota: b.nota,
    intrebare: str(b.intrebare),
    raspuns: str(b.raspuns),
    context: Array.isArray(b.context)
      ? b.context
          .filter((t: { role?: unknown; content?: unknown }) => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string")
          .map((t: { role: "user" | "assistant"; content: string }) => ({ role: t.role, content: t.content }))
      : [],
  };
  try {
    const account = await accountOf(request.headers);
    const [da, pro] = await Promise.all([acord(account), sessionEmail(request.headers).then(isPro)]);
    // Din mailurile și calendarul omului nu se învață nimic, nici cu acordul lui (așa scrie la Confidențialitate): rămâne doar nota.
    // Ajunge să fie legate: un răspuns de acum o săptămână, adus pe alt telefon, nu mai spune că a fost scris după un mail.
    const casuta = b.casuta === true || (da === true && (await Promise.all([adrese(account), calendarul(account)])).flat().some(Boolean));
    const cuText = da === true && !casuta && ![{ content: n.intrebare }, { content: n.raspuns }, ...n.context].some(dinCasuta);
    await salveaza(n, cuText, pro);
    return Response.json({ ok: true, cuText });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Nu am putut salva nota." }, { status: 502 });
  }
}
