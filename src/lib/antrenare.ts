import "server-only";
import { q } from "./d1";
import { FULGER_MODEL } from "./identitate";

// Datele din care va învăța modelul Fulger: nota dată de om unui răspuns (👍/👎) și,
// doar dacă omul a fost de acord, mesajul și răspunsul, curățate de date personale.
// Nu se păstrează cine a scris: fără cont, fără mail, fără nume de fișier.

/** Scoate ce poate identifica pe cineva: mailuri, telefoane, IBAN, CNP, carduri, linkuri cu date. */
export function curata(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\bRO\d{2}[A-Z]{4}[A-Z0-9]{16}\b/gi, "[iban]")
    .replace(/\b[1-8]\d{12}\b/g, "[cnp]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[număr]")
    .replace(/(?:\+?40|0)[ .-]?7\d{2}[ .-]?\d{3}[ .-]?\d{3}\b/g, "[telefon]")
    .replace(/(?:\+\d{1,3}[ .-]?)?\(?\d{2,4}\)?[ .-]?\d{3}[ .-]?\d{3,4}\b/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[telefon]" : m))
    .replace(/https?:\/\/\S+\?\S+/g, "[link]")
    .slice(0, 8000);
}

export async function acord(account: string): Promise<boolean | null> {
  const r = await q<{ da: number }>("SELECT da FROM antrenare_acord WHERE account = ?", [account]);
  return r.length ? r[0].da === 1 : null;
}

export async function setAcord(account: string, da: boolean) {
  await q(
    "INSERT INTO antrenare_acord (account, da) VALUES (?, ?) ON CONFLICT(account) DO UPDATE SET da = excluded.da, at = datetime('now')",
    [account, da ? 1 : 0],
  );
}

export type Nota = { nota: 1 | -1; intrebare: string; raspuns: string; context: { role: "user" | "assistant"; content: string }[] };

/** Salvează nota. Textul intră doar cu acordul omului; altfel rămâne doar nota (pentru statistică). */
export async function salveaza(n: Nota, cuText: boolean, pro: boolean) {
  const ctx = cuText ? JSON.stringify(n.context.slice(-6).map((t) => ({ role: t.role, content: curata(t.content).slice(0, 2000) }))) : "";
  await q("INSERT INTO antrenare (nota, intrebare, raspuns, context, pro, model) VALUES (?, ?, ?, ?, ?, ?)", [
    n.nota,
    cuText ? curata(n.intrebare) : "",
    cuText ? curata(n.raspuns) : "",
    ctx,
    pro ? 1 : 0,
    FULGER_MODEL,
  ]);
}

export async function statistici() {
  const r = await q<{ bune: number; slabe: number; cuText: number }>(
    "SELECT SUM(nota = 1) AS bune, SUM(nota = -1) AS slabe, SUM(raspuns != '') AS cuText FROM antrenare",
  );
  return { bune: Number(r[0]?.bune ?? 0), slabe: Number(r[0]?.slabe ?? 0), cuText: Number(r[0]?.cuText ?? 0) };
}
