import "server-only";
import { acordRetras } from "./acord";
import { cuScop } from "./consum";

// Nucleul de memorie: harta a ce știe Fulger despre om, pentru desenul cu particule.
// Verde = felul lui (stilul învățat, rămâne). Albastru = ce știe din conversații (pleacă odată cu ele).
// Harta e doar pentru desen: nu intră în instrucțiunile lui Fulger.

import { mapMemory, type NucleuMsg } from "./fulger";
import { CONVS, memoryOn, type Conv } from "./memorie";
import { q } from "./d1";
import { limbaCont, type Limba } from "./limba";
import { mailCaText } from "./mail-bloc";

export type NucleuItem = { id: string; fel: "p" | "c"; text: string; conv?: Conv; at: number };
export type Nucleu = { items: NucleuItem[]; legaturi: [string, string][]; lucrez: boolean };

type Cache = { sig: string; at: number; items: NucleuItem[]; legaturi: [string, string][]; lucru?: number; limba?: Limba; pEn?: Record<string, string> };

const KEY = "nucleu";
const ms = (iso: unknown) => {
  const t = Date.parse(String(iso ?? ""));
  return Number.isFinite(t) ? t : Date.now();
};
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

async function readCache(account: string): Promise<Cache | null> {
  const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, KEY]);
  try {
    return row ? (JSON.parse(row.value) as Cache) : null;
  } catch {
    return null;
  }
}

async function writeCache(account: string, c: Cache) {
  await q(
    "INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
    [account, KEY, JSON.stringify(c)],
  );
}

async function state(account: string) {
  const felul = await q<{ id: number; text: string; created_at: string }>(
    "SELECT id, text, created_at FROM memories WHERE account = ? ORDER BY created_at ASC LIMIT 80",
    [account],
  );
  const stats = await q<{ conv: string; n: number; last: number }>(
    "SELECT conv, count(*) AS n, max(id) AS last FROM messages WHERE account = ? GROUP BY conv",
    [account],
  );
  const per: Partial<Record<Conv, { n: number; last: number }>> = {};
  for (const s of stats) if ((CONVS as readonly string[]).includes(s.conv)) per[s.conv as Conv] = { n: Number(s.n), last: Number(s.last) };
  const sig = [felul.map((f) => f.id).join("."), CONVS.map((c) => `${c}:${per[c]?.n ?? 0}:${per[c]?.last ?? 0}`).join("|")].join("/");
  return { felul, per, sig };
}

/** Ce se desenează acum. Dacă s-a schimbat ceva în conversații, pornește refacerea hărții (apelantul o rulează după răspuns). */
export async function nucleu(account: string, doarDacaDeschis = false): Promise<{ out: Nucleu; refresh: (() => Promise<void>) | null }> {
  if (!memoryOn()) return { out: { items: [], legaturi: [], lucrez: false }, refresh: null };
  const [{ felul, per, sig: baza }, cache, limba] = await Promise.all([state(account), readCache(account), limbaCont(account)]);
  const sig = `${baza}/${limba}`;
  // Harta făcută în cealaltă limbă nu se arată: se reface imediat, fără să aștepte cele 30 de minute.
  const altaLimba = !!cache && (cache.limba ?? "ro") !== limba;
  // Din fundal (după un mesaj) pregătim harta doar pentru cine a deschis-o măcar o dată.
  if (doarDacaDeschis && !cache) return { out: { items: [], legaturi: [], lucrez: false }, refresh: null };
  const pEn = limba === "en" && !altaLimba ? (cache?.pEn ?? {}) : {};
  const pItems: NucleuItem[] = felul.map((f) => ({ id: `p${f.id}`, fel: "p", text: pEn[`p${f.id}`] || f.text, at: ms(f.created_at) }));
  const live = new Set(CONVS.filter((c) => (per[c]?.n ?? 0) > 0));
  const cItems = altaLimba ? [] : (cache?.items ?? []).filter((i) => i.fel === "c" && i.conv && live.has(i.conv));
  const items = [...pItems, ...cItems];
  const ids = new Set(items.map((i) => i.id));
  const legaturi = (cache?.legaturi ?? []).filter(([a, b]) => ids.has(a) && ids.has(b));

  const now = Date.now();
  const busy = !!cache?.lucru && now - cache.lucru < 150_000;
  // Se reface cel mult o dată la 30 de minute (fiecare refacere costă), nu la fiecare mesaj nou.
  const stale = !cache || altaLimba || (cache.sig !== sig && now - (cache.at || 0) > 30 * 60_000);
  // Engleză cu rânduri noi din felul lui, încă netraduse: refacem și pentru ele.
  const netradus = limba === "en" && !altaLimba && felul.some((f) => !pEn[`p${f.id}`]);
  const ceva = live.size > 0 || (limba === "en" && felul.length > 0);
  // Fără acordul pentru date, harta rămâne cum e: ca să o refacă, conversațiile ar pleca la furnizori.
  const needs = (stale || (netradus && now - (cache?.at || 0) > 30 * 60_000)) && ceva && !busy && !(await acordRetras(account));
  const out: Nucleu = { items, legaturi, lucrez: busy || needs };
  if (!needs) {
    // Nimic de citit în conversații: harta e doar felul lui.
    if (stale && live.size === 0 && !busy) await writeCache(account, { sig, at: now, items: [], legaturi: [], limba }).catch(() => {});
    return { out, refresh: null };
  }
  await writeCache(account, { ...(cache ?? { items: [], legaturi: [] }), sig: cache?.sig ?? "", at: cache?.at ?? 0, lucru: now });
  return { out, refresh: () => rebuild(account, sig, felul, limba) };
}

