import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { cuScop, SISTEM } from "./consum";
import { d1On, q } from "./d1";
import { amprentaComun, areRapid, eFel, eFelPro, incalzeste, type Comun, type Fel } from "./fulger";
import { qstashBase } from "./push";

// Partea comună a cererilor de chat (instrucțiunile de bază și uneltele, la fel pentru toți) stă în cache o oră.
// Cât timp cineva a vorbit de curând cu Fulger, la 10 minute QStash ne cheamă și o citim înainte să expire,
// ca primul mesaj după o pauză să n-o plătească din nou. Nimic despre vreun om: doar ce plan e și ce fel de unelte.
// În „setari”, câte un rând pe variantă: cald:<amprenta> = { fel, gmail, calendar, imap, om, la, gresit, ratat }.

const MIN = 60_000;
/** O împrospătăm după 45 de minute; după 58 e ca și expirată, o scrie următorul mesaj adevărat. */
const DE_LA = 45 * MIN;
const PANA_LA = 58 * MIN;
/** Cât o mai ținem după ultimul mesaj al cuiva. */
const FARA_OM = { pro: 24 * 60 * MIN, fulger: 16 * 60 * MIN };
/** De câte ori la rând o găsim lipsă (noi sau mesajele adevărate) până ne oprim. */
const PREA_MULTE = 2;

/**
 * om = ultimul mesaj adevărat, la = ultima scriere sau împrospătare (începutul cererii), gresit = de câte ori la rând n-am găsit-o noi,
 * ratat = de câte ori la rând n-a găsit-o primul mesaj de după o pauză, deși o împrospătasem.
 */
type Rand = Comun & { om: number; la: number; gresit: number; ratat?: number };

