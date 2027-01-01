import "server-only";
import { after } from "next/server";
import { contDinIPhone, emailAllowed, isOwnerEmail, linkOk, readCookie, sessionCookie, signLink } from "@/lib/auth";
import { codBun, laContNou } from "@/lib/invita";
import { isSecure, paidUntilFor } from "@/lib/abonament";
import { appGata } from "@/lib/google";
import { findUser } from "@/lib/conturi";
import { q } from "@/lib/d1";
import { trimiteBunVenit } from "@/lib/bun-venit";
import { emailOn } from "@/lib/email";

// Ce e la fel la intrarea cu Google și cu Apple: starea semnată, contul nou, sesiunea.

/** Ce ținem minte între plecarea spre Google/Apple și întoarcere: semnat, valabil 15 minute. */
export async function stareNoua(app: string) {
  const payload = Buffer.from(JSON.stringify({ e: Date.now() + 15 * 60_000, app: /^[\w-]{20,64}$/.test(app) ? app : "", n: crypto.randomUUID().slice(0, 8) })).toString("base64url");
  return `${payload}.${await signLink(`intra:${payload}`)}`;
}

/** Verifică starea întoarsă. ok = semnată și încă valabilă; app = codul aplicației de telefon, dacă a pornit de acolo. */
export async function stareCitita(state: string | null): Promise<{ ok: boolean; app: string }> {
  const [payload, sig] = (state ?? "").split(".");
  try {
    const s = JSON.parse(Buffer.from(payload ?? "", "base64url").toString("utf8"));
    return { ok: Number(s.e) > Date.now() && (await linkOk(`intra:${payload}`, sig ?? null)), app: typeof s.app === "string" ? s.app : "" };
  } catch {
    return { ok: false, app: "" };
  }
}

/** Pagina simplă arătată în browserul telefonului, când intrarea a pornit din aplicație. */
export const pagina = (titlu: string, text: string) =>
  new Response(
    `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fulger</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0E0D;color:#F4F4F1;font:500 17px/1.45 system-ui,sans-serif;text-align:center;padding:24px"><div><svg width="56" height="56" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z"/></svg><p style="margin:18px 0 6px;font-size:20px;font-weight:700">${titlu}</p><p style="margin:0;color:#A3A39C">${text}</p></div></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );

/** Aceeași pagină, cu un buton care deschide aplicația (după plata pornită de pe Android). */
export async function paginaInAplicatie(titlu: string, text: string) {
  const html = await pagina(titlu, text).text();
  const buton = `<a href="fulger://chat" style="display:inline-block;margin-top:22px;padding:15px 28px;border-radius:999px;background:#C6FF4A;color:#0E0E0D;font-weight:700;text-decoration:none">Înapoi în Fulger</a>`;
  return new Response(html.replace("</p></div>", `</p>${buton}</div>`), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

/** Emailul e confirmat (de Google sau Apple). Facem contul dacă nu există, apoi: chat dacă e plătit, altfel plata. */
export async function intraCu(request: Request, origin: string, email: string, app: string): Promise<Response> {
  await asiguraCont(request, origin, email, !!app);

  if (app) {
    await appGata(app, email);
    return pagina("Gata, ai intrat.", "Întoarce-te în aplicația Fulger.");
  }
  const paidUntil = await paidUntilFor(email).catch(() => 0);
  const next = paidUntil > Date.now() || emailAllowed(email) ? "/chat" : "/plata";
  return new Response(null, {
    status: 303,
    headers: { location: `${origin}${next}`, "set-cookie": await sessionCookie({ email, paidUntil, remember: true }, isSecure(request)) },
  });
}

/** Cont nou: îl facem acum (fără parolă) și, dacă n-a plătit, primește mailul de bun venit. „dinApp”: intrarea a pornit din aplicație, prin browserul telefonului. */
export async function asiguraCont(request: Request, origin: string, email: string, dinApp = false) {
  if (await findUser(email)) return;
  await q("INSERT OR IGNORE INTO users (email, pass) VALUES (?, '')", [email]);
  // Venit cu link de invitație: 7 zile pe noi.
  const cod = readCookie(request.headers, "fulger_inv");
  const cadou = codBun(cod) ? await laContNou(email, cod).catch((err) => (console.error("Invitație:", err), 0)) : 0;
  if (!cadou && emailOn() && !isOwnerEmail(email) && !emailAllowed(email)) {
    const iphone = contDinIPhone(request.headers) || (dinApp && /iPhone|iPad|iPod/.test(request.headers.get("user-agent") ?? ""));
    after(() => trimiteBunVenit(origin, email, iphone));
  }
}
