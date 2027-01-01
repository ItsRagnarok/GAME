import { emailAllowed, session, sessionCookie, sessionValue, vreaNativ } from "@/lib/auth";
import { isSecure, paidUntilFor } from "@/lib/abonament";
import { accountsOn } from "@/lib/conturi";
import { apelDemoInapoi, DEMO, demoAl, pasDemo, pornesteDemo } from "@/lib/demo";

/** Demo-ul gratuit: {start:true} îl pornește (sau îl continuă), {pas:n} ține minte unde a ajuns în tur, {apel:"inapoi"} spune că vocea nu s-a legat. */
export async function POST(request: Request) {
  if (!accountsOn()) return Response.json({ error: "Conturile nu sunt pornite încă." }, { status: 503 });
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră întâi în cont." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const email = s.email.toLowerCase();

  if (body?.start) {
    if (emailAllowed(email) || (await paidUntilFor(email)) > Date.now()) return Response.json({ ok: true, next: "/chat" });
    const stare = await pornesteDemo(email);
    if (!stare) return Response.json({ error: "Nu găsesc contul." }, { status: 404 });
    // Aplicația nativă ține sesiunea în antet: o primește în răspuns.
    if (vreaNativ(request.headers)) return Response.json({ ok: true, next: "/chat?demo=1", sesiune: await sessionValue({ ...s, demo: true, remember: true, nativ: true }) });
    const cookie = await sessionCookie({ ...s, demo: true }, isSecure(request));
    return Response.json({ ok: true, next: "/chat?demo=1" }, { headers: { "set-cookie": cookie } });
  }

  const d = await demoAl(request);
  if (!d) return Response.json({ error: "Nu ești în demo." }, { status: 400 });
  if (body?.apel === "inapoi") await apelDemoInapoi(d.email);
  if (typeof body?.pas === "number") await pasDemo(d.email, body.pas);
  return Response.json({ ok: true });
}

/** Unde e în demo: câte mesaje și apeluri a folosit și la ce pas al turului e. */
export async function GET(request: Request) {
  const d = await demoAl(request);
  if (!d) return Response.json({ demo: false }, { headers: { "cache-control": "no-store" } });
  return Response.json({ demo: true, ...d.stare, max: DEMO }, { headers: { "cache-control": "no-store" } });
}
