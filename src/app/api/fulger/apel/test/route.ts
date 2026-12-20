import { accountOf, isOwnerEmail, sessionEmail } from "@/lib/auth";
import { loadChogni, motivDinChat } from "@/lib/chogni";
import { cleanConv } from "@/lib/memorie";
import { originOf, publishLater, sendPush, verifyQstash } from "@/lib/push";
import { nrConv } from "@/lib/conversatii";

export const maxDuration = 120;

const SIMPLU = "Test din admin: așa arată când te sun eu.";

/** Din admin: un apel de probă pe contul tău, acum sau peste un minut (ca să apuci să închizi aplicația).
 *  Motivul: din conversație (cum ar suna Chogni de-adevăratelea), scris de tine sau unul simplu.
 *  Nu contează ora și nu se socotește la „o dată pe zi”. */
export async function POST(request: Request) {
  const raw = await request.text();
  let b: { account?: string; intarziere?: number; fel?: string; text?: string; conv?: string; motiv?: string } = {};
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
  const conv = cleanConv(b.conv);
  const s = await loadChogni(account);
  if (!s.sub) return Response.json({ error: "Notificările nu sunt pornite pe telefonul tău. Pornește-le din Chogni și încearcă din nou." }, { status: 400 });

  // Motivul se hotărăște acum (îl vezi imediat în admin), chiar dacă apelul vine peste un minut.
  let motiv = String(b.motiv ?? "").trim().slice(0, 160);
  if (!motiv) {
    if (b.fel === "chat") {
      try {
        motiv = (await motivDinChat(account, conv)) ?? "";
      } catch (err) {
        console.error("Apel de test, motiv:", err);
        return Response.json({ error: "Fulger nu a putut citi conversația acum. Mai încearcă." }, { status: 502 });
      }
      if (!motiv) return Response.json({ error: `Conversația ${nrConv(conv)} e goală. Scrie-i ceva întâi.` }, { status: 400 });
    } else if (b.fel === "text") {
      motiv = String(b.text ?? "").trim().slice(0, 160);
      if (!motiv) return Response.json({ error: "Scrie ce să-ți spună." }, { status: 400 });
    } else motiv = SIMPLU;
  }

  const origin = originOf(request);
  if (!signed && Number(b.intarziere) > 0) {
    await publishLater(`${origin}/api/fulger/apel/test`, { account, motiv, conv }, 60);
    return Response.json({ ok: true, peste: 60, motiv });
  }
  const ok = await sendPush(s.sub, { title: "Fulger te sună", body: motiv, at: Date.now(), apel: motiv, conv }, origin).catch((err) => {
    console.error("Apel de test:", err);
    return false;
  });
  return ok ? Response.json({ ok: true, motiv }) : Response.json({ error: "Notificarea n-a plecat. Repornește notificările din Chogni." }, { status: 502 });
}
