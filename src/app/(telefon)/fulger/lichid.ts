// Lichidul din fulgerul de la „Consumul tău”: fulgerul e sticla, iar lichidul stă în ea după cum ții telefonul.
// Același fișier e și în aplicația nativă (nativ/src/lib/lichid.ts); se schimbă împreună. Merge pe firul de desen
// („worklet”), deci fără React și fără nimic din afara lui. Coordonatele sunt cele ale fulgerului: 24 × 24, y în jos.

/** Conturul sticlei: fulgerul din toată aplicația. */
export const FULGER = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const PX = [15.6, 4.4, 11.3, 8.6, 19.7, 12.8];
const PY = [1, 13.6, 13.6, 23, 10.3, 10.3];
/** Mijlocul lui: în jurul lui se socotește suprafața. */
export const CX = 12.05;
export const CY = 12;
/** Cât de lată e suprafața desenată (trece de sticlă în ambele părți, oricum ar fi întors telefonul). */
export const RAZA = 14;
const N = 6;

export type Lichid = {
  /** Încotro e josul pentru lichid (radiani, 0 = în josul ecranului, spre dreapta e +) și cât de repede se clatină. */
  unghi: number;
  viteza: number;
  /** Cât de plin e acum (0–1); merge lin spre țintă. */
  nivel: number;
  /** Valurile: cât de mari și unde au ajuns. */
  val: number;
  faza: number;
  /** Suprafața: cât de departe de mijloc, pe direcția lui „jos”. */
  h: number;
  /** Bulele: câte cinci numere pe bulă (x, y, rază, viteză, fază). */
  bule: number[];
  /** Ce simțea telefonul la cadrul de dinainte, ca să prindă smuciturile. */
  gx: number;
  gy: number;
};

export const BULE = 9;

export function lichidNou(nivel: number): Lichid {
  "worklet";
  const bule: number[] = [];
  for (let i = 0; i < BULE; i++) {
    const r = Math.abs(Math.sin(i * 91.7 + 3.1));
    bule.push(6 + 12 * r, 30, 0.16 + 0.3 * Math.abs(Math.sin(i * 12.9)), 1.3 + 2.2 * Math.abs(Math.sin(i * 47.3)), i * 1.7);
  }
  return { unghi: 0, viteza: 0, nivel, val: 0.25, faza: 0, h: RAZA, bule, gx: 0, gy: 1 };
}

/** Aria sticlei aflată de partea lichidului: tot ce e la cel puțin `h` de mijloc, spre „jos” (dx, dy). */
function aria(dx: number, dy: number, h: number): number {
  "worklet";
  let a = 0;
  let x0 = 0, y0 = 0, xp = 0, yp = 0, n = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const di = (PX[i] - CX) * dx + (PY[i] - CY) * dy - h;
    const dj = (PX[j] - CX) * dx + (PY[j] - CY) * dy - h;
    for (let k = 0; k < 2; k++) {
      let x: number, y: number;
      if (k === 0) {
        if (di < 0) continue;
        x = PX[i];
        y = PY[i];
      } else {
        if (di >= 0 === dj >= 0) continue;
        const t = di / (di - dj);
        x = PX[i] + (PX[j] - PX[i]) * t;
        y = PY[i] + (PY[j] - PY[i]) * t;
      }
      if (n === 0) {
        x0 = x;
        y0 = y;
      } else a += xp * y - x * yp;
      xp = x;
      yp = y;
      n++;
    }
  }
  a += xp * y0 - x0 * yp;
  return Math.abs(a) / 2;
}

/** Unde stă suprafața ca lichidul să ocupe exact `nivel` din sticlă, oricum ar fi întoarsă. */
export function suprafata(unghi: number, nivel: number): number {
  "worklet";
  const dx = Math.sin(unghi), dy = Math.cos(unghi);
  const tinta = aria(dx, dy, -2 * RAZA) * Math.max(0, Math.min(1, nivel));
  let sus = -RAZA, jos = RAZA;
  for (let i = 0; i < 22; i++) {
    const m = (sus + jos) / 2;
    if (aria(dx, dy, m) > tinta) sus = m;
    else jos = m;
  }
  return (sus + jos) / 2;
}

const inApropiere = (a: number) => {
  "worklet";
  return a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
};

/**
 * Un pas. `dt` în secunde; (gx, gy) = încotro trage pământul pe ecran, în g-uri (drept în mână: 0, 1; întins pe masă: 0, 0).
 * Lichidul nu se oprește pe loc: trece de poziție și se întoarce, ca într-o sticlă.
 */
