import { acorduri, tineAcorduri } from "@/lib/acord";
import { accountOf, session } from "@/lib/auth";
import { limbaSalvata } from "@/lib/limba";
import { memoryOn } from "@/lib/memorie";

// Acordurile contului, pentru aplicația nativă: se cer imediat după prima intrare, deci și fără abonament
// (de aceea stau sub /api/cont, unde e de ajuns să fii intrat).
const fara = { "cache-control": "no-store" };
const intra = () => Response.json({ error: "Intră din nou în cont." }, { status: 401, headers: fara });

/** Ce a ales contul: {acord, termeni, salvat, email, limba}. Limba (null dacă n-a ales-o) vine de aici, ca ecranul să apară din prima în limba lui. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  if (!s) return intra();
  const cont = await accountOf(request.headers);
  const [a, limba] = await Promise.all([acorduri(cont), limbaSalvata(cont).catch(() => null)]);
  return Response.json({ ...a, email: s.email.toLowerCase(), limba }, { headers: fara });
}

/**
 * {termeni: true} și / sau {acord: true|false}, cu `varsta` = de câte milisecunde a ales (lipsă = acum).
 * Răspunde {ok, salvat, acord, termeni}: ce e valabil pe cont după salvare (un „da” vechi nu trece peste o retragere mai nouă).
 */
export async function POST(request: Request) {
  if (!(await session(request.headers))) return intra();
  const b = (await request.json().catch(() => null)) as { acord?: unknown; termeni?: unknown; varsta?: unknown } | null;
  const acord = typeof b?.acord === "boolean" ? b.acord : undefined;
  const termeni = b?.termeni === true;
  if (acord === undefined && !termeni) return Response.json({ error: "Lipsește alegerea." }, { status: 400, headers: fara });
  if (!memoryOn()) return Response.json({ ok: true, salvat: false, acord: acord ?? null, termeni }, { headers: fara });
  try {
    const cont = await accountOf(request.headers);
    await tineAcorduri(cont, { acord, termeni, varsta: typeof b?.varsta === "number" ? b.varsta : 0 });
    const a = await acorduri(cont);
    // s-a salvat, dar nu știm ce e valabil: telefonul mai trimite o dată (nu strică)
    if (!a.salvat) throw new Error("nu s-a putut reciti");
    return Response.json({ ok: true, ...a }, { headers: fara });
  } catch (err) {
    console.error("Acord salvare:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502, headers: fara });
  }
}
