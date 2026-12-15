import { ACCESS_COOKIE, clearSessionCookie } from "@/lib/auth";

/** Ieși din cont: uită și contul Google, și codul de acces ținut minte pe acest dispozitiv. */
export async function POST() {
  const headers = new Headers();
  headers.append("set-cookie", clearSessionCookie);
  headers.append("set-cookie", `${ACCESS_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  return Response.json({ ok: true }, { headers });
}
