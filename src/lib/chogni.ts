import "server-only";
import { createHash } from "node:crypto";
import { q } from "./d1";
import { chogniThink, type ChogniFel, type FulgerTurn } from "./fulger";
import { cleanProfile, type Profile } from "./fulger-profil";
import { memories, memoryText, saveOwn } from "./memorie";
import { isPushSub, qstashBase, sendPush, type PushSub } from "./push";

// Chogni: o dată pe zi, la ora aleasă de om, QStash îl trezește; recitește conversația din baza de date
// și, dacă are ceva bun, îți scrie în chat și primești notificare.

export type ChogniSetari = {
  on: boolean;
  /** „08:30”, ora României. */
  ora: string;
  /** Gol = toată conversația; altfel doar subiectul ăsta. */
  subiect: string;
  fel: ChogniFel;
};

type Stored = ChogniSetari & { sub?: PushSub | null; profile?: Profile };

export const CHOGNI_DEFAULT: ChogniSetari = { on: false, ora: "08:30", subiect: "", fel: "amandoua" };

const ORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function cleanSetari(raw: unknown): ChogniSetari {
  const r = (raw ?? {}) as Partial<ChogniSetari>;
  return {
    on: r.on === true,
    ora: typeof r.ora === "string" && ORA.test(r.ora) ? r.ora : CHOGNI_DEFAULT.ora,
    subiect: typeof r.subiect === "string" ? r.subiect.trim().slice(0, 120) : "",
    fel: r.fel === "idei" || r.fel === "intrebari" ? r.fel : "amandoua",
  };
}

export async function loadChogni(account: string): Promise<Stored> {
  const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'chogni'", [account]);
  if (!row) return { ...CHOGNI_DEFAULT };
  try {
    const v = JSON.parse(row.value);
    return { ...cleanSetari(v), sub: isPushSub(v.sub) ? v.sub : null, profile: v.profile ? cleanProfile(v.profile) : undefined };
  } catch {
    return { ...CHOGNI_DEFAULT };
  }
}

export async function saveChogni(account: string, s: Stored) {
  await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'chogni', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')",
    [account, JSON.stringify(s)],
  );
}

const scheduleId = (account: string) => `chogni-${createHash("sha256").update(account).digest("hex").slice(0, 24)}`;

/** Programează (sau oprește) trezirea zilnică în QStash. */
export async function scheduleChogni(account: string, s: ChogniSetari, destination: string) {
  const token = process.env.QSTASH_TOKEN;
  if (!token) throw new Error("Lipsește QSTASH_TOKEN.");
  const id = scheduleId(account);
  if (!s.on) {
    const r = await fetch(`${qstashBase()}/v2/schedules/${id}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
    if (!r.ok && r.status !== 404) throw new Error(`QStash ${r.status}`);
    return;
  }
  const [h, m] = s.ora.split(":").map(Number);
  const r = await fetch(`${qstashBase()}/v2/schedules/${destination}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "Upstash-Cron": `CRON_TZ=Europe/Bucharest ${m} ${h} * * *`,
      "Upstash-Schedule-Id": id,
      "Upstash-Retries": "1",
    },
    body: JSON.stringify({ account }),
  });
  if (!r.ok) throw new Error(`QStash ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

/** Conversația din baza de date, ca istoric pentru Claude (cu data la fiecare mesaj al omului). */
async function historyOf(account: string): Promise<FulgerTurn[]> {
  const rows = await q<{ role: "user" | "assistant"; content: string; created_at: string }>(
    "SELECT role, content, created_at FROM (SELECT id, role, content, created_at FROM messages WHERE account = ? ORDER BY id DESC LIMIT 160) ORDER BY id",
    [account],
    6000,
  );
  const out: FulgerTurn[] = [];
  for (const r of rows) {
    const when = new Date(r.created_at).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const content = r.role === "user" ? `[${when}] ${r.content}` : r.content;
    const last = out.at(-1);
    if (last && last.role === r.role) last.content += `\n\n${content}`;
    else out.push({ role: r.role, content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  // Claude vrea ca ultimul să fie al lui sau al omului; nota noastră e mesaj de om, deci istoria trebuie să se termine cu Fulger.
  if (out.at(-1)?.role === "user") out.push({ role: "assistant", content: "(nu i-am răspuns încă)" });
  return out;
}

/** O trezire: gândește, salvează în conversație, trimite notificarea. */
export async function runChogni(account: string, origin: string, opts: { push: boolean; force?: Partial<ChogniSetari> } = { push: true }) {
  const s = { ...(await loadChogni(account)), ...(opts.force ?? {}) };
  const history = await historyOf(account);
  if (!history.length) return { scrie: false, titlu: "", mesaj: "", motiv: "gol" as const };
  const d = await chogniThink(history, { subiect: s.subiect || undefined, fel: s.fel }, s.profile, memoryText(await memories(account)));
  if (!d.scrie) return { ...d, motiv: "nimic" as const };
  await saveOwn(account, d.mesaj, "chogni").catch((err) => console.error(err));
  if (opts.push && s.sub) {
    const alive = await sendPush(s.sub, { title: "Chogni", body: d.titlu || d.mesaj.slice(0, 140), content: d.mesaj, at: Date.now() }, origin).catch((err) => {
      console.error("Chogni push:", err);
      return true;
    });
    if (!alive) await saveChogni(account, { ...s, sub: null });
  }
  return { ...d, motiv: "ok" as const };
}
