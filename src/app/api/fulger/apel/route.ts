import { accountOf, fulgerAllowed } from "@/lib/auth";
import { ApelError, callPrompt, callToken, greeting } from "@/lib/apel";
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
    const [{ token }, known] = await Promise.all([callToken(), accountOf(request.headers).then((a) => memories(a))]);
    return Response.json({
      token,
      prompt: callPrompt(history, cleanProfile(body?.profile), memoryText(known)),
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
