import "server-only";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import SMTPConnection from "nodemailer/lib/smtp-connection";
import { AccesPierdut, adrese, poateTrimite, schimbaAdresa, type Adresa } from "./adrese";
import { q } from "./d1";
import { TIME_ZONE } from "./format";
import { gmailNume, gmailOriginal, gmailTrimite, openText, type LaCeRaspunde } from "./google";
import { imapNume, imapOriginal, imapTrimise } from "./imap";
import { adreseleDin, desparteMail, idMail, MAX_CATRE, RAZGANDIRE, type DeTrimis, type MailStiut, type RaspunsMail, type StareMail } from "./mail-bloc";
import type { Conv } from "./memorie";

// Mailurile scrise de Fulger pleacă de aici, și numai după ce omul a apăsat Trimite în card.
// Ce s-a întâmplat cu fiecare stă în „settings”, la „trimis:<conversația>:<id-ul mailului>”: așa nu pleacă de două ori
// (de pe două telefoane, sau apăsat de două ori) și cardul arată la fel peste tot.
//   ciorna → pleaca (5 secunde, îl mai poate opri) → trimite → trimis
// „nesigur” = serverul de mail n-a mai confirmat: poate a plecat, poate nu. Nu-l trimitem singuri din nou.

const MAX_TEXT = 20_000;
const MAX_SUBIECT = 300;
/** Pe zi, pe om. O frână, ca o greșeală să nu umple căsuțele altora. */
const MAX_PE_ZI = 50;
/** După atât, ce era în lucru n-o să se mai termine (serverul nostru lucrează cel mult un minut). */
const BLOCAT = 90_000;

export type Cerere = {
  id: string;
  conv: Conv;
  de: string;
  catre: string;
  subiect: string;
  text: string;
  /** Mailul la care răspunde: „adresa/id”. */
  la: string;
  /** Omul l-a schimbat față de cum l-a scris Fulger. */
  schimbat: boolean;
};

type Tinut = MailStiut & { n?: string; schimbat?: 1 };

const cheia = (conv: string, id: string) => `trimis:${conv}:${id}`;

/** Cererea venită de la telefon, curățată. null = nu e un mail. */
export function cerereDin(b: unknown, conv: Conv): Cerere | null {
  const x = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const id = s(x.id, 20);
  if (!/^[0-9a-z]{4,14}$/.test(id)) return null;
  return {
    id,
    conv,
    de: s(x.de, 320).trim().toLowerCase(),
    catre: s(x.catre, 2000).replace(/\s+/g, " ").trim(),
    // Pe un singur rând, orice ar scrie: un rând nou în subiect ar deveni alt antet.
    subiect: s(x.subiect, MAX_SUBIECT).replace(/\s+/g, " ").trim(),
    text: s(x.text, MAX_TEXT).replace(/\r\n?/g, "\n").trim(),
    la: s(x.la, 800).trim(),
    schimbat: x.schimbat === true,
  };
}

const deScris = (c: Cerere, stare: StareMail, at: number, n?: string): Tinut => ({ stare, at, ...(n ? { n } : {}), de: c.de, catre: c.catre, subiect: c.subiect, text: c.text, ...(c.schimbat ? { schimbat: 1 as const } : {}) });

/** Cum îl vede cardul. Ce a rămas agățat pe drum nu mai e „în lucru”. */
function deAratat(t: Tinut): MailStiut {
  const vechi = Date.now() - t.at > BLOCAT;
  const stare = t.stare === "pleaca" && vechi ? "ciorna" : t.stare === "trimite" && vechi ? "nesigur" : t.stare;
  return { stare, at: t.at, ...(t.de ? { de: t.de } : {}), ...(t.schimbat ? { catre: t.catre, subiect: t.subiect, text: t.text } : {}), ...(t.refuzati ? { refuzati: t.refuzati } : {}) };
}

async function citeste(account: string, conv: string, id: string): Promise<Tinut | null> {
  const [r] = await q<{ value: string }>("SELECT value FROM settings WHERE account = ? AND key = ?", [account, cheia(conv, id)]);
  return r ? (JSON.parse(r.value) as Tinut) : null;
}

