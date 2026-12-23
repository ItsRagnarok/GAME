import { accountOf, fulgerAllowed, sessionEmail, signLink } from "@/lib/auth";
import { d1On, q } from "@/lib/d1";
import { authUrl, felGoogle, googleOn } from "@/lib/google";
import { originOf } from "@/lib/push";

/**
 * Pornește conectarea unui cont Google: trimite omul la Google. ?fel=gmail sau calendar; fără = amândouă (aplicațiile mai vechi).
 * ?email= la „din nou”, ca Google să propună exact contul acela.
 * În aplicația de telefon Google se deschide în browserul telefonului (fără cookie-ul nostru),
 * așa că al cui e contul călătorește semnat în „state”, valabil 15 minute.
 * ?gata=<n>: aplicația întreabă dacă s-a terminat și cum (vezi callback).
 */
export async function GET(request: Request) {
  const origin = originOf(request);
  const url = new URL(request.url);
  const gata = url.searchParams.get("gata");
  if (!(await fulgerAllowed(request))) return gata ? new Response("Neautorizat", { status: 401 }) : Response.redirect(`${origin}/login`, 303);
  const account = await accountOf(request.headers);
  if (gata) {
    const [r] = d1On() ? await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'google-raspuns' AND json_extract(value, '$.n') = ?", [account, gata]) : [];
    const v = r ? (JSON.parse(r.value) as { r: string; email: string }) : null;
    return Response.json(v ? { r: v.r, email: v.email } : {}, { headers: { "cache-control": "no-store" } });
  }
  if (!googleOn()) return Response.redirect(`${origin}/conexiuni?google=oprit`, 303);
  const fel = felGoogle(url.searchParams.get("fel"));
  const n = crypto.randomUUID().slice(0, 8);
  const payload = Buffer.from(JSON.stringify({ a: account, e: Date.now() + 15 * 60_000, n, f: fel, p: url.searchParams.get("json") ? 1 : 0 })).toString("base64url");
  const state = `${payload}.${await signLink(`google:${payload}`)}`;
  const email = url.searchParams.get("email")?.slice(0, 320) || (fel === "tot" ? await sessionEmail(request.headers) : null);
  const to = authUrl(origin, state, fel, email ?? undefined);
  if (url.searchParams.get("json")) return Response.json({ url: to, n }, { headers: { "cache-control": "no-store" } });
  return Response.redirect(to, 303);
}
