import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import {
  adaugaFisier,
  curataDosar,
  legatura,
  listaFisiere,
  mutaFisier,
  PREFIX,
  stergeFisier,
  stocarePornita,
  unFisier,
} from "@/lib/fisiere";

export const maxDuration = 60;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}
const nu = () =>
  Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
const eroare = (e: unknown, status = 502) =>
  Response.json(
    { error: (e as Error)?.message || "Nu a mers. Mai încearcă o dată." },
    { status },
  );
const fara = () =>
  Response.json(
    { error: "Stocarea pentru fișiere nu e pornită încă." },
    { status: 503 },
  );

/** Fără parametri: lista fișierelor (cu legături de previzualizare pentru poze).
 *  ?id=…: trimite la fișier (?d=1 îl descarcă). */
export async function GET(request: Request) {
  if (!(await admin(request))) return nu();
  if (!stocarePornita()) return fara();
  const u = new URL(request.url);
  const id = u.searchParams.get("id");
  try {
    if (id) {
      const f = await unFisier(id);
      if (!f)
        return Response.json(
          { error: "Fișierul nu mai există." },
          { status: 404 },
        );
      return Response.redirect(
        await legatura(f.cale, u.searchParams.get("d") === "1"),
        302,
      );
    }
    const lista = await listaFisiere();
    const cuPoza = await Promise.all(
      lista.map(async (f) =>
        f.tip.startsWith("image/") && f.marime < 15_000_000
          ? { ...f, mic: await legatura(f.cale).catch(() => "") }
          : f,
      ),
    );
    return Response.json({ fisiere: cuPoza });
  } catch (e) {
    return eroare(e);
  }
}

/** Două feluri de cereri:
 *  - de la urcare (blob.generate-client-token): dă voie browserului să urce direct în stocare;
 *  - { gata: { cale, nume, dosar } }: trece în listă fișierul abia urcat. */
export async function POST(request: Request) {
  if (!stocarePornita()) return fara();
  const body = (await request.json().catch(() => null)) as
    | (HandleUploadBody & {
        gata?: { cale: string; nume: string; dosar: string };
      })
    | null;
  if (!body) return Response.json({ error: "Cerere goală." }, { status: 400 });

  if (body.gata) {
    if (!(await admin(request))) return nu();
    try {
      return Response.json({
        fisier: await adaugaFisier(
          String(body.gata.cale),
          String(body.gata.nume || ""),
          curataDosar(body.gata.dosar),
        ),
      });
    } catch (e) {
      return eroare(e, 400);
    }
  }

  if (!(await admin(request))) return nu();
  try {
    const r = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(PREFIX)) throw new Error("Cale greșită.");
        return { addRandomSuffix: true, maximumSizeInBytes: 5 * 1024 ** 3 };
      },
    });
    return Response.json(r);
  } catch (e) {
    return eroare(e, 400);
  }
}

/** { id, dosar, nume? }: mută în alt dosar sau redenumește. */
export async function PATCH(request: Request) {
  if (!(await admin(request))) return nu();
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof b.id === "string" ? b.id : "";
  if (!id)
    return Response.json({ error: "Lipsește fișierul." }, { status: 400 });
  try {
    await mutaFisier(
      id,
      curataDosar(b.dosar),
      typeof b.nume === "string" ? b.nume.trim() : undefined,
    );
    return Response.json({ ok: true });
  } catch (e) {
    return eroare(e);
  }
}

/** ?id=…: șterge fișierul de tot. */
export async function DELETE(request: Request) {
  if (!(await admin(request))) return nu();
  if (!stocarePornita()) return fara();
  const id = new URL(request.url).searchParams.get("id");
  if (!id)
    return Response.json({ error: "Lipsește fișierul." }, { status: 400 });
  try {
    await stergeFisier(id);
    return Response.json({ ok: true });
  } catch (e) {
    return eroare(e);
  }
}
