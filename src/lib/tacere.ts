import "server-only";
import { q } from "./d1";
import { mementouriCont } from "./memento";
import { memoryOn, saveOwn, type Conv } from "./memorie";
import { cuDate, deAsteptat, type Asteapta, type Singur } from "./tacere-reguli";
import type { FulgerTurn } from "./fulger";

// Mesajele de după tăcere, partea cu baza de date: ce i-a scris deja Fulger singur (de oriunde: Chogni, mail, mementouri),
// când a scris omul ultima oară și păstrarea unui singur mesaj pregătit, nu două.

const SINGURE = "('nudge','chogni','mail','memento')";
const iso = (ms: number) => new Date(ms).toISOString();

export type Context = { asteapta: Asteapta | null; istoric: FulgerTurn[]; singur: Singur[]; mementouri: { at: number; mesaj: string }[] };

/** Tot ce trebuie știut înainte să se gândească dacă scrie. Dacă baza nu răspunde, rămâne doar ce știe aplicația. */
export async function contextTacere(account: string, conv: Conv, istoric: FulgerTurn[], o: { at: number; dinainte: boolean; faraRaspuns: number; minute: number }): Promise<Context> {
  const deLaAplicatie = o.at - o.minute * 60_000;
  let singur: Singur[] = [], ultimulOm = deLaAplicatie, mementouri: { at: number; mesaj: string }[] = [], ale: { content: string; at: number }[] = [];
  if (memoryOn()) {
    try {
      const [a, b, c, d] = await Promise.all([
        q<{ kind: string; conv: string; content: string; created_at: string }>(
          `SELECT kind, conv, substr(content, 1, 300) AS content, created_at FROM messages WHERE account = ? AND role = 'assistant' AND kind IN ${SINGURE} AND created_at > ? ORDER BY created_at DESC LIMIT 40`,
          [account, iso(o.at - 4 * 86_400_000)],
        ),
        q<{ t: string | null }>("SELECT MAX(created_at) AS t FROM messages WHERE account = ? AND role = 'user'", [account]),
        q<{ content: string; created_at: string }>("SELECT content, created_at FROM messages WHERE account = ? AND conv = ? AND role = 'user' ORDER BY id DESC LIMIT 60", [account, conv]),
        mementouriCont(account),
      ]);
      singur = a.map((m) => ({ kind: m.kind, conv: m.conv, content: m.content, at: Date.parse(m.created_at) }));
      ultimulOm = Math.max(deLaAplicatie, b[0]?.t ? Date.parse(b[0].t) : 0);
      ale = c.map((m) => ({ content: m.content, at: Date.parse(m.created_at) }));
      mementouri = d;
    } catch (err) {
      console.error("Tăcere:", err);
    }
  }
  return {
    asteapta: deAsteptat({ at: o.at, conv, dinainte: o.dinainte, singur, ultimulOm, mementouri: mementouri.map((m) => m.at), faraRaspuns: o.faraRaspuns }),
    istoric: cuDate(istoric, ale),
    singur,
    mementouri,
  };
}

/** Salvează mesajul și scoate ce era pregătit dinainte pentru același moment sau mai târziu: rămâne unul singur. */
export async function salveazaTacere(account: string, conv: Conv, mesaj: string, at: Date) {
  await saveOwn(account, mesaj, "nudge", conv, at);
  await q(
    "DELETE FROM messages WHERE account = ?1 AND conv = ?2 AND kind = 'nudge' AND created_at >= ?3 AND id < (SELECT MAX(id) FROM messages WHERE account = ?1 AND conv = ?2 AND kind = 'nudge' AND created_at >= ?3)",
    [account, conv, at.toISOString()],
  );
}

/** S-a gândit din nou și n-are de ce să scrie: ce pregătise pentru mai târziu nu mai apare. */
export async function scoatePregatit(account: string, conv: Conv, at: Date) {
  if (!memoryOn() || at.getTime() <= Date.now()) return;
  await q("DELETE FROM messages WHERE account = ? AND conv = ? AND kind = 'nudge' AND created_at >= ?", [account, conv, at.toISOString()]);
}
