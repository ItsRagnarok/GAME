// Cât te știe Fulger (ca pe site): provocarea zilei, nivelul, rezumatul de duminică și Nucleu memorie.
import { cere } from "./api";

export type Provocare = { id: string; q: string };
export type Rezumat = { zi: string; pct: number; crestere: number; aflat: { q: string; a: string }[]; stil: string[]; serie: number; nivel: string };
export type Leg = {
  pct: number;
  nivel: number;
  niveluri: string[];
  urmator: { nume: string; la: number } | null;
  serie: number;
  azi: Provocare | null;
  puncte: number;
  nestiute: Provocare[];
  nivelVazut: number;
  ceUrmeaza: string[];
  ceAsteapta: string | null;
  rezumat: Rezumat | null;
};

const eLeg = (d: unknown): d is Leg => !!d && typeof (d as Leg).pct === "number" && Array.isArray((d as Leg).niveluri);

export async function incarcaLeg(): Promise<Leg | null> {
  try {
    const res = await cere("/api/fulger/legatura");
    if (!res.ok) return null;
    const d = await res.json();
    return eLeg(d) ? d : null;
  } catch {
    return null;
  }
}

/** {fac:"raspuns", id, text} · {fac:"ascunde"} · {fac:"nivel", nivel} · {fac:"rezumat"} */
export async function trimiteLeg(b: Record<string, unknown>): Promise<Leg | null> {
  try {
    const res = await cere("/api/fulger/legatura", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    if (!res.ok) return null;
    const d = await res.json();
    return eLeg(d) ? d : null;
  } catch {
    return null;
  }
}

/** „La 50% deveniți prieteni” */
export const deveniti = (nume: string) => ({ "Cunoștință": "cunoștințe", Prieten: "prieteni", Frate: "frați", "Ca tine": "unul și același" })[nume] ?? nume.toLowerCase();

/** Săptămâna rezumatului, scurt: „14–20 dec”. */
export const ziScurt = (d: string) => {
  const end = new Date(`${d}T12:00:00Z`);
  const start = new Date(end.getTime() - 6 * 86_400_000);
  const LUNI = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sept", "oct", "nov", "dec"];
  const luna = (x: Date) => LUNI[x.getUTCMonth()];
  return start.getUTCMonth() === end.getUTCMonth() ? `${start.getUTCDate()}–${end.getUTCDate()} ${luna(end)}` : `${start.getUTCDate()} ${luna(start)} – ${end.getUTCDate()} ${luna(end)}`;
};

export const linii = (r: Rezumat) => (r.aflat.length ? r.aflat.map((x) => x.a) : r.stil).slice(0, 3).map((t) => (t.length > 70 ? `${t.slice(0, 68)}…` : t));

// ---------- Nucleu memorie ----------

export type Amintire = { id: string; fel: "p" | "c"; text: string; conv?: string; at: number };
export type Nucleu = { items: Amintire[]; legaturi: [string, string][]; lucrez: boolean; error?: string };

export async function citesteNucleu(): Promise<Nucleu | { error: string }> {
  try {
    const res = await cere("/api/fulger/nucleu");
    const d = (await res.json().catch(() => ({}))) as Partial<Nucleu> & { error?: string };
    if (!res.ok) return { error: d.error ?? "Nu am putut citi memoria acum." };
    return { items: Array.isArray(d.items) ? d.items : [], legaturi: Array.isArray(d.legaturi) ? d.legaturi : [], lucrez: !!d.lucrez };
  } catch {
    return { error: "Nu am putut citi memoria acum." };
  }
}

// ---------- Notele (bun / slab) și „Ajută-l să învețe” ----------

export async function trimiteNota(b: { nota: 1 | -1; intrebare: string; raspuns: string; context: { role: string; content: string }[]; /** Are ceva din mail sau calendar: rămâne doar nota. */ casuta: boolean }) {
  await cere("/api/fulger/antrenare", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).catch(() => null);
}

// ---------- Turul (o dată pe cont) ----------

export async function turVazut(): Promise<boolean | null> {
  try {
    const res = await cere("/api/fulger/tur");
    if (!res.ok) return null;
    const d = (await res.json()) as { vazut?: unknown };
    return typeof d.vazut === "boolean" ? d.vazut : null;
  } catch {
    return null;
  }
}
export async function turGata() {
  await cere("/api/fulger/tur", { method: "POST" }).catch(() => null);
}

// ---------- Ce a prins din felul tău de a vorbi ----------

export async function stilInvatat(): Promise<string[]> {
  try {
    const res = await cere("/api/fulger/stil");
    if (!res.ok) return [];
    const d = (await res.json()) as { list?: unknown };
    return Array.isArray(d.list) ? d.list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export async function uitaStilul(): Promise<boolean> {
  const res = await cere("/api/fulger/stil", { method: "DELETE" }).catch(() => null);
  return !!res?.ok;
}

