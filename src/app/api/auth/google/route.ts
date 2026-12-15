import { signLink } from "@/lib/auth";
import { googleOn, loginUrl } from "@/lib/google";
import { originOf } from "@/lib/push";

/**
 * Intrarea cu Google. ?app=<cod>: din aplicația de telefon. Acolo Google se deschide în browserul telefonului,
 * iar aplicația află singură când s-a terminat (vezi /api/auth/google/asteapta).
 * Ce trebuie ținut minte călătorește semnat în „state”, valabil 15 minute.
 */
export async function GET(request: Request) {
  const origin = originOf(request);
  if (!googleOn()) return new URL(request.url).searchParams.get("json") ? Response.json({ url: null }) : Response.redirect(`${origin}/login?eroare=config`, 303);
  const app = new URL(request.url).searchParams.get("app") ?? "";
  const payload = Buffer.from(JSON.stringify({ e: Date.now() + 15 * 60_000, app: /^[\w-]{20,64}$/.test(app) ? app : "", n: crypto.randomUUID().slice(0, 8) })).toString("base64url");
  const state = `${payload}.${await signLink(`intra:${payload}`)}`;
  const to = loginUrl(origin, state);
  // Aplicația cere adresa ca s-o deschidă în browserul telefonului.
  if (new URL(request.url).searchParams.get("json")) return Response.json({ url: to }, { headers: { "cache-control": "no-store" } });
  return Response.redirect(to, 303);
}
