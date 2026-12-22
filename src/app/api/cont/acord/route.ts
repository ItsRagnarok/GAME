import { acorduri, tineAcorduri } from "@/lib/acord";
import { accountOf, session } from "@/lib/auth";
import { memoryOn } from "@/lib/memorie";

// Acordurile contului, pentru aplicația nativă: se cer imediat după prima intrare, deci și fără abonament
// (de aceea stau sub /api/cont, unde e de ajuns să fii intrat).
const fara = { "cache-control": "no-store" };
const intra = () => Response.json({ error: "Intră din nou în cont." }, { status: 401, headers: fara });

/** Ce a ales contul: {acord, termeni, salvat, email}. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  if (!s) return intra();
  return Response.json({ ...(await acorduri(await accountOf(request.headers))), email: s.email.toLowerCase() }, { headers: fara });
}

/** {termeni: true} și / sau {acord: true|false}: ține minte alegerile, fiecare cu data ei. */
export async function POST(request: Request) {
  if (!(await session(request.headers))) return intra();
  const b = (await request.json().catch(() => null)) as { acord?: unknown; termeni?: unknown } | null;
  const acord = typeof b?.acord === "boolean" ? b.acord : undefined;
  const termeni = b?.termeni === true;
  if (acord === undefined && !termeni) return Response.json({ error: "Lipsește alegerea." }, { status: 400, headers: fara });
  if (!memoryOn()) return Response.json({ ok: true, salvat: false }, { headers: fara });
  try {
    await tineAcorduri(await accountOf(request.headers), { acord, termeni });
    return Response.json({ ok: true, salvat: true }, { headers: fara });
  } catch (err) {
    console.error("Acord salvare:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502, headers: fara });
  }
}
