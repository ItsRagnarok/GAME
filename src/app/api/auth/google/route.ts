import { googleOn, loginUrl } from "@/lib/google";
import { stareNoua } from "@/lib/intrare";
import { originOf } from "@/lib/push";

/**
 * Intrarea cu Google. ?app=<cod>: din aplicația de telefon. Acolo Google se deschide în browserul telefonului,
 * iar aplicația află singură când s-a terminat (vezi /api/auth/google/asteapta).
 * Ce trebuie ținut minte călătorește semnat în „state”, valabil 15 minute.
 */
export async function GET(request: Request) {
  const origin = originOf(request);
  if (!googleOn()) return new URL(request.url).searchParams.get("json") ? Response.json({ url: null }) : Response.redirect(`${origin}/login?eroare=config`, 303);
  const to = loginUrl(origin, await stareNoua(new URL(request.url).searchParams.get("app") ?? ""));
  // Aplicația cere adresa ca s-o deschidă în browserul telefonului.
  if (new URL(request.url).searchParams.get("json")) return Response.json({ url: to }, { headers: { "cache-control": "no-store" } });
  return Response.redirect(to, 303);
}
