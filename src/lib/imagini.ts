import "server-only";

// Imagini în chat: Fulger găsește pagina potrivită (căutare pe internet), iar de aici
// luăm poza principală a paginii (cea pe care o arată și Facebook/WhatsApp când dai linkul).

const UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

/** Doar adrese publice http(s): fără localhost, IP-uri interne sau porturi ciudate. */
export function safeUrl(raw: unknown): URL | null {
  try {
    const u = new URL(String(raw ?? "").trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    if (u.port && u.port !== "443" && u.port !== "80") return null;
    const h = u.hostname.toLowerCase();
    if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h === "localhost") return null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(":") || h.startsWith("[")) return null;
    return u;
  } catch {
    return null;
  }
}

async function readCapped(res: Response, max: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&#47;/g, "/").replace(/&quot;/g, '"');

/** Unealta „imagine”: adresa unei pagini → poza ei principală (și titlul). */
export async function imagineDinPagina(input: unknown): Promise<{ text: string; error: boolean }> {
  const pagina = safeUrl((input as { pagina?: unknown })?.pagina);
  if (!pagina) return { text: "Adresa paginii nu e bună. Dă o adresă întreagă, https://…", error: true };
  try {
    const res = await fetch(pagina, {
      headers: { "user-agent": UA, accept: "text/html,image/*;q=0.9,*/*;q=0.5", "accept-language": "ro-RO,ro;q=0.9,en;q=0.6" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { text: `Pagina n-a mers (${res.status}). Încearcă altă pagină din căutare.`, error: true };
    const type = res.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) return { text: JSON.stringify({ imagini: [res.url], titlu: "" }), error: false };
    const html = await readCapped(res, 1_500_000);
    const base = res.url || pagina.href;
    const found: string[] = [];
    const add = (v?: string) => {
      if (!v) return;
      try {
        const u = safeUrl(new URL(decode(v.trim()), base).href);
        if (u && !found.includes(u.href)) found.push(u.href);
      } catch {}
    };
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const key = (attr(tag, "property") ?? attr(tag, "name") ?? attr(tag, "itemprop") ?? "").toLowerCase();
      if (["og:image", "og:image:secure_url", "og:image:url", "twitter:image", "twitter:image:src", "image"].includes(key)) add(attr(tag, "content"));
    }
    for (const tag of html.match(/<link\b[^>]*rel=["']image_src["'][^>]*>/gi) ?? []) add(attr(tag, "href"));
    // JSON-LD de produs: "image": "…" sau ["…"]
    for (const m of html.matchAll(/"image"\s*:\s*(?:\[\s*)?"(https?:[^"]+)"/gi)) add(m[1].replace(/\\\//g, "/"));
    if (!found.length)
      for (const tag of (html.match(/<img\b[^>]*>/gi) ?? []).slice(0, 40)) {
        const src = attr(tag, "src") ?? attr(tag, "data-src");
        if (src && !/logo|icon|sprite|pixel|placeholder|\.svg/i.test(src)) add(src);
      }
    const titlu = decode(html.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1] ?? html.match(/<title[^>]*>([^<]{1,200})/i)?.[1] ?? "").trim();
    if (!found.length) return { text: "N-am găsit nicio poză pe pagina asta. Încearcă altă pagină din căutare.", error: true };
    return { text: JSON.stringify({ imagini: found.slice(0, 3), titlu, pagina: base }), error: false };
  } catch (err) {
    return { text: `Pagina nu s-a deschis (${err instanceof Error ? err.message : "eroare"}). Încearcă altă pagină.`, error: true };
  }
}

export const IMAGINE_TOOL = {
  name: "imagine",
  description:
    "Ia poza principală de pe o pagină de internet (produs, articol, loc). Folosește-o când omul vrea să vadă cum arată ceva: întâi găsești pagina potrivită cu web_search, apoi dai aici adresa ei. Primești adresele pozelor.",
  input_schema: {
    type: "object" as const,
    properties: { pagina: { type: "string", description: "Adresa întreagă a paginii, https://…" } },
    required: ["pagina"],
  },
};
