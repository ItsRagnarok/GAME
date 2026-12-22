import { accountOf, refuzFulger } from "@/lib/auth";
import { refuzAcord } from "@/lib/acord";
import { accesInchis } from "@/lib/abonament";
import { noteazaEveniment } from "@/lib/consum";
import { transcrie, VoceError, VOCAL_MAX_BYTES, VOCAL_MAX_SEC } from "@/lib/voce";

export const maxDuration = 60;

/** Un mesaj vocal din chat: primim sunetul, dăm înapoi textul. Sunetul nu se păstrează nicăieri. */
export async function POST(request: Request) {
  const [inchis, faraAcord] = await Promise.all([refuzFulger(request).then((r) => r ?? accesInchis(request)), accountOf(request.headers).then((a) => refuzAcord(a, "eroare"))]);
  const refuz = inchis ?? faraAcord;
  if (refuz) return refuz;
  const tip = (request.headers.get("content-type") || "audio/webm").split(";")[0].trim();
  if (!tip.startsWith("audio/") && !tip.startsWith("video/")) return Response.json({ eroare: "Nu e un mesaj vocal." }, { status: 400 });
  const sec = Math.round(Number(request.headers.get("x-durata")) || 0);
  if (sec > VOCAL_MAX_SEC + 5) return Response.json({ eroare: "Mesajul e prea lung. Cel mult 3 minute." }, { status: 413 });
  const buf = await request.arrayBuffer();
  if (!buf.byteLength) return Response.json({ eroare: "N-am auzit nimic." }, { status: 400 });
  if (buf.byteLength > VOCAL_MAX_BYTES) return Response.json({ eroare: "Mesajul e prea lung. Cel mult 3 minute." }, { status: 413 });
  const ext = tip.includes("mp4") || tip.includes("m4a") || tip.includes("aac") ? "m4a" : tip.includes("ogg") ? "ogg" : tip.includes("wav") ? "wav" : "webm";
  try {
    const text = await transcrie(new Blob([buf], { type: tip }), `vocal.${ext}`);
    void noteazaEveniment(await accountOf(request.headers), "Mesaj vocal", "voce · text", { sec, kb: Math.round(buf.byteLength / 1024) });
    if (!text) return Response.json({ eroare: "N-am auzit nimic. Ține telefonul mai aproape și mai încearcă." }, { status: 422 });
    return Response.json({ text }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const status = e instanceof VoceError ? e.status : 502;
    return Response.json({ eroare: e instanceof Error ? e.message : "Nu a mers. Mai încearcă." }, { status });
  }
}
