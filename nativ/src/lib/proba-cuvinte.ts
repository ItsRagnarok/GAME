// Testul de auz din apelurile de probă: aceleași cuvinte ca pe server și pe site (src/lib/demo-cuvinte.ts).

export const TEST_APEL = ["Bună, Fulger", "Mâine la nouă", "Cluj-Napoca"];
export const TEST_CHOGNI = ["Da", "Amână o oră"];
/** Câte replici libere are după test. */
export const REPLICI_DEMO = 3;

const curat = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

/** A spus (cam) cuvintele cerute? Măcar jumătate din ele, în orice ordine. */
export function aSpus(auzit: string, cerut: string): boolean {
  const a = new Set(curat(auzit));
  const c = curat(cerut);
  const gasite = c.filter((w) => a.has(w) || [...a].some((x) => x.length > 3 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4))))).length;
  return gasite >= Math.max(1, Math.ceil(c.length / 2));
}
