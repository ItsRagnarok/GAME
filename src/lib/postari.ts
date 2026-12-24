import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { serverSecret } from "./auth";
import { loadChogni } from "./chogni";
import { q } from "./d1";
import { unFisier } from "./fisiere";
import { openText, sealText } from "./google";
import TEXTE from "./postari-texte.json";
import { publishLater, sendPush } from "./push";

// Postările programate pe Instagram, doar pentru contul proprietarului (API-ul oficial Meta, „Instagram API with Instagram Login”).
// Clipurile stau în Fișiere; pleacă singure doar cele aprobate. Pași: container → așteptăm să-l prelucreze Instagram → publicare.
// Codul de acces se pune în Vercel (INSTAGRAM_TOKEN). Ține 60 de zile; cel reînnoit stă criptat în baza de date.

const CONT = "eu";
const PRE = "postare:";
const GRAF = "https://graph.instagram.com";
const VER = "v27.0";
const MAX_DELAY = 7 * 24 * 3600 - 120;
export const MAX_TEXT = 2200;

/** ciorna → aprobat → urca (la Instagram se prelucrează) → publica → postat; eroare: n-a plecat. */
export type Stare = "ciorna" | "aprobat" | "urca" | "publica" | "postat" | "eroare";
export type Postare = { id: string; fisier: string; nume: string; text: string; la: number; stare: Stare; atins: number; container?: string; link?: string; eroare?: string };

const curata = (nume: string) => nume.replace(/\.[^.]+$/, "").replace(/^\d+[-_ ]/, "").replace(/[-_]+/g, " ").trim();
/** „07-cafeaua.mp4” → „Cafeaua”; numele făcute din litere la întâmplare devin „Clip”. */
export const titlu = (nume: string) => {
  const t = curata(nume);
  return /^[\p{L}\d ]{2,60}$/u.test(t) && !(/\d/.test(t) && /[A-Z]/.test(t.slice(1))) && !/[a-z][A-Z]{1,}/.test(t) ? t[0].toUpperCase() + t.slice(1) : "Clip";
};
export const textPentru = (nume: string) => (TEXTE as Record<string, string>)[nume.replace(/ ?\(\d+\)(?=\.)/, "")] ?? "";

const citeste = (value: string): Postare | null => {
  try {
    return JSON.parse(value) as Postare;
  } catch {
    return null;
  }
};
export async function una(id: string): Promise<Postare | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [CONT, PRE + id]);
  return r ? citeste(r.value) : null;
}
/** Schimbă postarea doar dacă e încă într-una din stările `din` (două treziri deodată nu postează de două ori). */
async function schimba(id: string, din: Stare[], ce: Partial<Postare>, la?: number): Promise<Postare | null> {
  const [r] = await q<{ value: string }>(
    `UPDATE settings SET value = json_patch(value, ?) WHERE account = ? AND key = ? AND json_extract(value, '$.stare') IN (${din.map(() => "?").join(",")})${la ? " AND json_extract(value, '$.la') = CAST(? AS INTEGER)" : ""} RETURNING value`,
    [JSON.stringify({ ...ce, atins: Date.now() }), CONT, PRE + id, ...din, ...(la ? [la] : [])],
  );
  return r ? citeste(r.value) : null;
}

export async function lista(): Promise<Postare[]> {
  const rows = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key LIKE 'postare:%'", [CONT]);
  const l = rows.map((r) => citeste(r.value)).filter((p): p is Postare => !!p);
  // Rămasă la jumătate (serverul a căzut): n-o mai încercăm singuri, ca să nu apară de două ori.
  await Promise.all(
    l.map(async (p, i) => {
      if ((p.stare === "urca" || p.stare === "publica") && Date.now() - p.atins > 40 * 60_000)
        l[i] = (await schimba(p.id, ["urca", "publica"], { stare: "eroare", eroare: "Nu știu sigur dacă a plecat. Uită-te pe Instagram înainte s-o pui din nou." })) ?? p;
      // Ora a trecut și n-a pornit nimic (trezirea s-a pierdut).
      else if (p.stare === "aprobat" && Date.now() - p.la > 60 * 60_000) l[i] = (await schimba(p.id, ["aprobat"], { stare: "eroare", eroare: "N-a pornit la oră. Alege altă oră și aprob-o din nou." })) ?? p;
    }),
  );
  return l.sort((a, b) => a.la - b.la);
}

