// Instagram, în aplicație: contul legat, postările (cardul din chat și ecranul Postări) și pozele care pleacă cu ele.
// Pozele mari rămân în telefon până apasă omul Aprob; abia atunci urcă la server.
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useSyncExternalStore } from "react";
import { cereJson } from "./cont";
import { laUitare } from "./profil";
import { laLegare } from "./google-voie";

export type StarePost = "ciorna" | "aprobat" | "urca" | "publica" | "postat" | "eroare";
export type Post = { id: string; fisier: string; poze?: number; raport?: number; titlu: string; text: string; la: number; stare: StarePost; link?: string; eroare?: string };
export type Insta = { permis: boolean; legat?: boolean; nume?: string; poate?: boolean; buton?: boolean; eroare?: string };

const API = "/api/fulger/postari";
type Tot = { insta: Insta | null; postari: Post[] | null; /** Ce a schimbat omul pe card, după id. */ ales: Record<string, { text?: string; la?: number; poze?: string[]; renuntat?: boolean }> };
const gol = (): Tot => ({ insta: null, postari: null, ales: {} });
let tot = gol();
const asculta = new Set<() => void>();
const pune = (x: Partial<Tot>) => {
  tot = { ...tot, ...x };
  asculta.forEach((f) => f());
};
export const useInsta = <T>(alege: (t: Tot) => T): T =>
  useSyncExternalStore(
    (f) => (asculta.add(f), () => void asculta.delete(f)),
    () => alege(tot),
  );
/** Textul, ora sau pozele, schimbate pe card înainte de Aprob. */
export const schimbaCard = (id: string, x: Tot["ales"][string]) => pune({ ales: { ...tot.ales, [id]: { ...tot.ales[id], ...x } } });
export const punePostari = (postari: Post[]) => pune({ postari });

let peDrum: Promise<void> | null = null;
/** Întreabă serverul de cont și de postări (o singură cerere odată). */
export const incarcaInsta = (): Promise<void> =>
  (peDrum ??= (async () => {
    const g = generatie;
    const i = await cereJson<Insta>("/api/fulger/instagram");
    const p = i.ok && i.d.permis ? await cereJson<{ postari: Post[] }>(API) : null;
    if (g === generatie) pune({ ...(i.ok ? { insta: i.d } : {}), ...(p?.ok ? { postari: p.d.postari } : {}) });
  })().finally(() => (peDrum = null)));

export async function schimbaPoate(poate: boolean): Promise<boolean> {
  const era = tot.insta;
  if (era) pune({ insta: { ...era, poate } });
  const r = await cereJson("/api/fulger/instagram", { method: "PATCH", body: { poate } });
  if (!r.ok && era) pune({ insta: era });
  return r.ok;
}
export async function deconecteazaInsta(): Promise<boolean> {
  const era = tot.insta;
  if (era) pune({ insta: { ...era, legat: false, nume: undefined } });
  const r = await cereJson("/api/fulger/instagram", { method: "DELETE" });
  if (!r.ok && era) pune({ insta: era });
  return r.ok;
}
/** Deschide Instagram și așteaptă să termine omul: ok, nebifat, anulat, eroare. null = ecranul nu mai e. */
export async function leagaInsta(culoare: string, viu: () => boolean): Promise<string | null> {
  const r = await cereJson<{ url: string; n: string }>("/api/fulger/instagram/conecteaza");
  if (!viu()) return null;
  if (!r.ok || !r.d.url?.startsWith("https://")) return "eroare";
  const g = await laLegare(
    r.d,
    async (n) => {
      const x = await cereJson<{ r?: string }>(`/api/fulger/instagram/conecteaza?gata=${encodeURIComponent(n)}`);
      return x.ok ? x.d : {};
    },
    culoare,
    viu,
  );
  await incarcaInsta();
  return g?.r ?? null;
}

// ---------- pozele ----------

