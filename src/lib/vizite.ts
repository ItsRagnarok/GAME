import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { BLOG_NUME } from "./blog-adrese";
import { q } from "./d1";
import URMA from "./vizite-urma.json";

// Vizitele de pe site, fără cookie-uri și fără să păstrăm adresa omului: vizitatorul e o amprentă
// (adresă + browser + o sare care se schimbă în fiecare zi și nu se mai păstrează), bună doar pentru ziua aceea.
// Tabelele: vizite (o deschidere de pagină pe rând) și vizite_roboti (câte cereri pe zi, pe robot).
// Rândurile cu pag = '*platit' nu sunt pagini: o plată reușită.

export const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS vizite (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, ult INTEGER NOT NULL, zi TEXT NOT NULL, ora INTEGER NOT NULL, om TEXT NOT NULL, pag TEXT NOT NULL, sursa TEXT, camp TEXT, tara TEXT, oras TEXT, disp TEXT, sec INTEGER NOT NULL DEFAULT 0, gata INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS vizite_zi ON vizite (zi, om)",
  "CREATE INDEX IF NOT EXISTS vizite_ts ON vizite (ts)",
  "CREATE TABLE IF NOT EXISTS vizite_roboti (zi TEXT NOT NULL, nume TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (zi, nume))",
];

const TZ = "Europe/Bucharest";
export const ziLoc = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
const oraLoc = (ms: number) => Number(new Date(ms).toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }));
/** Cât le ținem. */
const TINE_ZILE = 365;
/** Cine are pagina deschisă dă semn din minut în minut. */
const ACUM_MS = 100_000;
/** De la atâtea pagini pe zi nu mai e om. */
const MAX_PE_ZI = 200;

// ---------- Ce vine de la pagină ----------

const PAGINI: Record<string, string> = { "/": "Prima pagină", "/en": "Prima pagină, în engleză", "/iphone": "Ghidul pentru iPhone", "/en/iphone": "Ghidul pentru iPhone, în engleză", "/login": "Intrarea", "/plata": "Plata", "/chat": "Aplicația (chatul)", "/blog": "Lista blogului", "/termeni": "Termeni", "/confidentialitate": "Confidențialitate", "/suport": "Suport" };
/** Adresa curată a paginii, sau null dacă nu o numărăm. */
export function pagina(p: unknown): string | null {
  if (typeof p !== "string" || p.length > 90) return null;
  const c = p === "/" ? p : p.replace(/\/+$/, "");
  return Object.hasOwn(PAGINI, c) || /^\/blog\/[a-z0-9-]{2,60}$/.test(c) ? c : null;
}
export const numePagina = (p: string) => PAGINI[p] ?? (p.startsWith("/blog/") ? `Blog: ${BLOG_NUME[p.slice(6)] ?? p.slice(6).replace(/-/g, " ")}` : p);

