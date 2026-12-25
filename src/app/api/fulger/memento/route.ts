import { dupaApel, trimiteMemento, type Memento } from "@/lib/memento";
import { cleanConv } from "@/lib/memorie";
import { originOf, verifyQstash } from "@/lib/push";

export const maxDuration = 30;

/** Chemat de QStash la ora mementoului și, dacă a fost un apel, încă o dată după el („sunatLa”). */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let m: Memento | null = null;
  let sunatLa = 0;
  try {
    const j = JSON.parse(raw);
    if (typeof j?.account === "string" && typeof j?.mesaj === "string" && Number.isFinite(j?.at))
      m = {
        account: j.account,
        mesaj: j.mesaj.slice(0, 1000),
        at: Number(j.at),
        conv: cleanConv(j.conv),
        ...(typeof j.id === "string" && j.id ? { id: j.id.slice(0, 40) } : {}),
        ...(j.suna === true ? { suna: true } : {}),
        ...(j.rep && typeof j.rep === "object" ? { rep: j.rep } : {}),
      };
    sunatLa = Number(j?.sunatLa) || 0;
  } catch {}
  if (!m) return new Response("ok");
  return new Response(await (sunatLa ? dupaApel(m, sunatLa, originOf(request)) : trimiteMemento(m, originOf(request))));
}
