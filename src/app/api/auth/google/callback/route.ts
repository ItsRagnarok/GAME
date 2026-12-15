import { STATE_COOKIE, fulgerMode, sessionCookie } from "@/lib/auth";
import { paidUntilFor } from "@/lib/abonament";

/** Google se întoarce aici cu un cod; îl schimbăm pe emailul omului. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const back = (eroare: string, email?: string) => {
    const to = new URL("/fulger/intra", url);
    to.searchParams.set("eroare", eroare);
    if (email) to.searchParams.set("email", email);
    return Response.redirect(to, 303);
  };
  if (fulgerMode() !== "google") return back("config");

  const state = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${STATE_COOKIE}=`))
    ?.slice(STATE_COOKIE.length + 1);
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return back("anulat");

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await res.json();
    if (!res.ok || typeof tokens.id_token !== "string") throw new Error(tokens.error ?? `HTTP ${res.status}`);
    // Tokenul vine direct de la Google, prin HTTPS, în schimbul secretului nostru;
    // verificăm totuși cui e destinat și cine l-a emis.
    const part = tokens.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), "=")));
    const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
    if (!issuerOk || claims.aud !== process.env.GOOGLE_CLIENT_ID || !claims.email_verified || typeof claims.email !== "string") {
      return back("google");
    }
    const email = claims.email.toLowerCase();
    const paidUntil = await paidUntilFor(email).catch(() => 0);
    return new Response(null, {
      status: 303,
      headers: [
        ["location", new URL("/chat", url).toString()],
        ["set-cookie", await sessionCookie({ email, paidUntil, remember: true }, url.protocol === "https:")],
        ["set-cookie", `${STATE_COOKIE}=; Path=/api/auth; Max-Age=0`],
      ],
    });
  } catch (err) {
    console.error("Intrare Google:", err);
    return back("google");
  }
}
