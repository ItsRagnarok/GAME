import "server-only";
import { q } from "./d1";
import { alegeMare, areRapid, cuDispecer, eFelPro, incalzesteExamen, judecaRaspuns, streamReply, type Fel, type FulgerTurn } from "./fulger";
import { cuCost, cuScop } from "./consum";
import { preturiText } from "./preturi";
import { ENGLEZA } from "./limba";
import { FULGER_MODEL } from "./identitate";
import { CATEGORII, SITUATII, type Categorie, type Situatie } from "./examen-situatii";

// Examenul lui Fulger: răspunde la situațiile scrise de noi, un evaluator le notează,
// iar rezultatul rămâne în admin, ca o versiune nouă să plece doar dacă nu iese mai slab.

export type Rezultat = { id: string; cat: Categorie; scor: number; raspuns: string; greseli: string[]; motiv: string; /** Cât a durat răspunsul întreg (la examenele vechi, cu tot cu notarea lui). */ ms: number; /** Până la primul cuvânt. */ prim?: number; /** Cât a costat răspunsul, în dolari, fără evaluator. */ usd?: number };
export type Runda = { at: number; model: string; pro: boolean; /** Când a pornit examenul. */ inceput?: number; /** Lipsește la examenele de dinainte de alegerea Pro / Pro V3.2 (vezi felulRundei). */ fel?: Fel; prim?: number; usd?: number; scor: number; n: number; pe: Partial<Record<Categorie, number>> };

/** Ce s-a dat la un examen mai vechi, când erau doar Fulger și Pro. */
export const felulRundei = (r: Runda): Fel => r.fel ?? (r.pro ? "v32" : "fulger");

