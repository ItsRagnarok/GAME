import { accountOf, fulgerAllowed, sessionEmail } from "@/lib/auth";
import { isPro } from "@/lib/conturi";
import { ApelError, LLM_APEL, callPrompt, callTools, callToken, greeting } from "@/lib/apel";
import { toolCtx } from "@/lib/conexiuni";
import { originOf } from "@/lib/push";
import { cleanHistory } from "@/lib/fulger";
import { cleanProfile } from "@/lib/fulger-profil";
import { memories, memoryText } from "@/lib/memorie";

export const maxDuration = 30;

/** Pornește un apel vocal: biletul ElevenLabs plus ce trebuie să știe Fulger (ora, profilul, chatul). */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const body = await request.json().catch(() => null);
  const history = cleanHistory(body?.history);
  try {
    const account = await accountOf(request.headers);
    const [{ token }, known, ctx, pro] = await Promise.all([
      callToken(),
      memories(account),
      toolCtx(account, "main", originOf(request)),
      sessionEmail(request.headers).then(isPro),
    ]);
    return Response.json({
      token,
      llm: pro ? LLM_APEL.pro : LLM_APEL.fulger,
      prompt: callPrompt(history, cleanProfile(body?.profile), memoryText(known), new Date(), callTools(ctx), pro),
      // te-a sunat el: începe direct cu motivul
      firstMessage: typeof body?.motiv === "string" && body.motiv.trim() ? `Salut, eu sunt. ${body.motiv.trim().slice(0, 200)}` : greeting(history),
    });
  } catch (err) {
    console.error(err);
    const status = err instanceof ApelError ? err.status : 502;
    const error = err instanceof Error ? err.message : "Nu pot porni apelul acum.";
    return Response.json({ error }, { status });
  }
}
