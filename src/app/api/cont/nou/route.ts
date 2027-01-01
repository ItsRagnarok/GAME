import { after } from "next/server";
import { contDinIPhone, isOwnerEmail, sessionCookie, sessionValue, vreaNativ } from "@/lib/auth";
import { emailOn } from "@/lib/email";
import { trimiteBunVenit } from "@/lib/bun-venit";
import { originOf } from "@/lib/push";
import { isSecure } from "@/lib/abonament";
import { accountsOn, cleanEmail, createUser, emailOk, findUser } from "@/lib/conturi";
import { codBun, laContNou } from "@/lib/invita";
import { readCookie } from "@/lib/auth";

/** Cont nou: email + parolă. După asta, omul ajunge la plată. */
export async function POST(request: Request) {
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  const parola = typeof body?.parola === "string" ? body.parola : "";
  if (!emailOk(email)) return Response.json({ error: "Emailul nu pare bun." }, { status: 400 });
  if (parola.length < 8) return Response.json({ error: "Parola trebuie să aibă cel puțin 8 caractere." }, { status: 400 });
  try {
    // adresele de proprietar deschid panoul de admin: nu se înregistrează de aici
    const u = isOwnerEmail(email) ? null : await createUser(email, parola);
    if (!u) {
      const cuParola = isOwnerEmail(email) || !!(await findUser(email))?.pass;
      return Response.json({ error: cuParola ? "Ai deja cont cu emailul ăsta. Intră cu parola." : "Ai deja cont cu emailul ăsta. Intră cu Google sau cu Apple." }, { status: 409 });
    }
    // Venit cu link de invitație: 7 zile pe noi (dacă prietenul care l-a invitat are abonament).
    const cod = readCookie(request.headers, "fulger_inv");
    const cadou = codBun(cod) ? await laContNou(email, cod).catch((err) => (console.error("Invitație:", err), 0)) : 0;
    // Aplicația nativă primește sesiunea în răspuns (o ține în spațiul securizat al telefonului), ca la /api/cont/intra.
    const nativ = vreaNativ(request.headers);
    if (cadou) {
      if (nativ) return Response.json({ ok: true, next: "/chat?bun-venit=1", sesiune: await sessionValue({ email, paidUntil: cadou, remember: true, nativ: true }) }, { headers: { "set-cookie": "fulger_inv=; Path=/; Max-Age=0" } });
      const cookie = await sessionCookie({ email, paidUntil: cadou, remember: body?.tine !== false }, isSecure(request));
      return Response.json({ ok: true, next: "/chat?bun-venit=1" }, { headers: [["set-cookie", cookie], ["set-cookie", "fulger_inv=; Path=/; Max-Age=0"]] });
    }
    if (emailOn() && u.paid_until <= Date.now()) {
      const origin = originOf(request);
      const iphone = contDinIPhone(request.headers);
      after(() => trimiteBunVenit(origin, email, iphone));
    }
    const next = u.paid_until > Date.now() ? "/chat" : "/plata";
    if (nativ) return Response.json({ ok: true, next, sesiune: await sessionValue({ email, paidUntil: u.paid_until, remember: true, nativ: true }) });
    const cookie = await sessionCookie({ email, paidUntil: u.paid_until, remember: body?.tine !== false }, isSecure(request));
    return Response.json({ ok: true, next }, { headers: { "set-cookie": cookie } });
  } catch (err) {
    console.error("Cont nou:", err);
    return Response.json({ error: "Nu am putut face contul acum. Mai încearcă." }, { status: 500 });
  }
}
