import "server-only";
import { acordRetras } from "./acord";
import { loadChogni, saveChogni, trimiteApel } from "./chogni";
import { q } from "./d1";
import { saveOwn, type Conv } from "./memorie";
import { publishLater, sendPush } from "./push";
import { acelasiMemento, desprece } from "./tacere-reguli";

// Mementouri: „amintește-mi mâine la 9 să…”. QStash ne trezește la ora aia; atunci Fulger scrie în chat
// și trimite notificare. QStash ține cel mult 7 zile, așa că pentru mai târziu ne trezim și reprogramăm.
// „Sună-mă la 16:35 să…”: același memento, cu „suna”. La ora aia îl sună, dacă are Chogni pornit; altfel îi scrie.

export type Memento = { account: string; at: number; mesaj: string; conv: Conv; id?: string; suna?: boolean };

// Lista mementourilor care urmează, per cont (în baza de date, la „mementouri”): ca Fulger să știe
// ce a pus deja, să nu le pună de două ori și să poată spune omului ce are programat.
type Pus = { id: string; at: number; mesaj: string; conv: Conv; suna?: boolean };
async function lista(account: string): Promise<Pus[]> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'mementouri'", [account]).catch(() => []);
  try {
    const v = r ? (JSON.parse(r.value) as Pus[]) : [];
    return Array.isArray(v) ? v.filter((m) => m && typeof m.at === "number") : [];
  } catch {
    return [];
  }
}
const scrieLista = (account: string, l: Pus[]) =>
  q("INSERT INTO settings (account, key, value) VALUES (?, 'mementouri', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, JSON.stringify(l.slice(-50))]);

/** Mementourile care urmează (cele trecute de mai bine de o oră se scot). */
export async function mementouriCont(account: string): Promise<Pus[]> {
  return (await lista(account)).filter((m) => m.at > Date.now() - 3600_000).sort((a, b) => a.at - b.at);
}

// Fulger poate pune două mementouri deodată (din același mesaj): pe rând pentru fiecare cont, altfel al doilea ar scrie lista peste primul.
const laRand = new Map<string, Promise<unknown>>();

/** Pune mementoul, dacă nu e deja același la aceeași oră (±10 minute). Întoarce cel existent, dacă era.
 *  „suna” dat la unul care era deja pus îl schimbă pe cel pus (ex. „nu-mi scrie, sună-mă”). */
export function puneMemento(m: Memento, origin: string): Promise<{ deja: Pus | null; schimbat?: boolean }> {
  const eu = (laRand.get(m.account) ?? Promise.resolve()).catch(() => {}).then(() => pune(m, origin));
  laRand.set(m.account, eu);
  return eu.finally(() => {
    if (laRand.get(m.account) === eu) laRand.delete(m.account);
  });
}

async function pune(m: Memento, origin: string): Promise<{ deja: Pus | null; schimbat?: boolean }> {
  const l = await mementouriCont(m.account);
  const deja = l.find((x) => Math.abs(x.at - m.at) <= 10 * 60_000 && acelasiMemento(x.mesaj, m.mesaj)) ?? null;
  if (deja) {
    if (m.suna === undefined || m.suna === !!deja.suna) return { deja };
    const nou = { ...deja, suna: m.suna };
    await scrieLista(m.account, l.map((x) => (x === deja ? nou : x)));
    return { deja: nou, schimbat: true };
  }
  const id = Math.random().toString(36).slice(2, 10);
  await programeazaMemento({ ...m, id }, origin);
  await scrieLista(m.account, [...l, { id, at: m.at, mesaj: m.mesaj, conv: m.conv, ...(m.suna ? { suna: true } : {}) }]);
  return { deja: null };
}

const MAX_DELAY = 7 * 24 * 3600 - 120;
export const MAX_MEMENTO_ZILE = 60;

export async function programeazaMemento(m: Memento, origin: string) {
  const delay = Math.min(MAX_DELAY, Math.max(5, (m.at - Date.now()) / 1000));
  await publishLater(`${origin}/api/fulger/memento`, m, delay);
}

/** Trezirea: dacă nu e încă ora (memento peste 7 zile), mai așteaptă; altfel scrie și trimite notificarea. */
export async function trimiteMemento(m: Memento, origin: string): Promise<string> {
  if (m.at - Date.now() > 90_000) {
    await programeazaMemento(m, origin);
    return "amânat";
  }
  // Același memento pus de mai multe ori (înainte de lista de mai sus): îl trimitem o singură dată.
  const l = await lista(m.account);
  if (m.id && l.length && !l.some((x) => x.id === m.id)) return "scos";
  const s = await loadChogni(m.account);
  // Într-un singur pas (scrie doar dacă nu e deja cam ora asta, cu același text): copiile vin în aceeași secundă,
  // deci „întâi citesc, apoi scriu” le lăsa pe toate. Două mementouri diferite la aceeași oră trec amândouă.
  const semn = `${m.at}|${desprece(m.mesaj).join(" ").slice(0, 200)}`;
  const luat = await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'memento_trimis', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value WHERE ABS(CAST(settings.value AS INTEGER) - CAST(excluded.value AS INTEGER)) > 600000 OR (instr(settings.value, '|') > 0 AND substr(settings.value, instr(settings.value, '|')) <> substr(excluded.value, instr(excluded.value, '|'))) RETURNING value",
    [m.account, semn],
  ).catch(() => null);
  if (luat && !luat.length) return "dublură";
  if (m.id) await scrieLista(m.account, l.filter((x) => x.id !== m.id)).catch(() => {});
  // Cum a rămas în listă: omul poate a schimbat între timp din „scrie-mi” în „sună-mă” (sau invers).
  const pus = l.find((x) => x.at === m.at && x.mesaj === m.mesaj);
  const suna = pus ? !!pus.suna : !!m.suna;
  try {
    await saveOwn(m.account, m.mesaj, "memento", m.conv);
  } catch (err) {
    // N-a intrat în chat: eliberăm semnul, ca încercarea următoare (o face QStash) să nu fie luată drept dublură.
    await q("DELETE FROM settings WHERE account = ? AND key = 'memento_trimis' AND value = ?", [m.account, semn]).catch(() => {});
    throw err;
  }
  if (!s.sub) return "fără notificări";
  // Cerut de om, deci la orice oră și chiar dacă apelurile din proprie inițiativă sunt oprite. Dar sună doar cu Chogni pornit.
  // Mesajul e deja în chat; dacă apelul nu poate pleca (fără minute, fără acord, eroare), primește notificarea obișnuită.
  if (suna && s.on && !(await acordRetras(m.account).catch(() => true)) && (await trimiteApel(m.account, s, motivApel(m.mesaj), m.conv, origin, true).catch(() => false))) return "sunat";
  const alive = await sendPush(s.sub, { title: "Fulger", body: m.mesaj.slice(0, 140), content: m.mesaj, at: Date.now(), conv: m.conv }, origin).catch((err) => {
    console.error("Memento push:", err);
    return true;
  });
  if (!alive) await saveChogni(m.account, { ...s, sub: null });
  return "trimis";
}

/** Cu ce începe la telefon: mesajul, cel mult 160 de litere, tăiat la un cuvânt întreg. */
export function motivApel(mesaj: string): string {
  const t = mesaj.replace(/\s+/g, " ").trim();
  if (t.length <= 160) return t;
  const c = t.slice(0, 159);
  return `${c.slice(0, Math.max(80, c.lastIndexOf(" ")))}…`;
}

/** Când e „cand”, scris de model (ISO cu fus orar). Întoarce eroarea pe înțelesul modelului. */
export function cand(text: string, now = Date.now()): number | string {
  const t = Date.parse(text);
  if (!Number.isFinite(t)) return "Ora nu e bună. Folosește ISO 8601 cu fus orar, ex. 2026-12-16T09:00:00+02:00.";
  if (t < now - 60_000) return "Ora asta a trecut deja. Întreabă omul când vrea.";
  if (t > now + MAX_MEMENTO_ZILE * 86400_000) return `Pot pune mementouri doar pe cel mult ${MAX_MEMENTO_ZILE} de zile înainte.`;
  return t;
}
