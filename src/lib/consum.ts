import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { q } from "./d1";

// Cât costă AI-ul lui Fulger: fiecare răspuns își notează costul (în dolari) în consum_ai,
// iar soldul îl scrie adminul din consolă. Rămas = sold scris − ce s-a consumat de atunci.

type Usage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation?: { ephemeral_1h_input_tokens?: number | null } | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
  speed?: string | null;
};

/** Prețul pe milion de tokeni: [intrare, ieșire, cât din intrare costă citirea din cache]. */
function pret(model: string, fast: boolean): [number, number, number] {
  const m = model.toLowerCase();
  if (m.includes("gemini-helium")) return [1.5, 7.5, 0.05];
  if (m.includes("opus-5-5")) return fast ? [8, 40, 0.05] : [4, 20, 0.05];
  if (m.includes("sonnet-5-5")) return [2, 10, 0.05];
  if (m.includes("sonnet-5")) return [2, 10, 0.1];
  if (m.includes("haiku-5-5")) return [0.1, 0.5, 0.1];
  if (m.includes("fable-5-2") || m.includes("mythos-5-2")) return fast ? [16, 80, 0.025] : [8, 40, 0.025];
  if (m.includes("fable") || m.includes("mythos")) return [10, 50, 0.1];
  if (m.includes("opus")) return fast ? [10, 50, 0.1] : [5, 25, 0.1];
  if (m.includes("sonnet-4")) return [3, 15, 0.1];
  if (m.includes("haiku")) return [1, 5, 0.1];
  return [2, 10, 0.1];
}

export function costUsd(model: string, u: Usage | null | undefined): number {
  if (!u) return 0;
  const [inp, out, cache] = pret(model, u.speed === "fast");
  const tok =
    (u.input_tokens ?? 0) * inp +
    // Scrierea în cache: 1.25x pentru 5 minute, 2x pentru o oră.
    Math.max(0, (u.cache_creation_input_tokens ?? 0) - (u.cache_creation?.ephemeral_1h_input_tokens ?? 0)) * inp * 1.25 +
    (u.cache_creation?.ephemeral_1h_input_tokens ?? 0) * inp * 2 +
    (u.cache_read_input_tokens ?? 0) * inp * cache +
    (u.output_tokens ?? 0) * out;
  return tok / 1_000_000 + (u.server_tool_use?.web_search_requests ?? 0) * 0.01;
}

/** Costul părții comune ținute pregătită (cald.ts): nu e al niciunui om, deci nu se numără la conturi. */
export const SISTEM = "sistem";
export const NUME_SISTEM = "Comun, pentru toți";

/** Cine cere și pentru ce: pus o dată în jurul apelului, citit când se notează costul. */
type Scop = { cine: string; ce: string; det: Record<string, unknown>; usd: number };
const scop = new AsyncLocalStorage<Scop>();
export const cuScop = <T>(cine: string, ce: string, fn: () => Promise<T>, det: Record<string, unknown> = {}): Promise<T> =>
  scop.run({ cine, ce, det: { ...det }, usd: 0 }, fn);
/** Ce face `fn` și cât a costat (în dolari), sub numele pus deja de cuScop. */
export async function cuCost<T>(fn: () => Promise<T>): Promise<{ r: T; usd: number }> {
  const s = scop.getStore();
  const aici: Scop = { cine: s?.cine ?? "necunoscut", ce: s?.ce ?? "Altceva", det: { ...s?.det }, usd: 0 };
  const r = await scop.run(aici, fn);
  return { r, usd: aici.usd };
}
/** Un detaliu în plus pentru măsurare (conversația, câte poze, câte mesaje în istoric...). */
export function detaliu(k: string, v: unknown) {
  const s = scop.getStore();
  if (s) s.det[k] = v;
}

/** Pe ce plan e contul: „pro” (Fulger Pro), „standard” (Fulger) sau nimic (atelier, necunoscut).
 * Ținut minte un minut, ca să nu întrebăm baza de date la fiecare apel. */
const planuri = new Map<string, { v: string | null; t: number }>();
const PROPRIETAR = ["admin@fulger.app", "admin@electrofield.ro"];
export async function planCont(cine: string | null | undefined): Promise<string | null> {
  if (!cine || (cine !== "eu" && !cine.includes("@"))) return null;
  const c = planuri.get(cine);
  if (c && Date.now() - c.t < 60_000) return c.v;
  const mail = cine === "eu" ? PROPRIETAR : [cine.toLowerCase()];
  const [r] = await q<{ p: number | null }>(`SELECT MAX(pro) AS p FROM users WHERE email IN (${mail.map(() => "?").join(",")})`, mail).catch(() => []);
  const v = r?.p === 1 ? "pro" : "standard";
  planuri.set(cine, { v, t: Date.now() });
  return v;
}
const planDin = async (cine: string, ce: string, det: Record<string, unknown>) =>
  det.plan === "pro" || det.plan === "standard" ? (det.plan as string) : / Pro$/.test(ce) ? "pro" : planCont(cine);

