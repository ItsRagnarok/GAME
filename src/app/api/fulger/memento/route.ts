import { trimiteMemento, type Memento } from "@/lib/memento";
import { cleanConv } from "@/lib/memorie";
import { originOf, verifyQstash } from "@/lib/push";

export const maxDuration = 30;

/** Chemat de QStash la ora mementoului. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let m: Memento | null = null;
  try {
    const j = JSON.parse(raw);
    if (typeof j?.account === "string" && typeof j?.mesaj === "string" && Number.isFinite(j?.at))
      m = { account: j.account, mesaj: j.mesaj.slice(0, 1000), at: Number(j.at), conv: cleanConv(j.conv), ...(j.suna === true ? { suna: true } : {}) };
  } catch {}
  if (!m) return new Response("ok");
  return new Response(await trimiteMemento(m, originOf(request)));
}
