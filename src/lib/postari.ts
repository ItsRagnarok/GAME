import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverSecret } from "./auth";
import { loadChogni } from "./chogni";
import { q } from "./d1";
import { unFisier } from "./fisiere";
import { contInsta, graf, MetaError } from "./instagram";
import TEXTE from "./postari-texte.json";
import { publishLater, sendPush } from "./push";

// Postările programate pe Instagram: clipurile proprietarului (din Fișiere, din Admin) și pozele oamenilor (din chat).
// Pleacă singure doar cele aprobate. Pași: container → așteptăm să-l prelucreze Instagram → publicare.
// Stau în „settings”, la „postare:<id>”; pozele, la „postare-poza:<id>:<nr>”, și dispar la o lună după ce s-a postat.

const PRE = "postare:";
const POZA = "postare-poza:";
const MAX_DELAY = 7 * 24 * 3600 - 120;
export const MAX_TEXT = 2200;
export const MAX_POZE = 4;
/** Cât poate avea o poză, în base64 (o valoare din baza de date ține cel mult 2 MB). */
export const MAX_POZA = 1_600_000;
/** Câte postări pot sta la rând, pe om. */
export const MAX_RAND = 60;

/** ciorna → aprobat → urca (la Instagram se prelucrează) → publica → postat; eroare: n-a plecat. */
export type Stare = "ciorna" | "aprobat" | "urca" | "publica" | "postat" | "eroare";
export type Postare = { id: string; /** Clipul din Fișiere; gol la poze. */ fisier: string; /** Câte poze are. */ poze?: number; /** Lățime / înălțime. */ raport?: number; nume: string; text: string; la: number; stare: Stare; atins: number; container?: string; link?: string; eroare?: string };

const curata = (nume: string) => nume.replace(/\.[^.]+$/, "").replace(/^\d+[-_ ]/, "").replace(/[-_]+/g, " ").trim();
/** „07-cafeaua.mp4” → „Cafeaua”; numele făcute din litere la întâmplare devin „Clip”. */
export const titlu = (nume: string) => {
  if (!/\.\w{2,4}$/.test(nume)) return nume;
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
export async function una(account: string, id: string): Promise<Postare | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, PRE + id]);
  return r ? citeste(r.value) : null;
}
/** Schimbă postarea doar dacă e încă într-una din stările `din` (două treziri deodată nu postează de două ori). */
async function schimba(account: string, id: string, din: Stare[], ce: Partial<Postare>, la?: number): Promise<Postare | null> {
  const [r] = await q<{ value: string }>(
    `UPDATE settings SET value = json_patch(value, ?) WHERE account = ? AND key = ? AND json_extract(value, '$.stare') IN (${din.map(() => "?").join(",")})${la ? " AND json_extract(value, '$.la') = CAST(? AS INTEGER)" : ""} RETURNING value`,
    [JSON.stringify({ ...ce, atins: Date.now() }), account, PRE + id, ...din, ...(la ? [la] : [])],
  );
  return r ? citeste(r.value) : null;
}

export async function lista(account: string): Promise<Postare[]> {
  const rows = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key LIKE 'postare:%'", [account]);
  const l = rows.map((r) => citeste(r.value)).filter((p): p is Postare => !!p);
  // Rămasă la jumătate (serverul a căzut): n-o mai încercăm singuri, ca să nu apară de două ori.
  await Promise.all(
    l.map(async (p, i) => {
      if ((p.stare === "urca" || p.stare === "publica") && Date.now() - p.atins > 40 * 60_000)
        l[i] = (await schimba(account, p.id, ["urca", "publica"], { stare: "eroare", eroare: "Nu știu sigur dacă a plecat. Uită-te pe Instagram înainte s-o pui din nou." })) ?? p;
      // Ora a trecut și n-a pornit nimic (trezirea s-a pierdut).
      else if (p.stare === "aprobat" && Date.now() - p.la > 60 * 60_000) l[i] = (await schimba(account, p.id, ["aprobat"], { stare: "eroare", eroare: "N-a pornit la oră. Alege altă oră și aprob-o din nou." })) ?? p;
    }),
  );
  // Pozele nu rămân la noi degeaba: la o lună după ce s-a postat, dispar cu tot cu rând (pe Instagram rămân).
  const vechi = l.filter((p) => p.poze && p.stare === "postat" && Date.now() - p.la > 30 * 24 * 3600_000);
  await Promise.all(vechi.map((p) => scoate(account, p.id)));
  return l.filter((p) => !vechi.includes(p)).sort((a, b) => a.la - b.la);
}