export function pas(l: Lichid, dt: number, gx: number, gy: number, tinta: number) {
  "worklet";
  dt = Math.min(0.05, Math.max(0, dt));
  const g = Math.min(1, Math.hypot(gx, gy));
  // Aproape întins pe masă, „jos” nu mai înseamnă nimic: se așază încet cum e desenat fulgerul.
  const plin = Math.max(0, Math.min(1, (g - 0.12) / 0.3));
  const spre = plin > 0 ? Math.atan2(gx, gy) : 0;
  const k = 9 + 62 * plin * g;
  const frana = 2.1 + 1.5 * (1 - plin);
  // pași mici: la un cadru lung nu sare
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const d = dt / n;
  for (let i = 0; i < n; i++) {
    l.viteza += (-k * Math.sin(inApropiere(l.unghi - spre) / 2) * 2 - frana * l.viteza) * d;
    l.unghi += l.viteza * d;
  }
  l.unghi = inApropiere(l.unghi);
  // o smucitură face valuri și când telefonul rămâne la fel de drept
  const smuc = Math.hypot(gx - l.gx, gy - l.gy);
  l.gx = gx;
  l.gy = gy;
  l.val = Math.min(1.5, l.val + smuc * 1.1 + Math.abs(l.viteza) * dt * 0.9);
  l.val += (0.22 - l.val) * Math.min(1, dt * 1.25);
  l.faza += dt * (2.1 + l.val * 1.6);
  l.nivel += (tinta - l.nivel) * Math.min(1, dt * 1.9);
  if (Math.abs(tinta - l.nivel) < 0.0004) l.nivel = tinta;
  l.h = suprafata(l.unghi, l.nivel);

  const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
  for (let i = 0; i < l.bule.length; i += 5) {
    const v = l.bule[i + 3];
    l.bule[i + 4] += dt * 2.6;
    const leg = Math.sin(l.bule[i + 4]) * 0.35;
    l.bule[i] += (-dx * v + dy * leg) * dt;
    l.bule[i + 1] += (-dy * v - dx * leg) * dt;
    const ad = (l.bule[i] - CX) * dx + (l.bule[i + 1] - CY) * dy;
    if (ad < l.h + 0.25 || ad > RAZA + 2 || Math.abs((l.bule[i] - CX) * dy - (l.bule[i + 1] - CY) * dx) > 9) {
      // a ajuns sus: pleacă alta de la fund
      const s = Math.sin(l.faza * 13.7 + i * 5.3) * 5.5;
      const jos = l.h + (RAZA - l.h) * (0.62 + 0.3 * Math.abs(Math.sin(l.faza * 7.1 + i)));
      l.bule[i] = CX + dx * jos + dy * s;
      l.bule[i + 1] = CY + dy * jos - dx * s;
    }
  }
}

/** Un val de la deget: împinge lichidul într-o parte (+1 / -1). */
export function atinge(l: Lichid, parte: number) {
  "worklet";
  l.viteza += parte * 3.4;
  l.val = Math.min(1.5, l.val + 0.75);
}

/** Cât se ridică suprafața în locul `s` de-a lungul ei (de la -RAZA la RAZA). `strat` 1 = valul din spate, mai domol. */
export function valul(l: Lichid, s: number, strat: number): number {
  "worklet";
  const f = strat ? -l.faza * 0.8 + 1.9 : l.faza;
  const a = l.val * (strat ? 0.85 : 1);
  return a * (0.62 * Math.sin(s * 0.72 + f) + 0.3 * Math.sin(s * 1.35 - f * 1.3 + 0.8) + 0.12 * Math.sin(s * 2.6 + f * 2.1)) - (strat ? 0.32 : 0);
}

/** Conturul lichidului, ca puncte x, y unul după altul: suprafața cu valuri, apoi pe dedesubt. Primele PUNCTE perechi sunt suprafața. */
export const PUNCTE = 33;
export function contur(l: Lichid, strat: number): number[] {
  "worklet";
  const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
  // gol sau plin de tot: valurile s-ar vedea unde nu e lichid (sau i-ar face goluri)
  const cat = Math.min(1, l.nivel / 0.05, (1 - l.nivel) / 0.03);
  const p: number[] = [];
  for (let i = 0; i < PUNCTE; i++) {
    const s = -RAZA + (2 * RAZA * i) / (PUNCTE - 1);
    const h = l.h - valul(l, s, strat) * Math.max(0, cat);
    p.push(CX + dx * h + dy * s, CY + dy * h - dx * s);
  }
  const f = RAZA + 3;
  p.push(CX + dx * f + dy * RAZA, CY + dy * f - dx * RAZA, CX + dx * f - dy * RAZA, CY + dy * f + dx * RAZA);
  return p;
}
