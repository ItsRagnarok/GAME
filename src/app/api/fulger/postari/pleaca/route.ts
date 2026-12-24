import { pleaca } from "@/lib/postari";
import { originOf, verifyQstash } from "@/lib/push";

export const maxDuration = 120;

/** Chemat de QStash la ora postării, apoi până o prelucrează Instagram. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  const b = JSON.parse(raw) as { account?: unknown; id?: unknown; la?: unknown; pas?: unknown };
  if (typeof b.id !== "string" || !Number.isFinite(b.la)) return new Response("ok");
  return new Response(await pleaca({ account: typeof b.account === "string" ? b.account : "eu", id: b.id, la: Number(b.la), pas: Number(b.pas) || 0 }, originOf(request)));
}
