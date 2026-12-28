import { isOwnerEmail, readCookie, sessionEmail } from "@/lib/auth";
import { eRobot, noteazaVizita, type Semn } from "@/lib/vizite";

/** Semnul trimis de public/v.js. Răspunde mereu la fel, orice s-ar întâmpla: nu e treaba paginii dacă s-a notat. */
export async function POST(request: Request) {
  const gata = () => new Response(null, { status: 204 });
  try {
    const h = request.headers;
    const gazda = h.get("x-forwarded-host") ?? h.get("host") ?? "";
    const origine = h.get("origin");
    if (!origine || new URL(origine).host !== gazda) return gata();
    if (Number(h.get("content-length") ?? 0) > 2000 || eRobot(h) || readCookie(h, "fulger_al_meu") === "1") return gata();
    const t = await request.text();
    if (t.length > 2000) return gata();
    const eu = await sessionEmail(h);
    if (eu && isOwnerEmail(eu)) return gata();
    const d = JSON.parse(t) as Semn;
    if (d && typeof d === "object") await noteazaVizita(h, d);
  } catch (e) {
    console.error("Vizită:", e instanceof Error ? e.message : e);
  }
  return gata();
}
