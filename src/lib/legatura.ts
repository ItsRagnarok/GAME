import "server-only";
import { q } from "./d1";

// Cât te știe Fulger: un procent și un nivel, din ce a învățat despre felul tău, din provocările la care ai răspuns
// și din cât ați vorbit. Plus provocarea zilei (o întrebare mică pe zi, cu serie de zile) și rezumatul de duminică.
// Totul stă în settings, la cheia „legatura”.

export const NIVELURI = [
  { la: 0, nume: "Străin" },
  { la: 20, nume: "Cunoștință" },
  { la: 50, nume: "Prieten" },
  { la: 75, nume: "Frate" },
  { la: 92, nume: "Ca tine" },
] as const;

/** Ce se schimbă pe măsură ce te știe (felul în care lucrează oricum memoria, spus pe nume). */
export const CE_URMEAZA: Record<number, string[]> = {
  1: ["Îți ține minte ce-i spui și îl folosește fără să-l mai întrebi", "Îți scrie mai scurt sau mai lung, cum îi scrii și tu"],
  2: ["Îți răspunde cu expresiile și glumele tale", "Chogni îți scrie despre lucrurile care te interesează pe tine"],
  3: ["Știe ce să-ți spună într-o zi proastă", "Îți răspunde aproape cum ai răspunde tu"],
  4: ["Vorbește ca tine. Mai departe nu se poate."],
};

export const PROVOCARI: { id: string; q: string }[] = [
  { id: "mancare", q: "Ce n-ai mânca niciodată, nici dacă ți-ar plăti cineva?" },
  { id: "cafea", q: "Cum îți bei cafeaua? Sau ceaiul, dacă ești din ăia." },
  { id: "nervi", q: "Ce te enervează cel mai tare la un mesaj?" },
  { id: "dimineata", q: "La ce oră ești cel mai bun, dimineața sau noaptea?" },
  { id: "weekend", q: "Weekendul perfect: acasă sau plecat?" },
  { id: "muzica", q: "Ce melodie ai ascultat de cele mai multe ori anul ăsta?" },
  { id: "vorba", q: "Ce vorbă îți scapă cel mai des?" },
  { id: "film", q: "Ce film ai putea să-l vezi de zece ori?" },
  { id: "fobie", q: "De ce îți e frică, dar nu recunoști?" },
  { id: "bani", q: "Pe ce dai bani fără să stai pe gânduri?" },
  { id: "zgarcit", q: "Și pe ce te doare să dai bani?" },
  { id: "vacanta", q: "Unde ai pleca mâine, dacă n-ar conta banii?" },
  { id: "copilarie", q: "Ce mâncare de la bunica îți lipsește?" },
  { id: "sport", q: "Sport: faci, te uiți sau fugi de el?" },
  { id: "dimineata2", q: "Primul lucru pe care îl faci dimineața?" },
  { id: "cearta", q: "Când te cerți cu cineva: țipi, taci sau pleci?" },
  { id: "laudat", q: "Ce te face să zâmbești chiar și într-o zi proastă?" },
  { id: "telefon", q: "Ce aplicație deschizi cel mai des, în afară de mine?" },
  { id: "mancare2", q: "Ce comanzi când n-ai chef să gătești?" },
  { id: "animale", q: "Câini, pisici sau niciunii?" },
  { id: "somn", q: "Câte ore dormi de fapt, nu câte ai vrea?" },
  { id: "carte", q: "Ultima carte pe care ai terminat-o?" },
  { id: "mesaje", q: "Mesaje vocale: le trimiți, le asculți sau le ignori?" },
  { id: "intarziere", q: "Ajungi la timp sau ai mereu o scuză?" },
  { id: "petrecere", q: "La o petrecere: în centru sau la bucătărie?" },
  { id: "rasfat", q: "Cum te răsfeți după o săptămână grea?" },
  { id: "dorinta", q: "Ce vrei să înveți și tot amâni?" },
  { id: "mancare3", q: "Dulce sau sărat?" },
  { id: "oras", q: "Ce-ți place cel mai mult la orașul tău?" },
  { id: "superputere", q: "Ce superputere ți-ai alege, sincer?" },
];

const PUNCTE_PROVOCARE = 3;
const TZ = "Europe/Bucharest";
const zi = (ms = Date.now()) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
const nrZi = (d: string) => Math.round(Date.parse(`${d}T12:00:00Z`) / 86_400_000);
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

type Stare = {
  raspunse: { id: string; text: string; la: number }[];
  serie: number;
  ziSerie: string;
  ascunsaZi?: string;
  nivelVazut?: number;
  saptamana?: { start: string; pct: number };
  rezumatVazut?: string;
};

async function citeste(account: string): Promise<Stare> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = 'legatura'", [account]);
  try {
    const v = r ? JSON.parse(r.value) : {};
    return { raspunse: Array.isArray(v.raspunse) ? v.raspunse : [], serie: Number(v.serie) || 0, ziSerie: String(v.ziSerie ?? ""), ...v };
  } catch {
    return { raspunse: [], serie: 0, ziSerie: "" };
  }
}

async function scrie(account: string, s: Stare) {
  await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'legatura', ?) ON CONFLICT (account, key) DO UPDATE SET value = excluded.value",
    [account, JSON.stringify(s)],
  );
}

async function procent(account: string, s: Stare) {
  const [[m], [n]] = await Promise.all([
    q<{ n: number }>("SELECT count(*) AS n FROM memories WHERE account = ?", [account]),
    q<{ n: number }>("SELECT count(*) AS n FROM messages WHERE account = ? AND role = 'user'", [account]),
  ]);
  const stil = Math.min(40, Number(m?.n ?? 0) * 2);
  const prov = Math.min(36, s.raspunse.length * PUNCTE_PROVOCARE);
  const vorba = Math.min(24, Math.floor(Number(n?.n ?? 0) / 8));
  return Math.min(100, stil + prov + vorba);
}

