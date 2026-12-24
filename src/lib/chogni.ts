import "server-only";
import { acordRetras } from "./acord";
import { limbaCont, pentruModel } from "./limba";
import { cuScop } from "./consum";
import { deCeNuVorbeste, secundeRamase, stareBuget } from "./buget";
import { isPro } from "./conturi";
import { createHash } from "node:crypto";
import { q } from "./d1";
import { chogniThink, type ChogniFel, type FulgerTurn } from "./fulger";
import { cleanProfile, type Profile } from "./fulger-profil";
import { cleanConv, memories, memoryText, saveOwn, type Conv } from "./memorie";
import { curataSub, isPushSub, qstashBase, sendPush, sendPushCanal, type PushSub } from "./push";
import { convDin, esteConv, nrConv } from "./conversatii";
import { cuMailuriSpuse } from "./trimite-mail";

// Chogni: la ora aleasă de om (sau din câte în câte ore), QStash îl trezește; recitește conversația din baza de date
// și, dacă are ceva bun, îți scrie în chat și primești notificare.

export type ChogniSetari = {
  /** Comutatorul mare: fără el Fulger nu-ți scrie niciodată singur. */
  on: boolean;
  /** „ora” = o dată pe zi la ora aleasă; „interval” = din câte în câte ore. */
  mod: "ora" | "interval";
  /** „08:30”, ora României. */
  ora: string;
  /** La câte ore, în modul interval. */
  ore: number;
  /** Îți scrie și când taci: după câte secunde fără răspuns (0 = nu). */
  tacere: number;
  /** Gol = tot; altfel doar subiectul ăsta. */
  subiect: string;
  /** Ce conversație citește: „” = toate. */
  conv: "" | Conv;
  /** Unde scrie când citește tot (prima conversație care există). */
  scrieIn: Conv;
  fel: ChogniFel;
  /** Te poate suna el: doar când are ceva de spus, între 9 și 21, cel mult o dată pe zi. */
  suna: boolean;
};

type Stored = ChogniSetari & {
  sub?: PushSub | null;
  profile?: Profile;
  ultimulApel?: number;
  /** Trezirea e programată în QStash (Chogni e pornit din oficiu, programarea se face la prima vizită). */
  programat?: boolean;
  /** Pe ce adresă e programată trezirea; altă adresă (domeniul vechi) = se programează din nou. */
  programatPe?: string;
  /** Ultimul mesaj din conversație la ultima trezire: dacă nu s-a schimbat nimic, nu mai gândește degeaba. */
  ultimaSig?: string;
  ultimaRulare?: number;
};

/** Adresa la care bat trezirile programate acum. */
export const PROGRAMAT_PE = "www.fulger.app";

export const CHOGNI_DEFAULT: ChogniSetari = { on: true, mod: "interval", ora: "08:30", ore: 1, tacere: 600, subiect: "", conv: "", scrieIn: "main", fel: "amandoua", suna: false };
export const ORE = [1, 2, 3, 4, 6, 8, 12] as const;
export const TACERE = [0, 120, 600, 3600] as const;

const ORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function cleanSetari(raw: unknown): ChogniSetari {
  const r = (raw ?? {}) as Partial<ChogniSetari>;
  return {
    // Pornit din oficiu, pentru toți; omul îl poate opri.
    on: r.on !== false,
    mod: r.mod === "ora" ? "ora" : "interval",
    ora: typeof r.ora === "string" && ORA.test(r.ora) ? r.ora : CHOGNI_DEFAULT.ora,
    ore: (ORE as readonly number[]).includes(Number(r.ore)) ? Number(r.ore) : CHOGNI_DEFAULT.ore,
    tacere: (TACERE as readonly number[]).includes(Number(r.tacere)) ? Number(r.tacere) : CHOGNI_DEFAULT.tacere,
    subiect: typeof r.subiect === "string" ? r.subiect.trim().slice(0, 120) : "",
    conv: esteConv(r.conv) ? r.conv : "",
    scrieIn: cleanConv(r.scrieIn),
    fel: r.fel === "idei" || r.fel === "intrebari" ? r.fel : "amandoua",
    suna: r.suna === true,
  };
}

