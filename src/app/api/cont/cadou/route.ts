import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { cleanEmail, findUser, setGift } from "@/lib/conturi";
import { emailOn, giftEmail } from "@/lib/email";
import { originOf } from "@/lib/push";

export const CADOU_MIN = 30;

/** Din panoul de admin: dai cuiva acces 30 de minute (primește email), sau îl oprești. */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = cleanEmail(body?.email);
  const u = email ? await findUser(email) : null;
  if (!u) return Response.json({ error: "Contul nu există." }, { status: 404 });
  if (body?.stop) {
    await setGift(email, 0);
    return Response.json({ ok: true, until: 0 });
  }
  if (body?.extend) {
    // prelungire: +30 min peste ce mai are, fără email nou
    const until = Math.max(Number(u.gift_until) || 0, Date.now()) + CADOU_MIN * 60_000;
    await setGift(email, until);
    return Response.json({ ok: true, until, mail: false, extended: true });
  }
  const until = Date.now() + CADOU_MIN * 60_000;
  await setGift(email, until);
  let mail = false;
  if (emailOn()) mail = await giftEmail(email, `${originOf(request)}/api/plata/verifica`, until, CADOU_MIN, !!u.pass).catch((err) => (console.error("Email cadou:", err), false));
  return Response.json({ ok: true, until, mail });
}
