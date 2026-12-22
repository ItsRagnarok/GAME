import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { accountsOn, createUser, findUser, hashPassword, setGift } from "@/lib/conturi";
import { q } from "@/lib/d1";

/** Contul de test pentru verificarea din App Store (Apple cere un cont cu care să intre). Mereu același email. */
export const DEMO_APPLE = "demo@fulger.app";
const ZI = 86_400_000;

/**
 * Din panoul de admin: face contul de test (sau îi schimbă parola) și îi dă acces pentru câteva zile,
 * ca recenzentul Apple să poată intra cu email și parolă. Parola n-o ține nimeni minte în afară de amprenta ei.
 * Uită și acordurile date pe cont, ca primul care intră să vadă ecranul de la contul nou.
 */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { parola?: unknown; zile?: unknown } | null;
  const parola = typeof body?.parola === "string" ? body.parola : "";
  if (parola.length < 10) return Response.json({ error: "Parola trebuie să aibă cel puțin 10 caractere." }, { status: 400 });
  const zile = Math.min(365, Math.max(1, Math.round(Number(body?.zile) || 90)));
  try {
    const u = await findUser(DEMO_APPLE);
    if (u?.pass) await q("UPDATE users SET pass = ? WHERE email = ?", [await hashPassword(parola), DEMO_APPLE]);
    else await createUser(DEMO_APPLE, parola);
    const until = Date.now() + zile * ZI;
    await setGift(DEMO_APPLE, until);
    await q("DELETE FROM settings WHERE account = ? AND key IN ('acord-ai', 'acord-termeni')", [DEMO_APPLE]);
    return Response.json({ ok: true, email: DEMO_APPLE, until });
  } catch (err) {
    console.error("Cont de test Apple:", err instanceof Error ? err.message : "eroare");
    return Response.json({ error: "Nu am putut face contul acum." }, { status: 500 });
  }
}
