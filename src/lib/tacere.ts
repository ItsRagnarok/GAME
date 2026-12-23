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

export type Context = {
  asteapta: Asteapta | null;
  istoric: FulgerTurn[];
  singur: Singur[];
  mementouri: { at: number; mesaj: string }[];
  /** Câte minute au trecut de când a scris omul ultima oară, de oriunde. */
  minute: number;
  /** Când a scris omul ultima oară, după baza de date (ms; 0 = nu se știe). */
  scrisLa: number;
};

/** Tot ce trebuie știut înainte să se gândească dacă scrie. */
export async function contextTacere(account: string, conv: Conv, istoric: FulgerTurn[], o: { at: number; faraRaspuns: number; minute: number }): Promise<Context> {
  const deLaAplicatie = o.at - o.minute * 60_000;
  const gol = { istoric, singur: [], mementouri: [], minute: o.minute, scrisLa: 0 };
  if (!memoryOn()) return { ...gol, asteapta: deAsteptat({ at: o.at, singur: [], ultimulSingur: 0, ultimulOm: deLaAplicatie, deLaAplicatie, mementouri: [], faraRaspuns: o.faraRaspuns }) };
  try {
    const [a, b, c, mementouri] = await Promise.all([
      q<{ kind: string; conv: string; content: string; created_at: string }>(
        `SELECT kind, conv, substr(content, 1, 300) AS content, created_at FROM messages WHERE account = ? AND role = 'assistant' AND kind IN ${SINGURE} AND created_at > ? ORDER BY created_at DESC LIMIT 40`,
        [account, iso(o.at - 4 * 86_400_000)],
      ),
      q<{ om: string | null; singur: string | null }>(
        "SELECT MAX(CASE WHEN role = 'user' THEN created_at END) AS om, MAX(CASE WHEN kind = 'nudge' THEN created_at END) AS singur FROM messages WHERE account = ?",
        [account],
      ),
      q<{ content: string; created_at: string }>("SELECT content, created_at FROM messages WHERE account = ? AND conv = ? AND role = 'user' ORDER BY id DESC LIMIT 60", [account, conv]),
      mementouriCont(account),
    ]);
    const singur = a.map((m) => ({ kind: m.kind, conv: m.conv, content: m.content, at: Date.parse(m.created_at) }));
    const scrisLa = b[0]?.om ? Date.parse(b[0].om) : 0;
    const ultimulOm = Math.max(deLaAplicatie, scrisLa);
    return {
      asteapta: deAsteptat({
        at: o.at,
        singur,
        ultimulSingur: b[0]?.singur ? Date.parse(b[0].singur) : 0,
        ultimulOm,
        deLaAplicatie,
        mementouri: mementouri.map((m) => m.at),
        faraRaspuns: o.faraRaspuns,
      }),
      istoric: cuDate(istoric, c.map((m) => ({ content: m.content, at: Date.parse(m.created_at) }))),
      singur,
      mementouri,
      minute: Math.max(0, (o.at - ultimulOm) / 60_000),
      scrisLa,
    };
  } catch (err) {
    // Fără bază nu se știe ce i-a mai scris: mai bine tace decât să scrie de două ori.
    console.error("Tăcere:", err);
    return { ...gol, asteapta: { motiv: "Nu am putut verifica acum.", minute: 30 } };
  }
}

/** A scris omul ceva după momentul ăsta, de pe orice dispozitiv? (dacă baza nu răspunde: nu se știe, deci nu) */
export async function aRevenit(account: string, dupa: number): Promise<boolean> {
  if (!memoryOn()) return false;
  const [r] = await q<{ n: number }>("SELECT COUNT(*) AS n FROM messages WHERE account = ? AND role = 'user' AND created_at > ?", [account, iso(dupa)]).catch(() => []);
  return Number(r?.n ?? 0) > 0;
}

/**
 * Salvează mesajul. Cel gândit dinainte (cu ora în viitor) nu se mai pune dacă omul a scris altceva cât se gândea,
 * iar ce era pregătit înaintea lui se scoate: rămâne unul singur.
 */
export async function salveazaTacere(account: string, conv: Conv, mesaj: string, at: Date, inceput?: { la: number; ultimul: string }) {
  if (!memoryOn() || !mesaj.trim()) return;
  if (at.getTime() <= Date.now() + 5000 || !inceput) return saveOwn(account, mesaj, "nudge", conv, at);
  await q(
    "INSERT INTO messages (account, conv, role, content, kind, created_at) SELECT ?1, ?2, 'assistant', ?3, 'nudge', ?4 WHERE NOT EXISTS (SELECT 1 FROM messages WHERE account = ?1 AND role = 'user' AND created_at > ?5 AND content <> ?6 AND content NOT LIKE '[a trimis%')",
    [account, conv, mesaj.slice(0, 8000), at.toISOString(), iso(inceput.la), inceput.ultimul.slice(0, 8000)],
  );
  await q(
    "DELETE FROM messages WHERE account = ?1 AND kind = 'nudge' AND created_at > ?2 AND id < (SELECT MAX(id) FROM messages WHERE account = ?1 AND kind = 'nudge' AND created_at > ?2)",
    [account, iso(Date.now())],
  );
}

/**
 * Se gândește din nou de la capăt: ce era pregătit pentru mai târziu, în orice conversație, nu mai e valabil.
 * (Telefonul își anulează singur notificarea; aici se scoate mesajul, ca să nu apară fără ea și să nu blocheze gândirea nouă.)
 */
export async function scoatePregatite(account: string) {
  if (!memoryOn()) return;
  await q("DELETE FROM messages WHERE account = ? AND kind = 'nudge' AND created_at > ?", [account, iso(Date.now())]);
}
