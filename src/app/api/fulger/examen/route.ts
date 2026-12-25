import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { felulRundei, istoricExamen, pregatesteExamen, salveazaRunda, toateSituatiile, treceBucata, ultimulExamen, type Rezultat } from "@/lib/examen";
import { eFel, type Fel } from "@/lib/fulger";
import { citestePornit, eCui, schimbaPornit } from "@/lib/variante";

// Examenul lui Fulger, doar pentru admin. Pagina îl trece pe bucăți (câteva situații pe cerere),
// apoi trimite tot rezultatul să fie salvat.
export const maxDuration = 300;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}
/** Aplicațiile mai vechi trimit doar `pro`; Pro de atunci e Pro V3.2. */
const felul = (b: { fel?: unknown; pro?: unknown } | null): Fel => (eFel(b?.fel) ? b.fel : b?.pro === true ? "v32" : "fulger");
const FELURI: Fel[] = ["fulger", "fulger-nou", "fulger-mic", "pro", "v32", "helium", "helium-atent"];
const interzis = () => Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });

export async function GET(request: Request) {
  if (!(await admin(request))) return interzis();
  const [sit, istoric, porn, ...ultime] = await Promise.all([toateSituatiile(), istoricExamen(), citestePornit().catch(() => null), ...FELURI.map((f) => ultimulExamen(f))]);
  const pe = Object.fromEntries(FELURI.map((f, i) => [f, ultime[i]])) as Record<Fel, (typeof ultime)[number]>;
  return Response.json({
    situatii: sit.map((s) => ({ id: s.id, cat: s.cat, m: Array.isArray(s.m) ? s.m.at(-1) : s.m, c: s.c })),
    istoric: istoric.map((r) => ({ ...r, fel: felulRundei(r) })),
    /** Ultimul examen al fiecărui fel de a răspunde. */
    ultime: pe,
    /** Cine are alegerea Pro / Pro V3.2 și Fulger cel nou; null: nu s-a putut citi acum. */
    pornit: porn,
    // pentru aplicațiile mai vechi
    ultim: pe.fulger,
    ultimPro: pe.v32,
  });
}

/** O bucată: cel mult 8 situații deodată. { pregateste: true, fel }: înaintea primei bucăți. */
export async function POST(request: Request) {
  if (!(await admin(request))) return interzis();
  const b = await request.json().catch(() => null);
  if (b?.pregateste === true) {
    // dacă nu merge, examenul merge oricum, doar că primele răspunsuri costă mai mult
    await pregatesteExamen(felul(b)).catch((err) => console.error("Examen, pregătire:", err));
    return Response.json({ ok: true });
  }
  const ids = Array.isArray(b?.ids) ? b.ids.filter((x: unknown): x is string => typeof x === "string").slice(0, 8) : [];
  if (!ids.length) return Response.json({ error: "Lipsesc situațiile." }, { status: 400 });
  try {
    return Response.json({ rez: await treceBucata(ids, felul(b)) });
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
          prim: Number(r.prim) || undefined,
          usd: Number(r.usd) || undefined,
        }))
    : [];
  if (!rez.length) return Response.json({ error: "Nu e nimic de salvat." }, { status: 400 });
  try {
    return Response.json({ runda: await salveazaRunda(rez, felul(b), Number(b.at) || undefined) });
  } catch (err) {
    console.error("Examen, salvare:", err);
    return Response.json({ error: "Nu am putut salva rezultatul." }, { status: 502 });
  }
}

/** Cine are alegerea Pro / Pro V3.2 („alegere”) și Fulger cel nou („standard”): { care, cui: "nimeni" | "eu" | "toti" }. */
export async function PATCH(request: Request) {
  if (!(await admin(request))) return interzis();
  const b = await request.json().catch(() => null);
  if ((b?.care !== "alegere" && b?.care !== "standard") || !eCui(b?.cui)) return Response.json({ error: "Lipsește ce schimb." }, { status: 400 });
  try {
    await schimbaPornit(b.care, b.cui);
    // s-a salvat: dacă recitirea nu merge, ecranul păstrează ce a ales
    return Response.json({ pornit: await citestePornit().catch(() => null) });
  } catch (err) {
    console.error("Variante, schimbare:", err);
    return Response.json({ error: "Nu am putut salva." }, { status: 502 });
  }
}
