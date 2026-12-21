import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { opreste, porneste, raport, rezumat, salveaza, sesiune } from "@/lib/masurare";
import { originOf, publishLater } from "@/lib/push";

export const maxDuration = 60;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}

/** Start / Stop măsurare. La Start se programează refacerea documentului din oră în oră. */
export async function POST(request: Request) {
  if (!(await admin(request))) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (body?.actiune === "stop") {
    await opreste();
    return Response.json({ ok: true });
  }
  const s = await porneste();
  await salveaza(s.start);
  await publishLater(`${originOf(request)}/api/cont/masurare/ora`, { start: s.start }, 3600).catch((e) => console.error("Măsurare, programare:", e));
  return Response.json({ ok: true, start: s.start });
}

/** Exportul: documentul complet, refăcut acum, descărcat ca fișier.
 *  Cu ?rezumat=1: doar cifrele scurte din panou, ca JSON (pentru aplicația nativă). */
export async function GET(request: Request) {
  if (!(await admin(request))) return new Response("Doar adminul.", { status: 403 });
  if (new URL(request.url).searchParams.get("rezumat") === "1") {
    const r = await rezumat().catch((e) => {
      console.error("Măsurare, rezumat:", e);
      return null;
    });
    return Response.json({ r }, { headers: { "cache-control": "no-store" } });
  }
  const s = await sesiune();
  if (!s) return new Response("Nu ai pornit încă o măsurare.", { status: 404 });
  const doc = s.stop ? await raport(s.start) : await salveaza(s.start);
  const d = new Date();
  const nume = `fulger-masurare-${d.toISOString().slice(0, 16).replace(/[-:T]/g, "")}.md`;
  return new Response(doc, {
    headers: { "content-type": "text/markdown; charset=utf-8", "content-disposition": `attachment; filename="${nume}"`, "cache-control": "no-store" },
  });
}