const nivelDin = (pct: number) => NIVELURI.reduce((k, n, i) => (pct >= n.la ? i : k), 0);

/** Duminică de la 18:00 până luni seara: ziua de duminică a săptămânii care se încheie. */
function duminicaRezumat(now = Date.now()) {
  const d = new Date(now).toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });
  const ora = Number(new Date(now).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).slice(0, 2));
  if (d === "Sun" && ora >= 18) return zi(now);
  if (d === "Mon") return zi(now - 86_400_000);
  return null;
}
const luniDin = (now = Date.now()) => {
  const d = new Date(now).toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });
  const k = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(d);
  return zi(now - Math.max(0, k) * 86_400_000);
};

export async function legatura(account: string) {
  const s = await citeste(account);
  const pct = await procent(account, s);
  const azi = zi();
  let schimbat = false;
  // Începutul săptămânii: ține minte procentul, ca duminică să știm cât a crescut.
  const luni = luniDin();
  if (s.saptamana?.start !== luni && duminicaRezumat() === null) {
    s.saptamana = { start: luni, pct };
    schimbat = true;
  }
  if (s.nivelVazut === undefined) {
    s.nivelVazut = nivelDin(pct);
    schimbat = true;
  }
  // Seria se rupe dacă a sărit o zi.
  const serie = s.ziSerie && nrZi(azi) - nrZi(s.ziSerie) <= 1 ? s.serie : 0;
  if (schimbat) await scrie(account, s);

  const facute = new Set(s.raspunse.map((r) => r.id));
  const ramase = PROVOCARI.filter((p) => !facute.has(p.id));
  const raspunsAzi = s.raspunse.some((r) => zi(r.la) === azi);
  const aziP = !raspunsAzi && s.ascunsaZi !== azi && ramase.length ? ramase[(nrZi(azi) + hash(account)) % ramase.length] : null;
  const nivel = nivelDin(pct);

  const duminica = duminicaRezumat();
  let rezumat = null;
  if (duminica && s.rezumatVazut !== duminica) {
    const deLa = Date.parse(`${duminica}T00:00:00Z`) - 7 * 86_400_000;
    const aflat = s.raspunse.filter((r) => r.la >= deLa).slice(-3).map((r) => ({ q: PROVOCARI.find((p) => p.id === r.id)?.q ?? "", a: r.text }));
    const stil = await q<{ text: string }>("SELECT text FROM memories WHERE account = ? ORDER BY updated_at DESC LIMIT 3", [account]);
    if (aflat.length || stil.length) {
      rezumat = {
        zi: duminica,
        pct,
        crestere: Math.max(0, pct - (s.saptamana?.pct ?? pct)),
        aflat,
        stil: stil.map((x) => x.text),
        serie,
        nivel: NIVELURI[nivel].nume,
      };
    }
  }

  return {
    pct,
    nivel,
    niveluri: NIVELURI.map((n) => n.nume),
    urmator: NIVELURI[nivel + 1] ? { nume: NIVELURI[nivel + 1].nume, la: NIVELURI[nivel + 1].la } : null,
    serie,
    azi: aziP,
    puncte: PUNCTE_PROVOCARE,
    nestiute: ramase.filter((p) => p.id !== aziP?.id).slice(0, 3),
    nivelVazut: s.nivelVazut ?? nivel,
    ceUrmeaza: CE_URMEAZA[nivel] ?? [],
    ceAsteapta: CE_URMEAZA[nivel + 1]?.[0] ?? null,
    rezumat,
  };
}

export async function raspunde(account: string, id: string, text: string) {
  if (!PROVOCARI.some((p) => p.id === id)) throw new Error("Provocare necunoscută.");
  const s = await citeste(account);
  if (!s.raspunse.some((r) => r.id === id)) s.raspunse.push({ id, text: text.slice(0, 300), la: Date.now() });
  const azi = zi();
  if (s.ziSerie !== azi) {
    s.serie = s.ziSerie && nrZi(azi) - nrZi(s.ziSerie) === 1 ? s.serie + 1 : 1;
    s.ziSerie = azi;
  }
  await scrie(account, s);
}

/** Ce a răspuns la întrebările lui Fulger (din Nucleu și din „Provocarea de azi”). */
export const raspunsuri = async (account: string) =>
  (await citeste(account)).raspunse.flatMap((r) => {
    const p = PROVOCARI.find((x) => x.id === r.id);
    return p ? [{ id: r.id, q: p.q, text: r.text }] : [];
  });

/** Pentru Fulger însuși: cât îl știe pe om și ce întrebări de-ale lui n-au răspuns încă. Nu schimbă nimic. */
export async function catStie(account: string) {
  const s = await citeste(account);
  const pct = await procent(account, s);
  const facute = new Set(s.raspunse.map((r) => r.id));
  return { pct, nivel: NIVELURI[nivelDin(pct)].nume, intrebari: PROVOCARI.filter((p) => !facute.has(p.id)).map((p) => p.q) };
}

export async function marcheaza(account: string, ce: "ascunde" | "nivel" | "rezumat", nivel?: number) {
  const s = await citeste(account);
  if (ce === "ascunde") s.ascunsaZi = zi();
  if (ce === "nivel" && typeof nivel === "number") s.nivelVazut = Math.max(s.nivelVazut ?? 0, Math.min(4, nivel));
  if (ce === "rezumat") s.rezumatVazut = duminicaRezumat() ?? s.rezumatVazut;
  await scrie(account, s);
}
