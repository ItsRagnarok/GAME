import { sessionCookie } from "@/lib/auth";
import { isSecure } from "@/lib/abonament";
import { accountsOn, cleanEmail, createUser, emailOk } from "@/lib/conturi";

/** Cont nou: email + parolă. După asta, omul ajunge la plată. */
export async function POST(request: Request) {
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  const parola = typeof body?.parola === "string" ? body.parola : "";
  if (!emailOk(email)) return Response.json({ error: "Emailul nu pare bun." }, { status: 400 });
  if (parola.length < 8) return Response.json({ error: "Parola trebuie să aibă cel puțin 8 caractere." }, { status: 400 });
  try {
    const u = await createUser(email, parola);
    if (!u) return Response.json({ error: "Ai deja cont cu emailul ăsta. Intră cu parola." }, { status: 409 });
    const cookie = await sessionCookie({ email, paidUntil: u.paid_until, remember: body?.tine !== false }, isSecure(request));
    return Response.json({ ok: true, next: u.paid_until > Date.now() ? "/chat" : "/plata" }, { headers: { "set-cookie": cookie } });
  } catch (err) {
    console.error("Cont nou:", err);
    return Response.json({ error: "Nu am putut face contul acum. Mai încearcă." }, { status: 500 });
  }
}
