import { signLink } from "@/lib/auth";
import { q } from "@/lib/d1";
import { adresaInsta, butonOn } from "@/lib/instagram";
import { cinePosteaza } from "@/lib/instagram-cine";
import { originOf } from "@/lib/push";

/** Pornește legarea: adresa de la Instagram, cu al cui e contul semnat în „state” (15 minute). ?gata=<n>: aplicația întreabă cum s-a terminat. */
export async function GET(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return new Response("Neautorizat", { status: 403 });
  const gata = new URL(request.url).searchParams.get("gata");
  if (gata) {
    const [r] = await q<{ r: string }>("SELECT json_extract(value, '$.r') AS r FROM settings WHERE account = ? AND key = 'instagram-raspuns' AND json_extract(value, '$.n') = ?", [account, gata]);
    return Response.json(r ? { r: r.r } : {}, { headers: { "cache-control": "no-store" } });
  }
  if (!butonOn()) return Response.json({ error: "Legarea nu e pornită încă." }, { status: 503 });
  const n = crypto.randomUUID().slice(0, 8);
  const payload = Buffer.from(JSON.stringify({ a: account, e: Date.now() + 15 * 60_000, n })).toString("base64url");
  return Response.json({ url: adresaInsta(originOf(request), `${payload}.${await signLink(`instagram:${payload}`)}`), n }, { headers: { "cache-control": "no-store" } });
}
