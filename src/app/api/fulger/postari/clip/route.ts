import { citeste, unFisier } from "@/lib/fisiere";
import { linkBun, poza, pozaDinLink } from "@/lib/postari";

export const maxDuration = 300;

/** Clipul sau poza, doar pentru Instagram: linkul e semnat, merge două ore și doar pentru fișierul ăsta. */
async function da(request: Request, corp: boolean) {
  const u = new URL(request.url).searchParams;
  const id = u.get("id") ?? "";
  if (!linkBun(id, Number(u.get("pana")), u.get("s") ?? "")) return new Response("Link expirat", { status: 403 });
  const p = pozaDinLink(id);
  if (p) {
    const jpg = await poza(p.account, p.id, p.k);
    if (!jpg) return new Response("Nu mai e", { status: 404 });
    return new Response(corp ? new Uint8Array(jpg) : null, { headers: { "content-type": "image/jpeg", "content-length": String(jpg.length), "cache-control": "private, no-store", "x-robots-tag": "noindex" } });
  }
  const f = await unFisier(id);
  if (!f) return new Response("Nu mai e", { status: 404 });
  const antet: Record<string, string> = { "content-type": f.tip || "video/mp4", "accept-ranges": "bytes", "cache-control": "private, no-store", "x-robots-tag": "noindex" };
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const de = m ? Number(m[1]) : 0;
  const pana = m?.[2] ? Math.min(Number(m[2]), f.marime - 1) : f.marime - 1;
  if (de > pana) return new Response(null, { status: 416, headers: { "content-range": `bytes */${f.marime}` } });
  return new Response(corp ? citeste(f, de, pana) : null, {
    status: m ? 206 : 200,
    headers: { ...antet, "content-length": String(pana - de + 1), ...(m ? { "content-range": `bytes ${de}-${pana}/${f.marime}` } : {}) },
  });
}
export const GET = (r: Request) => da(r, true);
export const HEAD = (r: Request) => da(r, false);
