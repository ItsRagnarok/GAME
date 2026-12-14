import { STATE_COOKIE, fulgerMode } from "@/lib/auth";

/** Pornește intrarea cu Google. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (fulgerMode() !== "google") return Response.redirect(new URL("/fulger/intra", url), 303);
  const state = crypto.randomUUID();
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${url.origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      location: google.toString(),
      "set-cookie": `${STATE_COOKIE}=${state}; Path=/api/auth; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
