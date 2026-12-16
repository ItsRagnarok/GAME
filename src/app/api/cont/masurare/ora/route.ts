import { salveaza, sesiune } from "@/lib/masurare";
import { originOf, publishLater, verifyQstash } from "@/lib/push";

export const maxDuration = 60;

/** Chemat de QStash din oră în oră cât timp măsurarea rulează: reface documentul în baza de date. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  const start = Number(JSON.parse(raw || "{}")?.start);
  const s = await sesiune();
  if (!s || s.stop || s.start !== start) return new Response("ok");
  await salveaza(start);
  await publishLater(`${originOf(request)}/api/cont/masurare/ora`, { start }, 3600).catch((e) => console.error("Măsurare, programare:", e));
  return new Response("ok");
}
