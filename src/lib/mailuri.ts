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
    if (a.err) await schimbaAdresa(a, { err: 0 }).catch((e) => console.error("Adrese:", e));
    return r;
  } catch (err) {
    if (err instanceof AccesPierdut) await schimbaAdresa(a, { err: Date.now() }).catch((e) => console.error("Adrese:", e));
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
  const alese = v ? toate.filter((a) => a.email === v || a.email.includes(v)) : toate;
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

export type MailNou = Pick<MailPe, "de" | "subiect" | "cand" | "fragment"> & { /** Pe ce adresă a venit; doar când omul are mai multe. */ pe?: string };

/** Ce a venit nou pe adresele la care omul a pornit anunțurile. Fiecare mail iese o singură dată. */
export async function mailuriNoi(account: string): Promise<MailNou[]> {
  const toate = await adrese(account);
  const acum = Date.now();
  const deVazut = toate.filter((a) => a.watch && (!a.err || acum - a.err > REINCERCARE));
  const r = await Promise.allSettled(
    deVazut.map((a) =>
      pe(a, async () => {
        if (a.fel === "gmail") {
          const noi = await gmailNoi(a, Math.max(a.lastCheck, acum - 6 * 3600_000));
          await schimbaAdresa(a, { lastCheck: acum });
          return noi;
        }
        const { noi, lastUid } = await imapNoi(a);
        await schimbaAdresa(a, { lastUid, lastCheck: acum });
        return noi;
      }),
    ),
  );
  return r.flatMap((x, i) => {
    if (x.status === "rejected") {
      console.error("Paza mail:", deVazut[i].fel, x.reason instanceof Error ? x.reason.message : x.reason);
      return [];
    }
    return x.value.map(({ de, subiect, cand, fragment }) => ({ de, subiect, cand, fragment, ...(toate.length > 1 ? { pe: deVazut[i].email } : {}) }));
  });
}
