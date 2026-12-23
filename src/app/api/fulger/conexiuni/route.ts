import { connection } from "next/server";
import { adrese, MAX_ADRESE, paza, poateTrimite, schimbaAdresa, scoateAdresa } from "@/lib/adrese";
import { accountOf, fulgerAllowed } from "@/lib/auth";
import { connStatus } from "@/lib/conexiuni";
import { calendarul, googleOn, scoateCalendar, scoateGmail } from "@/lib/google";
import { imapOn } from "@/lib/imap";

const FARA_CACHE = { headers: { "cache-control": "no-store" } };

/**
 * Tot ce arată meniul „Conexiuni”: adresele de mail legate, calendarul și ce se poate lega. Nicio cheie.
 * „voie” = de pe adresa asta avem voie să trimitem (la Gmail o dă omul, la Google). „trimite” = o și face, după ce apasă el Trimite.
 * „expirat” = nu mai avem acces (parolă schimbată, acces scos): omul leagă din nou.
 */
export async function GET(request: Request) {
  await connection(); // se citește la fiecare cerere, nu la build: cheile se pot adăuga oricând
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  try {
    const [a, c] = await Promise.all([adrese(account), calendarul(account)]);
    return Response.json(
      {
        ...connStatus(),
        google: googleOn(),
        imap: imapOn(),
        max: MAX_ADRESE,
        adrese: a.map((x) => ({ email: x.email, fel: x.fel, paza: x.watch, trimite: poateTrimite(x), voie: x.voie, expirat: x.err > 0 })),
        calendarul: c && { email: c.email, expirat: c.expirat },
      },
      FARA_CACHE,
    );
  } catch (err) {
    // O listă goală ar arăta ca și cum nu e nimic legat: mai bine spunem că n-am putut citi.
    console.error("Conexiuni:", err);
    return Response.json({ error: "Nu am putut încărca conexiunile. Mai încearcă." }, { status: 503 });
  }
}

/** Pornește sau oprește, la o adresă, „spune-mi când vine un mail important” ({ email, paza }) sau „poate trimite mailuri” ({ email, trimite }). */
export async function PATCH(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const b = await request.json().catch(() => null);
  const a = (await adrese(await accountOf(request.headers))).find((x) => x.email === b?.email);
  if (!a) return Response.json({ error: "Adresa asta nu mai e conectată." }, { status: 404 });
  if (typeof b.trimite === "boolean") {
    if (b.trimite && !a.voie) return Response.json({ error: "Google trebuie să-mi dea voie întâi.", voie: true }, { status: 409 });
    await schimbaAdresa(a, { trimite: b.trimite });
  } else await schimbaAdresa(a, paza(a, b?.paza === true));
  return Response.json({ ok: true });
}

/** Deconectează o adresă ({ email }) sau calendarul ({ calendar: true }). Ștergem cheia și îi dăm înapoi lui Google accesul. */
export async function DELETE(request: Request) {
  if (!(await fulgerAllowed(request))) return new Response("Neautorizat", { status: 401 });
  const account = await accountOf(request.headers);
  const b = await request.json().catch(() => null);
  if (b?.calendar === true) {
    await scoateCalendar(account);
    return Response.json({ ok: true });
  }
  const a = (await adrese(account)).find((x) => x.email === b?.email);
  if (a) await (a.fel === "gmail" ? scoateGmail(a) : scoateAdresa(account, a.email));
  return Response.json({ ok: true });
}
