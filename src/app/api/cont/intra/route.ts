import { emailAllowed, sessionCookie } from "@/lib/auth";
import { isSecure, paidUntilFor } from "@/lib/abonament";
import { accountsOn, cleanEmail, findUser, passwordMatches } from "@/lib/conturi";

/** Intrare cu email și parolă. Te trimite la chat dacă e plătit, altfel la plată. */
export async function POST(request: Request) {
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  const parola = typeof body?.parola === "string" ? body.parola : "";
  try {
    const u = email ? await findUser(email) : null;
    if (!u?.pass || !(await passwordMatches(parola, u.pass))) {
      await new Promise((r) => setTimeout(r, 600)); // încetinește ghicitul
      return Response.json({ error: "Emailul sau parola nu sunt bune." }, { status: 401 });
    }
    const paidUntil = await paidUntilFor(email);
    const cookie = await sessionCookie({ email, paidUntil, remember: body?.tine !== false }, isSecure(request));
    const ok = paidUntil > Date.now() || emailAllowed(email);
    return Response.json({ ok: true, next: ok ? "/chat" : "/plata" }, { headers: { "set-cookie": cookie } });
  } catch (err) {
    console.error("Intrare:", err);
    return Response.json({ error: "Nu am putut verifica acum. Mai încearcă." }, { status: 500 });
  }
}