/** Ce știm despre mailurile dintr-o conversație, după id. */
export async function stariMail(account: string, conv: Conv): Promise<Record<string, MailStiut>> {
  const p = cheia(conv, "");
  // Între „trimis:main:” și „trimis:main;” (semnul de după „:”): exact mailurile conversației ăsteia.
  const rows = await q<{ key: string; value: string }>("SELECT key, value FROM settings WHERE account = ? AND key >= ? AND key < ?", [account, p, `trimis:${conv};`]);
  return Object.fromEntries(rows.map((r) => [r.key.slice(p.length), deAratat(JSON.parse(r.value) as Tinut)]));
}

/** De pe ce adrese poate pleca un mail acum. */
export async function adreseDeTrimis(account: string): Promise<DeTrimis[]> {
  return (await adrese(account)).map((a) => ({ email: a.email, fel: a.fel, poate: a.err ? "expirat" : !a.voie ? "voie" : !a.trimite ? "oprit" : "da" }));
}

/** Omul a schimbat mailul, a renunțat la el sau l-a adus înapoi. Ce e pe drum sau a plecat nu se mai schimbă. */
export async function tineMail(account: string, c: Cerere, stare: "ciorna" | "renuntat"): Promise<RaspunsMail> {
  await q(
    `INSERT INTO settings (account, key, value) VALUES (?1, ?2, ?3)
     ON CONFLICT (account, key) DO UPDATE SET value = excluded.value
     WHERE json_extract(settings.value, '$.stare') IN ('ciorna', 'renuntat', 'nesigur')
       OR (json_extract(settings.value, '$.stare') IN ('pleaca', 'trimite') AND json_extract(settings.value, '$.at') < ?4)`,
    [account, cheia(c.conv, c.id), JSON.stringify(deScris(c, stare, Date.now())), Date.now() - BLOCAT],
  );
  const t = await citeste(account, c.conv, c.id);
  return t ? deAratat(t) : { stare, at: Date.now() };
}

/** „Oprește”: merge doar cât n-a plecat. Întoarce ce s-a întâmplat de fapt. */
export async function opresteMail(account: string, conv: Conv, id: string): Promise<RaspunsMail> {
  await q("UPDATE settings SET value = json_set(value, '$.stare', 'ciorna', '$.at', CAST(? AS INTEGER)) WHERE account = ? AND key = ? AND json_extract(value, '$.stare') = 'pleaca'", [Date.now(), account, cheia(conv, id)]);
  const t = await citeste(account, conv, id);
  return t ? deAratat(t) : { stare: "ciorna", at: Date.now() };
}

/** Trece mailul dintr-o stare în alta, doar dacă e tot apăsarea asta. */
async function muta(account: string, c: Cerere, n: string, din: StareMail, inStare: StareMail, refuzati = ""): Promise<boolean> {
  const r = await q(
    `UPDATE settings SET value = json_set(value, '$.stare', ?, '$.at', CAST(? AS INTEGER)${refuzati ? ", '$.refuzati', ?" : ""}) WHERE account = ? AND key = ? AND json_extract(value, '$.n') = ? AND json_extract(value, '$.stare') = ? RETURNING key`,
    [inStare, Date.now(), ...(refuzati ? [refuzati] : []), account, cheia(c.conv, c.id), n, din],
  );
  return r.length > 0;
}

const somn = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
/** Cel mult atât; dacă nu e gata, merge mai departe cu „altfel”. */
function celMult<T>(p: Promise<T>, ms: number, altfel: () => T): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  const gata = new Promise<void>((ok) => (t = setTimeout(ok, ms))).then(altfel);
  return Promise.race([p, gata]).finally(() => clearTimeout(t));
}

/** Greșeală pe care omul o înțelege. Mailul sigur n-a plecat. */
class NuPleaca extends Error {
  constructor(
    mesaj: string,
    /** Google trebuie să ne dea voie. */
    readonly voie = false,
  ) {
    super(mesaj);
  }
}
/** Nu știm dacă a plecat. */
class Nesigur extends Error {}

