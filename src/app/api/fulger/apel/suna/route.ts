import { acordRetras } from "@/lib/acord";
import { loadChogni, trimiteApel } from "@/lib/chogni";
import { cleanConv } from "@/lib/memorie";
import { originOf, verifyQstash } from "@/lib/push";

/** Chemat de QStash după „Mai târziu”: te sună din nou, dacă Chogni e tot pornit. L-a cerut omul, deci la orice oră. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let b: { account?: string; motiv?: string; conv?: string } = {};
  try {
    b = JSON.parse(raw) ?? {};
  } catch {}
  const account = String(b.account ?? "");
  const motiv = String(b.motiv ?? "").slice(0, 160);
  if (!account || !motiv) return new Response("ok");
  const s = await loadChogni(account);
  if (!s.on) return new Response("oprit");
  if (await acordRetras(account)) return new Response("fără acord");
  await trimiteApel(account, s, motiv, cleanConv(b.conv), originOf(request), true);
  return new Response("sunat");
}
