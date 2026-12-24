import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { q } from "./d1";
import { openText, sealText } from "./google";

// Contul de Instagram al fiecărui om („Instagram API with Instagram Login”): îl leagă din Conexiuni, cu butonul.
// INSTAGRAM_APP_ID și INSTAGRAM_APP_SECRET vin din Meta › Instagram › API setup. Proprietarul poate pune în loc și un cod gata făcut (INSTAGRAM_TOKEN).
// Până aprobă Meta aplicația, merge doar pe contul proprietarului; apoi INSTAGRAM_CLIENTI=1 o deschide la Fulger Pro.

const GRAF = "https://graph.instagram.com";
const VER = "v27.0";
const CHEIE = "instagram";
const APP = () => process.env.INSTAGRAM_APP_ID?.trim() ?? "";
const SECRET = () => process.env.INSTAGRAM_APP_SECRET?.trim() ?? "";
const COD_PUS = () => process.env.INSTAGRAM_TOKEN?.trim() ?? "";
const VOI = "instagram_business_basic,instagram_business_content_publish";

export const butonOn = () => !!(APP() && SECRET());
export const instaPermis = (account: string, pro: boolean) => account === "eu" || (pro && process.env.INSTAGRAM_CLIENTI === "1");

export class MetaError extends Error {}
export async function graf<T>(cale: string, token: string, body?: Record<string, unknown>): Promise<T> {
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
  if (e?.code === 190) throw new MetaError("Nu mai am acces la Instagram. Leagă contul din nou din Conexiuni.");
  if (e?.code === 10 || e?.code === 200) throw new MetaError("Instagram nu-mi dă voie să postez pe contul ăsta. Trebuie să fie cont profesional.");
  if (e?.code === 9 || e?.code === 4) throw new MetaError("Ai ajuns la limita de postări pe zi a Instagramului.");
  throw new MetaError((e?.error_user_msg || e?.message || `Instagram a răspuns cu ${r.status}.`).slice(0, 240));
}

type Tinut = { cutie: string; de: number; nume: string; ids: string[]; poate: boolean; /** Codul din Vercel din care vine. */ din?: string };
const amprenta = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
async function tinut(account: string): Promise<Tinut | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, CHEIE]);
  try {
    return r ? (JSON.parse(r.value) as Tinut) : null;
  } catch {
    return null;
  }
}
const pune = (account: string, v: Tinut) => q("INSERT INTO settings (account, key, value) VALUES (?, ?, ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value", [account, CHEIE, JSON.stringify(v)]);

type Eu = { id?: string; user_id?: string; username: string };
const cine = (token: string) => graf<Eu>("me?fields=id,user_id,username", token);
const idurile = (e: Eu) => [...new Set([e.user_id, e.id].filter((x): x is string => !!x).map(String))];