export async function loadChogni(account: string): Promise<Stored> {
  const [row] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'chogni'", [account]);
  if (!row) return { ...CHOGNI_DEFAULT };
  try {
    const v = JSON.parse(row.value);
    return {
      ...cleanSetari(v),
      sub: isPushSub(v.sub) ? v.sub : null,
      profile: v.profile ? cleanProfile(v.profile) : undefined,
      ultimulApel: Number(v.ultimulApel) || 0,
      programat: v.programat === true && v.programatPe === PROGRAMAT_PE,
      programatPe: typeof v.programatPe === "string" ? v.programatPe : undefined,
      ultimaSig: typeof v.ultimaSig === "string" ? v.ultimaSig : undefined,
      ultimaRulare: Number(v.ultimaRulare) || 0,
    };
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

/** Cron-ul pentru QStash, în ora României. Intervalul pornește de acum: prima trezire e peste „ore” ore. */
function cronFor(s: ChogniSetari, now = new Date()): string {
  if (s.mod === "ora") {
    const [h, m] = s.ora.split(":").map(Number);
    return `${m} ${h} * * *`;
  }
  const ro = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Bucharest" }));
  const h0 = ro.getHours();
  const hours = [...new Set(Array.from({ length: Math.ceil(24 / s.ore) }, (_, k) => (h0 + k * s.ore) % 24))].sort((a, b) => a - b);
  // din oră în oră: doar ziua (8–22), noaptea nu are rost să se trezească
  return `${ro.getMinutes()} ${s.ore === 1 ? "8-22" : hours.join(",")} * * *`;
}

/** Programează (sau oprește) trezirea în QStash. */
export async function scheduleChogni(account: string, s: ChogniSetari, destination: string) {
  const token = process.env.QSTASH_TOKEN;
  if (!token) throw new Error("Lipsește QSTASH_TOKEN.");
  const id = scheduleId(account);
  if (!s.on) {
    const r = await fetch(`${qstashBase()}/v2/schedules/${id}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
    if (!r.ok && r.status !== 404) throw new Error(`QStash ${r.status}`);
    return;
  }
  const r = await fetch(`${qstashBase()}/v2/schedules/${destination}`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "Upstash-Cron": `CRON_TZ=Europe/Bucharest ${cronFor(s)}`,
      "Upstash-Schedule-Id": id,
      "Upstash-Retries": "1",
    },
    body: JSON.stringify({ account }),
  });
  if (!r.ok) throw new Error(`QStash ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

/** Chogni e pornit din oficiu: la prima vizită a omului îi programăm trezirea (o singură dată). */
export async function asiguraChogni(account: string, origin: string) {
  const s = await loadChogni(account);
  if (!s.on || s.programat) return;
  await scheduleChogni(account, s, `${origin}/api/fulger/chogni/trezire`);
  await saveChogni(account, { ...s, programat: true, programatPe: PROGRAMAT_PE });
}

/** Semnătura conversației: ultimul mesaj salvat. */
async function semnatura(account: string, conv: "" | Conv): Promise<string> {
  const [r] = await q<{ m: number | null; n: number }>(
    `SELECT MAX(id) AS m, COUNT(*) AS n FROM messages WHERE account = ?${conv ? " AND conv = ?" : ""}`,
    conv ? [account, conv] : [account],
  ).catch(() => []);
  return `${r?.m ?? 0}:${r?.n ?? 0}`;
}

/**
 * Conversația din baza de date, ca istoric pentru Claude (cu data la fiecare mesaj al omului).
 * Cu „conv” citește doar conversația aia; fără, pe amândouă, marcând-o pe a doua.
 */
async function historyOf(account: string, conv: "" | Conv): Promise<FulgerTurn[]> {
  const brute = await q<{ role: "user" | "assistant"; content: string; conv: string; created_at: string }>(
    `SELECT role, content, conv, created_at FROM (SELECT id, role, content, conv, created_at FROM messages WHERE account = ? AND created_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')${conv ? " AND conv = ?" : ""} ORDER BY id DESC LIMIT 80) ORDER BY id`,
    conv ? [account, conv] : [account],
    6000,
  );
  // Înainte să le scurtăm: la fiecare mail scris de el, dacă a plecat sau nu.
  const rows = await cuMailuriSpuse(account, brute);
  const two = !conv && new Set(rows.map((r) => r.conv)).size > 1;
  const out: FulgerTurn[] = [];
  for (const r of rows) {
    const when = new Date(r.created_at).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const text = r.content.length > 800 ? `${r.content.slice(0, 800)}…` : r.content;
    const content = r.role === "user" ? `[${when}${two ? ` · conversația ${nrConv(convDin(r.conv))}` : ""}] ${text}` : text;
    const last = out.at(-1);
    if (last && last.role === r.role) last.content += `\n\n${content}`;
    else out.push({ role: r.role, content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  // Claude vrea ca ultimul să fie al lui sau al omului; nota noastră e mesaj de om, deci istoria trebuie să se termine cu Fulger.
  if (out.at(-1)?.role === "user") out.push({ role: "assistant", content: "(nu i-am răspuns încă)" });
  return out;
}

/** Între 9 și 21, ora României: doar atunci are voie să sune. */
export function oreDeApel(now = new Date()) {
  const h = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", hour12: false }));
  return h >= 9 && h < 21;
}

/** Între 22 și 8, ora României. */
export function noapte(now = new Date()) {
  const h = Number(now.toLocaleString("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", hour12: false })) % 24;
  return h >= 22 || h < 8;
}

/** E chiar acum în aplicație (semn de viață în ultimele 2 minute)? Atunci îi scrie, nu-l sună. */
async function eInAplicatie(account: string) {
  const email = account === "eu" ? "admin@fulger.app" : account;
  const [u] = await q<{ last_seen: number }>("SELECT last_seen FROM users WHERE email = ?", [email]).catch(() => []);
  return !!u && Date.now() - Number(u.last_seen || 0) < 120_000;
}

/** Trimite „Fulger te sună”: telefonul arată ecranul de apel; dacă atingi, apelul pornește cu motivul ăsta.
 *  cerut: apelul la ora cerută de om („sună-mă la 16:35”). Nu ține locul apelului pe care îl dă Chogni singur,
 *  iar dacă n-a putut pleca întoarce false, ca să-i scriem măcar; altfel, pe ce cale a plecat. */
export async function trimiteApel(account: string, s: Stored, motiv: string, conv: Conv, origin: string, cerut = false) {
  if (!s.sub) return false;
  // Nu sună dacă omul n-a mai rămas cu minute de apel luna asta (sau, la cel cerut, dacă răspunzând ar primi o eroare).
  if (cerut) {
    if (await deCeNuVorbeste(account).catch(() => null)) return false;
  } else if (account !== "eu") {
    const m = await secundeRamase(account, await isPro(account).catch(() => false));
    if (m.ramas < 60 || m.deschis) return false;
  }
  const at = Date.now();
  const l = await sendPushCanal(s.sub, { title: "Fulger te sună", body: motiv, at, apel: motiv, conv }, origin).catch((err) => {
    console.error("Apel push:", err);
    return null;
  });
  const alive = l?.viu ?? true;
  const cum = cerut ? !!l?.viu && l.canal : alive;
  try {
    // Citit din nou: `s` e de dinainte de gândire, iar între timp telefonul poate și-a trimis alt abonament (ex. cu VoIP).
    const cur = await loadChogni(account);
    const acelasi = JSON.stringify(cur.sub) === JSON.stringify(s.sub);
    let sub = cur.sub;
    // Abonamentul mort se scoate doar dacă e tot cel la care am trimis; tokenul VoIP mort se scoate, notificările rămân.
    if (acelasi && !alive) sub = null;
    else if (acelasi && l?.voipMort && cur.sub && typeof (cur.sub as { apns?: unknown }).apns === "string") sub = curataSub({ ...(cur.sub as { apns: string; mut?: true }), voip: undefined });
    if (!cerut || sub !== cur.sub) await saveChogni(account, { ...cur, sub, ...(alive && !cerut ? { ultimulApel: at } : {}) });
  } catch (err) {
    // Telefonul sună deja: o scăpare a bazei de date nu înseamnă că apelul n-a plecat (altfel ar veni și notificarea, sau încă un apel).
    if (!cerut) throw err;
    console.error("Apel, după trimitere:", err);
  }
  return cum;
}

/** A scris sau a vorbit omul în ultimele 30 de minute, în oricare conversație? (Dacă baza de date nu răspunde: nu.) */
async function vorbitiAcum(account: string): Promise<boolean> {
  const [m] = await q<{ created_at: string }>("SELECT created_at FROM messages WHERE account = ? AND role = 'user' ORDER BY id DESC LIMIT 1", [account]).catch(() => []);
  const la = m ? Date.parse(m.created_at) : NaN;
  return Number.isFinite(la) && Date.now() - la < 30 * 60_000;
}

/** O trezire: gândește, salvează în conversație, trimite notificarea (sau te sună, dacă merită și ai voie). */
export async function runChogni(account: string, origin: string, opts: { push: boolean; force?: Partial<ChogniSetari> } = { push: true }) {
  const s = { ...(await loadChogni(account)), ...(opts.force ?? {}) };
  // Și-a retras acordul pentru date: conversația nu mai pleacă nicăieri. Trezirile rămân, ca să meargă singur dacă îl dă din nou.
  if (await acordRetras(account)) return { scrie: false, titlu: "", mesaj: "", motiv: "fără acord" as const, conv: s.conv || s.scrieIn };
  // Trezirea programată: dacă nu s-a scris nimic de la ultima trezire (nici omul, nici Fulger), nu mai gândește
  // degeaba (ar costa și ar ieși la fel). O dată pe zi tot se uită, ca să poată reveni cu ceva.
  if (opts.push && !opts.force) {
    const sig = await semnatura(account, s.conv);
    if (s.ultimaSig === sig && Date.now() - (s.ultimaRulare ?? 0) < 20 * 3600_000) return { scrie: false, titlu: "", mesaj: "", motiv: "gol" as const, conv: s.conv || s.scrieIn };
  }
  // Din câte în câte ore: noaptea (22–8) doarme, cum scrie pe ecranul lui. La ora fixă, omul a ales-o.
  if (opts.push && !opts.force && s.mod === "interval" && noapte()) return { scrie: false, titlu: "", mesaj: "", motiv: "doarme" as const, conv: s.conv || s.scrieIn };
  // Tocmai vorbiți: nu se bagă peste. Se uită la trezirea următoare (la ora fixă nu mai e alta azi, deci acolo nu așteaptă).
  if (opts.push && !opts.force && s.mod === "interval" && (await vorbitiAcum(account))) return { scrie: false, titlu: "", mesaj: "", motiv: "vorbiți" as const, conv: s.conv || s.scrieIn };
  const d0 = await gandeste(account, origin, s, opts);
  if (opts.push && !opts.force) {
    const cur = await loadChogni(account);
    await saveChogni(account, { ...cur, ultimaSig: await semnatura(account, s.conv), ultimaRulare: Date.now() }).catch(() => {});
  }
  return d0;
}

async function gandeste(account: string, origin: string, s: Stored, opts: { push: boolean; force?: Partial<ChogniSetari> }) {
  const history = (await stareBuget(account)).peste ? [] : await historyOf(account, s.conv);
  if (!history.length) return { scrie: false, titlu: "", mesaj: "", motiv: "gol" as const, conv: s.conv || s.scrieIn };
  const cand = s.mod === "interval" ? `din ${s.ore} în ${s.ore} ${s.ore === 1 ? "oră" : "ore"}` : `o dată pe zi, la ${s.ora}`;
  const memory = [s.profile?.invata === false ? "" : memoryText(await memories(account)), pentruModel(await limbaCont(account))].filter(Boolean).join("\n\n");
  const poateSuna = opts.push && s.suna && !!s.sub && oreDeApel() && Date.now() - (s.ultimulApel ?? 0) > 20 * 3600_000;
  const d = await cuScop(account, "Chogni", () => chogniThink(history, { subiect: s.subiect || undefined, fel: s.fel, cand, poateSuna }, s.profile, memory));
  const conv = s.conv || s.scrieIn;
  if (!d.scrie) return { ...d, motiv: "nimic" as const, conv };
  await saveOwn(account, d.mesaj, "chogni", conv).catch((err) => console.error(err));
  if (poateSuna && d.suna && d.motiv_apel && !(await eInAplicatie(account))) {
    await trimiteApel(account, s, d.motiv_apel, conv, origin);
    return { ...d, motiv: "apel" as const, conv };
  }
  if (opts.push && s.sub) {
    const alive = await sendPush(s.sub, { title: "Chogni", body: d.titlu || d.mesaj.slice(0, 140), content: d.mesaj, at: Date.now(), conv }, origin).catch((err) => {
      console.error("Chogni push:", err);
      return true;
    });
    if (!alive) await saveChogni(account, { ...s, sub: null });
  }
  return { ...d, motiv: "ok" as const, conv };
}

/** Pentru proba din admin: ce i-ar zice Fulger la telefon acum, pornind de la conversație (ca un apel Chogni adevărat). */
export async function motivDinChat(account: string, conv: Conv): Promise<string | null> {
  if (await acordRetras(account)) return null;
  const s = await loadChogni(account);
  const history = await historyOf(account, conv);
  if (!history.length) return null;
  const memory = s.profile?.invata === false ? "" : memoryText(await memories(account));
  const d = await cuScop(account, "Chogni (probă)", () => chogniThink(history, { subiect: s.subiect || undefined, fel: s.fel, poateSuna: true, proba: true }, s.profile, memory));
  return (d.motiv_apel || d.titlu || d.mesaj.split("\n")[0] || "").trim().slice(0, 160) || null;
}
