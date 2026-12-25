// Mementourile care se repetă: când vine următorul. Fără bază de date, ca să se poată proba singur.
// Totul se socotește pe ceasul României (ora 8 rămâne 8 și când se schimbă ora).

export type Repeta = {
  fel: "zi" | "saptamana" | "luna" | "an";
  /** Din câte în câte: 2 = din două în două zile (săptămâni, luni, ani). */
  n: number;
  /** La „saptamana”: zilele, 1 = luni … 7 = duminică. */
  zile?: number[];
  /** Ora de pe ceas. */
  ora: string;
  /** Prima dată (AAAA-LL-ZZ): de la ea se numără „din două în două”, iar la „luna” și „an” ea dă ziua (31 → ultima zi a lunii). */
  de: string;
  /** Ultima zi, dacă are una. */
  pana?: string;
  /** Zile sărite, la cererea omului („mâine nu”). */
  fara?: string[];
};

const TZ = "Europe/Bucharest";
const ZI = 86_400_000;
const f = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Ziua și ora de pe ceasul României. */
export const peCeas = (at: number): { zi: string; ora: string } => {
  const [zi, ora] = f.format(at).split(" ");
  return { zi, ora };
};
/** Momentul în care ceasul României arată ziua și ora asta. O oră sărită primăvara trece la următoarea. */
export function moment(zi: string, ora: string): number {
  const vrut = Date.parse(`${zi}T${ora}:00Z`);
  let t = vrut - 2 * 3600_000;
  for (let i = 0; i < 2; i++) {
    const c = peCeas(t);
    t += vrut - Date.parse(`${c.zi}T${c.ora}:00Z`);
  }
  return t;
}
const nr = (zi: string) => Date.parse(`${zi}T00:00:00Z`) / ZI;
const din = (n: number) => new Date(n * ZI).toISOString().slice(0, 10);
/** 1 = luni … 7 = duminică. */
export const ziuaSaptamanii = (zi: string) => ((nr(zi) + 3) % 7) + 1;
const inLuna = (an: number, luna: number, zi: number) => {
  const a = an + Math.floor(luna / 12), l = ((luna % 12) + 12) % 12;
  const ultima = new Date(Date.UTC(a, l + 1, 0)).getUTCDate();
  return `${a}-${String(l + 1).padStart(2, "0")}-${String(Math.min(zi, ultima)).padStart(2, "0")}`;
};

/** Următoarea dată strict după `dupa`; null dacă s-a terminat. */
export function urmatorul(r: Repeta, dupa: number): number | null {
  const n = Math.max(1, Math.round(r.n) || 1);
  const [an, luna, zi] = r.de.split("-").map(Number);
  const buna = (z: string): number | null | undefined => {
    if (r.pana && z > r.pana) return null;
    const t = moment(z, r.ora);
    return t > dupa && !r.fara?.includes(z) ? t : undefined;
  };
  const azi = peCeas(dupa).zi;
  const start = nr(r.de);
  if (r.fel === "zi" || r.fel === "saptamana") {
    const zile = r.zile?.length ? r.zile : [ziuaSaptamanii(r.de)];
    const luni0 = start - (ziuaSaptamanii(r.de) - 1);
    for (let d = Math.max(start, nr(azi)), i = 0; i < 800; d++, i++) {
      const ok = r.fel === "zi" ? (d - start) % n === 0 : Math.floor((d - luni0) / 7) % n === 0 && zile.includes(ziuaSaptamanii(din(d)));
      if (!ok) continue;
      const t = buna(din(d));
      if (t !== undefined) return t;
    }
    return null;
  }
  const pas = r.fel === "luna" ? n : 12 * n;
  const [a2, l2] = azi.split("-").map(Number);
  const trecut = Math.max(0, Math.floor(((a2 - an) * 12 + (l2 - luna)) / pas));
  for (let k = trecut; k < trecut + 60; k++) {
    const t = buna(inLuna(an, luna - 1 + k * pas, zi));
    if (t !== undefined) return t;
  }
  return null;
}

const ZILE = ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"];
const LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
/** „în fiecare zi la 08:00”, pe înțelesul omului. */
export function spusRepeta(r: Repeta): string {
  const [, luna, zi] = r.de.split("-").map(Number);
  const la = `la ${r.ora}${r.pana ? `, până pe ${Number(r.pana.slice(8))} ${LUNI[Number(r.pana.slice(5, 7)) - 1]}` : ""}`;
  if (r.fel === "zi") return `${r.n > 1 ? `din ${r.n} în ${r.n} zile` : "în fiecare zi"} ${la}`;
  if (r.fel === "saptamana") {
    const z = [...(r.zile?.length ? r.zile : [ziuaSaptamanii(r.de)])].sort((a, b) => a - b);
    const cum = z.join() === "1,2,3,4,5" ? "de luni până vineri" : z.join() === "6,7" ? "în fiecare weekend" : `în fiecare ${z.map((x) => ZILE[x - 1]).join(", ").replace(/, ([^,]+)$/, " și $1")}`;
    return `${cum}${r.n > 1 ? `, din ${r.n} în ${r.n} săptămâni` : ""} ${la}`;
  }
  if (r.fel === "luna") return `pe ${zi} ${r.n > 1 ? `din ${r.n} în ${r.n} luni` : "în fiecare lună"} ${la}`;
  return `pe ${zi} ${LUNI[luna - 1]} ${r.n > 1 ? `din ${r.n} în ${r.n} ani` : "în fiecare an"} ${la}`;
}