export type ContInsta = { token: string; id: string; nume: string };
/** Contul legat, cu codul de acces bun acum (se reînnoiește singur după o săptămână; ține 60 de zile). null = nu e legat. */
export async function contInsta(account: string): Promise<(ContInsta & { poate: boolean }) | null> {
  let v = await tinut(account);
  // Codul pus de proprietar în Vercel: doar dacă n-a legat contul cu butonul.
  const env = account === "eu" ? COD_PUS() : "";
  if (env && (!v || (v.din !== undefined && v.din !== amprenta(env)))) {
    const e = await cine(env);
    v = { cutie: sealText(env), de: Date.now(), nume: e.username, ids: idurile(e), poate: v?.poate ?? true, din: amprenta(env) };
    await pune(account, v);
  }
  if (!v) return null;
  let token = openText(v.cutie);
  if (Date.now() - v.de > 7 * 24 * 3600_000) {
    const x = (await fetch(`${GRAF}/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" })
      .then((y) => y.json())
      .catch(() => null)) as { access_token?: string } | null;
    if (x?.access_token) {
      token = x.access_token;
      // Doar codul: între timp omul poate a schimbat comutatorul sau a deconectat contul.
      await q("UPDATE settings SET value = json_patch(value, ?) WHERE account = ? AND key = ? AND json_extract(value, '$.cutie') = ?", [JSON.stringify({ cutie: sealText(token), de: Date.now() }), account, CHEIE, v.cutie]).catch((err) => console.error("Instagram, cod:", err));
    } else console.error("Instagram: codul nu s-a reînnoit.");
  }
  return { token, id: v.ids[0], nume: v.nume, poate: v.poate };
}

/** Ce vede omul în Conexiuni. */
export async function stareInsta(account: string): Promise<{ legat: boolean; nume?: string; poate?: boolean; buton: boolean; eroare?: string }> {
  try {
    const c = await contInsta(account);
    return c ? { legat: true, nume: c.nume, poate: c.poate, buton: butonOn() } : { legat: false, buton: butonOn() };
  } catch (err) {
    if (!(err instanceof MetaError)) console.error("Instagram, starea:", err);
    return { legat: false, buton: butonOn(), eroare: err instanceof MetaError ? err.message : "Nu mă pot conecta la Instagram acum." };
  }
}
/** Doar din baza de date, fără să întrebe Instagramul: pentru chat. */
export const numeInsta = async (account: string): Promise<string | null> => {
  const v = await tinut(account).catch(() => null);
  return v?.poate ? v.nume : null;
};
export const poatePosta = (account: string, on: boolean) => q("UPDATE settings SET value = json_patch(value, ?) WHERE account = ? AND key = ?", [JSON.stringify({ poate: on }), account, CHEIE]);
export const scoateInsta = (account: string) => q("DELETE FROM settings WHERE account = ? AND key = ?", [account, CHEIE]);

// ---------- legarea ----------

const inapoi = (origin: string) => `${origin}/api/fulger/instagram/callback`;
export const adresaInsta = (origin: string, state: string) =>
  `https://www.instagram.com/oauth/authorize?${new URLSearchParams({ client_id: APP(), redirect_uri: inapoi(origin), response_type: "code", scope: VOI, state })}`;

/** Codul de la Instagram → acces de 60 de zile, ținut criptat. */
export async function leagaInsta(account: string, code: string, origin: string): Promise<string> {
  const r = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    body: new URLSearchParams({ client_id: APP(), client_secret: SECRET(), grant_type: "authorization_code", redirect_uri: inapoi(origin), code: code.replace(/#_$/, "") }),
    signal: AbortSignal.timeout(15_000),
  });
  type T = { access_token?: string; permissions?: string | string[] };
  const d = (await r.json().catch(() => null)) as (T & { data?: T[]; error_message?: string }) | null;
  const s = d?.data?.[0] ?? d;
  if (!r.ok || !s?.access_token) throw new Error(`Instagram ${r.status}: ${String(d?.error_message ?? "").slice(0, 200)}`);
  if (s.permissions && !String(s.permissions).includes("content_publish")) throw new MetaError("nebifat");
  const l = (await (await fetch(`${GRAF}/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: SECRET(), access_token: s.access_token })}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" })).json()) as { access_token?: string };
  if (!l.access_token) throw new Error("Instagram n-a dat accesul lung.");
  const e = await cine(l.access_token);
  await pune(account, { cutie: sealText(l.access_token), de: Date.now(), nume: e.username, ids: idurile(e), poate: true });
  return e.username;
}

/** Cererea semnată de Meta când omul scoate aplicația din Instagram sau cere ștergerea datelor. Întoarce id-ul lui, dacă semnătura e bună. */
export function cerereMeta(signed: string): string | null {
  const [s, p] = signed.split(".");
  if (!s || !p || !SECRET()) return null;
  const a = createHmac("sha256", SECRET()).update(p).digest(), b = Buffer.from(s, "base64url");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const v = JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as { user_id?: unknown };
    return v.user_id ? String(v.user_id) : null;
  } catch {
    return null;
  }
}
export const scoateDupaId = (id: string) => q(`DELETE FROM settings WHERE key = '${CHEIE}' AND EXISTS (SELECT 1 FROM json_each(json_extract(settings.value, '$.ids')) WHERE json_each.value = ?)`, [id]);

/** Pentru chat: ce știe Fulger despre postări, doar când vine vorba de ele. */
const DESPRE = /insta|post(?:ez|ea|ar|ăr|ăm|at)|<postare|\breel|hashtag/i;
export async function notaInsta(account: string, mesaje: { role: string; content: string; images?: string[] }[]): Promise<string> {
  const ultimele = mesaje.slice(-6);
  if (!ultimele.some((m) => DESPRE.test(m.content))) return "";
  const nume = await numeInsta(account);
  if (!nume) return "\n\n(Notă de sistem, nu i-o cita. Poți posta pe Instagram în locul lui, dar contul nu e legat sau postatul e oprit. Dacă cere asta, spune-i scurt: meniu › Conexiuni › Instagram.)";
  return `\n\n(Notă de sistem, nu i-o cita. Poți posta pe Instagram, pe @${nume}. Când îți cere o postare, scrii o propoziție scurtă, apoi blocul:
<postare la="AAAA-LL-ZZTHH:MM">
textul postării, gata de pus
</postare>
„la” e ora României; „acum” dacă zice acum; dacă nu spune când, propui tu o oră bună și îi zici. Pozele se iau singure din ultimul lui mesaj cu poze; dacă n-a trimis, le alege în card. Doar poze, nu clipuri. Textul e în stilul lui, scurt, cu 2-5 hashtaguri la final; nu inventa prețuri, oferte sau fapte. Cardul are butoanele Aprob și Renunț: postarea pleacă doar după ce apasă el, deci nu zice că ai postat sau ai programat. Dacă vrea altfel, scrii blocul din nou, întreg. Un singur bloc pe răspuns.)`;
}
