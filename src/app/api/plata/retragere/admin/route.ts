import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { originOf } from "@/lib/push";
import { anunta, rezolva } from "@/lib/retragere";

const DE_CE: Record<string, string> = {
  fara: "Contul nu există (poate și l-a șters) sau nu are abonament pe site. Caută emailul în Stripe.",
  pornit: "Abonamentul nu e încă oprit. Apasă întâi „Încearcă din nou”.",
  acum: "Se lucrează chiar acum la ea. Mai încearcă peste un minut.",
  apple: "Abonamentul e din App Store. Banii îi dă Apple.",
  oprit: "Abonamentul pentru care a trimis cererea e deja oprit.",
  trecut: "Cele 14 zile trecuseră când a trimis cererea.",
};

/** Din admin: confirmă o cerere venită de pe pagina fără cont, o închide sau reia o retragere blocată. */
export async function POST(request: Request) {
  const me = await sessionEmail(request.headers);
  if (!me || !isOwnerEmail(me)) return Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });
  const b = await request.json().catch(() => null);
  const ce = b?.ce;
  if (typeof b?.id !== "string" || !["confirma", "inchide", "reia"].includes(ce)) return Response.json({ error: "Cerere greșită." }, { status: 400 });
  try {
    const r = await rezolva(b.id, ce, originOf(request));
    if (!r) return Response.json({ error: "Nu mai găsesc cererea." }, { status: 404 });
    if ("motiv" in r) return Response.json({ error: DE_CE[r.motiv] }, { status: 409 });
    if (ce !== "inchide") await anunta(r);
    if (r.eroare) return Response.json({ error: r.eroare }, { status: 502 });
    if (r.stare === "lucru") return Response.json({ error: "S-a notat, dar nu s-a terminat încă. Se reia singură în câteva minute." }, { status: 502 });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Retragere, admin:", err);
    return Response.json({ error: "Nu a mers. Mai încearcă." }, { status: 502 });
  }
}
