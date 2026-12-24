import { cinePosteaza } from "@/lib/instagram-cine";
import { MAX_POZE, idBun, poza, punePoza } from "@/lib/postari";

export const maxDuration = 60;
const nrBun = (k: number) => Number.isInteger(k) && k >= 0 && k < MAX_POZE;

/** Poza unei postări, pentru lista omului. */
export async function GET(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return new Response("Nu", { status: 403 });
  const u = new URL(request.url).searchParams;
  const id = u.get("id"), k = Number(u.get("k") ?? 0);
  const jpg = idBun(id) && nrBun(k) ? await poza(account, id, k) : null;
  return jpg ? new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400" } }) : new Response("Nu mai e", { status: 404 });
}

/** { id, k, date }: o poză (JPEG, base64), urcată după ce omul apasă Aprob. */
export async function POST(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return Response.json({ error: "Nu e pornit pe contul tău." }, { status: 403 });
  const b = await request.json().catch(() => null);
  if (!idBun(b?.id) || !nrBun(b?.k) || typeof b?.date !== "string") return Response.json({ error: "Poza n-a ajuns bine." }, { status: 400 });
  try {
    return (await punePoza(account, b.id, b.k, b.date)) ? Response.json({ ok: true }) : Response.json({ error: "Poza asta nu merge. Alege alta." }, { status: 400 });
  } catch (err) {
    console.error("Postări, poză:", err);
    return Response.json({ error: "Poza n-a ajuns. Mai încearcă." }, { status: 502 });
  }
}
