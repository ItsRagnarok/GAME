import "server-only";
import { acordRetras } from "./acord";
import { conturiPazite } from "./adrese";
import { cuScop } from "./consum";
import { paidUntilFor } from "./abonament";
import { emailAllowed } from "./auth";
import { loadChogni, saveChogni } from "./chogni";
import { mailImportant } from "./fulger";
import { mailuriNoi } from "./mailuri";
import { saveOwn } from "./memorie";
import { qstashBase, sendPush } from "./push";

// Paza pe mail: la 15 minute QStash ne cheamă; pentru fiecare om care a pornit-o la vreo adresă,
// ne uităm la mailurile noi și, dacă e ceva important, Fulger îi scrie în chat și primește notificare.

export async function pornestePaza(origin: string) {
  const token = process.env.QSTASH_TOKEN;
  if (!token) return;
  const r = await fetch(`${qstashBase()}/v2/schedules/${origin}/api/fulger/google/verifica`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "Upstash-Cron": "*/15 * * * *",
      "Upstash-Schedule-Id": "fulger-gmail",
      "Upstash-Retries": "0",
    },
    body: "{}",
  });
  if (!r.ok) console.error("Paza mail:", r.status, (await r.text()).slice(0, 200));
}

const platit = async (account: string) => account === "eu" || emailAllowed(account) || (await paidUntilFor(account).catch(() => 1)) > Date.now();

/** Un om: tot ce i-a venit nou, de pe toate adresele, într-un singur mesaj (sau niciunul). */
async function unul(account: string, origin: string): Promise<string> {
  if (!(await platit(account))) return "neplătit";
  if (await acordRetras(account)) return "fără acord";
  const { noi, vazute } = await mailuriNoi(account);
  let d: Awaited<ReturnType<typeof mailImportant>> | null = null;
  /** Mesajul din chat; la sfârșit poate avea semnul din care chatul face butonul „Scrie-i un răspuns” (mail-bloc.ts). */
  let inChat = "";
  try {
    if (noi.length) d = await cuScop(account, "Paza mail", () => mailImportant(noi));
    if (d?.important) {
      inChat = d.raspunde ? `${d.mesaj}\n<raspunde la="${d.raspunde.la}" nume="${d.raspunde.nume}">` : d.mesaj;
      await saveOwn(account, inChat, "mail", "main");
    }
  } catch (err) {
    await vazute(true);
    throw err;
  }
  await vazute();
  if (!d) return "nimic";
  if (!d.important) return `${noi.length} fără importanță`;
  const s = await loadChogni(account);
  if (s.sub) {
    const alive = await sendPush(s.sub, { title: d.titlu || "Fulger · mail important", body: d.mesaj.slice(0, 140), content: inChat, at: Date.now(), conv: "main" }, origin).catch(() => true);
    if (!alive) await saveChogni(account, { ...s, sub: null });
  }
  return "anunțat";
}

/** Câți oameni verificăm deodată. */
const DEODATA = 5;

export async function paza(origin: string) {
  const conturi = await conturiPazite();
  const out: string[] = [];
  for (let i = 0; i < conturi.length; i += DEODATA)
    out.push(
      ...(await Promise.all(
        conturi.slice(i, i + DEODATA).map(async (account) => {
          try {
            return `${account.slice(0, 3)}…: ${await unul(account, origin)}`;
          } catch (err) {
            console.error("Paza mail", err);
            return `${account.slice(0, 3)}…: eroare`;
          }
        }),
      )),
    );
  return out.join("\n") || "nimeni";
}