/** După un mesaj: dacă harta e veche, o reface acum, ca la deschidere să fie gata. */
export async function pregatesteNucleu(account: string) {
  const { refresh } = await nucleu(account, true);
  if (refresh) await refresh();
}

async function rebuild(account: string, sig: string, felul: { id: number; text: string }[], limba: Limba) {
  try {
    const rows: { id: number; conv: Conv; role: "user" | "assistant"; content: string; created_at: string }[] = [];
    for (const c of CONVS) {
      const r = await q<{ id: number; conv: Conv; role: "user" | "assistant"; content: string; created_at: string }>(
        "SELECT id, conv, role, content, created_at FROM messages WHERE account = ? AND conv = ? AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now') ORDER BY id DESC LIMIT 70",
        [account, c],
        8000,
      );
      rows.push(...r.reverse());
    }
    const msgs: NucleuMsg[] = rows.map((r, i) => ({ n: i + 1, conv: r.conv, role: r.role, content: mailCaText(r.content) }));
    const map = await cuScop(account, "Nucleu memorie", () => mapMemory(msgs, felul.map((f) => f.text), limba === "en"));
    if (!map) throw new Error("Harta memoriei n-a ieșit.");
    const seen = new Set<string>();
    const cIds: string[] = [];
    const items: NucleuItem[] = [];
    map.amintiri.slice(0, 30).forEach((a) => {
      const text = a.titlu.trim().slice(0, 120);
      const id = `c${hash(a.conv + text)}`;
      cIds.push(text && !seen.has(id) ? id : "");
      if (!text || seen.has(id)) return;
      seen.add(id);
      const src = rows[Math.round(a.mesaj) - 1];
      items.push({ id, fel: "c", text, conv: a.conv, at: src && src.conv === a.conv ? ms(src.created_at) : Date.now() });
    });
    const ref = (s: string) => {
      const m = /^([pc])(\d+)$/.exec(s.trim());
      if (!m) return "";
      const i = Number(m[2]);
      return m[1] === "p" ? (felul[i] ? `p${felul[i].id}` : "") : cIds[i] || "";
    };
    const pairs = new Set<string>();
    const legaturi: [string, string][] = [];
    for (const l of map.legaturi.slice(0, 40)) {
      const a = ref(l.a), b = ref(l.b);
      if (!a || !b || a === b) continue;
      const k = a < b ? `${a}~${b}` : `${b}~${a}`;
      if (pairs.has(k)) continue;
      pairs.add(k);
      legaturi.push([a, b]);
    }
    const pEn: Record<string, string> = {};
    if (limba === "en") felul.forEach((f, i) => {
      const t = map.felul_en[i]?.trim();
      if (t) pEn[`p${f.id}`] = t.slice(0, 160);
    });
    await writeCache(account, { sig, at: Date.now(), items, legaturi, limba, pEn });
    console.log(`Nucleu: ${items.length} amintiri din conversații, ${legaturi.length} legături`);
  } catch (err) {
    console.error("Nucleu:", err);
    // Lăsăm harta veche și mai încercăm la următoarea deschidere.
    const old = await readCache(account).catch(() => null);
    if (old) await writeCache(account, { ...old, lucru: undefined }).catch(() => {});
  }
}
