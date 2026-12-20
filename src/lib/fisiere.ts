import "server-only";
import { del, issueSignedToken, presignUrl, type IssuedSignedToken } from "@vercel/blob";
import { q } from "./d1";

// „Fișiere” din admin: un drive doar pentru admin, ținut tot în baza noastră de date (D1).
// Lista stă în `fisiere`; conținutul, tăiat în bucăți de 768 KB, în `fisiere_bucati`.
// Un fișier e „gata” abia după ce au ajuns toate bucățile lui.

export type Fisier = {
  id: string;
  nume: string;
  cale: string;
  tip: string;
  marime: number;
  dosar: string;
  creat: number;
};

/** Mărimea unei bucăți. Încape cu spor sub limita bazei pentru o valoare (2 MB, în hex). */
export const BUCATA = 786_432;
/** Cât poate ține drive-ul, ca să rămână loc în bază pentru restul aplicației. */
export const LIMITA = 350 * 1_048_576;

const nrBucati = (marime: number) => Math.ceil(marime / BUCATA);
const COL = "id, nume, cale, tip, marime, dosar, creat";

export const curataDosar = (s: unknown) =>
  typeof s === "string"
    ? s
        .replace(/[\\/]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60)
    : "";

export async function listaFisiere(): Promise<Fisier[]> {
  return q<Fisier>(`SELECT ${COL} FROM fisiere WHERE gata = 1 ORDER BY creat DESC LIMIT 2000`, [], 8000);
}

type Rand = Fisier & { bucati: number; gata: number };

export async function unFisier(id: string, doarGata = true): Promise<Rand | null> {
  const [f] = await q<Rand>(`SELECT ${COL}, bucati, gata FROM fisiere WHERE id = ?${doarGata ? " AND gata = 1" : ""}`, [id]);
  return f ?? null;
}

/** Cât ocupă drive-ul acum (cu tot cu ce e pe drum). */
export async function folosit() {
  const [r] = await q<{ s: number | null }>("SELECT SUM(marime) s FROM fisiere");
  return Number(r?.s ?? 0);
}

/** Urcările lăsate la jumătate (închis telefonul, oprite) se curăță după 6 ore. */
export async function curataNeterminate() {
  const vechi = await q<{ id: string }>("SELECT id FROM fisiere WHERE gata = 0 AND creat < ?", [Date.now() - 6 * 3600_000]);
  for (const { id } of vechi) await stergeFisier(id);
}

/** Pas 1 al urcării: face loc în listă și spune câte bucăți așteaptă. */
export async function incepeFisier(nume: string, dosar: string, tip: string, marime: number) {
  if (!Number.isFinite(marime) || marime < 0) throw new Error("Fișier greșit.");
  // Același fișier (nume, mărime, dosar) e deja urcat: nu-l mai urcăm o dată, ca să nu fie dubluri.
  const [deja] = await q<Fisier>(`SELECT ${COL} FROM fisiere WHERE nume = ? AND dosar = ? AND marime = ? AND gata = 1 LIMIT 1`, [
    nume.slice(0, 200) || "fișier",
    dosar,
    Math.floor(marime),
  ]);
  if (deja) return { exista: deja };
  const liber = LIMITA - (await folosit());
  if (marime > liber)
    throw new Error(
      liber < 1_048_576
        ? "Drive-ul e plin. Șterge ceva ca să faci loc."
        : `Nu mai e loc pentru „${nume}”. Mai ai ${Math.floor(liber / 1_048_576)} MB liberi.`,
    );
  const id = crypto.randomUUID();
  await q("INSERT INTO fisiere (id, nume, cale, tip, marime, dosar, creat, bucati, gata) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)", [
    id,
    nume.slice(0, 200) || "fișier",
    `d1:${id}`,
    tip.slice(0, 120),
    Math.floor(marime),
    dosar,
    Date.now(),
    nrBucati(marime),
  ]);
  return { id, bucata: BUCATA, bucati: nrBucati(marime) };
}

/** Pas 2: o bucată. Verifică mărimea, ca să nu ajungă în bază ceva ce nu se potrivește. */
export async function puneBucata(id: string, nr: number, date: Uint8Array) {
  const f = await unFisier(id, false);
  if (!f || f.gata) throw new Error("Urcarea nu mai există. Încearcă din nou.");
  if (!Number.isInteger(nr) || nr < 0 || nr >= f.bucati) throw new Error("Bucată greșită.");
  const trebuie = nr < f.bucati - 1 ? BUCATA : f.marime - (f.bucati - 1) * BUCATA;
  if (date.byteLength !== trebuie) throw new Error("Bucata n-a ajuns întreagă. Încearcă din nou.");
  await q(
    "INSERT OR REPLACE INTO fisiere_bucati (fisier, nr, date) VALUES (?, ?, unhex(?))",
    [id, nr, Buffer.from(date).toString("hex")],
    20_000,
  );
}

