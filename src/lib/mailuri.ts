import "server-only";
import { AccesPierdut, adrese, schimbaAdresa, type Adresa } from "./adrese";
import { gmailCauta, gmailCiteste, gmailNoi, type MailPe } from "./google";
import { imapCauta, imapCiteste, imapNoi } from "./imap";

// Mailurile omului, din toate adresele lui deodată, fie că sunt pe Gmail, fie pe serverul firmei. Doar citit.

/** Câte mailuri intră cel mult într-un răspuns, din toate adresele la un loc. */
const LA_UN_LOC = 40;
/** O adresă la care nu mai avem acces nu e încercată la fiecare 15 minute (serverul ne-ar putea bloca), ci la 6 ore. */
const REINCERCARE = 6 * 3600_000;

/** Intră pe o adresă și ține minte dacă ne mai lasă, ca omul să vadă în Conexiuni ce trebuie legat din nou. */
async function pe<T>(a: Adresa, fn: () => Promise<T>): Promise<T> {
  try {
    const r = await fn();
    if (a.err) await schimbaAdresa(a, { err: 0 }, a.cheie).catch((e) => console.error("Adrese:", e));
    return r;
  } catch (err) {
    if (err instanceof AccesPierdut) await schimbaAdresa(a, { err: Date.now() }, a.cheie).catch((e) => console.error("Adrese:", e));
    throw err;
  }
}

const rand = (a: Adresa, m: MailPe) => `id ${a.email}/${m.id} | ${m.cand} | de la ${m.de} | ${m.subiect}${m.necitit ? " | necitit" : ""}\n  ${m.fragment}`;
const spune = (err: unknown) => (err instanceof AccesPierdut ? err.message : "n-a răspuns acum");

const NIMIC_LEGAT = "Omul n-are nicio adresă de mail legată. O leagă din meniu › Conexiuni.";

/** Caută pe toate adresele (sau doar pe una). O adresă care nu răspunde nu le oprește pe celelalte. */
export async function cautaMail(account: string, text: string, cate?: number, adresa?: string): Promise<string> {
  const toate = await adrese(account);
  if (!toate.length) throw new Error(NIMIC_LEGAT);
  const v = adresa?.trim().toLowerCase();
  const chiar = toate.filter((a) => a.email === v);
  const alese = !v ? toate : chiar.length ? chiar : toate.filter((a) => a.email.includes(v));
  if (!alese.length) return `Adresa ${adresa} nu e legată. Legate: ${toate.map((a) => a.email).join(", ")}.`;
  const max = Math.min(Math.max(1, cate ?? (alese.length > 1 ? 5 : 10)), Math.floor(LA_UN_LOC / alese.length), 20);
  const gasite = await Promise.allSettled(alese.map((a) => pe(a, () => (a.fel === "gmail" ? gmailCauta : imapCauta)(a, text, max))));
  if (gasite.every((g) => g.status === "rejected")) throw new Error(alese.map((a, i) => `${a.email}: ${spune((gasite[i] as PromiseRejectedResult).reason)}`).join("\n"));
  return alese
    .map((a, i) => {
      const g = gasite[i];
      if (g.status === "rejected") {
        console.error("Mail, căutare:", a.fel, g.reason instanceof Error ? g.reason.message : g.reason);
        return `Pe ${a.email}: nu m-am putut uita (${spune(g.reason)})`;
      }
      return g.value.length ? `Pe ${a.email}:\n${g.value.map((m) => rand(a, m)).join("\n")}` : `Pe ${a.email}: niciun mail găsit.`;
    })
    .join("\n\n");
}

/** Un mail întreg, după id-ul din căutare: „adresa/număr”. */
export async function citesteMail(account: string, id: string): Promise<string> {
  const k = id.lastIndexOf("/");
  const email = id.slice(0, Math.max(0, k)).trim().toLowerCase();
  const a = (await adrese(account)).find((x) => x.email === email);
  if (!a) throw new Error("Id de mail greșit. Caută mailul din nou și folosește id-ul întreg, cum scrie în listă.");
  const nr = id.slice(k + 1).trim();
  return `Pe adresa: ${a.email}\n${await pe(a, () => (a.fel === "gmail" ? gmailCiteste : imapCiteste)(a, nr))}`;
}

export type MailNou = Pick<MailPe, "de" | "subiect" | "cand" | "fragment"> & { /** Id-ul întreg, ca în căutare. */ id: string; /** Pe ce adresă a venit; doar când omul are mai multe. */ pe?: string };

/** Cât mai încercăm să anunțăm același mail, dacă ceva nu merge. După aceea trecem mai departe. */
const MAI_INCERCAM = 3600_000;

/** Ce a venit nou pe adresele la care omul a pornit anunțurile. „vazute” ține minte până unde am ajuns: se cheamă după ce omul a fost anunțat,
 *  ca un mail să nu se piardă când ceva nu merge pe drum („greseala” = n-a mers). */
export async function mailuriNoi(account: string): Promise<{ noi: MailNou[]; vazute: (greseala?: boolean) => Promise<void> }> {
  const toate = await adrese(account);
  const acum = Date.now();
  const deVazut = toate.filter((a) => a.watch && (!a.err || acum - a.err > REINCERCARE));
  const r = await Promise.allSettled(
    deVazut.map((a) =>
      pe(a, async () => {
        if (a.fel === "gmail") return { noi: await gmailNoi(a, Math.max(a.lastCheck, acum - 6 * 3600_000)), pana: { lastCheck: acum } };
        const { noi, lastUid, uidv } = await imapNoi(a);
        return { noi, pana: { lastUid, uidv, lastCheck: acum } };
      }),
    ),
  );
  const noi: MailNou[] = [];
  const tine: { a: Adresa; pana: { lastUid?: number; uidv?: number; lastCheck: number }; goala: boolean }[] = [];
  r.forEach((x, i) => {
    const a = deVazut[i];
    if (x.status === "rejected") return console.error("Paza mail:", a.fel, x.reason instanceof Error ? x.reason.message : x.reason);
    tine.push({ a, pana: x.value.pana, goala: !x.value.noi.length });
    noi.push(...x.value.noi.map(({ id, de, subiect, cand, fragment }) => ({ id: `${a.email}/${id}`, de, subiect, cand, fragment, ...(toate.length > 1 ? { pe: a.email } : {}) })));
  });
  return {
    noi,
    vazute: async (greseala = false) => {
      await Promise.all(tine.filter((t) => !greseala || t.goala || acum - t.a.lastCheck > MAI_INCERCAM).map((t) => schimbaAdresa(t.a, t.pana, t.a.cheie)));
    },
  };
}