/** Ce mai știm despre un apel, în afară de tokeni: cât a durat, de ce s-a oprit, ce unelte a folosit. */
export type Extra = { ms?: number; stop?: string | null; [k: string]: unknown };

export async function noteazaCost(model: string, u: Usage | null | undefined, extra: Extra = {}) {
  const usd = costUsd(model, u);
  if (!(usd > 0) || !u) return;
  const s = scop.getStore();
  if (s) s.usd += usd;
  const tin = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const { ms, stop, ...rest } = extra;
  const det = { ...(s?.det ?? {}), ...rest, nou: u.input_tokens ?? 0 };
  const cine = s?.cine ?? "necunoscut";
  const ce = s?.ce ?? "Altceva";
  const plan = await planDin(cine, ce, det);
  await q(
    "INSERT INTO consum_ai (ts, usd, cine, ce, model, tin, tout, tcache, tscris, t1h, web, stop, ms, det, plan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      Date.now(), usd, cine, ce, u.speed === "fast" ? `${model} (rapid)` : model, tin, u.output_tokens ?? 0,
      u.cache_read_input_tokens ?? 0, u.cache_creation_input_tokens ?? 0, u.cache_creation?.ephemeral_1h_input_tokens ?? 0,
      u.server_tool_use?.web_search_requests ?? 0, stop ?? null, typeof ms === "number" ? Math.round(ms) : null, JSON.stringify(det), plan,
    ],
  ).catch((e) => console.error("Consum AI:", e));
}

/** Un eveniment fără cost de AI pe factura Anthropic (de exemplu un apel vocal pornit): doar ca să se numere. */
export async function noteazaEveniment(cine: string, ce: string, model: string, det: Record<string, unknown> = {}) {
  const plan = await planDin(cine, ce, det);
  await q("INSERT INTO consum_ai (ts, usd, cine, ce, model, tin, tout, tcache, det, plan) VALUES (?, 0, ?, ?, ?, 0, 0, 0, ?, ?)", [Date.now(), cine, ce, model, JSON.stringify(det), plan]).catch(
    (e) => console.error("Consum AI:", e),
  );
}

const pune = (k: string, v: string) => q("INSERT INTO setari (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [k, v]);

/** S-a terminat creditul: ținem minte când, ca adminul să vadă imediat. */
export const creditGol = () => pune("credit_gol", String(Date.now())).catch(() => {});

/** Adminul scrie soldul pe care îl vede acum în consolă. */
export async function scrieSold(usd: number) {
  await pune("credit_usd", String(usd));
  await pune("credit_ts", String(Date.now()));
}

/** Clientul de AI trece prin asta: notează costul răspunsurilor întregi și observă când se termină creditul. */
export const fetchCuConsum: typeof fetch = async (input, init) => {
  const t0 = Date.now();
  const res = await fetch(input, init);
  try {
    if (res.status === 400) {
      const t = await res.clone().text();
      if (/credit balance is too low/i.test(t)) await creditGol();
    } else if (res.ok && (res.headers.get("content-type") ?? "").includes("application/json") && /\/v1\/messages(\?|$)/.test(String(input instanceof Request ? input.url : input))) {
      const d = (await res.clone().json()) as { model?: string; usage?: Usage; stop_reason?: string | null };
      if (d?.model) await noteazaCost(d.model, d.usage, { ms: Date.now() - t0, stop: d.stop_reason });
    }
  } catch {}
  return res;
};

/** Miezul nopții (sau începutul lunii) la București, în ms. */
export function inceput(luna: boolean) {
  const now = new Date();
  const off = Date.parse(now.toLocaleString("en-US", { timeZone: "Europe/Bucharest" })) - Date.parse(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const l = new Date(now.getTime() + off);
  return Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), luna ? 1 : l.getUTCDate()) - off;
}

export type StareCredit = { sold: number | null; soldTs: number; dinSold: number; ramas: number | null; azi: number; luna: number; total: number; gol: boolean };

