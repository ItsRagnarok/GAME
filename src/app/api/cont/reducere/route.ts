import { isOwnerEmail } from "@/lib/auth";
import { findUser } from "@/lib/conturi";
import { discountEmail, emailOn } from "@/lib/email";
import { originOf, verifyQstash } from "@/lib/push";
import { payLink, pretLei } from "@/lib/plata-link";
import { pretPanaCand } from "@/lib/stripe";

/** Chemat de QStash la 30 de minute după contul nou: dacă tot n-a plătit, primește codul de reducere. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyQstash(request.headers.get("upstash-signature"), raw)) return new Response("Semnătură greșită", { status: 401 });
  let email = "";
  try {
    email = String(JSON.parse(raw)?.email ?? "").toLowerCase();
  } catch {
    return new Response("ok");
  }
  if (!email || isOwnerEmail(email) || !emailOn()) return new Response("ok");
  const u = await findUser(email);
  if (!u || u.paid_until > Date.now()) return new Response("ok");
  await discountEmail(email, await payLink(originOf(request), email, true), pretLei(1), pretLei(0.8), pretPanaCand());
  return new Response("trimis");
}
