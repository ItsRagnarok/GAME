import { fulgerAllowed } from "@/lib/auth";
import { safeUrl } from "@/lib/imagini";

const UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const MAX = 8 * 1024 * 1024;

/** Pozele din chat trec prin server: multe site-uri nu lasă poza să fie afișată direct pe alt site. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const u = safeUrl(new URL(request.url).searchParams.get("u"));
  if (!u) return new Response("Adresă greșită", { status: 400 });
  try {
    const res = await fetch(u, {
      headers: { "user-agent": UA, accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8", referer: `${u.protocol}//${u.host}/` },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/") || type.includes("svg")) return new Response("Nu e o poză", { status: 404 });
    if (Number(res.headers.get("content-length") || 0) > MAX) return new Response("Prea mare", { status: 413 });
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX) return new Response("Prea mare", { status: 413 });
    return new Response(buf, {
      headers: { "content-type": type, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'" },
    });
  } catch {
    return new Response("Nu s-a încărcat", { status: 502 });
  }
}
