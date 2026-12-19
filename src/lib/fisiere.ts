import "server-only";
import {
  del,
  head,
  issueSignedToken,
  presignUrl,
  type IssuedSignedToken,
} from "@vercel/blob";
import { q } from "./d1";

// „Fișiere” din admin: un drive doar pentru admin. Fișierele stau în stocarea privată Vercel Blob
// (fulger-fisiere), iar lista lor (nume, dosar, mărime) în tabelul `fisiere` din D1.

export type Fisier = {
  id: string;
  nume: string;
  cale: string;
  tip: string;
  marime: number;
  dosar: string;
  creat: number;
};

export const stocarePornita = () => !!process.env.BLOB_READ_WRITE_TOKEN;
export const PREFIX = "fisiere/";

export const curataDosar = (s: unknown) =>
  typeof s === "string"
    ? s
        .replace(/[\\/]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60)
    : "";

export async function listaFisiere(): Promise<Fisier[]> {
  return q<Fisier>(
    "SELECT id, nume, cale, tip, marime, dosar, creat FROM fisiere ORDER BY creat DESC LIMIT 2000",
    [],
    8000,
  );
}

export async function unFisier(id: string): Promise<Fisier | null> {
  const [f] = await q<Fisier>(
    "SELECT id, nume, cale, tip, marime, dosar, creat FROM fisiere WHERE id = ?",
    [id],
  );
  return f ?? null;
}

/** Trece în listă un fișier abia urcat. Verifică întâi că e chiar în stocare. */
export async function adaugaFisier(
  cale: string,
  nume: string,
  dosar: string,
): Promise<Fisier> {
  if (!cale.startsWith(PREFIX)) throw new Error("Cale greșită.");
  const b = await head(cale);
  const f: Fisier = {
    id: crypto.randomUUID(),
    nume: nume.slice(0, 200) || cale.split("/").pop() || "fișier",
    cale,
    tip: b.contentType || "",
    marime: b.size,
    dosar,
    creat: Date.now(),
  };
  await q(
    "INSERT INTO fisiere (id, nume, cale, tip, marime, dosar, creat) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(cale) DO NOTHING",
    [f.id, f.nume, f.cale, f.tip, f.marime, f.dosar, f.creat],
  );
  return f;
}

export async function stergeFisier(id: string) {
  const f = await unFisier(id);
  if (!f) return;
  await del(f.cale).catch(() => {});
  await q("DELETE FROM fisiere WHERE id = ?", [id]);
}

export async function mutaFisier(id: string, dosar: string, nume?: string) {
  if (nume)
    await q("UPDATE fisiere SET dosar = ?, nume = ? WHERE id = ?", [
      dosar,
      nume.slice(0, 200),
      id,
    ]);
  else await q("UPDATE fisiere SET dosar = ? WHERE id = ?", [dosar, id]);
}

// Un singur jeton de citire pe oră, refolosit: din el se semnează legături care țin 15 minute.
let jeton: IssuedSignedToken | null = null;
async function jetonCitire() {
  if (jeton && jeton.validUntil - Date.now() > 20 * 60_000) return jeton;
  jeton = await issueSignedToken({
    pathname: "*",
    operations: ["get"],
    validUntil: Date.now() + 60 * 60_000,
  });
  return jeton;
}

/** Legătură directă, valabilă 15 minute. `descarca` = se salvează în loc să se deschidă. */
export async function legatura(cale: string, descarca = false) {
  const { presignedUrl } = await presignUrl(await jetonCitire(), {
    operation: "get",
    pathname: cale,
    access: "private",
    validUntil: Date.now() + 15 * 60_000,
  });
  return descarca
    ? `${presignedUrl}${presignedUrl.includes("?") ? "&" : "?"}download=1`
    : presignedUrl;
}
