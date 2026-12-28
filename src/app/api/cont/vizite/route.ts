import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { citeste, ziLoc } from "@/lib/vizite";

/** Vizitele pentru admin (site și aplicație): ?zile=1|7|30 sau ?zi=AAAA-LL-ZZ. */
export async function GET(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul vede vizitele." }, { status: 403 });
  const p = new URL(request.url).searchParams;
  const zi = p.get("zi");
  const azi = ziLoc(Date.now());
  let a: string, b: string;
  if (zi) {
    if (!/^\d{4}-\d\d-\d\d$/.test(zi) || !Number.isFinite(Date.parse(zi))) return Response.json({ error: "Ziua nu e bună." }, { status: 400 });
    a = b = zi;
  } else {
    const n = [1, 7, 30].includes(Number(p.get("zile"))) ? Number(p.get("zile")) : 7;
    b = azi;
    a = new Date(Date.parse(`${azi}T12:00:00Z`) - (n - 1) * 86_400_000).toISOString().slice(0, 10);
  }
  try {
    return Response.json(await citeste(a, b), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("Vizite:", e);
    return Response.json({ error: "Nu am putut citi vizitele acum. Mai încearcă." }, { status: 502 });
  }
}
