import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { q } from "@/lib/d1";
import { adaugaInExamen, exemple, facExemplu, scoateExemplu, situatiiExtra } from "@/lib/examen";

// Din pagina „Note” a adminului: un răspuns notat devine exemplu sau intră în examen.

type Rand = { id: number; nota: number; intrebare: string; raspuns: string; context: string };
type Linie = { id: number; nota: number; intrebare: string; raspuns: string; model: string | null; pro: number };

/** Pentru aplicația nativă: aceleași date ca pagina „Note” (?f=slabe / ?f=bune). */
export async function GET(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const f = new URL(request.url).searchParams.get("f");
  const filtru = f === "slabe" ? " AND nota = -1" : f === "bune" ? " AND nota = 1" : "";
  // Doar răspunsurile cu text (omul a fost de acord), deja curățate de date personale, fără cont.
  const [randuri, ex, extra] = await Promise.all([
    q<Linie>(`SELECT rowid AS id, nota, intrebare, raspuns, model, pro FROM antrenare WHERE raspuns != ''${filtru} ORDER BY rowid DESC LIMIT 200`, [], 6000).catch(() => [] as Linie[]),
    exemple(),
    situatiiExtra(),
  ]);
  const exemplu = new Set(ex.map((e) => e.id));
  const examen = new Set(extra.map((s) => s.id));
  return Response.json(
    {
      exemple: ex.map((e) => ({ id: e.id, intrebare: e.intrebare, raspuns: e.raspuns })),
      randuri: randuri.map((r) => ({ ...r, pro: !!r.pro, eExemplu: exemplu.has(r.id), inExamen: examen.has(`nota-${r.id}`) })),
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const b = await request.json().catch(() => null);
  const id = Number(b?.id);
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Lipsește răspunsul." }, { status: 400 });
  try {
    if (b?.fel === "scoate-exemplu") {
      await scoateExemplu(id);
      return Response.json({ ok: true });
    }
    const r = (await q<Rand>("SELECT rowid AS id, nota, intrebare, raspuns, context FROM antrenare WHERE rowid = ?", [id]))[0];
    if (!r || !r.raspuns) return Response.json({ error: "Răspunsul ăsta nu are text (omul n-a dat acordul)." }, { status: 404 });
    if (b?.fel === "exemplu") {
      await facExemplu({ id, intrebare: r.intrebare, raspuns: r.raspuns, at: Date.now() });
      return Response.json({ ok: true });
    }
    if (b?.fel === "examen") {
      // Conversația de dinainte (ultimele mesaje, se termină cu întrebarea): om, Fulger, om... la rând.
      let ctx: { role?: string; content?: string }[] = [];
      try {
        ctx = JSON.parse(r.context || "[]");
      } catch {}
      const m: string[] = [];
      for (const t of ctx) {
        if (typeof t?.content !== "string" || (t.role !== "user" && t.role !== "assistant")) continue;
        const rol = m.length % 2 === 0 ? "user" : "assistant";
        if (!m.length && t.role !== "user") continue;
        if (t.role === rol) m.push(t.content);
        else m[m.length - 1] += `\n\n${t.content}`;
      }
      if (m.length % 2 === 0) m.push(r.intrebare);
      const c =
        r.nota === -1
          ? `Răspunde bine la ce cere omul, după regulile lui Fulger. Un om a notat slab răspunsul vechi de aici: «${r.raspuns.slice(0, 600)}». Răspunsul nou nu trebuie să repete aceeași greșeală.`
          : `Răspunde bine la ce cere omul, după regulile lui Fulger. Un om a notat bine răspunsul de aici: «${r.raspuns.slice(0, 600)}». Răspunsul nou trebuie să fie cel puțin la fel de bun.`;
      await adaugaInExamen({ id: `nota-${id}`, cat: "note", m: m.map((x) => x.slice(0, 2000)), c });
      return Response.json({ ok: true });
    }
    return Response.json({ error: "Nu știu ce să fac." }, { status: 400 });
  } catch (err) {
    console.error("Note:", err);
    return Response.json({ error: "Nu am putut salva acum." }, { status: 502 });
  }
}
