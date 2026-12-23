import "server-only";
import { q } from "./d1";
import { mementouriCont } from "./memento";
import { loadChogni } from "./chogni";
import { memoryOn, type Conv } from "./memorie";
import { candChogni, cuDate, deAsteptat, PAUZA_MS, type Asteapta, type Singur } from "./tacere-reguli";
import type { FulgerTurn } from "./fulger";

// Mesajele de după tăcere, partea cu baza de date: ce i-a scris deja Fulger singur (de oriunde: Chogni, mail, mementouri),
// când a scris omul ultima oară și păstrarea unui singur mesaj pregătit, nu două.

const SINGURE = "('nudge','chogni','mail','memento')";
const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Omul tocmai a trimis un mesaj sau a pornit un apel. Mesajul lui intră în bază abia după răspuns, iar apelul deloc:
 * fără semnul ăsta, un mesaj de după tăcere putea să iasă chiar cât i se răspundea.
 */
export async function noteazaScris(account: string) {
  if (!memoryOn()) return;
  await q("INSERT INTO settings (account, key, value) VALUES (?, 'scrie-acum', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, String(Date.now())]).catch((err) => console.error("Scrie acum:", err));
}
const SCRIS = "(SELECT CAST(value AS INTEGER) FROM settings WHERE account = ?1 AND key = 'scrie-acum')";

export type Context = {
  asteapta: Asteapta | null;
  istoric: FulgerTurn[];
  singur: Singur[];
  mementouri: { at: number; mesaj: string }[];
  /** Câte minute au trecut de când a scris omul ultima oară, de oriunde. */
  minute: number;
  /** Când a scris (sau a vorbit la telefon) omul ultima oară (ms). */
  ultimulOm: number;
  /** În bază nu e niciun mesaj al omului în conversația asta: a șters-o. */
  goala: boolean;
};

/** Tot ce trebuie știut înainte să se gândească dacă scrie. */
export async function contextTacere(account: string, conv: Conv, istoric: FulgerTurn[], o: { at: number; faraRaspuns: number; minute: number }): Promise<Context> {
  const deLaAplicatie = o.at - o.minute * 60_000;
  const gol = { istoric, singur: [], mementouri: [], minute: o.minute, ultimulOm: deLaAplicatie, goala: false };
  if (!memoryOn()) return { ...gol, asteapta: deAsteptat({ at: o.at, singur: [], ultimulSingur: 0, ultimulOm: deLaAplicatie, deLaAplicatie, mementouri: [], faraRaspuns: o.faraRaspuns }) };
  try {
    const [a, b, c, mementouri, chogni] = await Promise.all([
      q<{ kind: string; conv: string; content: string; created_at: string }>(
        `SELECT kind, conv, substr(content, 1, 300) AS content, created_at FROM messages WHERE account = ? AND role = 'assistant' AND kind IN ${SINGURE} AND created_at > ? ORDER BY created_at DESC LIMIT 40`,
        [account, iso(o.at - 4 * 86_400_000)],
      ),
      q<{ om: string | null; singur: string | null; scris: number | null }>(
        `SELECT MAX(CASE WHEN role = 'user' THEN created_at END) AS om, MAX(CASE WHEN kind = 'nudge' THEN created_at END) AS singur, ${SCRIS} AS scris FROM messages WHERE account = ?1`,
        [account],
      ),
      q<{ content: string; created_at: string }>("SELECT content, created_at FROM messages WHERE account = ? AND conv = ? AND role = 'user' ORDER BY id DESC LIMIT 60", [account, conv]),
      mementouriCont(account),
      loadChogni(account).catch(() => null),
    ]);
    const singur = a.map((m) => ({ kind: m.kind, conv: m.conv, content: m.content, at: Date.parse(m.created_at) }));
    const ultimulOm = Math.max(deLaAplicatie, b[0]?.om ? Date.parse(b[0].om) : 0, Number(b[0]?.scris) || 0);
    return {
      asteapta: deAsteptat({
        at: o.at,
        singur,
        ultimulSingur: b[0]?.singur ? Date.parse(b[0].singur) : 0,
        ultimulOm,
        deLaAplicatie,
        mementouri: mementouri.map((m) => m.at),
        faraRaspuns: o.faraRaspuns,
        chogni: chogni && candChogni(chogni, o.at),
      }),
      istoric: cuDate(istoric, c.map((m) => ({ content: m.content, at: Date.parse(m.created_at) }))),
      singur,
      mementouri,
      minute: Math.max(0, (o.at - ultimulOm) / 60_000),
      ultimulOm,
      goala: !c.length,
    };
  } catch (err) {
    // Fără bază nu se știe ce i-a mai scris: mai bine tace decât să scrie de două ori.
    console.error("Tăcere:", err);
    return { ...gol, asteapta: { motiv: "Nu am putut verifica acum.", minute: 30 } };
  }
}

/**
 * A scris (sau a sunat) omul după ce s-a programat trezirea, de pe orice dispozitiv? (dacă baza nu răspunde: nu se știe, deci nu)
 * La mesajele salvate se lasă 30 de secunde: răspunsul de la care pornește planul se salvează puțin după ce s-a terminat.
 */
export async function aRevenit(account: string, programat: number): Promise<boolean> {
  if (!memoryOn()) return false;
  const [r] = await q<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM messages WHERE account = ?1 AND role = 'user' AND created_at > ?2) + (COALESCE(${SCRIS}, 0) > ?3) AS n`,
    [account, iso(programat + 30_000), programat],
  ).catch(() => []);
  return Number(r?.n ?? 0) > 0;
}

/**
 * Salvează mesajul și spune dacă a intrat. Cel de acum intră doar dacă între timp nu i-a scris altcineva (altă trezire, site-ul, Chogni):
 * se verifică și se scrie într-un singur pas, ca două porniri în aceeași secundă să nu lase două mesaje. Cel gândit dinainte (cu ora în viitor) nu se mai pune dacă omul a scris altceva cât se gândea,
 * iar ce era pregătit înaintea lui se scoate: rămâne unul singur.
 */
export async function salveazaTacere(account: string, conv: Conv, mesaj: string, at: Date, ultimulOm: number, inceput?: { la: number; ultimul: string }): Promise<boolean> {
  if (!memoryOn()) return true;
  if (!mesaj.trim()) return false;
  if (at.getTime() <= Date.now() + 5000 || !inceput) {
    const pus = await q(
      `INSERT INTO messages (account, conv, role, content, kind) SELECT ?1, ?2, 'assistant', ?3, 'nudge' WHERE NOT EXISTS (SELECT 1 FROM messages WHERE account = ?1 AND ((kind = 'nudge' AND created_at > ?4) OR (kind IN ${SINGURE} AND created_at > ?5))) RETURNING id`,
      [account, conv, mesaj.slice(0, 8000), iso(ultimulOm), iso(at.getTime() - PAUZA_MS)],
    );
    return pus.length > 0;
  }
  // Mai multe trimise la rând se salvează fiecare pe rândul lui, dar pentru el sunt un singur mesaj: fiecare bucată e tot ce știa deja.
  const pus = await q(
    "INSERT INTO messages (account, conv, role, content, kind, created_at) SELECT ?1, ?2, 'assistant', ?3, 'nudge', ?4 WHERE NOT EXISTS (SELECT 1 FROM messages WHERE account = ?1 AND role = 'user' AND created_at > ?5 AND instr(char(10) || ?6 || char(10), char(10) || content || char(10)) = 0 AND content NOT LIKE '[a trimis%') RETURNING id",
    [account, conv, mesaj.slice(0, 8000), at.toISOString(), iso(inceput.la), inceput.ultimul.slice(0, 8000)],
  );
  if (!pus.length) return false;
  await q(
    "DELETE FROM messages WHERE account = ?1 AND kind = 'nudge' AND created_at > ?2 AND id < (SELECT MAX(id) FROM messages WHERE account = ?1 AND kind = 'nudge' AND created_at > ?2)",
    [account, iso(Date.now())],
  ).catch((err) => console.error(err));
  return true;
}

/**
 * Se gândește din nou de la capăt: ce era pregătit pentru mai târziu, în orice conversație, nu mai e valabil.
 * (Telefonul își anulează singur notificarea; aici se scoate mesajul, ca să nu apară fără ea și să nu blocheze gândirea nouă.)
 */
export async function scoatePregatite(account: string) {
  if (!memoryOn()) return;
  await q("DELETE FROM messages WHERE account = ? AND kind = 'nudge' AND created_at > ?", [account, iso(Date.now())]);
}
