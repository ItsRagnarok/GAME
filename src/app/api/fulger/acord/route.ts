import { acorduri, tineAcorduri } from "@/lib/acord";
import { accountOf, fulgerAllowed, session } from "@/lib/auth";
import { memoryOn } from "@/lib/memorie";

// Acordul pentru trimiterea mesajelor, pozelor și vocii la furnizorii externi de inteligență artificială, pentru site și
// aplicațiile mai vechi. Aplicația nativă de la 1.3.9 folosește /api/cont/acord (merge și înainte de abonament).
const fara = { "cache-control": "no-store" };

/** {acord: true} = a fost de acord; false = și-a retras acordul; null = încă n-a fost întrebat (sau nu e bază de date). */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const { acord, salvat } = await acorduri(await accountOf(request.headers));
  return Response.json({ acord, salvat }, { headers: fara });
}

/** {acord: true|false}: ține minte alegerea pe cont. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = (await request.json().catch(() => null)) as { acord?: unknown } | null;
  if (typeof body?.acord !== "boolean") return Response.json({ error: "Lipsește alegerea." }, { status: 400 });
  if (!memoryOn()) return Response.json({ ok: false, salvat: false });
  try {
    // Aplicația nativă ajunge aici doar în versiunile de dinainte de 1.3.9, cu textul lor.
    const vechi = (await session(request.headers))?.nativ === true;
    await tineAcorduri(await accountOf(request.headers), { acord: body.acord, ...(vechi ? { din: "nativ-1.3.8" } : {}) });
    return Response.json({ ok: true, salvat: true });
  } catch (err) {
    console.error("Acord AI salvare:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}
