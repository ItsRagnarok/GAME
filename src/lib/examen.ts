import "server-only";
import { q } from "./d1";
import { alegeMare, judecaRaspuns, streamReply, type FulgerTurn } from "./fulger";
import { cuScop } from "./consum";
import { preturiText } from "./preturi";
import { ENGLEZA } from "./limba";
import { FULGER_MODEL } from "./identitate";
import { CATEGORII, SITUATII, type Categorie, type Situatie } from "./examen-situatii";

// Examenul lui Fulger: răspunde la situațiile scrise de noi, un evaluator le notează,
// iar rezultatul rămâne în admin, ca o versiune nouă să plece doar dacă nu iese mai slab.

export type Rezultat = { id: string; cat: Categorie; scor: number; raspuns: string; greseli: string[]; motiv: string; ms: number };
export type Runda = { at: number; model: string; pro: boolean; scor: number; n: number; pe: Partial<Record<Categorie, number>> };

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

/** Fulger răspunde exact ca în chat (cu dispecerul între modelul mic și cel mare), apoi evaluatorul notează. */
async function trece(sit: Situatie, pro: boolean): Promise<Rezultat> {
  const t0 = Date.now();
  const h = istoric(sit.m);
  let raspuns = "";
  try {
    const mic = pro ? false : !(await alegeMare(h));
    for await (const bucata of streamReply(h, false, undefined, [preturiText(false), sit.en ? ENGLEZA : ""].filter(Boolean).join("\n\n"), pro, undefined, mic)) raspuns += bucata;
  } catch (err) {
    return { id: sit.id, cat: sit.cat, scor: 0, raspuns: "", greseli: [`Fulger n-a răspuns: ${(err as Error).message.slice(0, 160)}`], motiv: "Eroare.", ms: Date.now() - t0 };
  }
  raspuns = raspuns.trim();
  try {
    const v = await judecaRaspuns(deCitit(h), sit.c, raspuns);
    return { id: sit.id, cat: sit.cat, ...v, raspuns: raspuns.slice(0, 4000), ms: Date.now() - t0 };
  } catch (err) {
    return { id: sit.id, cat: sit.cat, scor: 0, raspuns, greseli: [`Evaluatorul n-a mers: ${(err as Error).message.slice(0, 160)}`], motiv: "Fără notă.", ms: Date.now() - t0 };
  }
}

/** O bucată din examen (câteva situații deodată, ca să încapă în timpul unei cereri). */
export async function treceBucata(ids: string[], pro: boolean): Promise<Rezultat[]> {
  const toate = await toateSituatiile();
  const alese = ids.map((id) => toate.find((s) => s.id === id)).filter((s): s is Situatie => !!s);
  return cuScop("eu", "examen", () => Promise.all(alese.map((s) => trece(s, pro))), { situatii: alese.length });
}

/** Rezultatul întreg: media, media pe categorii, și ce a ieșit cel mai prost. */
export async function salveazaRunda(rez: Rezultat[], pro: boolean): Promise<Runda> {
  const med = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
  const pe: Partial<Record<Categorie, number>> = {};
  for (const c of Object.keys(CATEGORII) as Categorie[]) {
    const x = rez.filter((r) => r.cat === c).map((r) => r.scor);
    if (x.length) pe[c] = med(x);
  }
  const runda: Runda = { at: Date.now(), model: FULGER_MODEL, pro, scor: med(rez.map((r) => r.scor)), n: rez.length, pe };
  const ist = await istoricExamen();
  await pune("examen-istoric", JSON.stringify([...ist, runda].slice(-40)));
  // Detaliile (răspuns, greșeli) doar la cele mai slabe 40, ca rândul să rămână mic; restul doar cu nota.
  const sortat = [...rez].sort((a, b) => a.scor - b.scor).map((r, i) =>
    i < 40 ? { ...r, raspuns: r.raspuns.slice(0, 1200) } : { ...r, raspuns: "", greseli: [], motiv: "" },
  );
  await pune(`examen-ultim${pro ? "-pro" : ""}`, JSON.stringify({ runda, rez: sortat }));
  return runda;
}

export const istoricExamen = () => citeste<Runda[]>("examen-istoric", []);
export const ultimulExamen = (pro: boolean) => citeste<{ runda: Runda; rez: Rezultat[] } | null>(`examen-ultim${pro ? "-pro" : ""}`, null);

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