/** Pas 3: dacă au ajuns toate bucățile, fișierul apare în listă. */
export async function terminaFisier(id: string): Promise<Fisier> {
  const f = await unFisier(id, false);
  if (!f) throw new Error("Urcarea nu mai există. Încearcă din nou.");
  const [r] = await q<{ n: number; s: number | null }>(
    "SELECT COUNT(*) n, SUM(length(date)) s FROM fisiere_bucati WHERE fisier = ?",
    [id],
    8000,
  );
  if (Number(r?.n) !== f.bucati || Number(r?.s ?? 0) !== f.marime)
    throw new Error("Nu au ajuns toate bucățile. Încearcă din nou.");
  await q("UPDATE fisiere SET gata = 1 WHERE id = ?", [id]);
  return { id: f.id, nume: f.nume, cale: f.cale, tip: f.tip, marime: f.marime, dosar: f.dosar, creat: f.creat };
}

export async function stergeFisier(id: string) {
  const f = await unFisier(id, false);
  if (!f) return;
  if (f.cale.startsWith("fisiere/") && process.env.BLOB_READ_WRITE_TOKEN) await del(f.cale).catch(() => {});
  await q("DELETE FROM fisiere_bucati WHERE fisier = ?", [id], 15_000);
  await q("DELETE FROM fisiere WHERE id = ?", [id]);
}

export async function mutaFisier(id: string, dosar: string, nume?: string) {
  if (nume) await q("UPDATE fisiere SET dosar = ?, nume = ? WHERE id = ?", [dosar, nume.slice(0, 200), id]);
  else await q("UPDATE fisiere SET dosar = ? WHERE id = ?", [dosar, id]);
}

/** Mută mai multe fișiere deodată în același dosar ("" = fără dosar). */
export async function mutaMulte(ids: string[], dosar: string) {
  for (let i = 0; i < ids.length; i += 50) {
    const parte = ids.slice(i, i + 50);
    await q(`UPDATE fisiere SET dosar = ? WHERE id IN (${parte.map(() => "?").join(",")})`, [dosar, ...parte]);
  }
}

/** Redenumește un dosar: toate fișierele din el trec sub numele nou. */
export async function redenumesteDosar(vechi: string, nou: string) {
  await q("UPDATE fisiere SET dosar = ? WHERE dosar = ?", [nou, vechi]);
}

export async function stergeMulte(ids: string[]) {
  for (const id of ids) await stergeFisier(id);
}

async function bucata(id: string, nr: number) {
  const [r] = await q<{ h: string }>("SELECT hex(date) h FROM fisiere_bucati WHERE fisier = ? AND nr = ?", [id, nr], 20_000);
  if (!r) throw new Error("Lipsește o bucată din fișier.");
  return new Uint8Array(Buffer.from(r.h, "hex"));
}

/** Conținutul fișierului între octeții `start` și `end` (inclusiv), bucată cu bucată.
 *  Cere bucata următoare cât timp o trimite pe cea de acum. */
export function citeste(f: Fisier, start: number, end: number): ReadableStream<Uint8Array> {
  if (f.marime === 0 || end < start) return new ReadableStream({ start: (c) => c.close() });
  const prima = Math.floor(start / BUCATA);
  const ultima = Math.floor(end / BUCATA);
  let nr = prima;
  let urm: Promise<Uint8Array> | null = bucata(f.id, nr);
  return new ReadableStream({
    async pull(c) {
      if (!urm) return c.close();
      const b = await urm;
      const aici = nr;
      nr++;
      urm = nr <= ultima ? bucata(f.id, nr) : null;
      urm?.catch(() => {});
      const de = aici === prima ? start - aici * BUCATA : 0;
      const pana = aici === ultima ? end - aici * BUCATA + 1 : b.byteLength;
      c.enqueue(b.subarray(de, pana));
      if (!urm) c.close();
    },
  });
}

// ——— Mutarea fișierelor urcate înainte în stocarea Vercel ———

let jeton: IssuedSignedToken | null = null;
async function legaturaVeche(cale: string) {
  if (!jeton || jeton.validUntil - Date.now() < 20 * 60_000)
    jeton = await issueSignedToken({ pathname: "*", operations: ["get"], validUntil: Date.now() + 60 * 60_000 });
  const { presignedUrl } = await presignUrl(jeton, {
    operation: "get",
    pathname: cale,
    access: "private",
    validUntil: Date.now() + 15 * 60_000,
  });
  return presignedUrl;
}

/** Aduce în bază fișierele care stăteau în stocarea Vercel, apoi le șterge de acolo. Câteva pe rând. */
export async function aduVechi(timpMs = 25_000) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return 0;
  const pana = Date.now() + timpMs;
  const vechi = await q<Fisier>(`SELECT ${COL} FROM fisiere WHERE cale LIKE 'fisiere/%' ORDER BY marime LIMIT 50`);
  let mutate = 0;
  for (const f of vechi) {
    if (Date.now() > pana) break;
    const r = await fetch(await legaturaVeche(f.cale), { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!r.ok) continue;
    const date = new Uint8Array(await r.arrayBuffer());
    const n = nrBucati(date.byteLength);
    for (let i = 0; i < n; i++)
      await q(
        "INSERT OR REPLACE INTO fisiere_bucati (fisier, nr, date) VALUES (?, ?, unhex(?))",
        [f.id, i, Buffer.from(date.subarray(i * BUCATA, (i + 1) * BUCATA)).toString("hex")],
        20_000,
      );
    await q("UPDATE fisiere SET cale = ?, marime = ?, bucati = ?, gata = 1 WHERE id = ?", [`d1:${f.id}`, date.byteLength, n, f.id]);
    await del(f.cale).catch(() => {});
    mutate++;
  }
  return mutate;
}
