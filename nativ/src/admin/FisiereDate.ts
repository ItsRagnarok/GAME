// Fila „Fișiere” din admin, partea fără ecran: lista, urcarea pe bucăți, descărcarea, mutările și ștergerile.
// Aceleași pași ca pe site: POST { nou } → PUT ?id=&nr= (fiecare bucată, octeți simpli) → POST { gata }.
// Starea stă aici (nu în ecran), ca urcările să meargă mai departe și dacă schimbi fila din admin.
import { Directory, File as FsFile, FileMode, Paths } from "expo-file-system";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import * as Sharing from "expo-sharing";
import { useSyncExternalStore } from "react";
import { cere, cuSesiune } from "@/lib/api";
import { cereJson } from "@/lib/cont";
import { LUNI, ora } from "@/admin/parti";
import { vibreaza } from "@/lib/vibratii";

export type Fisier = { id: string; nume: string; cale: string; tip: string; marime: number; dosar: string; creat: number };
export type Urcare = { cheie: string; nume: string; procent: number; eroare?: string; opreste: AbortController };
/** Un fișier ales pe telefon (din Poze sau din Fișiere), gata de urcat. */
export type DeUrcat = { uri: string; nume: string; tip: string; marime: number };

export const API = "/api/fulger/fisiere";
export const leg = (f: Pick<Fisier, "id">, descarca = false) => `${API}?id=${encodeURIComponent(f.id)}${descarca ? "&d=1" : ""}`;
/** Poze mici în listă doar pentru pozele ușoare, ca lista să se încarce repede. */
export const mic = (f: Fisier) => (f.tip.startsWith("image/") && f.marime < 5_000_000 ? cuSesiune(leg(f)) : null);

export const marime = (b: number) =>
  b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : b >= 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

/** „azi, 09:05” sau „3 dec. 2026”, ca pe site. */
export const cand = (ms: number) => {
  const d = new Date(ms);
  if (d.toDateString() === new Date().toDateString()) return `azi, ${ora(ms).padStart(5, "0")}`;
  const l = LUNI[d.getMonth()];
  return `${d.getDate()} ${l === "mai" ? l : `${l}.`} ${d.getFullYear()}`;
};
export const fisiereText = (n: number) => (n === 1 ? "1 fișier" : `${n} fișiere`);

