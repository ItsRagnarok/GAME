import { session } from "@/lib/auth";
import { semn, undeE } from "@/lib/activitate";
import { accountsOn } from "@/lib/conturi";

/** Semn de viață cât ai Fulger deschis: adminul vede cine e online, când a intrat și cât a stat. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s?.email || !accountsOn()) return new Response(null, { status: 204 });
  await semn(s.email.toLowerCase(), undeE(request.headers)).catch((err) => console.error("Semn de viață:", err));
  return new Response(null, { status: 204 });
}