const dir = () => new Directory(Paths.document, "fulger-insta");
const fisier = (at: number, k: number) => new File(dir(), `${at}-${k}.jpg`);
/** Pozele mari ale mesajului, ținute în telefon o vreme: în chat rămân doar cele mici. */
export function tinePozele(at: number, poze: string[]) {
  if (!tot.insta?.permis) return;
  try {
    const d = dir();
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    // Ce e mai vechi de două săptămâni nu mai pleacă nicăieri.
    for (const f of d.list()) if (f instanceof File && Number(f.name.split("-")[0]) < Date.now() - 14 * 86_400_000) f.delete();
    poze.forEach((p, k) => p.startsWith("data:") && fisier(at, k).write(p.slice(p.indexOf(",") + 1), { encoding: "base64" }));
  } catch (e) {
    console.warn("Poze Instagram:", e);
  }
}
/** Poza mare dacă o mai avem, altfel cea mică din chat. */
export const pozaMare = (at: number, k: number, mica: string): string => {
  try {
    const f = fisier(at, k);
    return f.exists ? f.uri : mica;
  } catch {
    return mica;
  }
};
/** Ce primește Instagram: de la 4:5 (în picioare) la 1.91:1 (culcat). */
export const raportBun = (w: number, h: number) => Math.min(1.91, Math.max(0.8, w / h || 1));

/** Decupată din mijloc la raportul postării, JPEG, cel mult 1440 px. */
async function pregateste(uri: string, raport: number): Promise<string> {
  let u = uri, temp: File | null = null;
  if (uri.startsWith("data:")) {
    temp = new File(Paths.cache, `insta-${Math.random().toString(36).slice(2)}.jpg`);
    temp.write(uri.slice(uri.indexOf(",") + 1), { encoding: "base64" });
    u = temp.uri;
  }
  try {
    const img = await ImageManipulator.manipulate(u).renderAsync();
    const w = Math.min(img.width, Math.floor(img.height * raport)), h = Math.min(img.height, Math.floor(img.width / raport));
    const ctx = ImageManipulator.manipulate(img).crop({ originX: Math.floor((img.width - w) / 2), originY: Math.floor((img.height - h) / 2), width: w, height: h });
    const k = Math.min(1, 1440 / Math.max(w, h));
    if (k < 1) ctx.resize({ width: Math.round(w * k), height: Math.round(h * k) });
    const r = await ctx.renderAsync();
    for (const compress of [0.88, 0.7, 0.5]) {
      const s = await r.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      const b = (s.base64 ?? "").replace(/\s+/g, "");
      if (b && b.length < 1_550_000) return b;
    }
    throw new Error("poza e prea mare");
  } finally {
    if (temp?.exists) temp.delete();
  }
}

/** Aprob: urcă pozele, apoi pune postarea la rând. Întoarce mesajul de eroare, sau „” dacă a mers. */
export async function aproba(id: string, x: { text: string; la: number; poze: string[]; raport: number }): Promise<string> {
  try {
    const gata = await Promise.all(x.poze.map((p) => pregateste(p, x.raport)));
    for (const [k, date] of gata.entries()) {
      const r = await cereJson(`${API}/poza`, { method: "POST", body: { id, k, date } });
      if (!r.ok) return r.error;
    }
  } catch (e) {
    console.warn("Postare:", e);
    return "Nu pot folosi poza asta. Alege alta.";
  }
  const r = await cereJson<{ postari: Post[] }>(API, { method: "POST", body: { chat: { id, text: x.text, la: x.la, poze: x.poze.length, raport: x.raport } } });
  if (!r.ok) return r.error;
  punePostari(r.d.postari);
  return "";
}
export async function opreste(id: string): Promise<string> {
  const r = await cereJson<{ postari: Post[] }>(`${API}?id=${id}`, { method: "DELETE" });
  if (r.ok) punePostari(r.d.postari);
  return r.ok ? "" : r.error;
}
export const rescrie = (text: string, cum: "scurt" | "vesel") => cereJson<{ text: string }>("/api/fulger/instagram", { method: "POST", body: { text, cum } });

let generatie = 0;
laUitare(() => {
  generatie++;
  tot = gol();
  try {
    if (dir().exists) dir().delete();
  } catch {}
  asculta.forEach((f) => f());
});