export async function adauga(account: string, l: { fisier: string; la: number }[]) {
  for (const x of l) {
    const f = await unFisier(x.fisier);
    if (!f || !f.tip.startsWith("video/")) continue;
    const p: Postare = { id: crypto.randomUUID().slice(0, 13), fisier: f.id, nume: f.nume, text: textPentru(f.nume), la: x.la, stare: "ciorna", atins: Date.now() };
    await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?)", [account, PRE + p.id, JSON.stringify(p)]);
  }
}

export async function salveaza(account: string, id: string, ce: { text: string; la: number; aproba: boolean }, origin: string): Promise<Postare | null> {
  const p = await schimba(account, id, ["ciorna", "aprobat", "eroare"], { text: ce.text.slice(0, MAX_TEXT), la: ce.la, stare: ce.aproba ? "aprobat" : "ciorna", eroare: null as never, container: null as never });
  if (p?.stare !== "aprobat") return p;
  try {
    await programeaza(account, p.id, p.la, origin);
  } catch (err) {
    await schimba(account, id, ["aprobat"], { stare: "ciorna" });
    throw err;
  }
  return p;
}
export async function scoate(account: string, id: string): Promise<boolean> {
  const r = await q("DELETE FROM settings WHERE account = ? AND key = ? AND json_extract(value, '$.stare') NOT IN ('urca', 'publica') RETURNING key", [account, PRE + id]);
  if (r.length) await scoatePoze(account, id);
  return r.length > 0;
}
const scoatePoze = (account: string, id: string) => q("DELETE FROM settings WHERE account = ? AND key LIKE ?", [account, `${POZA}${id}:%`]).catch((err) => console.error("Postări, poze:", err));

export const idBun = (id: unknown): id is string => typeof id === "string" && /^[0-9a-z-]{4,40}$/.test(id);

/** O poză a postării, urcată din telefon după ce omul a apăsat Aprob. JPEG, în base64. */
export async function punePoza(account: string, id: string, k: number, date: string): Promise<boolean> {
  if (date.length > MAX_POZA || !date.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(date)) return false;
  // Cât e la rând sau pleacă, pozele nu se mai schimbă pe sub ea.
  const p = await una(account, id);
  if (p && p.stare !== "ciorna" && p.stare !== "eroare") return false;
  await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, `${POZA}${id}:${k}`, date], 20_000);
  return true;
}
export async function poza(account: string, id: string, k: number): Promise<Buffer | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, `${POZA}${id}:${k}`], 20_000);
  return r ? Buffer.from(r.value, "base64") : null;
}

/** Postarea din chat, aprobată: intră la rând cu pozele deja urcate. Aceeași apăsare de două ori nu face două postări. */
export async function aprobaDinChat(account: string, x: { id: string; text: string; la: number; poze: number; raport: number }, origin: string): Promise<"ok" | "plin" | "farapoze" | "plecata"> {
  const [n] = await q<{ poze: number; rand: number }>(
    "SELECT (SELECT count(*) FROM settings WHERE account = ?1 AND key LIKE ?2) AS poze, (SELECT count(*) FROM settings WHERE account = ?1 AND key LIKE 'postare:%' AND json_extract(value, '$.stare') IN ('ciorna', 'aprobat')) AS rand",
    [account, `${POZA}${x.id}:%`],
  );
  if (Number(n.poze) < x.poze) return "farapoze";
  if (Number(n.rand) >= MAX_RAND) return "plin";
  const p: Postare = { id: x.id, fisier: "", poze: x.poze, raport: x.raport, nume: x.text.split("\n")[0].slice(0, 80) || "Poză", text: x.text, la: x.la, stare: "ciorna", atins: Date.now() };
  await q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value WHERE json_extract(settings.value, '$.stare') IN ('ciorna', 'eroare')", [account, PRE + x.id, JSON.stringify(p)]);
  const s = await salveaza(account, x.id, { text: x.text, la: x.la, aproba: true }, origin);
  return s ? "ok" : "plecata";
}

const programeaza = (account: string, id: string, la: number, origin: string) => publishLater(`${origin}/api/fulger/postari/pleaca`, { account, id, la }, Math.min(MAX_DELAY, Math.max(5, (la - Date.now()) / 1000)));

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

/** La fel, pentru o poză: id-ul semnat spune și al cui e. */
const linkPoza = (account: string, id: string, k: number, origin: string) => linkClip(`poza:${Buffer.from(account).toString("base64url")}:${id}:${k}`, origin);
export function pozaDinLink(id: string): { account: string; id: string; k: number } | null {
  const m = /^poza:([\w-]+):([0-9a-z-]+):(\d)$/.exec(id);
  return m ? { account: Buffer.from(m[1], "base64url").toString("utf8"), id: m[2], k: Number(m[3]) } : null;
}

// ---------- plecarea ----------

