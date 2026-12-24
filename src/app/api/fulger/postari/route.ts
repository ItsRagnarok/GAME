import { cinePosteaza } from "@/lib/instagram-cine";
import { stareInsta } from "@/lib/instagram";
import { MAX_POZE, MAX_TEXT, adauga, aprobaDinChat, idBun, lista, salveaza, scoate, titlu } from "@/lib/postari";
import { originOf } from "@/lib/push";

// Postările pe Instagram: rândul, adăugarea, aprobarea și scoaterea. Clipurile din Fișiere, doar pentru proprietar.
export const maxDuration = 60;

const nu = () => Response.json({ error: "Nu e pornit pe contul tău." }, { status: 403 });
const rau = (error: string, status = 400) => Response.json({ error }, { status });
const randul = async (account: string) => (await lista(account)).map((p) => ({ id: p.id, fisier: p.fisier, poze: p.poze ?? 0, raport: p.raport, titlu: titlu(p.nume), text: p.text, la: p.la, stare: p.stare, link: p.link, eroare: p.eroare ?? undefined }));
/** Ce n-ar primi Instagram. */
const textRau = (t: string) =>
  t.length > MAX_TEXT ? `Textul e prea lung: Instagram primește cel mult ${MAX_TEXT} de caractere.` : (t.match(/#[\p{L}\d_]+/gu)?.length ?? 0) > 30 ? "Instagram primește cel mult 30 de hashtaguri." : "";
const an = 365 * 24 * 3600_000;

export async function GET(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return nu();
  try {
    const [postari, c] = await Promise.all([randul(account), stareInsta(account)]);
    return Response.json({ postari, cont: c }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("Postări:", err);
    return rau("Nu am putut încărca postările.", 502);
  }
}

/** { chat: { id, text, la, poze, raport } }: postarea scrisă de Fulger, aprobată de om (pozele au venit înainte, la /poza). la: 0 = acum. */
async function dinChat(account: string, c: Record<string, unknown>, origin: string) {
  const text = typeof c.text === "string" ? c.text.trim() : "";
  const poze = Math.round(Number(c.poze)), raport = Number(c.raport);
  const la = Number(c.la) === 0 ? Date.now() + 6000 : Math.round(Number(c.la));
  if (!idBun(c.id) || !(poze >= 1 && poze <= MAX_POZE) || !(raport >= 0.7 && raport <= 2)) return rau("Alege o poză.");
  const greseala = textRau(text);
  if (greseala) return rau(greseala);
  if (!(la > Date.now() && la < Date.now() + an)) return rau("Alege o oră care vine.");
  try {
    const r = await aprobaDinChat(account, { id: c.id, text, la, poze, raport }, origin);
    if (r === "plin") return rau("Ai deja prea multe postări la rând.", 409);
    if (r === "farapoze") return rau("Pozele n-au ajuns. Mai încearcă.", 409);
    return Response.json({ postari: await randul(account) });
  } catch (err) {
    console.error("Postări, din chat:", err);
    return rau("Nu am putut programa postarea. Mai încearcă.", 502);
  }
}

/** { clipuri: [{ fisier, la }] }: le pune la rând, neaprobate, cu textul lor dacă îl știm. */
export async function POST(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return nu();
  const b = await request.json().catch(() => null);
  if (b?.chat) return dinChat(account, b.chat, originOf(request));
  if (account !== "eu") return nu();
  const l = (Array.isArray(b?.clipuri) ? b.clipuri : [])
    .slice(0, 60)
    .map((x: { fisier?: unknown; la?: unknown }) => ({ fisier: String(x?.fisier ?? ""), la: Math.round(Number(x?.la)) }))
    .filter((x: { fisier: string; la: number }) => x.fisier && x.la > Date.now() - 60_000 && x.la < Date.now() + an);
  if (!l.length) return rau("Alege clipuri.");
  try {
    await adauga(account, l);
    return Response.json({ postari: await randul(account) });
  } catch (err) {
    console.error("Postări, adăugare:", err);
    return rau("Nu am putut pune clipurile la rând.", 502);
  }
}

/** { id, text, la, aproba, acum? } */
export async function PATCH(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return nu();
  const b = await request.json().catch(() => null);
  const text = typeof b?.text === "string" ? b.text.trim() : "";
  const la = b?.acum === true ? Date.now() : Math.round(Number(b?.la));
  if (typeof b?.id !== "string" || !Number.isFinite(la)) return rau("Lipsește postarea.");
  if (textRau(text)) return rau(textRau(text));
  if (b.aproba === true && b.acum !== true && (la < Date.now() + 30_000 || la > Date.now() + an)) return rau("Alege o oră care vine.");
  try {
    if (!(await salveaza(account, b.id, { text, la, aproba: b.aproba === true }, originOf(request)))) return rau("Postarea a plecat deja sau nu mai e.", 409);
    return Response.json({ postari: await randul(account) });
  } catch (err) {
    console.error("Postări, salvare:", err);
    return rau("Nu am putut salva. Mai încearcă.", 502);
  }
}

export async function DELETE(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return nu();
  if (!(await scoate(account, new URL(request.url).searchParams.get("id") ?? ""))) return rau("Tocmai pleacă, nu o mai pot opri.", 409);
  return Response.json({ postari: await randul(account) });
}
