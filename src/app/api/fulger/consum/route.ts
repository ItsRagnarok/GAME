import { accountOf, refuzFulger, sessionEmail } from "@/lib/auth";
import { q } from "@/lib/d1";
import { consumLung, consumScurt } from "@/lib/consum-om";
import { demoAl } from "@/lib/demo";
import { are, eVarianta, pornit, puneVarianta } from "@/lib/variante";

const FARA_CACHE = { headers: { "cache-control": "no-store" } };

/** Aruncă dacă baza nu răspunde: un om cu Pro nu trebuie arătat o clipă ca Fulger simplu, nici alegerea lui pierdută. */
async function arePro(h: Headers) {
  const e = await sessionEmail(h);
  return !!e && (await q<{ pro: number }>("SELECT pro FROM users WHERE email = ?", [e.toLowerCase()]))[0]?.pro === 1;
}

/**
 * „Consumul tău”, în procente. ?scurt=1: doar cât trebuie în chat și în Setări (inelul, rândul, alegerea Pro / Pro V3.2).
 * arata: false = contul e în demo, n-are ce vedea.
 */
export async function GET(request: Request) {
  const refuz = await refuzFulger(request, true);
  if (refuz) return refuz;
  if (await demoAl(request)) return Response.json({ arata: false }, FARA_CACHE);
  try {
    const [account, pro] = await Promise.all([accountOf(request.headers), arePro(request.headers)]);
    const scurt = new URL(request.url).searchParams.get("scurt") === "1";
    return Response.json({ arata: true, ...(await (scurt ? consumScurt : consumLung)(account, pro)) }, FARA_CACHE);
  } catch (err) {
    console.error("Consumul omului:", err);
    return Response.json({ error: "Nu am putut citi consumul acum." }, { status: 502 });
  }
}

/** Alege între Pro și Pro V3.2: { varianta: "pro" | "v32" }. */
export async function PUT(request: Request) {
  const refuz = await refuzFulger(request, true);
  if (refuz) return refuz;
  const body = await request.json().catch(() => null);
  if (!eVarianta(body?.varianta)) return Response.json({ error: "Alege Pro sau Pro V3.2." }, { status: 400 });
  try {
    const [account, pro, p] = await Promise.all([accountOf(request.headers), arePro(request.headers), pornit(true)]);
    if (!pro || !are(p.alegere, account)) return Response.json({ error: "Alegerea e doar la Fulger Pro." }, { status: 403 });
    await puneVarianta(account, body.varianta);
    return Response.json({ ok: true, varianta: body.varianta });
  } catch (err) {
    console.error("Varianta:", err);
    return Response.json({ error: "Nu am putut salva alegerea." }, { status: 502 });
  }
}