/** Ce trece prin Google se plătește acolo, deci nu scade din creditul de aici. */
export async function stareCredit(): Promise<StareCredit> {
  const [r] = await q<{ credit: string | null; credit_ts: string | null; gol: string | null; azi: number; luna: number; din: number; ultim: number | null; total: number }>(
    `SELECT
      (SELECT v FROM setari WHERE k = 'credit_usd') AS credit,
      (SELECT v FROM setari WHERE k = 'credit_ts') AS credit_ts,
      (SELECT v FROM setari WHERE k = 'credit_gol') AS gol,
      (SELECT COALESCE(SUM(usd), 0) FROM consum_ai WHERE ts >= ?) AS azi,
      (SELECT COALESCE(SUM(usd), 0) FROM consum_ai WHERE ts >= ?) AS luna,
      (SELECT COALESCE(SUM(usd), 0) FROM consum_ai WHERE COALESCE(model, '') NOT LIKE 'gemini%' AND ts >= COALESCE((SELECT CAST(v AS INTEGER) FROM setari WHERE k = 'credit_ts'), 0)) AS din,
      (SELECT MAX(ts) FROM consum_ai) AS ultim,
      (SELECT COALESCE(SUM(usd), 0) FROM consum_ai) AS total`,
    [inceput(false), inceput(true)],
    6000,
  );
  const sold = r?.credit != null ? Number(r.credit) : null;
  const soldTs = Number(r?.credit_ts) || 0;
  const golTs = Number(r?.gol) || 0;
  const dinSold = Number(r?.din) || 0;
  return {
    sold,
    soldTs,
    dinSold,
    ramas: sold == null ? null : Math.max(0, sold - dinSold),
    azi: Number(r?.azi) || 0,
    luna: Number(r?.luna) || 0,
    total: Number(r?.total) || 0,
    // gol dacă ultima eroare de credit e după ultimul răspuns bun și după ultimul sold scris
    gol: golTs > Math.max(Number(r?.ultim) || 0, soldTs),
  };
}

export type Voce = { folosit: number; limita: number; reset: number; plan: string } | { eroare: string };

/** Cât s-a folosit din creditele de voce luna asta. */
export async function stareVoce(): Promise<Voce> {
  const k = process.env.ELEVENLABS_API_KEY?.trim();
  if (!k) return { eroare: "Lipsește cheia pentru voce." };
  try {
    const res = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": k }, cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (res.status === 401 || res.status === 403) return { eroare: "Cheia de voce nu are voie să citească abonamentul. Pune-i permisiunea „User: Read” în ElevenLabs." };
    if (!res.ok) return { eroare: `Nu am putut întreba acum (${res.status}).` };
    const d = (await res.json()) as { character_count?: number; character_limit?: number; next_character_count_reset_unix?: number; tier?: string };
    return { folosit: d.character_count ?? 0, limita: d.character_limit ?? 0, reset: (d.next_character_count_reset_unix ?? 0) * 1000, plan: d.tier ?? "" };
  } catch {
    return { eroare: "Nu am putut întreba acum." };
  }
}

export type Grup = { cheie: string; usd: number; azi: number; n: number; tin: number; tout: number };
export type Apel = { ts: number; cine: string; ce: string; model: string; tin: number; tout: number; usd: number };
export type Consum = { perCine: Grup[]; perCe: Grup[]; perModel: Grup[]; perCineCe: (Grup & { ce: string })[]; perCineModel: (Grup & { ce: string })[]; ultimele: Apel[] };

/** Pe ce s-au dus banii în ultimele 30 de zile: pe oameni, pe funcții, pe modele, plus ultimele apeluri (ale oamenilor, fără partea comună). */
export async function stareConsum(): Promise<Consum> {
  const de = Date.now() - 30 * 86_400_000;
  const azi = inceput(false);
  const grup = (col: string, extra = "") =>
    q<Grup & { ce?: string }>(
      `SELECT COALESCE(${col}, 'necunoscut') AS cheie${extra ? `, COALESCE(${extra}, 'Altceva') AS ce` : ""}, SUM(usd) AS usd, SUM(CASE WHEN ts >= ? THEN usd ELSE 0 END) AS azi,
        COUNT(*) AS n, COALESCE(SUM(tin), 0) AS tin, COALESCE(SUM(tout), 0) AS tout
       FROM consum_ai WHERE ts >= ? GROUP BY 1${extra ? ", 2" : ""} ORDER BY usd DESC LIMIT 300`,
      [azi, de],
      6000,
    );
  const [perCine, perCe, perModel, perCineCe, perCineModel, ultimele] = await Promise.all([
    grup("cine"),
    grup("ce"),
    grup("model"),
    grup("cine", "ce") as Promise<(Grup & { ce: string })[]>,
    grup("cine", "model") as Promise<(Grup & { ce: string })[]>,
    q<Apel>("SELECT ts, COALESCE(cine, 'necunoscut') AS cine, COALESCE(ce, 'Altceva') AS ce, COALESCE(model, '?') AS model, COALESCE(tin, 0) AS tin, COALESCE(tout, 0) AS tout, usd FROM consum_ai WHERE COALESCE(cine, '') <> ? ORDER BY ts DESC LIMIT 25", [SISTEM], 6000),
  ]);
  return { perCine, perCe, perModel, perCineCe, perCineModel, ultimele };
}
