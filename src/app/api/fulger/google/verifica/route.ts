import { paza } from "@/lib/gmail-paza";
import { googleOn } from "@/lib/google";
import { invieRepetate } from "@/lib/memento";
import { originOf, verifyQstash } from "@/lib/push";

export const maxDuration = 300;

/** Chemat de QStash la 15 minute: se uită la mailurile noi ale celor care au pornit paza. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  await invieRepetate(originOf(request)).catch((err) => console.error("Mementouri repetate:", err));
  if (!googleOn()) return new Response("oprit");
  return new Response(await paza(originOf(request)));
}
