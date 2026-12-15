import { after } from "next/server";
import { accountOf, fulgerAllowed, sessionEmail } from "@/lib/auth";
import { isPro } from "@/lib/conturi";
import { cleanHistory, explain, learnFromChat, streamReply } from "@/lib/fulger";
import { cleanConv, memories, memoryText, saveExchange, updateMemories } from "@/lib/memorie";
import { cleanProfile } from "@/lib/fulger-profil";
import { toolCtx } from "@/lib/conexiuni";
import { originOf } from "@/lib/push";

export const maxDuration = 120;

/** Răspunsul lui Fulger, ca text simplu trimis pe bucăți, imediat ce apare. */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  if (!history.length || history.at(-1)!.role !== "user") return new Response("Scrie un mesaj.", { status: 400 });
  const fast = body?.fast !== false;
  const profile = cleanProfile(body?.profile);
  const account = await accountOf(request.headers);
  const conv = cleanConv(body?.conv);
  // Personalizează › „Învață cum vorbești” oprit: nu folosește și nu învață stilul.
  const [known, pro, ctx] = await Promise.all([
    profile.invata ? memories(account) : Promise.resolve([]),
    sessionEmail(request.headers).then(isPro),
    toolCtx(account, conv, originOf(request)),
  ]);
  let reply = "";

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const text of streamReply(history, fast, profile, memoryText(known), pro, ctx)) {
          reply += text;
          controller.enqueue(encoder.encode(text));
        }
      } catch (err) {
        console.error(err);
        // Marcaj pe care clientul îl recunoaște ca eroare.
        controller.enqueue(encoder.encode(`\u0000${explain(err)}`));
      }
      controller.close();
    },
  });
  // După răspuns: îl salvează în memorie și, din când în când, învață ceva nou despre om.
  after(async () => {
    try {
      const total = await saveExchange(account, history.at(-1)!.content, reply, "chat", conv);
      if (profile.invata && total > 0 && (total % 8 < 2 || (known.length === 0 && total >= 4))) {
        const learned = await learnFromChat([...history, { role: "assistant", content: reply }], known);
        await updateMemories(account, learned.add, learned.remove);
        console.log(`Învățat (${total} mesaje): +${learned.add.length} −${learned.remove.length}`);
      }
    } catch (err) {
      console.error(err);
    }
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
