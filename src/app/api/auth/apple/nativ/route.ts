import { emailAllowed, sessionValue } from "@/lib/auth";
import { paidUntilFor } from "@/lib/abonament";
import { after } from "next/server";
import { appleNativEmail, tineTokenApple } from "@/lib/apple";
import { accountsOn } from "@/lib/conturi";
import { asiguraCont } from "@/lib/intrare";
import { originOf } from "@/lib/push";

/** „Continuă cu Apple” din aplicația de iPhone: telefonul trimite tokenul primit de la Apple, noi îl verificăm
 *  și dăm sesiunea înapoi (ca la intrarea cu parolă). Contul se face singur dacă e prima dată. */
export async function POST(request: Request) {
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { token?: unknown; cod?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  const cod = typeof body?.cod === "string" ? body.cod : "";
  if (!token) return Response.json({ error: "Apple n-a trimis datele contului. Mai încearcă." }, { status: 400 });
  try {
    const email = await appleNativEmail(token);
    if (!email) return Response.json({ error: "Apple n-a confirmat contul. Mai încearcă." }, { status: 401 });
    await asiguraCont(request, originOf(request), email);
    // Pentru ștergerea contului (Apple cere să-i spunem): ținem legătura, fără să întârzie intrarea.
    if (cod) after(() => tineTokenApple(email, cod).catch((err) => console.error("Token Apple:", err)));
    const paidUntil = await paidUntilFor(email).catch(() => 0);
    const ok = paidUntil > Date.now() || emailAllowed(email);
    return Response.json(
      { ok: true, next: ok ? "/chat" : "/plata", sesiune: await sessionValue({ email, paidUntil, remember: true, nativ: true }) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("Intrare Apple (iPhone):", err);
    return Response.json({ error: "Nu am putut verifica acum. Mai încearcă." }, { status: 500 });
  }
}
