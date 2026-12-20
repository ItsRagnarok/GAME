import { accountOf, fulgerAllowed } from "@/lib/auth";
import { q } from "@/lib/d1";
import { memoryOn } from "@/lib/memorie";

// Acordul pentru trimiterea mesajelor, pozelor și mesajelor vocale la furnizorii externi de inteligență artificială
// (cerut în aplicația de iPhone înainte de primul mesaj). Se ține pe cont, ca să fie cerut o singură dată, pe orice telefon.
const CHEIE = "acord-ai";

/** {acord: true} = a fost de acord; false = și-a retras acordul; null = încă n-a fost întrebat (sau nu e bază de date). */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ acord: null, salvat: false }, { headers: { "cache-control": "no-store" } });
  const account = await accountOf(request.headers);
  try {
    const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, CHEIE]);
    const v = row ? (JSON.parse(row.value) as { da?: unknown }) : null;
    return Response.json({ acord: v ? v.da === true : null, salvat: true }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Acord AI:", err);
    return Response.json({ acord: null, salvat: false }, { headers: { "cache-control": "no-store" } });
  }
}

/** {acord: true|false}: ține minte alegerea pe cont. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = (await request.json().catch(() => null)) as { acord?: unknown } | null;
  if (typeof body?.acord !== "boolean") return Response.json({ error: "Lipsește alegerea." }, { status: 400 });
  if (!memoryOn()) return Response.json({ ok: false, salvat: false });
  const account = await accountOf(request.headers);
  try {
    await q(
      "INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
      [account, CHEIE, JSON.stringify({ da: body.acord, la: Date.now() })],
    );
    return Response.json({ ok: true, salvat: true });
  } catch (err) {
    console.error("Acord AI salvare:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}
