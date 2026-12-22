import "server-only";
import { acordRetras } from "./acord";
import { cuScop } from "./consum";
import { paidUntilFor } from "./abonament";
import { emailAllowed } from "./auth";
import { loadChogni, saveChogni } from "./chogni";
import { q } from "./d1";
import { mailImportant } from "./fulger";
import { mailuriNoi } from "./google";
import { imapNoi, imapPazite } from "./imap";
import { saveOwn } from "./memorie";
import { qstashBase, sendPush } from "./push";

// Paza pe Gmail: la 15 minute QStash ne cheamă; pentru fiecare om care a pornit-o,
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
  if (!r.ok) console.error("Paza Gmail:", r.status, (await r.text()).slice(0, 200));
}

const platit = async (account: string) => account === "eu" || emailAllowed(account) || (await paidUntilFor(account).catch(() => 1)) > Date.now();

async function unul(account: string, since: number, origin: string): Promise<string> {
  if (!(await platit(account))) return "neplătit";
  if (await acordRetras(account)) return "fără acord";
  const now = Date.now();
  await q("UPDATE google SET last_check = ? WHERE account = ?", [now, account]);
  let noi;
  try {
    noi = await mailuriNoi(account, Math.max(since, now - 6 * 3600_000));
  } catch (e) {
    // Cont Google fără Gmail (ex. firmă cu mailul pe alt server): nu mai încercăm; rămâne doar Calendarul.
    if (/Mail service not enabled/i.test(e instanceof Error ? e.message : "")) {
      await q("UPDATE google SET scopes = REPLACE(scopes, 'https://www.googleapis.com/auth/gmail.readonly', '') WHERE account = ?", [account]);
      return "fără Gmail";
    }
    throw e;
  }
  return anunta(account, noi, origin);
}

async function unulImap(account: string, origin: string): Promise<string> {
  if (!(await platit(account))) return "neplătit";
  if (await acordRetras(account)) return "fără acord";
  return anunta(account, await imapNoi(account), origin);
}

async function anunta(account: string, noi: { de: string; subiect: string; cand: string; fragment: string }[], origin: string): Promise<string> {
  if (!noi.length) return "nimic";
  const d = await cuScop(account, "Paza mail", () => mailImportant(noi));
  if (!d.important) return `${noi.length} fără importanță`;
  await saveOwn(account, d.mesaj, "mail", "main");
  const s = await loadChogni(account);
  if (s.sub) {
    const alive = await sendPush(s.sub, { title: d.titlu || "Fulger · mail important", body: d.mesaj.slice(0, 140), content: d.mesaj, at: Date.now(), conv: "main" }, origin).catch(() => true);
    if (!alive) await saveChogni(account, { ...s, sub: null });
  }
  return "anunțat";
}

export async function paza(origin: string) {
  const rows = await q<{ account: string; last_check: number }>("SELECT account, last_check FROM google WHERE watch = 1 AND scopes LIKE '%gmail%'");
  const out: string[] = [];
  for (const r of rows) {
    try {
      out.push(`${r.account.slice(0, 3)}…: ${await unul(r.account, Number(r.last_check) || 0, origin)}`);
    } catch (err) {
      console.error("Paza Gmail", err);
      out.push(`${r.account.slice(0, 3)}…: eroare`);
    }
  }
  for (const r of await imapPazite()) {
    try {
      out.push(`${r.account.slice(0, 3)}… mail: ${await unulImap(r.account, origin)}`);
    } catch (err) {
      console.error("Paza mail", err);
      out.push(`${r.account.slice(0, 3)}… mail: eroare`);
    }
  }
  return out.join("\n") || "nimeni";
}
