import { fulgerMode, sessionEmail } from "@/lib/auth";

/** Cine e conectat (pentru setări). */
export async function GET(request: Request) {
  return Response.json({ mode: fulgerMode(), email: await sessionEmail(request.headers) });
}
