import { ACCESS_COOKIE, accessToken, codeLoginOn } from "@/lib/auth";

/** Verifică codul de acces și îl ține minte pe telefon un an. */
export async function POST(request: Request) {
  if (!codeLoginOn()) return Response.json({ ok: false, error: "Intră cu emailul și parola contului tău." }, { status: 410 });
  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code : "";
  const token = await accessToken();
  if (!token) return Response.json({ ok: true });
  if (code !== process.env.APP_PASSWORD) {
    await new Promise((r) => setTimeout(r, 600)); // încetinește ghicitul
    return Response.json({ ok: false }, { status: 401 });
  }
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": `${ACCESS_COOKIE}=${token}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}` } },
  );
}