async function anunta(account: string, titluN: string, mesaj: string, origin: string) {
  const s = await loadChogni(account).catch(() => null);
  if (s?.sub) await sendPush(s.sub, { title: titluN, body: mesaj, at: Date.now(), conv: "main" }, origin).catch((err) => console.error("Postări, notificare:", err));
}
async function cade(account: string, p: Postare, err: unknown, origin: string) {
  const eroare = err instanceof MetaError ? err.message : "Ceva n-a mers. Aprob-o din nou.";
  if (!(err instanceof MetaError)) console.error("Postări:", err);
  if (await schimba(account, p.id, ["urca", "publica"], { stare: "eroare", eroare })) await anunta(account, "N-a plecat pe Instagram", `${titlu(p.nume)}: ${eroare}`, origin);
  return "eroare";
}

async function legat(account: string) {
  const c = await contInsta(account);
  if (!c) throw new MetaError("Contul de Instagram nu e legat. Îl legi din Conexiuni.");
  if (!c.poate) throw new MetaError("Ai oprit postatul din Conexiuni.");
  return c;
}

/** Chemat de QStash: la oră (fără `pas`), apoi din când în când până prelucrează Instagram clipul. */
export async function pleaca(m: { account: string; id: string; la: number; pas?: number }, origin: string): Promise<string> {
  const urm = (pas: number) => publishLater(`${origin}/api/fulger/postari/pleaca`, { account: m.account, id: m.id, la: m.la, pas }, pas < 4 ? 20 : 45);
  if (!m.pas) {
    const p = await una(m.account, m.id);
    if (!p || p.stare !== "aprobat" || p.la !== m.la) return "schimbată";
    if (m.la - Date.now() > 90_000) {
      await programeaza(m.account, m.id, m.la, origin);
      return "mai târziu";
    }
    const a = await schimba(m.account, m.id, ["aprobat"], { stare: "urca" }, m.la);
    if (!a) return "dublură";
    try {
      const i = await legat(m.account);
      let c: { id: string };
      if (a.fisier) {
        if (!(await unFisier(a.fisier))) throw new MetaError("Clipul nu mai e în Fișiere.");
        c = await graf(`${i.id}/media`, i.token, { media_type: "REELS", video_url: linkClip(a.fisier, origin), caption: a.text });
      } else if ((a.poze ?? 0) > 1) {
        // Mai multe poze: fiecare cu containerul ei, apoi unul care le ține pe toate.
        const copii = await Promise.all(Array.from({ length: a.poze! }, (_, k) => graf<{ id: string }>(`${i.id}/media`, i.token, { image_url: linkPoza(m.account, a.id, k, origin), is_carousel_item: true })));
        c = await graf(`${i.id}/media`, i.token, { media_type: "CAROUSEL", children: copii.map((x) => x.id).join(","), caption: a.text });
      } else c = await graf(`${i.id}/media`, i.token, { image_url: linkPoza(m.account, a.id, 0, origin), caption: a.text });
      await schimba(m.account, m.id, ["urca"], { container: c.id });
      await urm(1);
      return "urcă";
    } catch (err) {
      return cade(m.account, a, err, origin);
    }
  }
  const p = await una(m.account, m.id);
  if (!p?.container || p.stare !== "urca" || p.la !== m.la) return "gata";
  try {
    const { token: t, id: user } = await legat(m.account);
    const stare = async () => (await graf<{ status_code: string; status?: string }>(`${p.container}?fields=status_code,status`, t)).status_code;
    const s = await stare();
    if (s === "IN_PROGRESS") {
      if (m.pas >= 30) throw new MetaError("Instagram n-a terminat de prelucrat postarea. Mai încearcă.");
      await urm(m.pas + 1);
      return "se prelucrează";
    }
    if (s !== "FINISHED" && s !== "PUBLISHED") throw new MetaError(p.fisier ? "Instagram n-a primit clipul. Verifică formatul (MP4, vertical)." : "Instagram n-a primit pozele. Mai încearcă.");
    if (!(await schimba(m.account, m.id, ["urca"], { stare: "publica" }))) return "dublură";
    let link: string | undefined;
    if (s === "FINISHED") {
      try {
        const r = await graf<{ id: string }>(`${user}/media_publish`, t, { creation_id: p.container });
        link = (await graf<{ permalink?: string }>(`${r.id}?fields=permalink`, t).catch(() => null))?.permalink;
      } catch (err) {
        // Poate a apucat să se publice, dar răspunsul s-a pierdut.
        if ((await stare().catch(() => "")) !== "PUBLISHED") throw err;
      }
    }
    await schimba(m.account, m.id, ["publica"], { stare: "postat", ...(link ? { link } : {}) });
    await anunta(m.account, "Postat pe Instagram", titlu(p.nume), origin);
    return "postat";
  } catch (err) {
    return cade(m.account, p, err, origin);
  }
}
