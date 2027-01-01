import "server-only";
import { emailAllowed, session } from "./auth";
import { q } from "./d1";
import { REPLICI_DEMO, TEST_APEL, TEST_CHOGNI } from "./demo-cuvinte";

// Demo-ul gratuit: cine își face cont poate încerca Fulger fără card.
// Primește un tur în 3 pași: 3 mesaje, un apel în care îl sună el pe Fulger și un apel în care îl sună Chogni.
// Totul se numără aici, pe server; cookie-ul doar spune „e în demo”.

export const DEMO = { mesaje: 3, apeluri: 2 } as const;
/** Pașii turului: 0 început, 1 mesaje, 2 apelul lui, 3 Chogni, 4 gata. */
export const DEMO_PASI = 4;

export type DemoStare = { mesaje: number; apeluri: number; pas: number; start: number };

type Rand = { demo_start: number; demo_msgs: number; demo_calls: number; demo_pas: number; paid_until: number; gift_until: number };

async function rand(email: string): Promise<Rand | null> {
  const [r] = await q<Rand>("SELECT demo_start, demo_msgs, demo_calls, demo_pas, paid_until, gift_until FROM users WHERE email = ?", [email.toLowerCase()]);
  return r ?? null;
}

const deStare = (r: Rand): DemoStare => ({ mesaje: r.demo_msgs, apeluri: r.demo_calls, pas: r.demo_pas, start: r.demo_start });

/** Pornește demo-ul (o singură dată pe cont; a doua oară doar îl continuă). */
export async function pornesteDemo(email: string): Promise<DemoStare | null> {
  await q("UPDATE users SET demo_start = ? WHERE email = ? AND demo_start = 0", [Date.now(), email.toLowerCase()]);
  const r = await rand(email);
  return r ? deStare(r) : null;
}

/** Contul cererii e în demo (are demo pornit și nu e plătit)? Atunci întoarce emailul și starea. */
export async function demoAl(request: { headers: Headers }): Promise<{ email: string; stare: DemoStare } | null> {
  const s = await session(request.headers);
  if (!s?.demo || emailAllowed(s.email) || s.paidUntil > Date.now()) return null;
  const r = await rand(s.email).catch(() => null);
  if (!r || !r.demo_start || r.paid_until > Date.now() || r.gift_until > Date.now()) return null;
  return { email: s.email.toLowerCase(), stare: deStare(r) };
}

/** Contul e în demo acum? (fără cerere: pentru ce pornește singur serverul) */
export async function eInDemo(email: string): Promise<boolean> {
  if (emailAllowed(email)) return false;
  const r = await rand(email).catch(() => null);
  return !!r?.demo_start && r.paid_until <= Date.now() && r.gift_until <= Date.now();
}

/** Ia un mesaj din demo; false dacă le-a folosit pe toate. */
export async function iaMesajDemo(email: string): Promise<boolean> {
  const r = await q<{ demo_msgs: number }>("UPDATE users SET demo_msgs = demo_msgs + 1 WHERE email = ? AND demo_msgs < ? RETURNING demo_msgs", [email, DEMO.mesaje]);
  return r.length > 0;
}

/** Dă mesajul înapoi (n-a primit răspuns). */
export async function daMesajDemo(email: string) {
  await q("UPDATE users SET demo_msgs = MAX(demo_msgs - 1, 0) WHERE email = ?", [email]).catch(() => {});
}

/** Ia un apel din demo; false dacă le-a folosit pe amândouă. */
export async function iaApelDemo(email: string): Promise<boolean> {
  const r = await q<{ demo_calls: number }>("UPDATE users SET demo_calls = demo_calls + 1 WHERE email = ? AND demo_calls < ? RETURNING demo_calls", [email, DEMO.apeluri]);
  return r.length > 0;
}

/** Dă apelul înapoi (n-a putut porni). */
export async function daApelDemo(email: string) {
  await q("UPDATE users SET demo_calls = MAX(demo_calls - 1, 0) WHERE email = ?", [email]).catch(() => {});
}

/** Vocea nu s-a legat pe telefonul lui: îi dăm apelul înapoi, de cel mult două ori pe cont. */
export async function apelDemoInapoi(email: string) {
  const r = await q(
    "INSERT INTO settings (account, key, value) VALUES (?, 'demo-apel-inapoi', '1') ON CONFLICT (account, key) DO UPDATE SET value = CAST(value AS INTEGER) + 1 WHERE CAST(value AS INTEGER) < 2 RETURNING value",
    [email.toLowerCase()],
  );
  if (r.length) await daApelDemo(email);
}

/** Turul merge doar înainte. */
export async function pasDemo(email: string, pas: number) {
  const p = Math.max(0, Math.min(DEMO_PASI, Math.floor(pas)));
  await q("UPDATE users SET demo_pas = MAX(demo_pas, ?) WHERE email = ?", [p, email]);
}


/** Ce i se spune vocii în apelul demo. */
export function promptDemo(fel: "om" | "chogni", motiv = ""): { prompt: string; firstMessage: string } {
  const cuv = fel === "om" ? TEST_APEL : TEST_CHOGNI;
  const lista = cuv.map((c, i) => `${i + 1}. «${c}»`).join("\n");
  const prompt = `ACESTA E UN APEL DEMO. Omul încearcă Fulger gratis, fără abonament.

Întâi faci un test scurt de auz. Îi ceri pe rând să spună cu voce tare, exact:
${lista}
După fiecare, confirmi foarte scurt (de exemplu „Perfect, te-am auzit.”) și îi ceri imediat următorul. Dacă n-a ieșit, îi ceri o dată să repete. După ultimul îi spui, într-o propoziție, că testul e gata și că acum poate vorbi liber cu tine.

După test are ${REPLICI_DEMO} replici libere. Răspunzi firesc, scurt, ca de obicei, și îi arăți ce poți (memorie, mementouri, sfaturi). Când primești semnalul că a fost ultima replică, răspunzi scurt la ea și închei spunând că, fiind cont demo, apelul se oprește aici, iar cu abonament are minute de apel în fiecare lună. Nu promiți că mai suni.`;
  const firstMessage =
    fel === "om"
      ? `Salut, sunt Fulger. Ăsta e apelul demo. Hai întâi un test scurt: spune cu voce tare «${cuv[0]}».`
      : `Salut, eu sunt, Fulger. Te sun ca să vezi cum lucrează Cogni. ${motiv ? `${motiv.slice(0, 180)} ` : ""}Întâi un test scurt: zi «${cuv[0]}» dacă mă auzi.`;
  return { prompt, firstMessage };
}
