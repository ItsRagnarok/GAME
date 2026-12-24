import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { MAX_TEXT, adauga, cont, lista, salveaza, scoate, titlu } from "@/lib/postari";
import { originOf } from "@/lib/push";

// Postările pe Instagram, doar pentru admin: rândul, adăugarea, aprobarea și scoaterea.
export const maxDuration = 60;

const nu = () => Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
const admin = async (r: Request) => {
  const me = await sessionEmail(r.headers);
  return !!me && isOwnerEmail(me);
};
const rau = (error: string, status = 400) => Response.json({ error }, { status });
const randul = async () => (await lista()).map((p) => ({ id: p.id, fisier: p.fisier, titlu: titlu(p.nume), text: p.text, la: p.la, stare: p.stare, link: p.link, eroare: p.eroare ?? undefined }));
const an = 365 * 24 * 3600_000;

export async function GET(request: Request) {
  if (!(await admin(request))) return nu();
  try {
    const [postari, c] = await Promise.all([randul(), cont()]);
    return Response.json({ postari, cont: c }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Postări:", err);
    return rau("Nu am putut încărca postările.", 502);
  }
}

/** { clipuri: [{ fisier, la }] }: le pune la rând, neaprobate, cu textul lor dacă îl știm. */
export async function POST(request: Request) {
  if (!(await admin(request))) return nu();
  const b = await request.json().catch(() => null);
  const l = (Array.isArray(b?.clipuri) ? b.clipuri : [])
    .slice(0, 60)
    .map((x: { fisier?: unknown; la?: unknown }) => ({ fisier: String(x?.fisier ?? ""), la: Math.round(Number(x?.la)) }))
    .filter((x: { fisier: string; la: number }) => x.fisier && x.la > Date.now() - 60_000 && x.la < Date.now() + an);
  if (!l.length) return rau("Alege clipuri.");
  try {
    await adauga(l);
    return Response.json({ postari: await randul() });
  } catch (err) {
    console.error("Postări, adăugare:", err);
    return rau("Nu am putut pune clipurile la rând.", 502);
  }
}

/** { id, text, la, aproba, acum? } */
export async function PATCH(request: Request) {
  if (!(await admin(request))) return nu();
  const b = await request.json().catch(() => null);
  const text = typeof b?.text === "string" ? b.text.trim() : "";
  const la = b?.acum === true ? Date.now() : Math.round(Number(b?.la));
  if (typeof b?.id !== "string" || !Number.isFinite(la)) return rau("Lipsește postarea.");
  if (text.length > MAX_TEXT) return rau(`Textul e prea lung: Instagram primește cel mult ${MAX_TEXT} de caractere.`);
  if ((text.match(/#[\p{L}\d_]+/gu)?.length ?? 0) > 30) return rau("Instagram primește cel mult 30 de hashtaguri.");
  if (b.aproba === true && b.acum !== true && (la < Date.now() + 30_000 || la > Date.now() + an)) return rau("Alege o oră care vine.");
  try {
    if (!(await salveaza(b.id, { text, la, aproba: b.aproba === true }, originOf(request)))) return rau("Postarea a plecat deja sau nu mai e.", 409);
    return Response.json({ postari: await randul() });
  } catch (err) {
    console.error("Postări, salvare:", err);
    return rau("Nu am putut salva. Mai încearcă.", 502);
  }
}

export async function DELETE(request: Request) {
  if (!(await admin(request))) return nu();
  if (!(await scoate(new URL(request.url).searchParams.get("id") ?? ""))) return rau("Tocmai pleacă, nu o mai pot opri.", 409);
  return Response.json({ postari: await randul() });
}
