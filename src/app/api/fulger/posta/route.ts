import { isOwnerEmail, sessionEmail } from "@/lib/auth";
import { ADRESE, citeste, cutii, eAdresa, eroareMail, lista, pornita, trimite, type Mail } from "@/lib/posta";

export const maxDuration = 60;

async function admin(request: Request) {
  const me = await sessionEmail(request.headers);
  return !!me && isOwnerEmail(me);
}
const nu = () => Response.json({ error: "Doar adminul poate face asta." }, { status: 403 });

/** Fără parametri: adresele și câte necitite are fiecare.
 *  ?a=contact: ultimele mailuri de acolo (?a=toate le adună pe toate).
 *  ?a=contact&uid=12: mailul întreg (îl marchează citit). */
export async function GET(request: Request) {
  if (!(await admin(request))) return nu();
  const u = new URL(request.url);
  const a = u.searchParams.get("a");
  try {
    if (!a) return Response.json({ cutii: await cutii() });
    if (a === "toate") {
      const toate = await Promise.all(ADRESE.filter(pornita).map((x) => lista(x, 20).catch(() => [] as Mail[])));
      return Response.json({ mailuri: toate.flat().sort((x, y) => y.data - x.data).slice(0, 60) });
    }
    if (!eAdresa(a)) return Response.json({ error: "Adresă necunoscută." }, { status: 400 });
    const uid = Number(u.searchParams.get("uid"));
    if (uid) {
      const m = await citeste(a, uid);
      return m ? Response.json({ mail: m }) : Response.json({ error: "Mailul nu mai există." }, { status: 404 });
    }
    return Response.json({ mailuri: await lista(a) });
  } catch (e) {
    return Response.json({ error: eroareMail(e) }, { status: 502 });
  }
}

/** Trimite (răspuns sau mail nou) de pe adresa aleasă. */
export async function POST(request: Request) {
  if (!(await admin(request))) return nu();
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const de = b.de;
  const catre = String(b.catre ?? "").trim();
  const subiect = String(b.subiect ?? "").trim().slice(0, 300);
  const text = String(b.text ?? "").slice(0, 50_000);
  if (!eAdresa(de)) return Response.json({ error: "Alege de pe ce adresă trimiți." }, { status: 400 });
  const lista = catre.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  if (!lista.length || lista.length > 20 || !lista.every((x) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(x)))
    return Response.json({ error: "Adresa la care trimiți nu e bună." }, { status: 400 });
  if (!text.trim()) return Response.json({ error: "Mailul e gol." }, { status: 400 });
  try {
    await trimite({
      de,
      catre: lista.join(", "),
      subiect: subiect || "(fără subiect)",
      text,
      inReplyTo: typeof b.inReplyTo === "string" ? b.inReplyTo.slice(0, 500) : undefined,
      references: typeof b.references === "string" ? b.references.slice(0, 4000) : undefined,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: eroareMail(e) }, { status: 502 });
  }
}
