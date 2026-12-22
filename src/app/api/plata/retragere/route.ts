import { after } from "next/server";
import { isSecure, paidUntilFor } from "@/lib/abonament";
import { session, sessionCookie, sessionValue } from "@/lib/auth";
import { cleanEmail, emailOk } from "@/lib/conturi";
import { limbaCont } from "@/lib/limba";
import { originOf } from "@/lib/push";
import { anunta, calcul, retrage, type Refuz, type Retragere } from "@/lib/retragere";
import { numeCurat, termenBani } from "@/lib/retragere-text";

const fara = { "cache-control": "no-store" };
/** Ce vede omul din retragerea lui. */
const vazut = (r: Retragere) => ({
  nume: r.nume,
  email: r.email,
  abonament: r.abonament,
  cand: r.cand,
  oprit: !!r.oprit,
  trimis: !!r.mail,
  inapoi: r.inapoi,
  moneda: r.moneda,
  termen: termenBani(r.cand),
});
const refuz = (r: Refuz) => Response.json({ motiv: r.motiv, pana: r.pana ?? 0 }, { status: 409, headers: fara });

/** Ecranul „Retragere din contract”: ce a plătit, câte zile a folosit și cât primește înapoi. */
export async function GET(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră din nou în cont." }, { status: 401, headers: fara });
  try {
    const c = await calcul(s.email.toLowerCase());
    if ("motiv" in c) return refuz(c);
    const { abonament, pornit, pana, moneda, platit, folosit, inapoi, zile, din } = c;
    return Response.json({ email: s.email, abonament, pornit, pana, moneda, platit, folosit, inapoi, zile, din }, { headers: fara });
  } catch (err) {
    console.error("Retragere:", err);
    return Response.json({ error: "Nu am putut citi abonamentul acum. Mai încearcă." }, { status: 502, headers: fara });
  }
}

/** „Confirmați retragerea”: oprește abonamentul, dă banii înapoi și trimite confirmarea pe email. */
export async function POST(request: Request) {
  const s = await session(request.headers);
  if (!s) return Response.json({ error: "Intră din nou în cont." }, { status: 401, headers: fara });
  const b = await request.json().catch(() => null);
  const nume = numeCurat(b?.nume);
  const email = cleanEmail(b?.email);
  if (!nume) return Response.json({ error: "Scrie-ți numele, doar cu litere.", camp: "nume" }, { status: 400, headers: fara });
  if (!emailOk(email)) return Response.json({ error: "Emailul nu e scris bine.", camp: "email" }, { status: 400, headers: fara });
  const cont = s.email.toLowerCase();
  try {
    const r = await retrage(cont, { nume, email, en: (await limbaCont(cont).catch(() => "ro")) === "en" }, originOf(request));
    if ("motiv" in r) return refuz(r);
    after(() => anunta(r));
    // accesul de acum (poate mai are zile pe noi sau abonament din App Store)
    const h = new Headers(fara);
    const noua = r.inchis ? { ...s, demo: false, paidUntil: await paidUntilFor(cont).catch(() => 0) } : null;
    if (noua && !s.nativ) h.set("set-cookie", await sessionCookie(noua, isSecure(request)));
    // aplicația nativă ține sesiunea în telefon, nu în cookie
    return Response.json({ ok: true, ...vazut(r), ...(noua && s.nativ ? { sesiune: await sessionValue(noua) } : {}) }, { headers: h });
  } catch (err) {
    console.error("Retragere:", err);
    return Response.json({ error: "Nu am putut trimite retragerea acum. Mai încearcă sau scrie-ne la contact@fulger.app." }, { status: 502, headers: fara });
  }
}
