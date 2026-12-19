import { d1On } from "@/lib/d1";
import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import {
  aduVechi,
  BUCATA,
  citeste,
  curataDosar,
  curataNeterminate,
  folosit,
  incepeFisier,
  LIMITA,
  listaFisiere,
  mutaFisier,
  mutaMulte,
  puneBucata,
  redenumesteDosar,
  stergeMulte,
  terminaFisier,
  unFisier,
} from "@/lib/fisiere";

// Drive-ul adminului, ținut în baza de date. Urcarea merge în trei pași:
// POST { nou } → PUT ?id=&nr= (fiecare bucată, octeți simpli) → POST { gata }.

export const maxDuration = 300;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}
const nu = () => Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
const eroare = (e: unknown, status = 502) =>
  Response.json({ error: (e as Error)?.message || "Nu a mers. Mai încearcă o dată." }, { status });
const fara = () => Response.json({ error: "Baza de date nu e legată." }, { status: 503 });

const numeAntet = (s: string) =>
  encodeURIComponent(s).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Fără parametri: lista și cât loc e folosit. ?id=…: fișierul (?d=1 îl descarcă). Știe și bucăți (Range), pentru video. */
export async function GET(request: Request) {
  if (!(await admin(request))) return nu();
  if (!d1On()) return fara();
  const u = new URL(request.url);
  const id = u.searchParams.get("id");
  try {
    if (!id) {
      await aduVechi().catch(() => 0);
      await curataNeterminate().catch(() => {});
      const [fisiere, ocupat] = await Promise.all([listaFisiere(), folosit()]);
      return Response.json({ fisiere, ocupat, limita: LIMITA });
    }

    const f = await unFisier(id);
    if (!f) return Response.json({ error: "Fișierul nu mai există." }, { status: 404 });
    const antet: Record<string, string> = {
      "content-type": f.tip || "application/octet-stream",
      "content-disposition": `${u.searchParams.get("d") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${numeAntet(f.nume)}`,
      "accept-ranges": "bytes",
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    };
    const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
    if (m && f.marime > 0 && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : Math.max(0, f.marime - Number(m[2]));
      const end = m[1] && m[2] ? Math.min(Number(m[2]), f.marime - 1) : f.marime - 1;
      if (start >= f.marime || start > end)
        return new Response(null, { status: 416, headers: { "content-range": `bytes */${f.marime}` } });
      start = Math.max(0, start);
      return new Response(citeste(f, start, end), {
        status: 206,
        headers: { ...antet, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${f.marime}` },
      });
    }
    return new Response(citeste(f, 0, f.marime - 1), { headers: { ...antet, "content-length": String(f.marime) } });
  } catch (e) {
    return eroare(e);
  }
}

/** { nou: { nume, dosar, tip, marime } } începe o urcare; { gata: { id } } o încheie. */
export async function POST(request: Request) {
  if (!(await admin(request))) return nu();
  if (!d1On()) return fara();
  const body = (await request.json().catch(() => null)) as {
    nou?: { nume?: string; dosar?: string; tip?: string; marime?: number };
    gata?: { id?: string };
  } | null;
  try {
    if (body?.nou) {
      const n = body.nou;
      return Response.json(
        await incepeFisier(String(n.nume || "").trim(), curataDosar(n.dosar), String(n.tip || ""), Number(n.marime)),
      );
    }
    if (body?.gata?.id) return Response.json({ fisier: await terminaFisier(String(body.gata.id)) });
    return Response.json({ error: "Cerere goală." }, { status: 400 });
  } catch (e) {
    return eroare(e, 400);
  }
}

/** ?id=…&nr=…: o bucată din fișier, ca octeți simpli. */
export async function PUT(request: Request) {
  if (!(await admin(request))) return nu();
  if (!d1On()) return fara();
  const u = new URL(request.url);
  const id = u.searchParams.get("id") ?? "";
  const nr = Number(u.searchParams.get("nr"));
  try {
    const date = new Uint8Array(await request.arrayBuffer());
    if (date.byteLength > BUCATA) return Response.json({ error: "Bucată prea mare." }, { status: 413 });
    await puneBucata(id, nr, date);
    return Response.json({ ok: true });
  } catch (e) {
    return eroare(e, 400);
  }
}

const listaId = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length < 80).slice(0, 500) : [];

/** { id, dosar, nume? }: mută în alt dosar sau redenumește.
 *  { ids, dosar }: mută mai multe deodată. { dosarVechi, dosar }: redenumește un dosar. */
export async function PATCH(request: Request) {
  if (!(await admin(request))) return nu();
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (typeof b.dosarVechi === "string") {
      const nou = curataDosar(b.dosar);
      if (!nou) return Response.json({ error: "Scrie un nume pentru dosar." }, { status: 400 });
      await redenumesteDosar(b.dosarVechi, nou);
      return Response.json({ ok: true });
    }
    if (Array.isArray(b.ids)) {
      await mutaMulte(listaId(b.ids), curataDosar(b.dosar));
      return Response.json({ ok: true });
    }
  } catch (e) {
    return eroare(e);
  }
  const id = typeof b.id === "string" ? b.id : "";
  if (!id) return Response.json({ error: "Lipsește fișierul." }, { status: 400 });
  try {
    await mutaFisier(id, curataDosar(b.dosar), typeof b.nume === "string" ? b.nume.trim() : undefined);
    return Response.json({ ok: true });
  } catch (e) {
    return eroare(e);
  }
}

/** ?id=…: șterge fișierul de tot (și o urcare oprită la jumătate). Cu { ids } în corp: mai multe deodată. */
export async function DELETE(request: Request) {
  if (!(await admin(request))) return nu();
  const id = new URL(request.url).searchParams.get("id");
  const ids = id ? [id] : listaId(((await request.json().catch(() => ({}))) as { ids?: unknown }).ids);
  if (!ids.length) return Response.json({ error: "Lipsește fișierul." }, { status: 400 });
  try {
    await stergeMulte(ids);
    return Response.json({ ok: true });
  } catch (e) {
    return eroare(e);
  }
}