const GAZDE: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$|^com\.google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(facebook|fb|messenger)\.com$/, "Facebook"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(chatgpt|openai)\.com$/, "ChatGPT"],
  [/(^|\.)(duckduckgo|yahoo|ecosia|yandex)\.[a-z.]+$/, "Alt motor de căutare"],
];
const UTM: Record<string, string> = { ig: "Instagram", instagram: "Instagram", tiktok: "TikTok", tt: "TikTok", fb: "Facebook", facebook: "Facebook", google: "Google", youtube: "YouTube", yt: "YouTube", whatsapp: "WhatsApp" };
/** De unde a venit: eticheta din link, apoi aplicația în care s-a deschis, apoi site-ul de dinainte. */
export function sursa(d: { ref?: string; utm?: string; clic?: string }, ua: string): string {
  const u = (d.utm ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 30);
  if (u) return UTM[u] ?? u;
  if (d.clic === "tt" || /musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "TikTok";
  if (/Instagram/.test(ua)) return "Instagram";
  if (/FBAN|FBAV/.test(ua)) return "Facebook";
  let h = "";
  try {
    h = new URL(d.ref ?? "").hostname.toLowerCase();
  } catch {}
  if (h && !/(^|\.)fulger\.app$/.test(h)) {
    for (const [r, n] of GAZDE) if (r.test(h)) return n;
    return h.replace(/^www\./, "").slice(0, 60);
  }
  return d.clic === "g" ? "Google" : "Direct";
}

export const dispozitiv = (ua: string) => (/iPhone|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /iPad/.test(ua) ? "Tabletă" : "Calculator");

// Centre de date de unde vin roboți care se dau drept oameni. Cloudflare, Akamai și Fastly lipsesc: prin ei trec oameni adevărați (iCloud).
const CENTRE = new Set(["15169", "396982", "16509", "14618", "8075", "132203", "45090", "16276", "24940", "14061", "20473", "63949", "32934", "12876"]);
const ROBOT = /(?<!cu)bot\b|crawl|spider|slurp|preview|externalhit|headless|lighthouse|inspectiontool|curl|wget|python|go-http|java\/|node-fetch|undici|axios|okhttp|scrapy|scan|monitor|externalagent|claude-user|chatgpt-user|perplexity/i;
export const eRobot = (h: Headers) => {
  const ua = h.get("user-agent") ?? "";
  return !ua || ROBOT.test(ua) || CENTRE.has((h.get("x-vercel-ip-as-number") ?? "").replace(/^AS/i, ""));
};
export const roboticUa = (ua: string) => !ua || ROBOT.test(ua);
const NUME_ROBOT: [RegExp, string][] = [
  [/googlebot|google-inspectiontool|googleother|storebot-google/i, "Google"],
  [/bingbot|bingpreview/i, "Bing"],
  [/oai-searchbot|chatgpt-user|gptbot/i, "ChatGPT"],
  [/claude/i, "Claude"],
  [/perplexity/i, "Perplexity"],
  [/externalhit|meta-external|meta-webindexer|facebook/i, "Facebook și Instagram"],
  [/applebot/i, "Apple"],
];
export const numeRobot = (ua: string) => NUME_ROBOT.find(([r]) => r.test(ua))?.[1] ?? "Alți roboți";

// ---------- Sarea zilei și amprenta ----------

let sare: { zi: string; s: string } | null = null;
async function sareaZilei(zi: string): Promise<string> {
  if (sare?.zi === zi) return sare.s;
  const nou = JSON.stringify({ zi, s: randomBytes(16).toString("hex") });
  // Prima vizită a zilei pune sarea nouă peste cea veche; dacă vin două odată, rămâne prima.
  await q("INSERT INTO setari (k, v) VALUES ('vizite_sare', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v WHERE json_extract(setari.v, '$.zi') < json_extract(excluded.v, '$.zi')", [nou]);
  const [r] = await q<{ v: string }>("SELECT v FROM setari WHERE k = 'vizite_sare'");
  sare = JSON.parse(r.v) as { zi: string; s: string };
  if (r.v === nou) {
    const prag = ziLoc(Date.now() - TINE_ZILE * 86_400_000);
    await Promise.all([q("DELETE FROM vizite WHERE zi < ?", [prag]), q("DELETE FROM vizite_roboti WHERE zi < ?", [prag])]).catch((e) => console.error("Vizite vechi:", e));
  }
  return sare.s;
}
async function amprenta(h: Headers, zi: string) {
  const ip = h.get("x-real-ip") ?? (h.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return createHash("sha256").update(`${await sareaZilei(zi)}|${ip}|${h.get("user-agent") ?? ""}`).digest("hex").slice(0, 20);
}

const text = (s: string | null, n: number) => {
  if (!s) return null;
  try {
    return decodeURIComponent(s).replace(/[\u0000-\u001f<>]/g, "").slice(0, n) || null;
  } catch {
    return null;
  }
};

// ---------- Scrierea ----------

export type Semn = { i?: unknown; p?: unknown; r?: unknown; u?: unknown; c?: unknown; k?: unknown; s?: unknown; g?: unknown };

/** Un semn de la pagină: a deschis-o (p) sau cât a stat pe ea până acum (s; g = a plecat). */
export async function noteazaVizita(h: Headers, d: Semn) {
  if (typeof d.i !== "string" || !/^[a-z0-9]{12,24}$/.test(d.i)) return;
  const acum = Date.now();
  if (d.p === undefined) {
    const sec = Math.round(Number(d.s));
    if (!(sec >= 0)) return;
    await q("UPDATE vizite SET sec = MAX(sec, MIN(CAST(? AS INTEGER), 14400, (CAST(? AS INTEGER) - ts) / 1000 + 5)), ult = ?, gata = ? WHERE id = ? AND ts > ?", [sec, acum, acum, d.g ? 1 : 0, d.i, acum - 86_400_000]);
    return;
  }
  const pag = pagina(d.p);
  if (!pag) return;
  const zi = ziLoc(acum);
  const om = await amprenta(h, zi);
  const ua = h.get("user-agent") ?? "";
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  await q(
    `INSERT OR IGNORE INTO vizite (id, ts, ult, zi, ora, om, pag, sursa, camp, tara, oras, disp)
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT count(*) FROM vizite WHERE zi = ? AND om = ?) < CAST(? AS INTEGER)`,
    [d.i, acum, acum, zi, oraLoc(acum), om, pag, sursa({ ref: s(d.r, 500), utm: s(d.u, 60), clic: s(d.c, 4) }, ua), text(s(d.k, 80) ?? null, 40), (h.get("x-vercel-ip-country") ?? "").slice(0, 2) || null, text(h.get("x-vercel-ip-city"), 60), dispozitiv(ua), zi, om, MAX_PE_ZI],
  );
  // A trecut la altă pagină, iar plecarea de pe cea dinainte nu ne-a ajuns: o închidem noi, cu timpul dintre ele.
  // (Dacă o ține deschisă în altă filă, semnul ei de peste un minut o pornește la loc.)
  if (typeof d.r === "string" && /^https?:\/\/([a-z0-9-]+\.)*fulger\.(app|localhost)([:/]|$)/.test(d.r))
    await q("UPDATE vizite SET gata = 1, sec = MAX(sec, MIN(1800, (CAST(? AS INTEGER) - ts) / 1000)) WHERE id = (SELECT id FROM vizite WHERE zi = ? AND om = ? AND id <> ? ORDER BY ts DESC LIMIT 1) AND gata = 0", [acum, zi, om, d.i]);
}

/** O plată reușită (o singură dată pe cumpărare, oricâte verificări vin după). */
export async function noteazaPlata(cheie: string) {
  const acum = Date.now();
  const id = createHash("sha256").update(cheie).digest("hex").slice(0, 24);
  await q("INSERT OR IGNORE INTO vizite (id, ts, ult, zi, ora, om, pag, gata) VALUES (?, ?, ?, ?, ?, ?, '*platit', 1)", [`p${id}`, acum, acum, ziLoc(acum), oraLoc(acum), `p${id}`]).catch((e) => console.error("Vizite, plată:", e));
}

export const noteazaRobot = (ua: string) =>
  q("INSERT INTO vizite_roboti (zi, nume, n) VALUES (?, ?, 1) ON CONFLICT(zi, nume) DO UPDATE SET n = n + 1", [ziLoc(Date.now()), numeRobot(ua)]).catch((e) => console.error("Vizite, robot:", e));

// ---------- Citirea, pentru admin ----------

export type Nr = [string, number];
export type Vizita = { cand: number; oras: string | null; tara: string | null; disp: string; sursa: string; camp: string | null; pagini: string[]; sec: number; acum: boolean };
export type Vizite = {
  tot: number;
  acum: number;
  zile: { zi: string; n: number }[];
  drum: Nr[];
  surse: Nr[];
  pagini: { nume: string; n: number; sec: number }[];
  disp: Nr[];
  orase: Nr[];
  tari: Nr[];
  ore: number[];
  viz: Vizita[];
  roboti: Nr[];
  /** Prima zi numărată aici; dinainte avem doar totalurile recuperate. */
  dela: string | null;
  urma: typeof URMA;
};

const TARI = new Intl.DisplayNames(["ro"], { type: "region" });
export const numeTara = (c: string) => {
  try {
    return TARI.of(c) ?? c;
  } catch {
    return c;
  }
};
const top = (m: Map<string, number>, n: number): Nr[] => {
  const l = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ro"));
  const rest = l.slice(n).reduce((s, x) => s + x[1], 0);
  return rest ? [...l.slice(0, n), ["Altele", rest]] : l;
};

export async function citeste(a: string, b: string): Promise<Vizite> {
  const P = "zi BETWEEN ? AND ?";
  const pag = "substr(pag, 1, 1) = '/'";
  const [zile, prima, peg, ore, ultime, acum, roboti, conturi, platit, dela] = await Promise.all([
    q<{ zi: string; n: number }>(`SELECT zi, count(DISTINCT om) AS n FROM vizite WHERE ${P} AND ${pag} GROUP BY zi`, [a, b], 6000),
    q<{ sursa: string; disp: string; oras: string | null; tara: string | null; n: number }>(
      `SELECT sursa, disp, oras, tara, count(*) AS n FROM (SELECT sursa, disp, oras, tara, row_number() OVER (PARTITION BY zi, om ORDER BY ts, id) AS r FROM vizite WHERE ${P} AND ${pag}) WHERE r = 1 GROUP BY 1, 2, 3, 4`,
      [a, b],
      6000,
    ),
    q<{ pag: string; n: number; sec: number | null }>(`SELECT pag, count(DISTINCT zi || om) AS n, avg(CASE WHEN sec > 0 THEN sec END) AS sec FROM vizite WHERE ${P} GROUP BY pag`, [a, b], 6000),
    q<{ ora: number; n: number }>(`SELECT ora, count(DISTINCT zi || om) AS n FROM vizite WHERE ${P} AND ${pag} GROUP BY ora`, [a, b], 6000),
    q<{ zi: string; om: string; ts: number; ult: number; pag: string; sursa: string; camp: string | null; tara: string | null; oras: string | null; disp: string; sec: number; gata: number }>(
      `SELECT v.zi, v.om, v.ts, v.ult, v.pag, v.sursa, v.camp, v.tara, v.oras, v.disp, v.sec, v.gata FROM vizite v JOIN (SELECT zi, om, max(ts) AS m FROM vizite WHERE ${P} AND ${pag} GROUP BY zi, om ORDER BY m DESC LIMIT 30) u ON v.zi = u.zi AND v.om = u.om ORDER BY v.ts, v.id LIMIT 1500`,
      [a, b],
      6000,
    ),
    q<{ n: number }>("SELECT count(DISTINCT om) AS n FROM vizite WHERE ts > ? AND ult > ? AND gata = 0", [Date.now() - 86_400_000, Date.now() - ACUM_MS]),
    q<{ nume: string; n: number }>(`SELECT nume, sum(n) AS n FROM vizite_roboti WHERE ${P} GROUP BY nume`, [a, b]),
    q<{ created_at: string }>("SELECT created_at FROM users WHERE substr(created_at, 1, 10) BETWEEN date(?, '-1 day') AND ?", [a, b]),
    q<{ n: number }>(`SELECT count(*) AS n FROM vizite WHERE ${P} AND pag = '*platit'`, [a, b]),
    q<{ zi: string | null }>(`SELECT min(zi) AS zi FROM vizite WHERE ${pag}`),
  ]);

  const din = new Map(URMA.zile.map(([z, n]) => [z as string, n as number]));
  const prim = dela[0]?.zi ?? null;
  const vii = new Map(zile.map((r) => [r.zi, Number(r.n)]));
  const lista: { zi: string; n: number }[] = [];
  for (let t = Date.parse(`${a}T12:00:00Z`); t <= Date.parse(`${b}T12:00:00Z`); t += 86_400_000) {
    const z = new Date(t).toISOString().slice(0, 10);
    // În ziua pornirii avem și o parte recuperată: luăm numărul mai mare.
    lista.push({ zi: z, n: Math.max(vii.get(z) ?? 0, !prim || z <= prim ? din.get(z) ?? 0 : 0) });
  }

  const aduna = (cheie: (r: (typeof prima)[number]) => string) => {
    const m = new Map<string, number>();
    for (const r of prima) m.set(cheie(r), (m.get(cheie(r)) ?? 0) + Number(r.n));
    return m;
  };
  const pe = new Map(peg.map((r) => [r.pag, Number(r.n)]));
  const o = Array.from({ length: 24 }, () => 0);
  for (const r of ore) o[r.ora] = Number(r.n);

  const grup = new Map<string, Vizita>();
  for (const r of ultime) {
    if (!r.pag.startsWith("/")) continue;
    const k = r.zi + r.om;
    const v = grup.get(k) ?? { cand: 0, oras: r.oras, tara: r.tara && r.tara !== "RO" ? numeTara(r.tara) : null, disp: r.disp, sursa: r.sursa, camp: r.camp, pagini: [], sec: 0, acum: false };
    v.cand = Math.max(v.cand, r.ts);
    const n = numePagina(r.pag);
    if (v.pagini.at(-1) !== n && v.pagini.length < 12) v.pagini.push(n);
    v.sec += r.sec;
    if (!r.gata && r.ult > Date.now() - ACUM_MS) v.acum = true;
    grup.set(k, v);
  }

  const noi = conturi.filter((c) => {
    const z = ziLoc(Date.parse(c.created_at) || 0);
    return z >= a && z <= b;
  }).length;
  return {
    tot: lista.reduce((s, x) => s + x.n, 0),
    acum: Number(acum[0]?.n ?? 0),
    zile: lista,
    drum: [
      ["Au deschis site-ul", [...vii.values()].reduce((s, n) => s + n, 0)],
      ["Au ajuns la intrare", pe.get("/login") ?? 0],
      ["Conturi noi", noi],
      ["Au văzut plata", pe.get("/plata") ?? 0],
      ["Au plătit", Number(platit[0]?.n ?? 0)],
    ],
    surse: top(aduna((r) => r.sursa || "Direct"), 8),
    pagini: peg.filter((r) => r.pag.startsWith("/")).map((r) => ({ nume: numePagina(r.pag), n: Number(r.n), sec: Math.round(Number(r.sec ?? 0)) })).sort((x, y) => y.n - x.n).slice(0, 14),
    disp: top(aduna((r) => r.disp), 5),
    orase: top(aduna((r) => r.oras || "Necunoscut"), 8),
    tari: top(aduna((r) => (r.tara ? numeTara(r.tara) : "Necunoscută")), 6),
    ore: o,
    viz: [...grup.values()].sort((x, y) => y.cand - x.cand),
    roboti: top(new Map(roboti.map((r) => [r.nume, Number(r.n)])), 8),
    dela: prim,
    urma: URMA,
  };
}
