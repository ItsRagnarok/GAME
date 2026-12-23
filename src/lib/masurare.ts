import "server-only";
import { q } from "./d1";
import { costUsd, NUME_SISTEM, SISTEM, stareCredit, stareVoce } from "./consum";
import { BUGET_USD, BUGET_USD_NOU, cuLimitaMare, limitaLunii } from "./buget";
import { MODELE } from "./fulger";
import { LLM_APEL } from "./apel";

// Măsurarea totală: adminul apasă Start, de atunci se strânge tot ce consumă Fulger,
// iar documentul (pentru analiză) se reface singur la fiecare oră și se poate descărca oricând.

export type Sesiune = { start: number; stop: number | null; actualizat: number | null; voce_start: number | null };

type Rand = {
  ts: number;
  usd: number;
  cine: string | null;
  ce: string | null;
  model: string | null;
  tin: number | null;
  tout: number | null;
  tcache: number | null;
  tscris: number | null;
  t1h: number | null;
  web: number | null;
  stop: string | null;
  ms: number | null;
  det: string | null;
  plan: string | null;
};

export async function sesiune(): Promise<Sesiune | null> {
  const [s] = await q<Sesiune>("SELECT start, stop, actualizat, voce_start FROM masurare ORDER BY start DESC LIMIT 1").catch(() => []);
  return s ?? null;
}

export async function porneste(): Promise<Sesiune> {
  const v = await stareVoce();
  const start = Date.now();
  await q("UPDATE masurare SET stop = ? WHERE stop IS NULL", [start]);
  await q("INSERT INTO masurare (start, voce_start) VALUES (?, ?)", [start, "folosit" in v ? v.folosit : null]);
  return { start, stop: null, actualizat: null, voce_start: "folosit" in v ? v.folosit : null };
}

export async function opreste(): Promise<void> {
  const s = await sesiune();
  if (!s || s.stop) return;
  await q("UPDATE masurare SET stop = ? WHERE start = ?", [Date.now(), s.start]);
  await salveaza(s.start);
}

/** Reface documentul și îl pune în baza de date. */
export async function salveaza(start: number): Promise<string> {
  const doc = await raport(start);
  await q("UPDATE masurare SET doc = ?, actualizat = ? WHERE start = ?", [doc, Date.now(), start]);
  return doc;
}

// ---------- calcule ----------

