import "server-only";
import { q } from "./d1";
import { secundeApel } from "./apel";
import { limitaAdevarata, lunaViitoare, MINUTE_APEL_LUNA } from "./buget";
import { inceput } from "./consum";
import { limitaPoze, pozeAzi, ziua } from "./poze";
import { are, pornit, variantaAleasa, type Varianta } from "./variante";

// „Consumul tău”: cât a folosit omul din luna asta, doar în procente. Sumele în bani rămân pe server.

const ZI = 86_400_000;
/**
 * Porția unei zile, din limita lunii: de vreo trei ori media, ca avertizările să apară doar în zilele în care chiar îl folosești mult.
 * Nu oprește pe nimeni; se oprește doar luna.
 */
export const PORTIA_ZILEI = 0.1;

/** Pe ce s-a dus: rândurile din consum_ai, strânse pe înțelesul omului. */
export const CATEGORII = ["conversatii", "cautari", "chogni", "memorie", "altele"] as const;
export type Categorie = (typeof CATEGORII)[number];

export type ConsumScurt = {
  pro: boolean;
  /** Contul poate alege între Pro și Pro V3.2 (la Fulger simplu: ar putea, dacă trece pe Pro). */
  alegere: boolean;
  /** Ce a ales; null dacă n-are ce alege. */
  varianta: Varianta | null;
  /** Procentul lunii, 0–100. 100 doar când chiar s-a terminat. */
  folosit: number;
  /** Cât din el s-a dus pe Pro V3.2. */
  v32: number;
  /** Când se reia de la zero. */
  revine: number;
  /** Cât s-a folosit din porția de azi, 0–100 (tot ce intră și în lună), și ziua, după ora României. */
  azi: number;
  zi: string;
  /** Contul proprietarului: nu se oprește niciodată, procentul e ca la un cont obișnuit. */
  faraLimita: boolean;
};

export type ConsumLung = ConsumScurt & {
  /** Doar categoriile care au ce arăta; p + v32 adunate pe toate fac `folosit`. */
  pe: { k: Categorie; p: number; v32: number }[];
  /** La cât ajunge până la final de lună, sau când se termină dacă ține ritmul ăsta. null: prea devreme ca să știm. */
  ritm: { final: number } | { gata: number } | null;
  /** min null: n-am putut întreba acum. */
  apel: { min: number | null; din: number };
  poze: { n: number; din: number };
};

type Rand = { k: Categorie; v: number; usd: number; azi: number; prima: number };

/** v = 1: pe Pro V3.2. Un „Chat Pro” fără variantă e de dinainte de alegere (sau cu ea oprită), deci tot V3.2. */
const citeste = (account: string) =>
  q<Rand>(
    `SELECT CASE
        WHEN ce IN ('Chat','Chat Pro') THEN CASE WHEN COALESCE(web, 0) > 0 THEN 'cautari' ELSE 'conversatii' END
        WHEN ce = 'Alege modelul' THEN 'conversatii'
        WHEN ce LIKE 'Chogni%' OR ce = 'Îți scrie singur' THEN 'chogni'
        WHEN ce IN ('Nucleu memorie','Învață stilul','Paza mail') THEN 'memorie'
        ELSE 'altele' END AS k,
      CASE WHEN det LIKE '%"varianta":"v32"%' OR (ce = 'Chat Pro' AND COALESCE(det, '') NOT LIKE '%"varianta":"pro"%') THEN 1 ELSE 0 END AS v, SUM(usd) AS usd, SUM(CASE WHEN ts >= ? THEN usd ELSE 0 END) AS azi, MIN(ts) AS prima
     FROM consum_ai WHERE cine = ? AND ts >= ? AND usd > 0 AND COALESCE(ce, '') <> 'examen' GROUP BY 1, 2`,
    [inceput(false), account, inceput(true)],
  );

