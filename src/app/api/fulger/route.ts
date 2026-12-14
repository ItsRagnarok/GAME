import { passwordOk } from "@/lib/auth";
import { cleanHistory, explain, streamReply } from "@/lib/fulger";

export const maxDuration = 120;

/** Răspunsul lui Fulger, ca text simplu trimis pe bucăți, imediat ce apare. */
export async function POST(request: Request) {
  if (!passwordOk(request.headers.get("authorization"))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  if (!history.length || history.at(-1)!.role !== "user") return new Response("Scrie un mesaj.", { status: 400 });
  const fast = body?.fast !== false;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const text of streamReply(history, fast)) controller.enqueue(encoder.encode(text));
      } catch (err) {
        console.error(err);
        // Marcaj pe care clientul îl recunoaște ca eroare.
        controller.enqueue(encoder.encode(`\u0000${explain(err)}`));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
