import { session } from "@/lib/auth";
import { accountsOn } from "@/lib/conturi";
import { q } from "@/lib/d1";

/** Semn de viață cât ai aplicația deschisă: adminul vede cine e online acum și când a fost văzut ultima dată. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s?.email || !accountsOn()) return new Response(null, { status: 204 });
  await q("UPDATE users SET last_seen = ? WHERE email = ?", [Date.now(), s.email.toLowerCase()]).catch(() => {});
  return new Response(null, { status: 204 });
}