export async function adauga(l: { fisier: string; la: number }[]) {
  for (const x of l) {
    const f = await unFisier(x.fisier);
    if (!f || !f.tip.startsWith("video/")) continue;
    const p: Postare = { id: crypto.randomUUID().slice(0, 13), fisier: f.id, nume: f.nume, text: textPentru(f.nume), la: x.la, stare: "ciorna", atins: Date.now() };
    await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?)", [CONT, PRE + p.id, JSON.stringify(p)]);
  }
}

export async function salveaza(id: string, ce: { text: string; la: number; aproba: boolean }, origin: string): Promise<Postare | null> {
  const p = await schimba(id, ["ciorna", "aprobat", "eroare"], { text: ce.text.slice(0, MAX_TEXT), la: ce.la, stare: ce.aproba ? "aprobat" : "ciorna", eroare: null as never, container: null as never });
  if (p?.stare !== "aprobat") return p;
  try {
    await programeaza(p.id, p.la, origin);
  } catch (err) {
    await schimba(id, ["aprobat"], { stare: "ciorna" });
    throw err;
  }
  return p;
}
export const scoate = (id: string) =>
  q("DELETE FROM settings WHERE account = ? AND key = ? AND json_extract(value, '$.stare') NOT IN ('urca', 'publica') RETURNING key", [CONT, PRE + id]).then((r) => r.length > 0);

const programeaza = (id: string, la: number, origin: string) => publishLater(`${origin}/api/fulger/postari/pleaca`, { id, la }, Math.min(MAX_DELAY, Math.max(5, (la - Date.now()) / 1000)));

// ---------- contul ----------

class MetaError extends Error {}
async function graf<T>(cale: string, token: string, body?: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${GRAF}/${VER}/${cale}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(40_000),
    cache: "no-store",
  });
  const d = (await r.json().catch(() => null)) as (T & { error?: { message?: string; code?: number; error_user_msg?: string } }) | null;
  if (r.ok && d && !d.error) return d;
  const e = d?.error;
  console.error("Instagram:", r.status, e?.code, String(e?.message ?? "").slice(0, 200));
  if (e?.code === 190) throw new MetaError("Codul de la Instagram nu mai e bun. Fă altul la Meta și pune-l în Vercel.");
  if (e?.code === 10 || e?.code === 200) throw new MetaError("Instagram nu dă voie aplicației să posteze pe contul ăsta.");
  if (e?.code === 9 || e?.code === 4) throw new MetaError("Ai ajuns la limita de postări pe zi a Instagramului.");
  throw new MetaError((e?.error_user_msg || e?.message || `Instagram a răspuns cu ${r.status}.`).slice(0, 240));
}

