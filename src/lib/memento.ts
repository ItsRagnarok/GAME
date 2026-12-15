import "server-only";
import { loadChogni, saveChogni } from "./chogni";
import { saveOwn, type Conv } from "./memorie";
import { publishLater, sendPush } from "./push";

// Mementouri: „amintește-mi mâine la 9 să…”. QStash ne trezește la ora aia; atunci Fulger scrie în chat
// și trimite notificare. QStash ține cel mult 7 zile, așa că pentru mai târziu ne trezim și reprogramăm.

export type Memento = { account: string; at: number; mesaj: string; conv: Conv };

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
