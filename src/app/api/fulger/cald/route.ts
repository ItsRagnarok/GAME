import { tineCalde } from "@/lib/cald";
import { d1On } from "@/lib/d1";
import { verifyQstash } from "@/lib/push";

export const maxDuration = 60;

/** Chemat de QStash la 10 minute (și iar, singur, dacă ceva a căzut): ține pregătită partea comună a cererilor de chat, cât timp o folosește cineva. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  if (!d1On()) return new Response("oprit");
  const text = await tineCalde();
  // Ceva a căzut: QStash mai încearcă în câteva minute. Ce s-a împrospătat deja nu se mai cere.
  return new Response(text, { status: /: eroare$/m.test(text) ? 503 : 200 });
}