/** De ce nu poate pleca, spus înainte să apăsăm noi pe ceva. null = poate. */
async function deCeNu(account: string, c: Cerere, a: Adresa | undefined): Promise<NuPleaca | null> {
  if (!a) return new NuPleaca(c.de ? `Adresa ${c.de} nu mai e conectată. O legi din meniu › Conexiuni.` : "N-ai nicio adresă de mail conectată. O legi din meniu › Conexiuni.");
  if (!a.voie) return new NuPleaca("Google trebuie să-mi dea voie să trimit de pe adresa asta.", true);
  if (!poateTrimite(a)) return new NuPleaca(`Ai oprit trimisul de pe ${a.email}. Îl pornești din meniu › Conexiuni.`);
  if (!adreseleDin(c.catre).length) return new NuPleaca(c.catre ? `Verifică adresa la care îl trimiți${c.catre.split(/[,;]/).length > MAX_CATRE ? ` (cel mult ${MAX_CATRE})` : ""}.` : "Scrie adresa la care îl trimit.");
  if (!c.text) return new NuPleaca("Mailul e gol.");
  const [r] = await q<{ n: number }>("SELECT count(*) AS n FROM settings WHERE account = ? AND key >= 'trimis:' AND key < 'trimis;' AND json_extract(value, '$.stare') = 'trimis' AND json_extract(value, '$.at') > ?", [account, Date.now() - 24 * 3600_000]);
  if ((r?.n ?? 0) >= MAX_PE_ZI) return new NuPleaca(`Ai trimis ${MAX_PE_ZI} de mailuri în ultima zi. Mâine poți trimite iar.`);
  return null;
}

/** Trimite mailul: îl ține 5 secunde (cât îl mai poate opri), apoi pleacă. „dupa” = ce mai e de făcut după ce omul a primit răspunsul. */
export async function trimiteMail(account: string, c: Cerere, iar: boolean, dupa: (f: () => Promise<unknown>) => void): Promise<RaspunsMail> {
  const toate = await adrese(account);
  const a = toate.find((x) => x.email === c.de);
  const nu = await deCeNu(account, c, a);
  if (nu || !a) {
    const t = await citeste(account, c.conv, c.id);
    // A plecat deja, de pe alt telefon: asta contează, nu ce s-a schimbat între timp.
    if (t && ["pleaca", "trimite", "trimis", "nesigur"].includes(deAratat(t).stare) && !(iar && deAratat(t).stare === "nesigur")) return deAratat(t);
    return { ...(t ? deAratat(t) : { stare: "ciorna" as const, at: Date.now() }), eroare: nu!.message, ...(nu!.voie ? { voie: true } : {}) };
  }
  const n = randomUUID();
  const acum = Date.now();
  const luat = await q(
    `INSERT INTO settings (account, key, value) VALUES (?1, ?2, ?3)
     ON CONFLICT (account, key) DO UPDATE SET value = excluded.value
     WHERE json_extract(settings.value, '$.stare') IN ('ciorna', 'renuntat'${iar ? ", 'nesigur'" : ""})
       OR (json_extract(settings.value, '$.stare') IN ('pleaca'${iar ? ", 'trimite'" : ""}) AND json_extract(settings.value, '$.at') < ?4)
     RETURNING key`,
    [account, cheia(c.conv, c.id), JSON.stringify(deScris(c, "pleaca", acum, n)), acum - BLOCAT],
  );
  if (!luat.length) {
    const t = await citeste(account, c.conv, c.id);
    return t ? deAratat(t) : { stare: "ciorna", at: acum, eroare: "Nu l-am putut trimite acum. Mai încearcă." };
  }
  const raspuns = (stare: StareMail, rest: Partial<RaspunsMail> = {}): RaspunsMail => ({ ...deAratat(deScris(c, stare, Date.now())), ...rest });
  let plecat = false;
  try {
    // Cât mai poate fi oprit, pregătim tot. Dacă ceva nu merge, îi spunem pe loc, nu după cinci secunde.
    const [p] = await Promise.all([
      celMult(pregateste(a, toate, c), 26_000, () => {
        throw new NuPleaca("Serverul de mail răspunde prea greu acum. Mailul n-a plecat. Mai încearcă puțin mai târziu.");
      }),
      somn(RAZGANDIRE),
    ]);
    if (!(await muta(account, c, n, "pleaca", "trimite"))) {
      const t = await citeste(account, c.conv, c.id);
      p.inchide();
      return t ? deAratat(t) : raspuns("ciorna");
    }
    plecat = true;
    const refuzati = (await p.trimite()).join(", ");
    // A plecat. Dacă nu reușim să notăm asta, cardul ar zice „nu știu sigur”: mai încercăm de câteva ori.
    for (let i = 0; ; i++) {
      try {
        await muta(account, c, n, "trimite", "trimis", refuzati);
        break;
      } catch (err) {
        if (i >= 3) {
          console.error("Mail trimis, dar nenotat:", err);
          break;
        }
        await somn(400 * (i + 1));
      }
    }
    dupa(p.dupa);
    return raspuns("trimis", refuzati ? { refuzati } : {});
  } catch (err) {
    const nesigur = err instanceof Nesigur || (plecat && !(err instanceof NuPleaca) && !(err instanceof AccesPierdut));
    console.error("Trimis mail:", a.fel, nesigur ? "nesigur" : "n-a plecat", err instanceof Error ? (err.cause ?? err.message) : err);
    const stare: StareMail = nesigur ? "nesigur" : "ciorna";
    await muta(account, c, n, plecat ? "trimite" : "pleaca", stare).catch((e) => console.error("Trimis mail:", e));
    if (nesigur) return raspuns("nesigur");
    if (err instanceof NuPleaca) return raspuns(stare, { eroare: err.message, ...(err.voie ? { voie: true } : {}) });
    if (err instanceof AccesPierdut) return raspuns(stare, { eroare: `Nu mai am acces la ${a.email}. O legi din nou din meniu › Conexiuni.` });
    return raspuns(stare, { eroare: "Serverul de mail nu răspunde acum. Mailul n-a plecat. Mai încearcă puțin mai târziu." });
  }
}