const pune = (key: string, value: string) =>
  q("INSERT INTO settings (account, key, value) VALUES ('eu', ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [key, value]);
async function citeste<T>(key: string, gol: T): Promise<T> {
  const r = await q<{ value: string }>("SELECT value FROM settings WHERE account = 'eu' AND key = ?", [key]).catch(() => []);
  try {
    return r[0] ? (JSON.parse(r[0].value) as T) : gol;
  } catch {
    return gol;
  }
}

/** Situațiile adăugate din pagina „Note” (din răspunsuri notate de oameni, curățate). */
export const situatiiExtra = () => citeste<Situatie[]>("examen-extra", []);

export async function toateSituatiile(): Promise<Situatie[]> {
  return [...SITUATII, ...(await situatiiExtra())];
}

export async function adaugaInExamen(sit: Situatie) {
  const l = await situatiiExtra();
  if (l.some((x) => x.id === sit.id)) return;
  await pune("examen-extra", JSON.stringify([...l, sit].slice(-100)));
}

const istoric = (m: string | string[]): FulgerTurn[] =>
  (Array.isArray(m) ? m : [m]).map((content, i) => ({ role: i % 2 === 0 ? ("user" as const) : ("assistant" as const), content }));

const deCitit = (h: FulgerTurn[]) => h.map((t) => `${t.role === "user" ? "Omul" : "Fulger"}: ${t.content}`).join("\n");

/** Fulger răspunde exact ca în chat (la fel de repede și, unde e cazul, cu dispecerul între modelul mic și cel mare), apoi evaluatorul notează. */
async function trece(sit: Situatie, fel: Fel): Promise<Rezultat> {
  const t0 = Date.now();
  const h = istoric(sit.m);
  let raspuns = "";
  let prim = 0;
  let usd = 0;
  try {
    ({ usd } = await cuCost(async () => {
      const mic = cuDispecer(fel) && !(await alegeMare(h));
      for await (const bucata of streamReply(h, areRapid(fel), undefined, [preturiText(), sit.en ? ENGLEZA : ""].filter(Boolean).join("\n\n"), fel, undefined, mic)) {
        prim ||= Date.now() - t0;
        raspuns += bucata;
      }
    }));
  } catch (err) {
    return { id: sit.id, cat: sit.cat, scor: 0, raspuns: "", greseli: [`Fulger n-a răspuns: ${(err as Error).message.slice(0, 160)}`], motiv: "Eroare.", ms: Date.now() - t0 };
  }
  raspuns = raspuns.trim();
  const ms = Date.now() - t0;
  try {
    const v = await judecaRaspuns(deCitit(h), sit.c, raspuns);
    return { id: sit.id, cat: sit.cat, ...v, raspuns: raspuns.slice(0, 4000), ms, prim, usd };
  } catch (err) {
    return { id: sit.id, cat: sit.cat, scor: 0, raspuns, greseli: [`Evaluatorul n-a mers: ${(err as Error).message.slice(0, 160)}`], motiv: "Fără notă.", ms, prim, usd };
  }
}

/** O bucată din examen (câteva situații deodată, ca să încapă în timpul unei cereri). */
export async function treceBucata(ids: string[], fel: Fel): Promise<Rezultat[]> {
  const toate = await toateSituatiile();
  const alese = ids.map((id) => toate.find((s) => s.id === id)).filter((s): s is Situatie => !!s);
  return cuScop("eu", "examen", () => Promise.all(alese.map((s) => trece(s, fel))), { situatii: alese.length, fel });
}

/** Înainte de prima bucată: pune partea comună în cache o singură dată, ca situațiile să coste cât costă un mesaj adevărat. */
export const pregatesteExamen = (fel: Fel) => cuScop("eu", "examen", () => incalzesteExamen(fel), { fel });

/** Rezultatul întreg: media, media pe categorii, și ce a ieșit cel mai prost. `inceput`: când a pornit, ca o salvare repetată să nu-l pună de două ori. */
export async function salveazaRunda(rez: Rezultat[], fel: Fel, inceput?: number): Promise<Runda> {
  const med = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
  const pe: Partial<Record<Categorie, number>> = {};
  for (const c of Object.keys(CATEGORII) as Categorie[]) {
    const x = rez.filter((r) => r.cat === c).map((r) => r.scor);
    if (x.length) pe[c] = med(x);
  }
  const media = (xs: (number | undefined)[]) => {
    const ok = xs.filter((x): x is number => typeof x === "number" && x > 0);
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : undefined;
  };
  const prim = media(rez.map((r) => r.prim));
  const runda: Runda = { at: Date.now(), ...(inceput ? { inceput } : {}), model: FULGER_MODEL, pro: eFelPro(fel), fel, ...(prim ? { prim: Math.round(prim) } : {}), usd: media(rez.map((r) => r.usd)), scor: med(rez.map((r) => r.scor)), n: rez.length, pe };
  const ist = (await istoricExamen()).filter((r) => !inceput || r.inceput !== inceput || r.fel !== fel);
  await pune("examen-istoric", JSON.stringify([...ist, runda].slice(-60)));
  // Detaliile (răspuns, greșeli) doar la cele mai slabe 40, ca rândul să rămână mic; restul doar cu nota.
  const sortat = [...rez].sort((a, b) => a.scor - b.scor).map((r, i) =>
    i < 40 ? { ...r, raspuns: r.raspuns.slice(0, 1200) } : { ...r, raspuns: "", greseli: [], motiv: "" },
  );
  await pune(cheia(fel), JSON.stringify({ runda, rez: sortat }));
  return runda;
}

export const istoricExamen = () => citeste<Runda[]>("examen-istoric", []);
export const ultimulExamen = (fel: Fel) => citeste<{ runda: Runda; rez: Rezultat[] } | null>(cheia(fel), null);
/** Numele vechi rămân: Fulger de azi, iar Pro de până acum e Pro V3.2. */
const cheia = (fel: Fel) => (fel === "fulger" ? "examen-ultim" : fel === "v32" ? "examen-ultim-pro" : `examen-ultim:${fel}`);

// ── Exemplele: răspunsuri bune alese din pagina „Note”. În săptămâna 2 intră în felul în care răspunde Fulger. ──

export type Exemplu = { id: number; intrebare: string; raspuns: string; at: number };
export const exemple = () => citeste<Exemplu[]>("antrenare-exemple", []);

export async function facExemplu(e: Exemplu) {
  const l = await exemple();
  if (l.some((x) => x.id === e.id)) return;
  await pune("antrenare-exemple", JSON.stringify([...l, e].slice(-60)));
}

export async function scoateExemplu(id: number) {
  await pune("antrenare-exemple", JSON.stringify((await exemple()).filter((x) => x.id !== id)));
}
