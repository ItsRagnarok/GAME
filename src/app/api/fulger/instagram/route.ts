import { cuScop } from "@/lib/consum";
import { mesajBuget, stareBuget } from "@/lib/buget";
import { rescriePostarea } from "@/lib/fulger";
import { poatePosta, scoateInsta, stareInsta } from "@/lib/instagram";
import { cinePosteaza } from "@/lib/instagram-cine";
import { refuzAcord } from "@/lib/acord";

export const maxDuration = 30;

/** Conexiuni › Instagram. permis: false = nu se vede deloc în aplicație. */
export async function GET(request: Request) {
  const account = await cinePosteaza(request);
  return Response.json(account ? { permis: true, ...(await stareInsta(account)) } : { permis: false }, { headers: { "cache-control": "no-store" } });
}
/** { poate }: comutatorul „Poate posta”. */
export async function PATCH(request: Request) {
  const account = await cinePosteaza(request);
  const b = await request.json().catch(() => null);
  if (!account || typeof b?.poate !== "boolean") return Response.json({ error: "Nu a mers." }, { status: 400 });
  await poatePosta(account, b.poate);
  return Response.json({ ok: true });
}
export async function DELETE(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return Response.json({ error: "Nu a mers." }, { status: 403 });
  await scoateInsta(account);
  return Response.json({ ok: true });
}
/** { text, cum: "scurt" | "vesel" }: butoanele din card. */
export async function POST(request: Request) {
  const account = await cinePosteaza(request);
  if (!account) return Response.json({ error: "Nu e pornit pe contul tău." }, { status: 403 });
  const b = await request.json().catch(() => null);
  const text = typeof b?.text === "string" ? b.text.trim().slice(0, 2200) : "";
  if (!text || (b?.cum !== "scurt" && b?.cum !== "vesel")) return Response.json({ error: "Nu a mers." }, { status: 400 });
  const nu = await refuzAcord(account);
  if (nu) return nu;
  const buget = await stareBuget(account, true);
  if (buget.peste) return Response.json({ error: mesajBuget(buget) }, { status: 429 });
  try {
    return Response.json({ text: await cuScop(account, "Postare", () => rescriePostarea(text, b.cum)) });
  } catch (err) {
    console.error("Postare, rescris:", err);
    return Response.json({ error: "N-a mers. Mai încearcă." }, { status: 502 });
  }
}
