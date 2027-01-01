import "server-only";
import { isOwnerEmail } from "./auth";
import { q } from "./d1";

// Ce vede adminul la fiecare client: când a avut Fulger deschis și cât, de pe ce, și ce emailuri i-au plecat de la noi.
// Nu notăm ce face în aplicație, doar că e deschisă. Cât o are pe ecran, aplicația (sau site-ul) dă semn din minut în minut.

export const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS prezente (id INTEGER PRIMARY KEY, cont TEXT NOT NULL, unde TEXT NOT NULL, ts INTEGER NOT NULL, ult INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS prezente_cont ON prezente (cont, ult)",
  "CREATE INDEX IF NOT EXISTS prezente_ult ON prezente (ult)",
  "CREATE TABLE IF NOT EXISTS mailuri_trimise (id INTEGER PRIMARY KEY, cont TEXT NOT NULL, ts INTEGER NOT NULL, titlu TEXT NOT NULL, ok INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS mailuri_trimise_cont ON mailuri_trimise (cont, ts)",
];

const ZI = 86_400_000;
/** Cât ținem intrările (spus și în Confidențialitate). */
const TINE_ZILE = 90;
/** Un semn care vine mai târziu de atât e o intrare nouă. */
const PAUZA_MS = 180_000;
/** Cât după ultimul semn mai e „online”. */
const ONLINE_MS = 150_000;

export type Unde = "iPhone" | "Android" | "Site";
/** Aplicația nativă spune singură pe ce e; restul e site-ul (sau aplicația veche, care e tot site-ul). */
export const undeE = (h: Headers): Unde => {
  const x = h.get("x-fulger-unde");
  return x === "ios" ? "iPhone" : x === "android" ? "Android" : "Site";
};

/** Semnul de viață: lungește intrarea de acum sau începe una nouă. */
export async function semn(email: string, unde: Unde, acum = Date.now()) {
  await q("UPDATE users SET last_seen = ? WHERE email = ?", [acum, email]);
  if (isOwnerEmail(email)) return;
  const r = await q<{ id: number }>(
    "UPDATE prezente SET ult = ? WHERE id = (SELECT id FROM prezente WHERE cont = ? AND unde = ? AND ult > ? ORDER BY ult DESC LIMIT 1) RETURNING id",
    [acum, email, unde, acum - PAUZA_MS],
  );
  if (r.length) return;
  // două semne deodată (deschidere + minutul) nu fac două intrări; un cont șters nu mai notează nimic
  await q(
    "INSERT INTO prezente (cont, unde, ts, ult) SELECT ?, ?, CAST(? AS INTEGER), CAST(? AS INTEGER) WHERE EXISTS (SELECT 1 FROM users WHERE email = ?) AND NOT EXISTS (SELECT 1 FROM prezente WHERE cont = ? AND unde = ? AND ult > ?)",
    [email, unde, acum, acum, email, email, unde, acum - PAUZA_MS],
  );
  if (Math.random() < 0.02) await q("DELETE FROM prezente WHERE ult < ?", [acum - TINE_ZILE * ZI]).catch(() => {});
}

/** Un email către un client: îl notăm la contul lui (doar titlul), dacă are cont. Nu oprește niciodată trimiterea. */
export async function noteazaMail(catre: string, titlu: string, ok: boolean) {
  const email = catre.trim().toLowerCase();
  if (!email || isOwnerEmail(email)) return;
  await q("INSERT INTO mailuri_trimise (cont, ts, titlu, ok) SELECT ?, CAST(? AS INTEGER), ?, CAST(? AS INTEGER) WHERE EXISTS (SELECT 1 FROM users WHERE email = ?)", [email, Date.now(), titlu.slice(0, 200), ok ? 1 : 0, email]).catch((err) =>
    console.error("Email nenotat:", err),
  );
}

export type Activitate = {
  acum: { deLa: number; unde: string } | null;
  ultima: number;
  azi: number;
  sapt: { ms: number; intrari: number };
  intrari: { de: number; pana: number; unde: string; viu: boolean }[];
  mailuri: { cand: number; titlu: string; ok: boolean }[];
};

const ziLoc = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });

/** Tot ce știm despre un client. Timpul se numără fără suprapuneri (telefon și site deodată = o singură dată). */
export async function activitatea(email: string, acum = Date.now()): Promise<Activitate> {
  const [r, m, u] = await Promise.all([
    q<{ ts: number; ult: number; unde: string }>("SELECT ts, ult, unde FROM prezente WHERE cont = ? ORDER BY ts DESC LIMIT 300", [email], 6000),
    q<{ ts: number; titlu: string; ok: number }>("SELECT ts, titlu, ok FROM mailuri_trimise WHERE cont = ? ORDER BY ts DESC LIMIT 100", [email], 6000),
    q<{ last_seen: number }>("SELECT last_seen FROM users WHERE email = ?", [email]),
  ]);
  const intrari = r.map((x) => ({ de: Number(x.ts), pana: Number(x.ult), unde: x.unde, viu: acum - Number(x.ult) < ONLINE_MS }));
  const azi = ziLoc(acum);
  let aziMs = 0, saptMs = 0, varf = 0;
  for (const x of [...intrari].sort((a, b) => a.de - b.de)) {
    const de = Math.max(x.de, varf);
    if (x.pana > de) {
      if (ziLoc(x.pana) === azi) aziMs += x.pana - de;
      if (x.pana > acum - 7 * ZI) saptMs += x.pana - de;
      varf = x.pana;
    }
  }
  const viu = intrari.find((x) => x.viu);
  return {
    acum: viu ? { deLa: viu.de, unde: viu.unde } : null,
    ultima: Math.max(Number(u[0]?.last_seen ?? 0), intrari[0]?.pana ?? 0),
    azi: aziMs,
    sapt: { ms: saptMs, intrari: intrari.filter((x) => x.de > acum - 7 * ZI).length },
    intrari: intrari.slice(0, 60),
    mailuri: m.map((x) => ({ cand: Number(x.ts), titlu: x.titlu, ok: Number(x.ok) === 1 })),
  };
}

/** La ștergerea contului. */
export async function uitaActivitatea(email: string) {
  for (const t of ["prezente", "mailuri_trimise"]) await q(`DELETE FROM ${t} WHERE cont = ?`, [email]).catch((err) => console.error("Ștergere activitate:", err));
}