// ---------- cum pleacă ----------

type Pregatit = { /** Întoarce adresele refuzate de serverul lor (celelalte l-au primit). */ trimite: () => Promise<string[]>; inchide: () => void; dupa: () => Promise<unknown> };

async function pregateste(a: Adresa, toate: Adresa[], c: Cerere): Promise<Pregatit> {
  const catre = adreseleDin(c.catre);
  const k = c.la.lastIndexOf("/");
  const undeE = toate.find((x) => x.email === c.la.slice(0, Math.max(0, k)).trim().toLowerCase());
  const nr = c.la.slice(k + 1).trim();
  const numele = a.nume
    ? Promise.resolve(a.nume)
    : (a.fel === "gmail" ? gmailNume : imapNume)(a)
        .then(async (x) => {
          const nume = x.replace(/[\r\n"<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100);
          if (nume) await schimbaAdresa(a, { nume }, a.cheie).catch(() => {});
          return nume;
        })
        // Fără nume pleacă doar cu adresa: nu e un motiv să nu plece.
        .catch(() => "");
  // Mailul la care răspunde poate fi șters între timp: atunci pleacă ca mail obișnuit.
  const original: Promise<LaCeRaspunde | null> = undeE && nr ? (undeE.fel === "gmail" ? gmailOriginal : imapOriginal)(undeE, nr).catch((err) => (console.warn("Mailul la care răspunde:", err instanceof Error ? err.message : err), null)) : Promise.resolve(null);
  const smtp = a.fel === "firma" ? gasesteSmtp(a) : null;
  const [nume, orig, unde] = await Promise.all([celMult(numele, 10_000, () => ""), celMult(original, 12_000, () => null), smtp]);

  const domeniu = a.email.split("@")[1] || "fulger.app";
  const messageId = `<${randomUUID()}@${domeniu}>`;
  const raw = await new MailComposer({
    from: nume ? { name: nume, address: a.email } : a.email,
    to: catre,
    subject: c.subiect,
    text: c.text,
    messageId,
    date: new Date(),
    ...(orig?.messageId ? { inReplyTo: orig.messageId, references: [...new Set(`${orig.references} ${orig.messageId}`.split(/\s+/).filter(Boolean))].slice(-20).join(" ") } : {}),
  })
    .compile()
    .build();

  if (a.fel === "gmail")
    return {
      trimite: async () => {
        await gmailTrimite(a, raw, undeE?.email === a.email ? orig?.fir : undefined).catch(async (err: Error) => {
          if (err instanceof AccesPierdut) {
            // Voia a fost scoasă din contul Google: cardul o cere din nou.
            await schimbaAdresa(a, { voie: false }, a.cheie).catch(() => {});
            throw new NuPleaca("Google trebuie să-mi dea voie să trimit de pe adresa asta.", true);
          }
          if (err.cause === "inainte") throw new NuPleaca("Gmail nu răspunde acum. Mailul n-a plecat. Mai încearcă puțin mai târziu.");
          const cod = Number(err.cause) || 0;
          if (cod === 429 || (cod === 403 && /limit|quota/i.test(err.message))) throw new NuPleaca("Gmail zice că ai trimis prea multe mailuri acum. Mai încearcă peste o oră.");
          if (cod >= 400 && cod < 500) throw new NuPleaca("Gmail n-a primit mailul. Verifică adresa la care îl trimiți.");
          throw new Nesigur(err.message);
        });
        return [];
      },
      inchide: () => {},
      dupa: async () => {}, // Gmail îl pune singur în „Trimise”
    };

  return {
    trimite: async () => {
      let inceput = false;
      // Serverul ajunge să citească textul abia după ce ne-a primit: până atunci, orice cădere înseamnă sigur că n-a plecat.
      const corp = Readable.from(
        (async function* () {
          inceput = true;
          yield raw;
        })(),
      );
      try {
        return await peServer(a, unde!.host, unde!.port, catre, corp);
      } catch (err) {
        const e = err as EroareSmtp;
        if (e.code === "EAUTH") throw new NuPleaca(PAROLA_LA_TRIMIS);
        if (e.code === "EENVELOPE" || (e.responseCode && e.responseCode >= 400)) throw new NuPleaca(refuzSmtp(e));
        if (!inceput) throw new NuPleaca("Serverul de mail nu răspunde acum. Mailul n-a plecat. Mai încearcă puțin mai târziu.");
        throw new Nesigur(e.message);
      }
    },
    inchide: () => {},
    dupa: () => imapTrimise(a, raw, messageId).catch((err) => console.error("Copia în Trimise:", err instanceof Error ? err.message : err)),
  };
}

// ---------- serverul de trimis al mailului de firmă ----------

type EroareSmtp = { code?: string; responseCode?: number; response?: string; message: string };

const PAROLA_LA_TRIMIS = "Serverul de mail n-a primit parola pentru trimis. Mailul n-a plecat. Leagă din nou adresa din meniu › Conexiuni.";

function refuzSmtp(e: EroareSmtp) {
  const zis = (e.response ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (e.responseCode === 552 || e.responseCode === 452) return "Serverul de mail zice că nu mai e loc în căsuță. Mailul n-a plecat.";
  if (e.responseCode && e.responseCode < 500) return "Serverul de mail te roagă să mai aștepți. Mailul n-a plecat. Mai încearcă peste câteva minute.";
  if (e.code === "EENVELOPE") return `Serverul de mail n-a primit adresa la care îl trimiți. Verific-o.${zis ? ` (A zis: ${zis})` : ""}`;
  return `Serverul de mail a refuzat mailul.${zis ? ` (A zis: ${zis})` : ""}`;
}

/** Servicii cunoscute, după serverul de pe care citim. */
const TRIMIS: Record<string, [string, number][]> = {
  "imap.mail.yahoo.com": [["smtp.mail.yahoo.com", 465]],
  "imap.mail.me.com": [["smtp.mail.me.com", 587]],
  "imap.zoho.eu": [["smtp.zoho.eu", 465], ["smtppro.zoho.eu", 465]],
  "imap.zoho.com": [["smtp.zoho.com", 465], ["smtppro.zoho.com", 465]],
  "imappro.zoho.eu": [["smtppro.zoho.eu", 465]],
  "imappro.zoho.com": [["smtppro.zoho.com", 465]],
  "imap.gmx.com": [["mail.gmx.com", 465]],
  "imap.gmx.net": [["mail.gmx.net", 465]],
  "imap.aol.com": [["smtp.aol.com", 465]],
};

const server = (host: string, port: number) => ({
  host,
  port,
  secure: port === 465,
  requireTLS: port !== 465, // parola nu pleacă niciodată necriptată
  connectionTimeout: 7_000,
  greetingTimeout: 7_000,
  socketTimeout: 25_000,
});
const cont = (a: Adresa) => ({ user: a.user, pass: openText(a.cheie) });

/** Dă mailul serverului. Întoarce adresele pe care nu le-a primit (dacă a primit măcar una). */
function peServer(a: Adresa, host: string, port: number, catre: string[], corp: Readable): Promise<string[]> {
  const c = new SMTPConnection(server(host, port));
  return new Promise<string[]>((ok, nu) => {
    c.once("error", nu);
    c.once("end", () => nu(new Error("Serverul a închis legătura.")));
    c.connect((e) => {
      if (e) return nu(e);
      c.login({ credentials: cont(a) }, (e2) => {
        if (e2) return nu(e2);
        c.send({ from: a.email, to: catre }, corp, (e3, info) => (e3 ? nu(e3) : ok((info.rejected ?? []).map(String))));
      });
    });
  }).finally(() => {
    c.on("error", () => {}); // ce mai zice după ce am terminat nu contează
    c.quit();
    setTimeout(() => c.close(), 1000).unref();
  });
}

/** Serverele de încercat, pe rânduri: cele din același rând deodată. */
function candidati(a: Adresa): [string, number][][] {
  const stiut = TRIMIS[a.host.toLowerCase()];
  if (stiut) return [stiut];
  const domeniu = a.email.split("@")[1] ?? "";
  const hosturi = [...new Set([a.host.toLowerCase(), a.host.toLowerCase().replace(/^imap\./, "smtp."), `smtp.${domeniu}`, `mail.${domeniu}`])];
  const deodata = (h: string): [string, number][] => [
    [h, 465],
    [h, 587],
  ];
  return [deodata(hosturi[0]), hosturi.slice(1).flatMap(deodata)].filter((x) => x.length);
}

/** Găsește serverul de trimis și intră pe el cu parola omului, ca să știm că merge. Ce a mers ținem minte. */
async function gasesteSmtp(a: Adresa): Promise<{ host: string; port: number }> {
  let parola = false;
  for (const rand of [...(a.smtp ? [[[a.smtp, a.smtpPort] as [string, number]]] : []), ...candidati(a)]) {
    try {
      // Primul care ne lasă înăuntru; pe celelalte nu le mai așteptăm.
      const bun = await Promise.any(
        rand.map(async ([host, port]) => {
          const t = nodemailer.createTransport({ ...server(host, port), auth: cont(a) });
          try {
            await t.verify();
            return { host, port };
          } finally {
            t.close();
          }
        }),
      );
      if (bun.host !== a.smtp || bun.port !== a.smtpPort) await schimbaAdresa(a, { smtp: bun.host, smtpPort: bun.port }, a.cheie).catch(() => {});
      return bun;
    } catch (err) {
      const coduri = ((err as AggregateError).errors ?? []).map((e: EroareSmtp) => e?.code ?? "?");
      parola ||= coduri.includes("EAUTH");
      console.warn("Server de trimis:", coduri.join(", "));
    }
    if (parola) break;
  }
  throw new NuPleaca(parola ? PAROLA_LA_TRIMIS : "N-am găsit serverul de pe care pleacă mailurile firmei. Mailul n-a plecat.");
}

// ---------- ce știe Fulger despre ele ----------

const ora = (ms: number) => new Intl.DateTimeFormat("ro-RO", { timeZone: TIME_ZONE, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(ms));

/** Nota pentru model: ce s-a întâmplat cu mailurile pe care le-a scris în conversație. Goală dacă n-a scris niciunul. */
export async function notaMailuri(account: string, conv: Conv, istoric: { role: string; content: string }[]): Promise<string> {
  const scrise = istoric.filter((t) => t.role === "assistant" && t.content.includes("<mail")).flatMap((t) => desparteMail(t.content).mailuri.filter((m) => m.gata)).slice(-6);
  if (!scrise.length) return "";
  const stari = await stariMail(account, conv);
  const una = (m: (typeof scrise)[number]) => {
    const s = stari[idMail(m)];
    const ce =
      s?.stare === "trimis"
        ? `a plecat pe ${ora(s.at)}${s.refuzati ? `, dar n-a ajuns la ${s.refuzati}` : ""}`
        : s?.stare === "pleaca" || s?.stare === "trimite"
          ? "pleacă chiar acum"
          : s?.stare === "renuntat"
            ? "omul a renunțat la el, n-a plecat"
            : s?.stare === "nesigur"
              ? "nu e sigur dacă a plecat: serverul de mail n-a confirmat"
              : "n-a plecat, așteaptă să apese el Trimite";
    return `- către ${s?.catre || m.catre || m.nume || "(fără adresă)"}, „${s?.subiect || m.subiect || "fără subiect"}”: ${ce}${s?.text && s.text !== m.text ? `. Omul a schimbat textul, acum e:\n«${s.text.slice(0, 1500)}»` : ""}`;
  };
  return `\n\n(Tot notă de sistem. Mailurile scrise de tine mai sus, în ordine:\n${scrise.map(una).join("\n")})`;
}
