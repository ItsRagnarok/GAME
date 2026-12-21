import { isOwnerEmail, linkOk, session, sessionCookie, signLink } from "@/lib/auth";

// Panoul de admin din aplicația nativă: aplicația ține sesiunea în antet, nu în cookie,
// așa că cere aici un link semnat, valabil un minut, care deschide panoul deja conectat.
// Doar pentru conturile proprietarului.

const VALABIL_MS = 60_000;

/** Aplicația (cu sesiunea în antet) cere linkul. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s?.email || !isOwnerEmail(s.email)) return Response.json({ error: "Doar pentru admin." }, { status: 403 });
  const e = s.email.toLowerCase();
  const x = Date.now() + VALABIL_MS;
  const sig = await signLink(`admin:${e}:${x}`);
  const u = new URL("/api/auth/admin", request.url);
  u.search = new URLSearchParams({ e, x: String(x), s: sig }).toString();
  return Response.json({ url: u.toString() });
}

/** Browserul deschide linkul: primește sesiunea în cookie și ajunge în panou. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const e = (q.get("e") ?? "").toLowerCase();
  const x = Number(q.get("x"));
  const ok = !!e && isOwnerEmail(e) && Number.isFinite(x) && x > Date.now() && x - Date.now() <= VALABIL_MS && (await linkOk(`admin:${e}:${x}`, q.get("s")));
  const tinta = new URL(ok ? "/admin" : "/login", request.url);
  if (!ok) return Response.redirect(tinta, 303);
  const secure = new URL(request.url).protocol === "https:";
  return new Response(null, {
    status: 303,
    headers: { Location: tinta.toString(), "Set-Cookie": await sessionCookie({ email: e, paidUntil: 0, remember: false }, secure), "Cache-Control": "no-store" },
  });
}
