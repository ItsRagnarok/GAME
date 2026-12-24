// Avertizările de limită: când apar și ce scrie pe ele. La 50%, la 90% și la final, pe zi (porția zilei, doar informativ) și pe lună.
// Desenul e în avertizare/. Același fișier pe site și în aplicația nativă: src/app/(telefon)/fulger/avertizari.ts.

export type Pragul = "zi50" | "zi90" | "zi100" | "luna50" | "luna90" | "luna100";
/** Ce primește desenul (avertizare/scena.js). */
export type Avertizare = { id: Pragul; titlu: string; sub: string; buton: string };
/** Cel mai mare prag arătat deja, pentru ziua și luna de acum. */
export type Vazute = { zi?: string; z?: number; luna?: number; l?: number };
type Consum = { folosit: number; revine: number; faraLimita: boolean; azi?: number; zi?: string };

const prag = (p: number) => (p >= 100 ? 100 : p >= 90 ? 90 : p >= 50 ? 50 : 0);

/** Ziua, după ora României: porția de ieri nu mai avertizează azi. */
const ziuaAcum = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now());

/**
 * Ce e de arătat acum și ce ținem minte după. Fiecare prag apare o singură dată; dacă sare direct la 90%, nu mai vine și cel de 50%.
 * Dacă în aceeași clipă trece și ziua, și luna de un prag, apare doar luna: e mai importantă.
 */
export function deAratat(d: Consum | null, v: Vazute, en: boolean, data: (ms: number, en: boolean) => string): { a: Avertizare; vazute: Vazute } | null {
  if (!d || d.faraLimita || d.revine <= Date.now()) return null;
  const pl = prag(d.folosit), pz = d.zi && d.zi === ziuaAcum() ? prag(d.azi ?? 0) : 0;
  const luna = pl > (v.luna === d.revine ? (v.l ?? 0) : 0), zi = pz > (v.zi === d.zi ? (v.z ?? 0) : 0);
  if (!luna && !zi) return null;
  const vazute: Vazute = { ...v, ...(luna ? { luna: d.revine, l: pl } : {}), ...(zi ? { zi: d.zi, z: pz } : {}) };
  return { a: avertizare(`${luna ? "luna" : "zi"}${luna ? pl : pz}` as Pragul, { luna: d.folosit, azi: d.azi ?? 0, revine: data(d.revine, en) }, en), vazute };
}

export function avertizare(id: Pragul, n: { luna: number; azi: number; revine: string }, en: boolean): Avertizare {
  const RO: Record<Pragul, [string, string]> = {
    zi50: ["Jumi-juma", "Ai trecut de jumătatea porției de azi."],
    zi90: ["Pâlpâi", `Ai folosit ${n.azi}% din porția de azi. Mai am puțin curent.`],
    zi100: ["Noapte bună", "Porția de azi s-a dus. Scrie-mi în continuare, vorbesc și în somn."],
    luna50: ["Jumătate de lună", `Ai folosit ${n.luna}% din luna asta. Pe ${n.revine} e iar plină.`],
    luna90: ["A mai rămas un colț", `Ai folosit ${n.luna}% din luna asta. Ține-l pentru ce contează.`],
    luna100: ["Somn ușor", `Luna asta s-a dus toată. Mă trezesc pe ${n.revine}. Mementourile vin și până atunci.`],
  };
  const EN: Record<Pragul, [string, string]> = {
    zi50: ["Half and half", "You're past half of today's share."],
    zi90: ["I'm flickering", `You've used ${n.azi}% of today's share. I'm low on power.`],
    zi100: ["Good night", "Today's share is gone. Keep writing, I talk in my sleep."],
    luna50: ["Half a moon", `You've used ${n.luna}% of this month. It's full again on ${n.revine}.`],
    luna90: ["Just a sliver left", `You've used ${n.luna}% of this month. Save it for what matters.`],
    luna100: ["Sleep tight", `This month is all used up. I wake up on ${n.revine}. Your reminders still come.`],
  };
  const [titlu, sub] = (en ? EN : RO)[id];
  const buton = en ? (id === "zi100" ? "Toss the whole bed" : "Toss it") : id === "zi100" ? "Aruncă patul cu totul" : id.startsWith("luna") ? "Arunc-o" : "Aruncă-l";
  return { id, titlu, sub, buton };
}