const TZ = "Europe/Bucharest";
const ora = (ms: number) => new Intl.DateTimeFormat("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(ms));
const zi = (ms: number) => new Intl.DateTimeFormat("ro-RO", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));
const cheieOra = (ms: number) => new Intl.DateTimeFormat("ro-RO", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit" }).format(new Date(ms)) + ":00";
const $ = (n: number, d = 4) => `$${n.toFixed(d)}`;
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : "-");
const nr = (n: number) => Math.round(n).toLocaleString("ro-RO");
const esc = (s: unknown) => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
function cuantila(v: number[], p: number) {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))];
}
function detOf(r: Rand): Record<string, unknown> {
  try {
    return r.det ? (JSON.parse(r.det) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

type Agg = { n: number; usd: number; nou: number; cit: number; scris: number; out: number; web: number; ms: number[] };
const gol = (): Agg => ({ n: 0, usd: 0, nou: 0, cit: 0, scris: 0, out: 0, web: 0, ms: [] });
function adauga(a: Agg, r: Rand) {
  a.n++;
  a.usd += r.usd;
  const cit = r.tcache ?? 0;
  const scris = r.tscris ?? 0;
  a.cit += cit;
  a.scris += scris;
  a.nou += Math.max(0, (r.tin ?? 0) - cit - scris);
  a.out += r.tout ?? 0;
  a.web += r.web ?? 0;
  if (r.ms) a.ms.push(r.ms);
}
function grupeaza(rows: Rand[], cheie: (r: Rand) => string) {
  const m = new Map<string, Agg>();
  for (const r of rows) {
    const k = cheie(r);
    if (!m.has(k)) m.set(k, gol());
    adauga(m.get(k)!, r);
  }
  return [...m.entries()].sort((a, b) => b[1].usd - a[1].usd);
}
const capTabel = "| | apeluri | cost | cost mediu | tokeni noi | citiți din cache | scriși în cache | ieșire | căutări web | durată medie |\n|---|---|---|---|---|---|---|---|---|---|";
const rand = (k: string, a: Agg) =>
  `| ${esc(k)} | ${a.n} | ${$(a.usd)} | ${$(a.n ? a.usd / a.n : 0, 5)} | ${nr(a.nou)} | ${nr(a.cit)} | ${nr(a.scris)} | ${nr(a.out)} | ${a.web} | ${a.ms.length ? `${(a.ms.reduce((x, y) => x + y, 0) / a.ms.length / 1000).toFixed(1)} s` : "-"} |`;

/** Documentul complet, în Markdown: rezumat, pe cine, pe ce, pe model, pe oră, apeluri vocale, apoi fiecare apel. */
export async function raport(start: number): Promise<string> {
  const [s] = await q<Sesiune>("SELECT start, stop, actualizat, voce_start FROM masurare WHERE start = ?", [start]);
  const end = s?.stop ?? Date.now();
  const [rows, mesaje, conturi, credit, voce, mare] = await Promise.all([
    q<Rand>("SELECT ts, usd, cine, ce, model, tin, tout, tcache, tscris, t1h, web, stop, ms, det, plan FROM consum_ai WHERE ts >= ? AND ts <= ? ORDER BY ts LIMIT 50000", [start, end]),
    q<{ account: string; conv: string; role: string; kind: string; n: number; car: number }>(
      "SELECT account, conv, role, kind, COUNT(*) AS n, SUM(LENGTH(content)) AS car FROM messages WHERE created_at >= ? AND created_at <= ? GROUP BY account, conv, role, kind",
      [new Date(start).toISOString(), new Date(end).toISOString()],
    ).catch(() => []),
    q<{ email: string; pro: number; gift_until: number | null }>("SELECT email, pro, gift_until FROM users").catch(() => []),
    stareCredit().catch(() => null),
    stareVoce(),
    cuLimitaMare(),
  ]);
  const ore = Math.max(1 / 60, (end - start) / 3_600_000);
  const tot = gol();
  for (const r of rows) adauga(tot, r);
  // Citirile care țin pregătită partea comună intră la cost, dar nu la apeluri și nici la procentul de cache: nu sunt mesaje.
  const oameni = gol();
  for (const r of rows) if (r.cine !== SISTEM) adauga(oameni, r);
  const ai = rows.filter((r) => r.usd > 0 && r.cine !== SISTEM);
  const chat = rows.filter((r) => r.ce === "Chat" || r.ce === "Chat Pro");
  const apeluri = rows.filter((r) => (r.ce ?? "").startsWith("Apel vocal"));
  const proSet = new Set(conturi.filter((c) => c.pro === 1).map((c) => c.email.toLowerCase()));
  const L: string[] = [];
  const p = (x = "") => L.push(x);

  p(`# Fulger · măsurare totală a consumului`);
  p();
  p(`Document pentru analiză și optimizare. Conține doar cifre (costuri, tokeni, durate, ce funcție, ce model, ce cont), fără textul conversațiilor.`);
  p();
  p(`- Perioada: ${zi(start)} → ${zi(end)} (ora României), ${ore.toFixed(2)} ore${s?.stop ? "" : " · măsurarea încă rulează"}`);
  p(`- Document generat: ${zi(Date.now())}`);
  p(`- Versiune: aplicația ${process.env.NEXT_PUBLIC_FULGER_VER ?? "?"} · model Fulger ${process.env.NEXT_PUBLIC_FULGER_MODEL ?? "?"} · commit ${process.env.NEXT_PUBLIC_FULGER_VERSIUNE ?? "?"}`);
  p(`- Modele: chat Fulger = ${MODELE.fulger} · chat Pro = ${MODELE.pro} (rapid când merge) · Pro pentru zi cu zi și Fulger nou, unde sunt pornite = ${MODELE.nou} · fundal (îți scrie singur, învață stilul, nucleu, paza mail) = ${MODELE.fundal} · Chogni = ${MODELE.fulger} · apel vocal = ElevenLabs + ${LLM_APEL.fulger} / Pro ${LLM_APEL.pro}`);
  p(`- Bugete lunare pe cont: Fulger $${BUGET_USD.fulger}, Pro $${BUGET_USD.pro}; la prețul de 99,99 / 249,99 lei, $${BUGET_USD_NOU.fulger} și $${BUGET_USD_NOU.pro}; admin fără limită`);
  p(`- Cache: 1 oră la instrucțiunile de bază (comune tuturor, ținute pregătite: „${NUME_SISTEM}”), 5 minute (1 oră dacă omul revine la 5–60 de minute) la finalul instrucțiunilor și înaintea notei cu ora din ultimul mesaj; istoricul trimis e 30–50 de mesaje, în trepte de 20`);
  p(`- Prețuri folosite ($/milion tokeni, intrare/ieșire): Sonnet 5 2/10 (cache citit 0.1x), Sonnet 5.5 2/10 (cache 0.05x), Opus 5.5 4/20 (rapid 8/40, cache 0.05x), Haiku 5.5 0.10/0.50 (cache 0.1x); scris în cache 1.25x (5 min) sau 2x (1 oră); căutare web $0.01`);
  p();

  p(`## Rezumat`);
  p();
  p(`| | |\n|---|---|`);
  p(`| Cost AI total (Anthropic) | ${$(tot.usd)} |`);
  p(`| Apeluri AI | ${ai.length}${tot.n > oameni.n ? ` (plus ${tot.n - oameni.n} pentru „${NUME_SISTEM}”)` : ""} |`);
  p(`| Cost pe oră | ${$(tot.usd / ore)} |`);
  p(`| Proiecție pe zi (24 h în ritmul ăsta) | ${$((tot.usd / ore) * 24, 2)} |`);
  p(`| Proiecție pe 30 de zile | ${$((tot.usd / ore) * 720, 2)} |`);
  p(`| Tokeni noi (preț întreg) | ${nr(tot.nou)} |`);
  p(`| Tokeni citiți din cache | ${nr(tot.cit)} (${pct(oameni.cit, oameni.nou + oameni.cit + oameni.scris)} din intrare, fără „${NUME_SISTEM}”) |`);
  p(`| Tokeni scriși în cache | ${nr(tot.scris)} |`);
  p(`| Tokeni ieșire | ${nr(tot.out)} |`);
  p(`| Căutări web | ${tot.web} |`);
  p(`| Apeluri vocale pornite | ${apeluri.length} |`);
  if ("folosit" in voce) {
    const din = s?.voce_start != null ? voce.folosit - s.voce_start : null;
    p(`| ElevenLabs (voce) în perioadă | ${din != null ? `${nr(din)} credite` : "necunoscut (lipsea la start)"} · acum ${nr(voce.folosit)} din ${nr(voce.limita)} · plan ${voce.plan} · reset ${zi(voce.reset)} |`);
  } else p(`| ElevenLabs (voce) | ${voce.eroare} |`);
  if (credit) p(`| Credit Anthropic | rămas ${credit.ramas != null ? $(credit.ramas, 2) : "necunoscut"} · azi ${$(credit.azi, 2)} · luna asta ${$(credit.luna, 2)}${credit.gol ? " · GOL" : ""} |`);
  p();

  // Chat: costul real pe mesaj
  p(`## Chat: cât costă un mesaj`);
  p();
  for (const ce of ["Chat", "Chat Pro"]) {
    const c = chat.filter((r) => r.ce === ce);
    if (!c.length) continue;
    const prime = c.filter((r) => (detOf(r).runda ?? 0) === 0);
    const reci = prime.filter((r) => (r.tcache ?? 0) === 0);
    const calde = prime.filter((r) => (r.tcache ?? 0) > 0);
    const cuPoza = prime.filter((r) => Number(detOf(r).poze ?? 0) > 0);
    const cuUnelte = c.filter((r) => Number(detOf(r).runda ?? 0) > 0);
    const v = c.map((r) => r.usd);
    const med = (x: Rand[]) => (x.length ? x.reduce((a, r) => a + r.usd, 0) / x.length : 0);
    const ttft = prime.map((r) => Number(detOf(r).primul_cuvant_ms ?? 0)).filter(Boolean);
    p(`### ${ce}`);
    p();
    p(`| | |\n|---|---|`);
    p(`| Mesaje (cereri către model) | ${c.length} (din care ${prime.length} mesaje ale omului, ${cuUnelte.length} runde în plus după unelte/căutări) |`);
    p(`| Cost total | ${$(c.reduce((a, r) => a + r.usd, 0))} |`);
    p(`| Cost mediu / mediană / p90 / maxim | ${$(med(c), 5)} / ${$(cuantila(v, 0.5), 5)} / ${$(cuantila(v, 0.9), 5)} / ${$(Math.max(...v), 5)} |`);
    p(`| Fără cache (primul după pauză) | ${reci.length} mesaje, în medie ${$(med(reci), 5)} |`);
    p(`| Cu cache | ${calde.length} mesaje, în medie ${$(med(calde), 5)} |`);
    p(`| Cu poze | ${cuPoza.length} mesaje, în medie ${$(med(cuPoza), 5)} |`);
    p(`| Tokeni intrare medii / ieșire medii | ${nr(c.reduce((a, r) => a + (r.tin ?? 0), 0) / c.length)} / ${nr(c.reduce((a, r) => a + (r.tout ?? 0), 0) / c.length)} |`);
    p(`| Primul cuvânt (mediană / p90) | ${ttft.length ? `${(cuantila(ttft, 0.5) / 1000).toFixed(2)} s / ${(cuantila(ttft, 0.9) / 1000).toFixed(2)} s` : "-"} |`);
    p(`| De ce s-a oprit | ${grupeaza(c, (r) => r.stop ?? "?").map(([k, a]) => `${k}: ${a.n}`).join(", ")} |`);
    p();
  }

  // Fulger vs Fulger Pro: fiecare plan cu funcțiile lui, ca să le optimizăm separat.
  p(`## Fulger vs Fulger Pro`);
  p();
  const numePlan = (x: string | null) => (x === "pro" ? "Fulger Pro" : x === "standard" ? "Fulger" : "Altele (atelier, fără cont)");
  p(`| plan | conturi | cost | apeluri AI | mesaje chat ale omului | cost / mesaj al omului | cost / cont | proiecție 30 zile | apeluri vocale | mesaje vocale | răspunsuri citite | Chogni |\n|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const [k, a] of grupeaza(rows, (r) => numePlan(r.plan))) {
    const rp = rows.filter((r) => numePlan(r.plan) === k);
    const cont = new Set(rp.map((r) => r.cine).filter((c) => c !== SISTEM)).size;
    const om = rp.filter((r) => (r.ce === "Chat" || r.ce === "Chat Pro") && (detOf(r).runda ?? 0) === 0);
    const cu = (f: (c: string) => boolean) => rp.filter((r) => f(r.ce ?? "")).length;
    p(`| ${k} | ${cont} | ${$(a.usd)} | ${rp.filter((r) => r.usd > 0).length} | ${om.length} | ${om.length ? $(rp.filter((r) => r.ce === "Chat" || r.ce === "Chat Pro").reduce((x, r) => x + r.usd, 0) / om.length, 5) : "-"} | ${cont ? $(a.usd / cont) : "-"} | ${$((a.usd / ore) * 720, 2)} | ${cu((c) => c.startsWith("Apel vocal"))} | ${cu((c) => c === "Mesaj vocal")} | ${cu((c) => c === "Răspuns citit")} | ${cu((c) => c.startsWith("Chogni"))} |`);
  }
  p();
  for (const [k] of grupeaza(rows, (r) => numePlan(r.plan))) {
    p(`### ${k} · pe funcții`);
    p();
    p(capTabel);
    for (const [f, a] of grupeaza(rows.filter((r) => numePlan(r.plan) === k), (r) => r.ce ?? "?")) p(rand(f, a));
    p();
  }

  p(`## Pe conturi`);
  p();
  const perCine = grupeaza(rows, (r) => r.cine ?? "necunoscut");
  p(`| cont | plan | cost | apeluri AI | mesaje chat ale omului | cost / mesaj al omului | proiecție 30 zile | buget lunar | apeluri vocale |\n|---|---|---|---|---|---|---|---|---|`);
  for (const [cine, a] of perCine) {
    if (cine === SISTEM) {
      p(`| ${NUME_SISTEM} | - | ${$(a.usd)} | ${a.n} | - | - | ${$((a.usd / ore) * 720, 2)} | - | - |`);
      continue;
    }
    const pro = cine === "eu" ? "admin" : proSet.has(cine) ? "Pro" : "Fulger";
    const om = chat.filter((r) => r.cine === cine && (detOf(r).runda ?? 0) === 0).length;
    const buget = cine === "eu" ? "fără limită" : `$${limitaLunii(pro === "Pro", mare.has(cine))}`;
    p(`| ${esc(cine === "eu" ? "eu (admin)" : cine)} | ${pro} | ${$(a.usd)} | ${a.n} | ${om} | ${om ? $(a.usd / om, 5) : "-"} | ${$((a.usd / ore) * 720, 2)} | ${buget} | ${apeluri.filter((r) => r.cine === cine).length} |`);
  }
  p();
  for (const [cine] of perCine) {
    p(`### ${esc(cine === "eu" ? "eu (admin)" : cine === SISTEM ? NUME_SISTEM : cine)} · pe funcții`);
    p();
    p(capTabel);
    for (const [k, a] of grupeaza(rows.filter((r) => (r.cine ?? "necunoscut") === cine), (r) => `${r.ce ?? "?"} · ${r.model ?? "?"}`)) p(rand(k, a));
    p();
  }

  p(`## Pe funcții`);
  p();
  p(capTabel);
  for (const [k, a] of grupeaza(rows, (r) => r.ce ?? "?")) p(rand(k, a));
  p();
  p(`## Pe modele`);
  p();
  p(capTabel);
  for (const [k, a] of grupeaza(rows, (r) => r.model ?? "?")) p(rand(k, a));
  p();
  p(`## Pe ore`);
  p();
  p(capTabel);
  for (const [k, a] of grupeaza(rows, (r) => cheieOra(r.ts)).sort((x, y) => (x[0] < y[0] ? -1 : 1))) p(rand(k, a));
  p();

  p(`## Mesaje salvate în perioadă (din baza de date)`);
  p();
  p(`| cont | conversație | cine | fel | câte | caractere |\n|---|---|---|---|---|---|`);
  for (const m of mesaje.sort((a, b) => b.n - a.n)) p(`| ${esc(m.account)} | ${m.conv} | ${m.role === "user" ? "omul" : "Fulger"} | ${m.kind} | ${m.n} | ${nr(m.car)} |`);
  p();

  p(`## Fiecare apel`);
  p();
  p(`Coloane: ora · cont · funcție · model · cost · tokeni noi · citiți din cache · scriși în cache (din care 1 oră) · ieșire · căutări web · durată · de ce s-a oprit · detalii.`);
  p();
  p(`| ora | cont | funcție | model | cost | noi | cache citit | cache scris (1h) | ieșire | web | durată | stop | detalii |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
  for (const r of rows) {
    const cit = r.tcache ?? 0;
    const scris = r.tscris ?? 0;
    p(
      `| ${ora(r.ts)} | ${esc(r.cine === SISTEM ? NUME_SISTEM : r.cine)} | ${esc(r.ce)} | ${esc(r.model)} | ${$(r.usd, 5)} | ${nr(Math.max(0, (r.tin ?? 0) - cit - scris))} | ${nr(cit)} | ${nr(scris)} (${nr(r.t1h ?? 0)}) | ${nr(r.tout ?? 0)} | ${r.web ?? 0} | ${r.ms ? `${(r.ms / 1000).toFixed(1)} s` : "-"} | ${esc(r.stop ?? "")} | ${esc(r.det ?? "")} |`,
    );
  }
  p();
  p(`Verificare: suma rândurilor = ${$(rows.reduce((a, r) => a + r.usd, 0))}; costul recalculat din tokeni nu e posibil exact fără vitezele, dar ordinul de mărime e ${$(costUsd(MODELE.fulger, { input_tokens: tot.nou, cache_read_input_tokens: tot.cit, output_tokens: tot.out }))} dacă totul ar fi fost pe ${MODELE.fulger}.`);
  return L.join("\n");
}

export type Rezumat = {
  s: Sesiune;
  usd: number;
  apeluri: number;
  mesaje: number;
  perMesaj: number;
  cache: number;
  vocale: number;
  voce: number | null;
  perCine: { k: string; usd: number; n: number }[];
  perCe: { k: string; usd: number; n: number }[];
  /** Fulger vs Fulger Pro: totalul fiecărui plan și funcțiile lui. */
  perPlan: { plan: string; usd: number; n: number; conturi: number; mesaje: number; perMesaj: number; ce: { k: string; usd: number; n: number }[] }[];
};

/** Cifrele scurte pentru panoul din admin. */
export async function rezumat(): Promise<Rezumat | null> {
  const s = await sesiune();
  if (!s) return null;
  const end = s.stop ?? Date.now();
  const [[t], perCine, perCe, voce, planCe, planTot] = await Promise.all([
    q<{ usd: number; n: number; m: number; mu: number; cit: number; tin: number; v: number }>(
      `SELECT COALESCE(SUM(usd),0) AS usd, SUM(CASE WHEN usd > 0 AND COALESCE(cine,'') <> '${SISTEM}' THEN 1 ELSE 0 END) AS n,
        SUM(CASE WHEN ce IN ('Chat','Chat Pro') AND COALESCE(json_extract(det,'$.runda'),0) = 0 THEN 1 ELSE 0 END) AS m,
        COALESCE(SUM(CASE WHEN ce IN ('Chat','Chat Pro') THEN usd ELSE 0 END),0) AS mu,
        COALESCE(SUM(CASE WHEN COALESCE(cine,'') <> '${SISTEM}' THEN tcache END),0) AS cit, COALESCE(SUM(CASE WHEN COALESCE(cine,'') <> '${SISTEM}' THEN tin END),0) AS tin,
        SUM(CASE WHEN ce LIKE 'Apel vocal%' THEN 1 ELSE 0 END) AS v
       FROM consum_ai WHERE ts >= ? AND ts <= ?`,
      [s.start, end],
    ),
    q<{ k: string; usd: number; n: number }>("SELECT COALESCE(cine,'necunoscut') AS k, SUM(usd) AS usd, COUNT(*) AS n FROM consum_ai WHERE ts >= ? AND ts <= ? GROUP BY k ORDER BY usd DESC LIMIT 20", [s.start, end]),
    q<{ k: string; usd: number; n: number }>("SELECT COALESCE(ce,'?') AS k, SUM(usd) AS usd, COUNT(*) AS n FROM consum_ai WHERE ts >= ? AND ts <= ? GROUP BY k ORDER BY usd DESC", [s.start, end]),
    s.stop ? Promise.resolve(null) : stareVoce(),
    q<{ plan: string; k: string; usd: number; n: number }>(
      "SELECT COALESCE(plan,'altul') AS plan, COALESCE(ce,'?') AS k, SUM(usd) AS usd, COUNT(*) AS n FROM consum_ai WHERE ts >= ? AND ts <= ? GROUP BY 1, 2 ORDER BY usd DESC",
      [s.start, end],
    ).catch(() => []),
    q<{ plan: string; usd: number; n: number; conturi: number; m: number; mu: number }>(
      `SELECT COALESCE(plan,'altul') AS plan, COALESCE(SUM(usd),0) AS usd, COUNT(*) AS n, COUNT(DISTINCT CASE WHEN cine <> '${SISTEM}' THEN cine END) AS conturi,
        SUM(CASE WHEN ce IN ('Chat','Chat Pro') AND COALESCE(json_extract(det,'$.runda'),0) = 0 THEN 1 ELSE 0 END) AS m,
        COALESCE(SUM(CASE WHEN ce IN ('Chat','Chat Pro') THEN usd ELSE 0 END),0) AS mu
       FROM consum_ai WHERE ts >= ? AND ts <= ? GROUP BY 1 ORDER BY usd DESC`,
      [s.start, end],
    ).catch(() => []),
  ]);
  return {
    s,
    usd: Number(t?.usd ?? 0),
    apeluri: Number(t?.n ?? 0),
    mesaje: Number(t?.m ?? 0),
    perMesaj: t?.m ? Number(t.mu) / Number(t.m) : 0,
    cache: t?.tin ? Number(t.cit) / Number(t.tin) : 0,
    vocale: Number(t?.v ?? 0),
    voce: voce && "folosit" in voce && s.voce_start != null ? voce.folosit - s.voce_start : null,
    perCine: perCine.map((x) => (x.k === SISTEM ? { ...x, k: NUME_SISTEM } : x)),
    perCe,
    perPlan: planTot.map((x) => ({
      plan: x.plan,
      usd: Number(x.usd),
      n: Number(x.n),
      conturi: Number(x.conturi),
      mesaje: Number(x.m),
      perMesaj: x.m ? Number(x.mu) / Number(x.m) : 0,
      ce: planCe.filter((c) => c.plan === x.plan).map((c) => ({ k: c.k, usd: Number(c.usd), n: Number(c.n) })),
    })),
  };
}
