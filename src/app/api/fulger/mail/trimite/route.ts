import { after } from "next/server";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { cleanConv } from "@/lib/memorie";
import { adreseDeTrimis, cerereDin, opresteMail, stariMail, tineMail, trimiteMail } from "@/lib/trimite-mail";

export const maxDuration = 60;

const FARA_CACHE = { headers: { "cache-control": "no-store" } };
const NU_ACUM = "Nu merge acum. Mai încearcă puțin mai târziu.";

/** Ce s-a întâmplat cu mailurile scrise de Fulger într-o conversație, și de pe ce adrese poate trimite. */
export async function GET(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  try {
    const [stari, adrese] = await Promise.all([stariMail(account, cleanConv(new URL(request.url).searchParams.get("conv"))), adreseDeTrimis(account)]);
    // acum: ceasul nostru, ca telefonul să poată compara ce a schimbat el cu ce s-a schimbat de pe altul.
    return Response.json({ stari, adrese, acum: Date.now() }, FARA_CACHE);
  } catch (err) {
    console.error("Mailuri scrise:", err);
    return Response.json({ eroare: NU_ACUM }, { status: 503 });
  }
}

/**
 * O apăsare din card. fac: trimite (cu iar: true dacă nu e sigur că a plecat și vrea din nou), opreste, ciorna (l-a modificat sau l-a adus înapoi), renunta.
 * La „trimite” răspundem când a plecat (sau când l-a oprit): peste cel puțin 5 secunde. Dacă închide aplicația între timp, tot pleacă.
 */
export async function POST(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const b = await request.json().catch(() => null);
  const c = cerereDin(b, cleanConv(b?.conv));
  if (!c) return Response.json({ eroare: "Mailul nu mai e bun. Cere-i lui Fulger să-l scrie din nou." }, { status: 400 });
  const account = await accountOf(request.headers);
  try {
    const r =
      b.fac === "trimite"
        ? await trimiteMail(account, c, b.iar === true, (f) => after(f))
        : b.fac === "opreste"
          ? await opresteMail(account, c)
          : b.fac === "renunta" || b.fac === "ciorna"
            ? await tineMail(account, c, b.fac === "renunta" ? "renuntat" : "ciorna")
            : null;
    return r ? Response.json(r, FARA_CACHE) : Response.json({ eroare: "Ce să fac cu mailul?" }, { status: 400 });
  } catch (err) {
    console.error("Trimis mail:", err);
    return Response.json({ eroare: NU_ACUM }, { status: 503 });
  }
}
