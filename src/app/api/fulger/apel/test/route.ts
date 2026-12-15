import { accountOf, isOwnerEmail, sessionEmail } from "@/lib/auth";
import { loadChogni } from "@/lib/chogni";
import { originOf, publishLater, sendPush, verifyQstash } from "@/lib/push";

const MOTIV = "Test din admin: așa arată când te sun eu.";

/** Din admin: un apel de probă pe contul tău, acum sau peste un minut (ca să apuci să închizi aplicația).
 *  Nu contează ora și nu se socotește la „o dată pe zi”. */
export async function POST(request: Request) {
  const raw = await request.text();
  let b: { account?: string; intarziere?: number } = {};
  try {
    b = JSON.parse(raw) ?? {};
  } catch {}
  const signed = verifyQstash(request.headers.get("upstash-signature"), raw);
  let account = String(b.account ?? "");
  if (!signed) {
    const me = await sessionEmail(request.headers);
    if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
    account = await accountOf(request.headers);
  }
  if (!account) return Response.json({ error: "Lipsește contul." }, { status: 400 });
  const s = await loadChogni(account);
  if (!s.sub) return Response.json({ error: "Notificările nu sunt pornite pe telefonul tău. Pornește-le din Chogni și încearcă din nou." }, { status: 400 });
  const origin = originOf(request);
  if (!signed && Number(b.intarziere) > 0) {
    await publishLater(`${origin}/api/fulger/apel/test`, { account }, 60);
    return Response.json({ ok: true, peste: 60 });
  }
  const ok = await sendPush(s.sub, { title: "Fulger te sună", body: MOTIV, at: Date.now(), apel: MOTIV, conv: "main" }, origin).catch((err) => {
    console.error("Apel de test:", err);
    return false;
  });
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Notificarea n-a plecat. Repornește notificările din Chogni." }, { status: 502 });
}
