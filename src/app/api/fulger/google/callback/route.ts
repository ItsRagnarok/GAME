import { accountOf, fulgerAllowed, linkOk } from "@/lib/auth";
import { pornestePaza } from "@/lib/gmail-paza";
import { connect, googleOn } from "@/lib/google";
import { originOf } from "@/lib/push";

const MSG: Record<string, string> = {
  ok: "Gata, Gmail și Calendar sunt conectate.",
  partial: "S-a conectat, dar n-ai bifat tot. Conectează din nou din Fulger și lasă bifate Gmail și Calendar.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă din Fulger.",
  oprit: "Conectarea cu Google nu e pornită încă.",
};

/** Google se întoarce aici după ce omul a dat voie. */
export async function GET(request: Request) {
  const origin = originOf(request);
  const url = new URL(request.url);
  // În browserul unde e logat în Fulger: înapoi în Conexiuni. În browserul telefonului (din aplicație): o pagină scurtă.
  const inApp = await fulgerAllowed(request);
  const back = (r: string) =>
    inApp
      ? Response.redirect(`${origin}/conexiuni?google=${r}`, 303)
      : new Response(
          `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fulger</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0E0D;color:#F4F4F1;font:500 17px/1.45 system-ui,sans-serif;text-align:center;padding:24px"><div><svg width="56" height="56" viewBox="0 0 24 24" fill="#C6FF4A" aria-hidden="true"><path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z"/></svg><p style="margin:18px 0 6px;font-size:20px;font-weight:700">${MSG[r] ?? MSG.eroare}</p><p style="margin:0;color:#A3A39C">Te poți întoarce în Fulger.</p></div></body></html>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        );
  if (!googleOn()) return back("oprit");
  const code = url.searchParams.get("code");
  const [payload, sig] = (url.searchParams.get("state") ?? "").split(".");
  if (!code || !payload || !(await linkOk(`google:${payload}`, sig ?? null))) return back("anulat");
  let account = "";
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof s.a === "string" && Number(s.e) > Date.now()) account = s.a;
  } catch {}
  if (!account) return back("anulat");
  // Dacă e logat aici cu alt cont decât cel care a cerut, nu amestecăm.
  if (inApp && (await accountOf(request.headers)) !== account) return back("anulat");
  try {
    const { scopes } = await connect(account, code, origin);
    await pornestePaza(origin).catch(() => {});
    return back(scopes.includes("gmail") && scopes.includes("calendar") ? "ok" : "partial");
  } catch (err) {
    console.error("Conectare Google:", err);
    return back("eroare");
  }
}
