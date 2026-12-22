import { acordRetras } from "@/lib/acord";
import { loadChogni, oreDeApel, trimiteApel } from "@/lib/chogni";
import { cleanConv } from "@/lib/memorie";
import { originOf, verifyQstash } from "@/lib/push";

/** Chemat de QStash după „Mai târziu”: te sună din nou, dacă Chogni și apelurile sunt tot pornite și e zi. */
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
  if (!s.on || !s.suna) return new Response("oprit");
  if (!oreDeApel()) return new Response("noapte");
  if (await acordRetras(account)) return new Response("fără acord");
  await trimiteApel(account, s, motiv, cleanConv(b.conv), originOf(request));
  return new Response("sunat");
}