const amprenta = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
/** Codul de acces bun acum; după o săptămână se reînnoiește singur. „” = nu e pus. */
async function cod(): Promise<string> {
  const env = process.env.INSTAGRAM_TOKEN?.trim() ?? "";
  if (!env) return "";
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'instagram-cod'", [CONT]).catch(() => []);
  let t = env;
  let de = 0;
  try {
    const v = JSON.parse(r?.value ?? "null") as { cutie: string; de: number; din: string } | null;
    if (v?.din === amprenta(env)) {
      t = openText(v.cutie);
      de = v.de;
    }
  } catch {}
  const pune = (x: string) =>
    q("INSERT INTO settings (account, key, value) VALUES (?, 'instagram-cod', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [CONT, JSON.stringify({ cutie: sealText(x), de: Date.now(), din: amprenta(env) })]);
  // Unul nou pus în Vercel: îl ținem minte cu data de azi (Meta reînnoiește doar coduri mai vechi de o zi).
  if (!de) await pune(t).catch((err) => console.error("Instagram, cod:", err));
  else if (Date.now() - de > 7 * 24 * 3600_000) {
    const x = (await fetch(`${GRAF}/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: t })}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" })
      .then((y) => y.json())
      .catch(() => null)) as { access_token?: string } | null;
    if (x?.access_token) {
      t = x.access_token;
      await pune(t).catch((err) => console.error("Instagram, cod:", err));
    } else console.error("Instagram: codul nu s-a reînnoit.");
  }
  return t;
}
const cine = (token: string) => graf<{ user_id: string; username: string }>("me?fields=user_id,username", token);

export async function cont(): Promise<{ legat: boolean; nume?: string; eroare?: string }> {
  try {
    const t = await cod();
    return t ? { legat: true, nume: (await cine(t)).username } : { legat: false };
  } catch (err) {
    return { legat: false, eroare: err instanceof MetaError ? err.message : "Nu mă pot conecta la Instagram acum." };
  }
}

// ---------- linkul temporar al clipului ----------

const semn = (id: string, pana: number) => createHmac("sha256", serverSecret()).update(`postare-clip:${id}:${pana}`).digest("base64url");
const linkClip = (id: string, origin: string) => {
  const pana = Date.now() + 2 * 3600_000;
  return `${origin}/api/fulger/postari/clip?${new URLSearchParams({ id, pana: String(pana), s: semn(id, pana) })}`;
};
export function linkBun(id: string, pana: number, s: string) {
  if (!id || !(pana > Date.now())) return false;
  const a = Buffer.from(semn(id, pana)), b = Buffer.from(s);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- plecarea ----------

async function anunta(titluN: string, mesaj: string, origin: string) {
  const s = await loadChogni(CONT).catch(() => null);
  if (s?.sub) await sendPush(s.sub, { title: titluN, body: mesaj, at: Date.now(), conv: "main" }, origin).catch((err) => console.error("Postări, notificare:", err));
}
async function cade(p: Postare, err: unknown, origin: string) {
  const eroare = err instanceof MetaError ? err.message : "Ceva n-a mers. Aprob-o din nou.";
  if (!(err instanceof MetaError)) console.error("Postări:", err);
  if (await schimba(p.id, ["urca", "publica"], { stare: "eroare", eroare })) await anunta("N-a plecat pe Instagram", `${titlu(p.nume)}: ${eroare}`, origin);
  return "eroare";
}

/** Chemat de QStash: la oră (fără `pas`), apoi din când în când până prelucrează Instagram clipul. */
export async function pleaca(m: { id: string; la: number; pas?: number }, origin: string): Promise<string> {
  const urm = (pas: number) => publishLater(`${origin}/api/fulger/postari/pleaca`, { id: m.id, la: m.la, pas }, pas < 4 ? 20 : 45);
  if (!m.pas) {
    const p = await una(m.id);
    if (!p || p.stare !== "aprobat" || p.la !== m.la) return "schimbată";
    if (m.la - Date.now() > 90_000) {
      await programeaza(m.id, m.la, origin);
      return "mai târziu";
    }
    const a = await schimba(m.id, ["aprobat"], { stare: "urca" }, m.la);
    if (!a) return "dublură";
    try {
      const t = await cod();
      if (!t) throw new MetaError("Contul de Instagram nu e legat.");
      if (!(await unFisier(a.fisier))) throw new MetaError("Clipul nu mai e în Fișiere.");
      const { user_id } = await cine(t);
      const c = await graf<{ id: string }>(`${user_id}/media`, t, { media_type: "REELS", video_url: linkClip(a.fisier, origin), caption: a.text });
      await schimba(m.id, ["urca"], { container: c.id });
      await urm(1);
      return "urcă";
    } catch (err) {
      return cade(a, err, origin);
    }
  }
  const p = await una(m.id);
  if (!p?.container || p.stare !== "urca" || p.la !== m.la) return "gata";
  try {
    const t = await cod();
    const stare = async () => (await graf<{ status_code: string; status?: string }>(`${p.container}?fields=status_code,status`, t)).status_code;
    const s = await stare();
    if (s === "IN_PROGRESS") {
      if (m.pas >= 30) throw new MetaError("Instagram n-a terminat de prelucrat clipul. Mai încearcă.");
      await urm(m.pas + 1);
      return "se prelucrează";
    }
    if (s !== "FINISHED" && s !== "PUBLISHED") throw new MetaError("Instagram n-a primit clipul. Verifică formatul (MP4, vertical).");
    if (!(await schimba(m.id, ["urca"], { stare: "publica" }))) return "dublură";
    let link: string | undefined;
    if (s === "FINISHED") {
      try {
        const { user_id } = await cine(t);
        const r = await graf<{ id: string }>(`${user_id}/media_publish`, t, { creation_id: p.container });
        link = (await graf<{ permalink?: string }>(`${r.id}?fields=permalink`, t).catch(() => null))?.permalink;
      } catch (err) {
        // Poate a apucat să se publice, dar răspunsul s-a pierdut.
        if ((await stare().catch(() => "")) !== "PUBLISHED") throw err;
      }
    }
    await schimba(m.id, ["publica"], { stare: "postat", ...(link ? { link } : {}) });
    await anunta("Postat pe Instagram", titlu(p.nume), origin);
    return "postat";
  } catch (err) {
    return cade(p, err, origin);
  }
}