async function pornesteCald(origin: string) {
  const token = process.env.QSTASH_TOKEN;
  if (!token) return;
  const r = await fetch(`${qstashBase()}/v2/schedules/${origin}/api/fulger/cald`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "Upstash-Cron": "*/10 * * * *",
      "Upstash-Schedule-Id": "fulger-cald",
      // O împrospătare căzută se reia în câteva minute: la trezirea următoare ar fi deja expirată.
      "Upstash-Retries": "2",
    },
    body: "{}",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`QStash ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

/** După un mesaj adevărat: partea lui comună e folosită (și, dacă mesajul a scris-o acum în cache, de când). */
export async function noteazaCald(v: Comun, scris: boolean, t0: number, origin: string) {
  // Versiunile de probă au aceeași bază de date, dar alt text: nu le ținem pregătite.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return;
  if (!d1On()) return;
  const k = `cald:${amprentaComun(v)}`;
  // Găsită în cache, dar nu știm de când: o împrospătăm la prima trezire.
  const la = scris ? t0 : t0 - DE_LA;
  // Primul mesaj după mai mult de o oră, cu o împrospătare încă bună: doar pregătirea o putea ține în cache, deci el arată dacă ajută.
  const [are] = await q<{ ratat: number | null }>(
    `UPDATE setari SET v = json_set(v, '$.om', MAX(COALESCE(json_extract(v, '$.om'), 0), ?), '$.la', MAX(COALESCE(json_extract(v, '$.la'), 0), ?),
      '$.ratat', CASE WHEN json_extract(v, '$.om') < ? AND json_extract(v, '$.la') > ? THEN ${scris ? "COALESCE(json_extract(v, '$.ratat'), 0) + 1" : "0"} ELSE COALESCE(json_extract(v, '$.ratat'), 0) END)
     WHERE k = ? RETURNING json_extract(v, '$.ratat') AS ratat`,
    [t0, la, t0 - 60 * MIN, t0 - PANA_LA, k],
  );
  if (scris && are?.ratat) console.error("Pregătit: mesajul adevărat n-a găsit partea comună", k, are.ratat);
  if (are) return;
  const rand: Rand = { fel: v.fel, gmail: v.gmail, calendar: v.calendar, imap: v.imap, om: t0, la, gresit: 0, ratat: 0 };
  const [pus] = await q<{ k: string }>("INSERT OR IGNORE INTO setari (k, v) VALUES (?, ?) RETURNING k", [k, JSON.stringify(rand)]);
  if (!pus) return;
  try {
    await pornesteCald(origin);
  } catch (err) {
    // Fără trezire rândul ar sta degeaba: îl scoatem, ca următorul mesaj să încerce din nou.
    await q("DELETE FROM setari WHERE k = ?", [k]).catch(() => {});
    throw err;
  }
}

async function unul(k: string, text: string): Promise<string> {
  const r = JSON.parse(text) as Rand & { /** Rândurile de dinainte de alegere. */ pro?: boolean };
  const fel: Fel = eFel(r.fel) ? r.fel : r.pro ? "v32" : "fulger";
  const v: Comun = { fel, gmail: !!r.gmail, calendar: !!r.calendar, imap: !!r.imap };
  // Textul s-a schimbat de la ultima versiune: partea veche nu mai e cerută de nimeni.
  if (k !== `cald:${amprentaComun(v)}`) {
    await q("DELETE FROM setari WHERE k = ?", [k]);
    return "scoasă (text vechi)";
  }
  const acum = Date.now();
  if (acum - r.om > (eFelPro(fel) ? FARA_OM.pro : FARA_OM.fulger)) {
    // doar dacă n-a scris nimeni între timp
    await q("DELETE FROM setari WHERE k = ? AND json_extract(v, '$.om') <= ?", [k, r.om]);
    return "scoasă (nefolosită)";
  }
  if (r.gresit >= PREA_MULTE || (r.ratat ?? 0) >= PREA_MULTE) return "oprită";
  if (acum - r.la < DE_LA) return "încă bună";
  if (acum - r.la > PANA_LA) return "expirată";
  try {
    // Costul se notează singur (clientul trece prin fetchCuConsum).
    const u = await cuScop(SISTEM, eFelPro(fel) ? "Pregătit (Pro)" : "Pregătit (Fulger)", () => incalzeste(v), { fel, gmail: v.gmail, calendar: v.calendar, imap: v.imap });
    // Cache-ul e separat pe viteze: Pro V3.2 mers la viteza normală n-a împrospătat ce citesc mesajele (deci „la” rămâne).
    const altaViteza = areRapid(fel) && u.speed === "standard";
    const gasita = !altaViteza && (u.cache_read_input_tokens ?? 0) > 0;
    if (!gasita) console.error("Pregătit: partea comună nu era în cache", k, JSON.stringify({ scris: u.cache_creation_input_tokens ?? 0, viteza: u.speed }));
    await q(
      `UPDATE setari SET v = json_set(v, '$.la', MAX(COALESCE(json_extract(v, '$.la'), 0), ?), '$.gresit', ${gasita ? "0" : "COALESCE(json_extract(v, '$.gresit'), 0) + 1"}) WHERE k = ?`,
      [altaViteza ? 0 : acum, k],
    );
    return altaViteza ? "altă viteză" : gasita ? "împrospătată" : "scrisă din nou";
  } catch (err) {
    console.error("Pregătit:", k, err);
    // Cererea nu e bună așa cum e: nu mai încercăm până nu se schimbă textul. Creditul terminat dă tot 400, dar trece.
    if (err instanceof Anthropic.BadRequestError && !/credit balance is too low/i.test(err.message)) {
      await q("UPDATE setari SET v = json_set(v, '$.gresit', 9) WHERE k = ?", [k]);
      return "refuzată";
    }
    return "eroare";
  }
}

/** Chemat la 10 minute: împrospătează părțile comune folosite de curând. O problemă la una nu le oprește pe celelalte. */
export async function tineCalde(): Promise<string> {
  const rows = await q<{ k: string; v: string }>("SELECT k, v FROM setari WHERE k LIKE 'cald:%'");
  const out = await Promise.all(
    rows.map(async (r) => {
      try {
        return `${r.k}: ${await unul(r.k, r.v)}`;
      } catch (err) {
        console.error("Pregătit:", r.k, err);
        return `${r.k}: eroare`;
      }
    }),
  );
  return out.join("\n") || "nimic";
}
