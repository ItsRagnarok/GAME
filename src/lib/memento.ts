import "server-only";
import { loadChogni, saveChogni } from "./chogni";
import { q } from "./d1";
import { saveOwn, type Conv } from "./memorie";
import { publishLater, sendPush } from "./push";

// Mementouri: „amintește-mi mâine la 9 să…”. QStash ne trezește la ora aia; atunci Fulger scrie în chat
// și trimite notificare. QStash ține cel mult 7 zile, așa că pentru mai târziu ne trezim și reprogramăm.

export type Memento = { account: string; at: number; mesaj: string; conv: Conv; id?: string };

// Lista mementourilor care urmează, per cont (în baza de date, la „mementouri”): ca Fulger să știe
// ce a pus deja, să nu le pună de două ori și să poată spune omului ce are programat.
type Pus = { id: string; at: number; mesaj: string; conv: Conv };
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

/** Pune mementoul, dacă nu e deja unul la aceeași oră (±10 minute). Întoarce cel existent, dacă era. */
export async function puneMemento(m: Memento, origin: string): Promise<{ deja: Pus | null }> {
  const l = await mementouriCont(m.account);
  const deja = l.find((x) => Math.abs(x.at - m.at) <= 10 * 60_000) ?? null;
  if (deja) return { deja };
  const id = Math.random().toString(36).slice(2, 10);
  await programeazaMemento({ ...m, id }, origin);
  await scrieLista(m.account, [...l, { id, at: m.at, mesaj: m.mesaj, conv: m.conv }]);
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
  // Într-un singur pas (scrie doar dacă nu e deja cam ora asta): copiile vin în aceeași secundă, deci „întâi citesc, apoi scriu” le lăsa pe toate.
  const luat = await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'memento_trimis', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value WHERE ABS(CAST(settings.value AS INTEGER) - CAST(excluded.value AS INTEGER)) > 600000 RETURNING value",
    [m.account, String(m.at)],
  ).catch(() => null);
  if (luat && !luat.length) return "dublură";
  if (m.id) await scrieLista(m.account, l.filter((x) => x.id !== m.id)).catch(() => {});
  await saveOwn(m.account, m.mesaj, "memento", m.conv);
  const s = await loadChogni(m.account);
  if (!s.sub) return "fără notificări";
  const alive = await sendPush(s.sub, { title: "Fulger", body: m.mesaj.slice(0, 140), content: m.mesaj, at: Date.now(), conv: m.conv }, origin).catch((err) => {
    console.error("Memento push:", err);
    return true;
  });
  if (!alive) await saveChogni(m.account, { ...s, sub: null });
  return "trimis";
}

/** Când e „cand”, scris de model (ISO cu fus orar). Întoarce eroarea pe înțelesul modelului. */
export function cand(text: string, now = Date.now()): number | string {
  const t = Date.parse(text);
  if (!Number.isFinite(t)) return "Ora nu e bună. Folosește ISO 8601 cu fus orar, ex. 2026-12-16T09:00:00+02:00.";
  if (t < now - 60_000) return "Ora asta a trecut deja. Întreabă omul când vrea.";
  if (t > now + MAX_MEMENTO_ZILE * 86400_000) return `Pot pune mementouri doar pe cel mult ${MAX_MEMENTO_ZILE} de zile înainte.`;
  return t;
}
