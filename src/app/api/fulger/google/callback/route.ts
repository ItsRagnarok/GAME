import { accountOf, fulgerAllowed, linkOk } from "@/lib/auth";
import { d1On, q } from "@/lib/d1";
import { pornestePaza } from "@/lib/gmail-paza";
import { connect, felGoogle, googleOn } from "@/lib/google";
import { originOf } from "@/lib/push";

const MSG: Record<string, string> = {
  ok: "Gata, Gmail și Calendar sunt conectate.",
  gmail: "Gata, Gmail e conectat.",
  trimite: "Gata, acum poate și trimite mailuri, după ce apeși tu Trimite.",
  faratrimis: "N-ai bifat trimiterea de mailuri, așa că le poate doar citi. Mai încearcă din Fulger și las-o bifată.",
  calendar: "Gata, calendarul e conectat.",
  partial: "S-a conectat, dar n-ai bifat tot. Conectează din nou din Fulger și lasă bifate Gmail și Calendar.",
  nebifat: "Nu s-a conectat, pentru că accesul n-a fost bifat. Mai încearcă din Fulger și lasă-l bifat.",
  faragmail: "Contul ăsta Google n-are Gmail. Leagă adresa la „Mail de firmă”, cu parola mailului.",
  plin: "Ai deja 5 adrese de mail. Deconectează una ca să adaugi alta.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă din Fulger.",
  oprit: "Conectarea cu Google nu e pornită încă.",
};

/** Google se întoarce aici după ce omul a dat voie. */
export async function GET(request: Request) {
  const origin = originOf(request);
  const url = new URL(request.url);
  // Pornit de pe site: înapoi în Conexiuni. Pornit din aplicație (în browserul telefonului): o pagină scurtă, aplicația merge mai departe singură.
  const inApp = await fulgerAllowed(request);
  let dinAplicatie = false;
  let dinChat = false;
  const back = (r: string) =>
    inApp && !dinAplicatie
      ? Response.redirect(dinChat && r === "trimite" ? `${origin}/chat` : `${origin}/conexiuni?google=${r}`, 303)
      : new Response(
          `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fulger</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0E0D;color:#F4F4F1;font:500 17px/1.45 system-ui,sans-serif;text-align:center;padding:24px"><div style="max-width:340px"><svg width="56" height="56" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z"/></svg><p style="margin:18px 0 6px;font-size:20px;font-weight:700">${MSG[r] ?? MSG.eroare}</p><p style="margin:0;color:#A3A39C">Te poți întoarce în Fulger.</p></div></body></html>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        );
  if (!googleOn()) return back("oprit");
  const code = url.searchParams.get("code");
  const [payload, sig] = (url.searchParams.get("state") ?? "").split(".");
  if (!payload || !(await linkOk(`google:${payload}`, sig ?? null))) return back("anulat");
  let s: { a?: unknown; e?: unknown; n?: unknown; f?: unknown; p?: unknown; c?: unknown } = {};
  try {
    s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {}
  dinAplicatie = s.p === 1;
  dinChat = s.c === 1;
  if (typeof s.a !== "string" || !(Number(s.e) > Date.now())) return back("anulat");
  const account = s.a;
  // Dacă e logat aici cu alt cont decât cel care a cerut, nu amestecăm.
  if (inApp && (await accountOf(request.headers)) !== account) return back("anulat");
  /** Aplicația întreabă din când în când cum s-a terminat (?gata= la conecteaza), ca să închidă singură browserul. */
  const gata = async (r: string, email = "") => {
    if (dinAplicatie && typeof s.n === "string" && d1On())
      await q("INSERT INTO settings (account, key, value) VALUES (?, 'google-raspuns', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, JSON.stringify({ n: s.n, r, email })]).catch((err) => console.error("Conectare Google:", err));
    return back(r);
  };
  if (!code) return gata("anulat");
  try {
    const { r, email } = await connect(account, code, origin, felGoogle(s.f));
    if (r === "ok" || r === "gmail" || r === "trimite" || r === "faratrimis" || r === "partial") await pornestePaza(origin).catch(() => {});
    return gata(r, email);
  } catch (err) {
    console.error("Conectare Google:", err);
    return gata("eroare");
  }
}
