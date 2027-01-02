import "server-only";
import { acordRetras } from "./acord";
import { cuScop } from "./consum";
import { q } from "./d1";
import { deCorectat, elibereazaStrans, incepeStrans, invataFisa, puneCorectate } from "./fisa";
import { scoateFapte, slefuiesteFapte } from "./fulger";
import { raspunsuri } from "./legatura";

// „Ce știe despre tine”, umplut singur: din mesajele omului (și din apeluri, care rămân tot ca mesaje) și din răspunsurile
// la întrebările din Nucleu. Merge după răspuns, cu modelul mic și doar cu ce e nou de data trecută, deci costă foarte puțin.

/** De la câte mesaje noi ale omului merită să ne uităm (un răspuns la o întrebare trece imediat). */
const DE_LA = 3;
/** Prima dată se uită și puțin în urmă. */
const IN_URMA = 120;

const text = (r: { role: string; content: string }) =>
  `${r.role === "user" ? "Omul" : "Fulger"}: ${r.content.replace(/<[^>]{0,200}>/g, " ").replace(/\s+/g, " ").trim().slice(0, r.role === "user" ? 600 : 160)}`;

export async function strangeFapte(account: string) {
  const t = await incepeStrans(account);
  if (!t) return;
  let gata: { vazut?: number; prov?: string[] } = {};
  try {
    if (t.singur) gata = await aduna(account, t);
    // Ce e nou (sau notat prost înainte) trece o dată prin corectură: omul citește rândurile astea pe ecran.
    const l = await deCorectat(account);
    if (l.length && !(await acordRetras(account))) {
      const d = await cuScop(account, "Ce știe despre om", () => slefuiesteFapte(l.map((x) => x.text)), { corectura: l.length });
      if (d) await puneCorectate(account, l, d);
    }
  } catch (err) {
    console.error("Ce știe despre om:", err);
  } finally {
    await elibereazaStrans(account, gata).catch((err) => console.error("Fișa, lacăt:", err));
  }
}

async function aduna(account: string, t: { stie: string[]; vazut?: number; prov?: string[] }): Promise<{ vazut?: number; prov?: string[] }> {
  const [randuri, toate] = await Promise.all([
    q<{ id: number; role: string; content: string }>("SELECT id, role, content FROM (SELECT id, role, content FROM messages WHERE account = ? AND id > ? AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY id DESC LIMIT ?) ORDER BY id", [account, t.vazut ?? 0, IN_URMA], 6000),
    raspunsuri(account),
  ]);
  const noi = toate.filter((r) => !t.prov?.includes(r.id));
  const aleLui = randuri.filter((r) => r.role === "user" && !/^\[a trimis (o poză|\d+ poze)\]$/.test(r.content.trim()));
  if ((!noi.length && aleLui.length < DE_LA) || (await acordRetras(account))) return {};
  const d = await cuScop(account, "Ce știe despre om", () =>
    scoateFapte(randuri.map(text).join("\n").slice(-16_000), noi.map((r) => `- ${r.q} ${r.text.replace(/\s+/g, " ").slice(0, 300)}`).join("\n"), t.stie),
  { mesaje: aleLui.length, intrebari: noi.length });
  if (!d) return {};
  if (d.fapte.length || d.scoate.length) await invataFisa(account, d.fapte, d.scoate, 12);
  return { vazut: randuri.length ? Number(randuri.at(-1)!.id) : t.vazut, prov: toate.map((r) => r.id) };
}
