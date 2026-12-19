import { accountOf, fulgerAllowed } from "@/lib/auth";
import { q } from "@/lib/d1";
import { memoryOn } from "@/lib/memorie";

/** Turul cu ce face Fulger se arată o singură dată pe cont, oricare ar fi telefonul. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ vazut: null });
  const account = await accountOf(request.headers);
  try {
    const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'tur'", [account]);
    return Response.json({ vazut: !!row });
  } catch (err) {
    console.error("Tur:", err);
    return Response.json({ vazut: null });
  }
}

/** L-a văzut (sau l-a sărit): nu mai pornește singur. Din Setări se poate reface oricând. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  if (!memoryOn()) return Response.json({ ok: false });
  const account = await accountOf(request.headers);
  try {
    await q(
      "INSERT INTO settings (account, key, value) VALUES (?, 'tur', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
      [account, JSON.stringify({ la: Date.now() })],
    );
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Tur salvare:", err);
    return Response.json({ ok: false }, { status: 502 });
  }
}
