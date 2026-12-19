import { Capacitor } from "@capacitor/core";

/**
 * Salvarea pe telefon, în aplicația Fulger (iPhone și Android): pozele și video-urile intră direct
 * în galerie. Pe Android restul fișierelor merg în Descărcări. Pe iPhone se deschide foaia de
 * partajare, ca să le pui unde vrei. Pe site (sau într-o aplicație mai veche) nu e nimic de făcut aici:
 * descărcarea merge ca în browser.
 */
type Galerie = {
  incepe(): Promise<{ id: string }>;
  adauga(o: { id: string; date: string }): Promise<void>;
  termina(o: {
    id: string;
    tip: string;
    nume: string;
  }): Promise<{ unde: "galerie" | "descarcari" | "partajat" | "anulat" }>;
  renunta(o: { id: string }): Promise<void>;
  alege?(): Promise<{
    fisiere: { id: string; nume: string; tip: string; marime: number }[];
  }>;
  citeste?(o: { id: string; de: number; cat: number }): Promise<{ date: string }>;
  elibereaza?(o: { id: string }): Promise<void>;
};
type Cap = {
  registerPlugin?: (n: string) => unknown;
  PluginHeaders?: { name: string }[];
  isPluginAvailable?: (n: string) => boolean;
};

let plugin: Galerie | null | undefined;
export function galerie(): Galerie | null {
  if (plugin !== undefined) return plugin;
  if (typeof window === "undefined") return null;
  const cap = Capacitor as unknown as Cap;
  const are =
    cap.PluginHeaders?.some((h) => h.name === "Galerie") ||
    cap.isPluginAvailable?.("Galerie");
  plugin =
    are && cap.registerPlugin
      ? (cap.registerPlugin("Galerie") as Galerie)
      : null;
  return plugin;
}

function base64(b: Uint8Array) {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000)
    s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Aduce fișierul și îl dă telefonului bucată cu bucată (câte ~1 MB), ca să meargă și la video-uri mari. */
export async function salveazaPeTelefon(
  url: string,
  nume: string,
  tip: string,
  progres?: (p: number) => void,
) {
  const g = galerie();
  if (!g) throw new Error("Doar în aplicație.");
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok || !r.body)
    throw new Error("Nu am putut aduce fișierul. Mai încearcă o dată.");
  const total = Number(r.headers.get("content-length")) || 0;
  const { id } = await g.incepe();
  try {
    const cititor = r.body.getReader();
    let bucati: Uint8Array[] = [];
    let n = 0;
    let trimis = 0;
    const trimite = async () => {
      if (!n) return;
      const tot = new Uint8Array(n);
      let o = 0;
      for (const b of bucati) {
        tot.set(b, o);
        o += b.length;
      }
      await g.adauga({ id, date: base64(tot) });
      trimis += n;
      bucati = [];
      n = 0;
      if (total) progres?.(Math.min(1, trimis / total));
    };
    for (;;) {
      const { done, value } = await cititor.read();
      if (done) break;
      bucati.push(value);
      n += value.length;
      if (n >= 1_048_576) await trimite();
    }
    await trimite();
    return (await g.termina({ id, tip, nume })).unde;
  } catch (e) {
    g.renunta({ id }).catch(() => {});
    throw e;
  }
}

/** Un fișier de urcat: din pagină (File) sau ales din Poze pe iPhone, în calitatea originală. */
export type DeUrcat = {
  name: string;
  type: string;
  size: number;
  bucata(de: number, pana: number): Promise<Blob | Uint8Array>;
  gata?(): void;
};

export function dinPagina(f: File): DeUrcat {
  return {
    name: f.name,
    type: f.type,
    size: f.size,
    bucata: async (de, pana) => f.slice(de, pana),
  };
}

/** Pe iPhone, în aplicație: alegerea din Poze care păstrează originalul (HEIC, video 4K). */
export function pozeOriginale(): boolean {
  const g = galerie();
  if (!g || typeof g.alege !== "function") return false;
  const cap = Capacitor as unknown as { getPlatform?: () => string };
  return cap.getPlatform?.() === "ios";
}

export async function alegeDinPoze(): Promise<DeUrcat[]> {
  const g = galerie();
  if (!g?.alege || !g.citeste) return [];
  const { fisiere } = await g.alege();
  return fisiere.map((f) => ({
    name: f.nume,
    type: f.tip,
    size: f.marime,
    bucata: async (de, pana) => {
      const { date } = await g.citeste!({ id: f.id, de, cat: pana - de });
      const s = atob(date);
      const b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      return b;
    },
    gata: () => void g.elibereaza?.({ id: f.id }).catch(() => {}),
  }));
}
