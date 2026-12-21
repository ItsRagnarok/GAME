import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { istoricExamen, salveazaRunda, toateSituatiile, treceBucata, ultimulExamen, type Rezultat } from "@/lib/examen";

// Examenul lui Fulger, doar pentru admin. Pagina îl trece pe bucăți (câteva situații pe cerere),
// apoi trimite tot rezultatul să fie salvat.
export const maxDuration = 300;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}
const interzis = () => Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });

export async function GET(request: Request) {
  if (!(await admin(request))) return interzis();
  const [sit, istoric, ultim, ultimPro] = await Promise.all([toateSituatiile(), istoricExamen(), ultimulExamen(false), ultimulExamen(true)]);
  return Response.json({ situatii: sit.map((s) => ({ id: s.id, cat: s.cat, m: Array.isArray(s.m) ? s.m.at(-1) : s.m, c: s.c })), istoric, ultim, ultimPro });
}

/** O bucată: cel mult 8 situații deodată. */
export async function POST(request: Request) {
  if (!(await admin(request))) return interzis();
  const b = await request.json().catch(() => null);
  const ids = Array.isArray(b?.ids) ? b.ids.filter((x: unknown): x is string => typeof x === "string").slice(0, 8) : [];
  if (!ids.length) return Response.json({ error: "Lipsesc situațiile." }, { status: 400 });
  try {
    return Response.json({ rez: await treceBucata(ids, b?.pro === true) });
  } catch (err) {
    console.error("Examen:", err);
    return Response.json({ error: "Bucata asta n-a mers. Mai încearcă." }, { status: 502 });
  }
}

/** Salvează rezultatul întreg al examenului. */
export async function PUT(request: Request) {
  if (!(await admin(request))) return interzis();
  const b = await request.json().catch(() => null);
  const rez: Rezultat[] = Array.isArray(b?.rez)
    ? b.rez
        .filter((r: Partial<Rezultat>) => typeof r?.id === "string" && typeof r?.scor === "number")
        .map((r: Rezultat) => ({
          id: r.id,
          cat: r.cat,
          scor: Math.max(0, Math.min(100, r.scor)),
          raspuns: String(r.raspuns ?? ""),
          greseli: Array.isArray(r.greseli) ? r.greseli.map(String).slice(0, 5) : [],
          motiv: String(r.motiv ?? ""),
          ms: Number(r.ms) || 0,
        }))
    : [];
  if (!rez.length) return Response.json({ error: "Nu e nimic de salvat." }, { status: 400 });
  try {
    return Response.json({ runda: await salveazaRunda(rez, b?.pro === true) });
  } catch (err) {
    console.error("Examen, salvare:", err);
    return Response.json({ error: "Nu am putut salva rezultatul." }, { status: 502 });
  }
}