/** Împarte `total` puncte după mărime, în numere întregi care adunate fac exact `total` (restul merge la cele mai aproape de rotunjit în sus). */
export function imparte(valori: number[], total: number): number[] {
  const s = valori.reduce((a, b) => a + b, 0);
  if (!(s > 0)) return valori.map(() => 0);
  const exact = valori.map((v) => (v / s) * total);
  const out = exact.map(Math.floor);
  const rest = total - out.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, r: x - out[i] }))
    .sort((a, b) => b.r - a.r)
    .slice(0, rest)
    .forEach(({ i }) => out[i]++);
  return out;
}

/** Procentul arătat: 1 de la primul mesaj, 100 doar când s-a terminat de tot. */
export const procent = (cheltuit: number, limita: number) => {
  const x = (cheltuit / limita) * 100;
  return x >= 100 ? 100 : Math.min(99, Math.max(cheltuit > 0 ? 1 : 0, Math.round(x)));
};

/** Unde ajunge luna, dacă o ține tot așa. De la primul mesaj al lunii, și abia după trei zile: mai devreme ar sări prea tare. */
export function ritmul(cheltuit: number, limita: number, prima: number, revine: number, acum = Date.now()): ConsumLung["ritm"] {
  const x = (cheltuit / limita) * 100;
  const trecut = acum - prima;
  if (!(prima > 0) || trecut < 3 * ZI || x < 3 || x >= 100) return null;
  const final = (x * (revine - prima)) / trecut;
  if (final >= 100) return { gata: Math.min(revine, acum + ((100 - x) * trecut) / x) };
  return { final: Math.max(procent(cheltuit, limita), Math.round(final)) };
}

async function baza(account: string, pro: boolean) {
  const [rows, limita, porn, aleasa] = await Promise.all([citeste(account), limitaAdevarata(account, pro), pornit(true), pro ? variantaAleasa(account, "pro", true) : null]);
  const alegere = are(porn.alegere, account);
  const cheltuit = rows.reduce((a, r) => a + Number(r.usd), 0);
  const folosit = procent(cheltuit, limita);
  const parti = imparte(rows.map((r) => Number(r.usd)), folosit);
  const scurt: ConsumScurt = {
    pro,
    alegere,
    varianta: pro && alegere ? aleasa : null,
    folosit,
    v32: rows.reduce((a, r, i) => a + (r.v ? parti[i] : 0), 0),
    revine: lunaViitoare(),
    azi: procent(rows.reduce((a, r) => a + Number(r.azi ?? 0), 0), limita * PORTIA_ZILEI),
    zi: ziua(),
    faraLimita: account === "eu",
  };
  return { rows, limita, cheltuit, parti, scurt };
}

/** Pentru inelul din chat și rândul din Setări. */
export const consumScurt = async (account: string, pro: boolean) => (await baza(account, pro)).scurt;

/** Pentru ecranul „Consumul tău”. */
export async function consumLung(account: string, pro: boolean): Promise<ConsumLung> {
  const [b, apel, poze] = await Promise.all([
    baza(account, pro),
    // minutele le știe doar serviciul de voce; dacă răspunde greu, ecranul nu-l așteaptă
    Promise.race([secundeApel(account, inceput(true)), new Promise<null>((r) => setTimeout(r, 3500, null))]),
    pozeAzi(account),
  ]);
  const din = MINUTE_APEL_LUNA[pro ? "pro" : "fulger"];
  const min = !apel || apel.eroare ? null : apel.secunde > 0 ? Math.max(1, Math.round(apel.secunde / 60)) : 0;
  return {
    ...b.scurt,
    pe: CATEGORII.map((k) => {
      const suma = (v: number) => b.rows.reduce((a, r, i) => a + (r.k === k && Number(r.v) === v ? b.parti[i] : 0), 0);
      return { k, p: suma(0), v32: suma(1) };
    })
      .filter((x) => x.p + x.v32 > 0)
      .sort((x, y) => Number(x.k === "altele") - Number(y.k === "altele") || y.p + y.v32 - (x.p + x.v32)),
    ritm: ritmul(b.cheltuit, b.limita, Math.min(...b.rows.map((r) => Number(r.prima))), b.scurt.revine),
    apel: { min: min === null || account === "eu" ? min : Math.min(din, min), din },
    poze: { n: poze, din: limitaPoze(pro) },
  };
}
