import { appleLoginUrl, appleOn } from "@/lib/apple";
import { stareNoua } from "@/lib/intrare";
import { originOf } from "@/lib/push";

/** Intrarea cu Apple. La fel ca la Google: ?app=<cod> din aplicație, ?json=1 ca aplicația să primească adresa. */
export async function GET(request: Request) {
  const origin = originOf(request);
  const sp = new URL(request.url).searchParams;
  if (!appleOn()) return sp.get("json") ? Response.json({ url: null }) : Response.redirect(`${origin}/login?eroare=config-apple`, 303);
  const to = appleLoginUrl(origin, await stareNoua(sp.get("app") ?? ""));
  if (sp.get("json")) return Response.json({ url: to }, { headers: { "cache-control": "no-store" } });
  return Response.redirect(to, 303);
}