export type Fel = "poza" | "video" | "audio" | "pdf" | "text" | "tabel" | "arhiva" | "altul";
export function fel(f: Pick<Fisier, "tip" | "nume">): Fel {
  const t = f.tip,
    n = f.nume.toLowerCase();
  if (t.startsWith("image/")) return "poza";
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  if (t === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (/\.(xlsx?|csv|ods|numbers)$/.test(n)) return "tabel";
  if (/\.(zip|rar|7z|tar|gz)$/.test(n)) return "arhiva";
  if (t.startsWith("text/") || /\.(docx?|odt|rtf|txt|md|pages|pptx?|key)$/.test(n)) return "text";
  return "altul";
}
export const ICON: Record<Fel, string> = {
  poza: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9.5a1.5 1.5 0 1 0 0-.01",
  video: "M4 6h11v12H4zM15 10l5-3v10l-5-3",
  audio: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  pdf: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4",
  text: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 15h7M9 18h5",
  tabel: "M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",
  arhiva: "M5 4h14v16H5zM12 4v2M12 8v2M12 12v2M10.5 15h3v3h-3z",
  altul: "M6 3h9l4 4v14H6zM14 3v5h5",
};
export const UP = "M12 16V4M7 9l5-5 5 5M5 20h14";
export const DOWN = "M12 4v12M7 11l5 5 5-5M5 20h14";
export const BIFA = "M5 12.5l4.5 4.5L19 7.5";

/** Numele unui dosar, curățat ca pe server. */
export const curataDosar = (s: string) => s.replace(/[\\/]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

// ---------- Starea (o singură dată pentru toată aplicația) ----------

type Stare = { lista: Fisier[] | null; loc: { ocupat: number; limita: number } | null; eroare: string; urcari: Urcare[]; nota: string; dosareNoi: string[] };
let st: Stare = { lista: null, loc: null, eroare: "", urcari: [], nota: "", dosareNoi: [] };
const asculta = new Set<() => void>();
function pune(p: Partial<Stare> | ((s: Stare) => Partial<Stare>)) {
  st = { ...st, ...(typeof p === "function" ? p(st) : p) };
  asculta.forEach((l) => l());
}
export function useFisiere() {
  return useSyncExternalStore(
    (l) => {
      asculta.add(l);
      return () => asculta.delete(l);
    },
    () => st,
  );
}
export const setNota = (nota: string) => pune({ nota });
const setLista = (f: (l: Fisier[]) => Fisier[]) => pune((s) => ({ lista: s.lista ? f(s.lista) : s.lista }));
const peUrcare = (cheie: string, f: (u: Urcare) => Urcare | null) =>
  pune((s) => ({ urcari: s.urcari.flatMap((u) => (u.cheie === cheie ? (f(u) ?? []) : [u])) }));
export const inchideUrcarea = (cheie: string) => peUrcare(cheie, () => null);

/** Dosarele goale făcute acum (pe server un dosar există doar cât are fișiere). */
export const adaugaDosar = (n: string) => pune((s) => ({ dosareNoi: s.dosareNoi.includes(n) ? s.dosareNoi : [...s.dosareNoi, n] }));
export const schimbaDosarNou = (vechi: string, nou: string) =>
  pune((s) => ({ dosareNoi: nou ? s.dosareNoi.map((x) => (x === vechi ? nou : x)) : s.dosareNoi.filter((x) => x !== vechi) }));

let seIncarca: Promise<void> | null = null;
export function incarca() {
  seIncarca ??= (async () => {
    const r = await cereJson<{ fisiere: Fisier[]; ocupat: number; limita: number }>(API);
    if (r.ok) pune({ lista: r.d.fisiere, loc: { ocupat: r.d.ocupat, limita: r.d.limita }, eroare: "" });
    else pune((s) => ({ eroare: r.error, lista: s.lista ?? [] }));
  })().finally(() => (seIncarca = null));
  return seIncarca;
}

// ---------- Urcarea ----------

/** O cerere care aruncă eroarea serverului (pentru pașii urcării, care au nevoie de oprire). */
async function cerut<T>(path: string, init: { method: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer>; signal?: AbortSignal }): Promise<T> {
  const r = await cere(path, init);
  const d = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (r.status === 401) throw new Error("Sesiunea a expirat. Ieși și intră din nou.");
  if (!r.ok || !d) throw new Error(d?.error || "Serverul n-a răspuns cum trebuie. Mai încearcă o dată.");
  return d;
}

/** Semnalul opririi, plus un termen (în Hermes nu e AbortSignal.any/timeout peste tot). */
function cuTermen(opreste: AbortSignal, ms: number) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  const stop = () => c.abort();
  opreste.addEventListener("abort", stop);
  return { signal: c.signal, gata: () => (clearTimeout(t), opreste.removeEventListener("abort", stop)) };
}

/** Citește octeții [de, pana) dintr-un fișier de pe telefon. */
async function bucata(h: ReturnType<FsFile["open"]>, de: number, pana: number) {
  h.offset = de;
  const out = new Uint8Array(pana - de);
  let pus = 0;
  while (pus < out.length) {
    const b = await h.readBytes(out.length - pus);
    if (!b.length) throw new Error("Nu am putut citi fișierul de pe telefon.");
    out.set(b, pus);
    pus += b.length;
  }
  return out;
}

/** Copiile făcute de alegătoare (în cache) se șterg după urcare, ca să nu ocupe telefonul. */
function curataCopia(uri: string) {
  try {
    if (!uri.startsWith(Paths.cache.uri)) return;
    const f = new FsFile(uri);
    if (f.exists) f.delete();
  } catch {}
}

const semn = (dosar: string, nume: string, marime: number) => `${dosar}\u0000${nume.trim().slice(0, 200)}\u0000${marime}`;

/** Urcă pe rând fișierele alese în dosarul `aici`. Ce e deja urcat (nume, mărime, dosar) se sare singur. */
export async function urca(fisiere: DeUrcat[], aici: string) {
  pune({ nota: "" });
  let sarite = 0;
  const urcate = new Set((st.lista ?? []).map((f) => semn(f.dosar, f.nume, f.marime)));
  for (const file of fisiere) {
    const s = semn(aici, file.nume, file.marime);
    if (urcate.has(s)) {
      sarite++;
      curataCopia(file.uri);
      continue;
    }
    const cheie = `${file.nume}-${file.marime}-${Math.random()}`;
    const opreste = new AbortController();
    pune((x) => ({ urcari: [...x.urcari, { cheie, nume: file.nume, procent: 0, opreste }] }));
    let id = "";
    const handles: ReturnType<FsFile["open"]>[] = [];
    try {
      const start = await cerut<{ id: string; bucata: number; bucati: number; exista?: Fisier }>(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nou: { nume: file.nume, dosar: aici, tip: file.tip, marime: file.marime } }),
        signal: opreste.signal,
      });
      if (start.exista) {
        // Serverul îl avea deja (urcat din altă parte sau lista nu era la zi).
        sarite++;
        urcate.add(s);
        inchideUrcarea(cheie);
        continue;
      }
      id = start.id;
      // Câte trei bucăți deodată, fiecare cu cititorul ei; fiecare bucată se mai încearcă de două ori dacă pică.
      let urm = 0;
      let gata = 0;
      const una = async (h: ReturnType<FsFile["open"]>, nr: number) => {
        for (let i = 0; ; i++) {
          const t = cuTermen(opreste.signal, 60_000);
          try {
            const date = await bucata(h, nr * start.bucata, Math.min(file.marime, (nr + 1) * start.bucata));
            await cerut(`${API}?id=${encodeURIComponent(id)}&nr=${nr}`, {
              method: "PUT",
              headers: { "content-type": "application/octet-stream" },
              body: date,
              signal: t.signal,
            });
            return;
          } catch (e) {
            if (opreste.signal.aborted || i >= 2) throw e;
            await new Promise((r) => setTimeout(r, 800 * (i + 1)));
          } finally {
            t.gata();
          }
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(3, start.bucati) }, async () => {
          const h = new FsFile(file.uri).open(FileMode.ReadOnly);
          handles.push(h);
          while (urm < start.bucati) {
            await una(h, urm++);
            const procent = (++gata / start.bucati) * 100;
            peUrcare(cheie, (u) => ({ ...u, procent }));
          }
        }),
      );
      const { fisier } = await cerut<{ fisier: Fisier }>(API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ gata: { id } }),
      });
      setLista((l) => [fisier, ...l]);
      urcate.add(s);
      inchideUrcarea(cheie);
    } catch (e) {
      if (id) void cere(`${API}?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
      const m = opreste.signal.aborted ? "Oprit." : (e as Error)?.message || "Nu s-a putut urca.";
      peUrcare(cheie, (u) => ({ ...u, eroare: m }));
    } finally {
      for (const h of handles)
        try {
          h.close();
        } catch {}
      curataCopia(file.uri);
    }
  }
  void incarca(); // ca să se vadă și locul rămas
  if (sarite) pune({ nota: sarite === 1 ? "Un fișier era deja urcat, așa că l-am sărit." : `${sarite} fișiere erau deja urcate, așa că le-am sărit.` });
}

// ---------- Schimbări (se văd pe loc; dacă serverul refuză, revin și spun de ce) ----------

export async function sterge(f: Fisier) {
  const inainte = st.lista;
  setLista((l) => l.filter((x) => x.id !== f.id));
  const r = await cereJson(`${API}?id=${encodeURIComponent(f.id)}`, { method: "DELETE" });
  if (r.ok) return setNota(`Am șters „${f.nume}”.`);
  pune({ lista: inainte, nota: r.error });
  void incarca();
}

export async function schimba(f: Fisier, ce: { dosar?: string; nume?: string }) {
  const inainte = st.lista;
  const nou = { ...f, ...ce };
  setLista((l) => l.map((x) => (x.id === f.id ? nou : x)));
  const r = await cereJson(API, { method: "PATCH", body: { id: f.id, dosar: nou.dosar, nume: ce.nume } });
  if (r.ok) return true;
  pune({ lista: inainte, nota: r.error });
  void incarca();
  return false;
}

export async function stergeMulte(ids: string[], mesaj: string) {
  if (!ids.length) return;
  const inainte = st.lista;
  setLista((l) => l.filter((x) => !ids.includes(x.id)));
  const r = await cereJson(API, { method: "DELETE", body: { ids } });
  if (r.ok) setNota(mesaj);
  else pune({ lista: inainte, nota: r.error });
  void incarca();
}

export async function mutaMulte(ids: string[], d: string, mesaj: string) {
  if (!ids.length) return;
  const inainte = st.lista;
  setLista((l) => l.map((x) => (ids.includes(x.id) ? { ...x, dosar: d } : x)));
  const r = await cereJson(API, { method: "PATCH", body: { ids, dosar: d } });
  if (r.ok) return setNota(mesaj);
  pune({ lista: inainte, nota: r.error });
  void incarca();
}

/** Redenumește un dosar cu tot ce e în el. */
export async function redenumesteDosar(vechi: string, nou: string) {
  const inainte = st.lista;
  const are = (st.lista ?? []).some((x) => x.dosar === vechi);
  setLista((l) => l.map((x) => (x.dosar === vechi ? { ...x, dosar: nou } : x)));
  schimbaDosarNou(vechi, nou);
  if (!are) return true;
  const r = await cereJson(API, { method: "PATCH", body: { dosarVechi: vechi, dosar: nou } });
  if (r.ok) return true;
  pune({ lista: inainte, nota: r.error });
  void incarca();
  return false;
}

// ---------- Pe telefon: deschide și salvează ----------

/** Numele bun de pus pe disc (fără bare, nu gol). */
const numeDisc = (n: string) => n.replace(/[\\/:\u0000]+/g, " ").trim().slice(0, 180) || "fisier";

/** Aduce fișierul în cache (o dată; a doua oară e deja acolo). `pas`: cât a venit, 0–1. */
async function adu(f: Fisier, pas: (p: number) => void): Promise<FsFile> {
  const dir = new Directory(Paths.cache, "fulger-fisiere", f.id);
  const dest = new FsFile(dir, numeDisc(f.nume));
  if (dest.exists && dest.size === f.marime) return dest;
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const s = cuSesiune(leg(f, true));
  let ultim = -1;
  try {
    return await FsFile.downloadFileAsync(s.uri, dest, {
      headers: s.headers,
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) => {
        const p = Math.floor((bytesWritten / Math.max(1, totalBytes > 0 ? totalBytes : f.marime)) * 100);
        if (p !== ultim) pas((ultim = p) / 100);
      },
    });
  } catch (e) {
    const m = String((e as Error)?.message ?? "");
    throw new Error(/404/.test(m) ? "Fișierul nu mai există." : /40[13]/.test(m) ? "Sesiunea a expirat. Ieși și intră din nou." : "Nu am putut aduce fișierul. Verifică internetul.");
  }
}

/** Deschide fișierul în vizualizatorul telefonului (Quick Look pe iPhone); dacă nu-l știe, foaia de partajare. */
export async function deschide(f: Fisier) {
  setNota(`Se deschide „${f.nume}”…`);
  try {
    const local = await adu(f, (p) => setNota(`Se deschide „${f.nume}”… ${Math.round(p * 100)}%`));
    setNota("");
    const poate = await local.canPreview({ mimeType: f.tip || undefined }).catch(() => false);
    if (poate) await local.preview({ title: f.nume, mimeType: f.tip || undefined });
    else await imparte(local, f);
  } catch (e) {
    setNota((e as Error).message || "Nu am putut deschide fișierul.");
  }
}

async function imparte(local: FsFile, f: Fisier) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Telefonul nu poate salva fișierul de aici.");
  await Sharing.shareAsync(local.uri, { mimeType: f.tip || undefined, dialogTitle: f.nume });
}

/** Se vede în aplicație (poze, clipuri, sunete); restul se deschide cu vizualizatorul telefonului. */
export const seVedeAici = (f: Fisier) => ["poza", "video", "audio"].includes(fel(f));
export const inGalerie = (f: Fisier) => fel(f) === "poza" || fel(f) === "video";

/** Direct în galerie, fără să mai alegi nimic. false = telefonul n-a dat voie sau nu știe formatul: atunci rămâne foaia de partajare. */
async function punInGalerie(local: FsFile): Promise<boolean> {
  try {
    if (!(await requestPermissionsAsync(true)).granted) return false;
    await Asset.create(local.uri);
    return true;
  } catch (e) {
    console.warn("Galerie:", e);
    return false;
  }
}

/** Pe telefon: pozele și clipurile intră singure în galerie; la restul se deschide foaia de partajare (Salvează în Fișiere, AirDrop). */
export async function peTelefon(f: Fisier, cuFoaia = false) {
  const verb = cuFoaia ? "Se pregătește" : "Se salvează";
  setNota(`${verb} „${f.nume}”…`);
  try {
    const local = await adu(f, (p) => setNota(`${verb} „${f.nume}”… ${Math.round(p * 100)}%`));
    if (!cuFoaia && inGalerie(f) && (await punInGalerie(local))) {
      void vibreaza("pocnet");
      setNota(`Am pus „${f.nume}” în galerie.`);
      return true;
    }
    setNota("");
    // Foaia nu spune dacă ai ales „Salvează” sau ai închis-o, așa că nu pretindem că s-a salvat.
    await imparte(local, f);
    return true;
  } catch (e) {
    setNota((e as Error).message || "Nu am putut salva pe telefon.");
    return false;
  }
}

/** Mai multe: pe rând, câte o foaie de partajare pentru fiecare; se oprește la prima care nu merge. */
export async function descarcaMulte(fs: Fisier[]) {
  for (const f of fs) if (!(await peTelefon(f))) return;
  if (fs.length > 1 && fs.every(inGalerie)) setNota(`Am pus toate cele ${fs.length} în galerie.`);
}
