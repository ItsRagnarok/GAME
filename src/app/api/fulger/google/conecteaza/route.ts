import { accountOf, fulgerAllowed, sessionEmail, signLink } from "@/lib/auth";
import { authUrl, googleOn } from "@/lib/google";
import { originOf } from "@/lib/push";

/**
 * Pornește conectarea Gmail + Calendar: trimite omul la Google.
 * În aplicația de telefon Google se deschide în browserul telefonului (fără cookie-ul nostru),
 * așa că al cui e contul călătorește semnat în „state”, valabil 15 minute.
 */
export async function GET(request: Request) {
  const origin = originOf(request);
  if (!(await fulgerAllowed(request))) return Response.redirect(`${origin}/login`, 303);
  if (!googleOn()) return Response.redirect(`${origin}/conexiuni?google=oprit`, 303);
  const payload = Buffer.from(JSON.stringify({ a: await accountOf(request.headers), e: Date.now() + 15 * 60_000, n: crypto.randomUUID().slice(0, 8) })).toString("base64url");
  const state = `${payload}.${await signLink(`google:${payload}`)}`;
  const to = authUrl(origin, state, (await sessionEmail(request.headers)) ?? undefined);
  if (new URL(request.url).searchParams.get("json")) return Response.json({ url: to }, { headers: { "cache-control": "no-store" } });
  return Response.redirect(to, 303);
}
