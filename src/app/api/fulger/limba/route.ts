import { accountOf, fulgerAllowed } from "@/lib/auth";
import { limbaCont, setLimba, type Limba } from "@/lib/limba";

const COOKIE = (l: Limba) => `fulger-limba=${l}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax; Secure`;

/** Limba contului. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return Response.json({ error: "Intră din nou în cont." }, { status: 401 });
  return Response.json({ limba: await limbaCont(await accountOf(request.headers)) });
}

/** Schimbă limba (din Setări sau din anunțul de după prima intrare). */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return Response.json({ error: "Intră din nou în cont." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const l: Limba = body?.limba === "en" ? "en" : "ro";
  await setLimba(await accountOf(request.headers), l);
  return Response.json({ limba: l }, { headers: { "set-cookie": COOKIE(l) } });
}
