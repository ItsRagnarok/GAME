// Mesajele de după tăcere („Când taci”): când are voie să scrie și ce i se cere modelului.
// Fără bază de date și fără server aici, ca să se poată proba separat.

const FUS = "Europe/Bucharest";
const MIN = 60_000;
const ORA_MS = 60 * MIN;

/** Cel puțin atât între orice îi scrie Fulger singur (Chogni, mail, memento) și un mesaj de după tăcere. */
export const PAUZA_MS = 3 * ORA_MS;
/** Cel mult atâtea mesaje de după tăcere pe zi, în toate conversațiile. */
export const PE_ZI = 2;
/** Omul tocmai a scris în altă parte (alt telefon, site, altă conversație): atâta liniște trebuie să treacă și de acolo. */
const LINISTE_MS = 10 * MIN;
/** Dacă Chogni se uită la conversație în mai puțin de atât, mesajul de după tăcere îl lasă întâi pe el: altfel ar ieși două la câteva minute. */
const CHOGNI_APROAPE_MS = 30 * MIN;
/** Cât poate întârzia salvarea unui răspuns față de ora de pe telefon: sub atât, e același mesaj, nu altul. */
const TOLERANTA_MS = 3 * MIN;

/** Ce i-a scris Fulger singur (sau urmează să-i scrie, dacă telefonul a gândit dinainte). */
export type Singur = { kind: string; conv: string; content: string; at: number };
export type Reguli = {
  /** Momentul pentru care se decide. */
  at: number;
  /** Ce i-a scris singur în ultimele zile, de oriunde. */
  singur: Singur[];
  /** Ultimul mesaj de după tăcere, oricât de vechi (ms; 0 = niciunul). */
  ultimulSingur: number;
  /** Ultimul mesaj al omului, în orice conversație (ms; 0 = nu se știe). */
  ultimulOm: number;
  /** Ultimul mesaj al omului pe care îl știe telefonul care întreabă (ms). */
  deLaAplicatie: number;
  /** Mementourile puse, care încă nu au venit (ms). */
  mementouri: number[];
  /** Ce știe aplicația: de câte ori i-a scris fără răspuns în conversația asta. */
  faraRaspuns: number;
  /** Când se uită Chogni (ms): data trecută și data viitoare. */
  chogni?: { ultima: number; urmatoarea: number } | null;
};
export type Asteapta = { motiv: string; minute: number };
type Tura = { role: "user" | "assistant"; content: string };

const ora = (ms: number) => Number(new Date(ms).toLocaleString("en-GB", { timeZone: FUS, hour: "2-digit", hourCycle: "h23" }));
const zi = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: FUS });
const pana = (deLa: number, la: number) => Math.min(2880, Math.max(5, Math.ceil((la - deLa) / MIN)));

/** Minutele până la următorul 9 și un sfert dimineața, ora României. */
function panaDimineata(at: number) {
  let t = ora(at) === 9 ? at + ORA_MS : at;
  while (ora(t) !== 9) t += 15 * MIN;
  return pana(at, t + 15 * MIN);
}

/** Are voie să scrie acum? Dacă nu: de ce și peste cât se mai uită. Nu întreabă modelul, deci nu costă nimic. */
export function deAsteptat(r: Reguli): Asteapta | null {
  const scrise = r.singur;
  // A scris de pe alt dispozitiv (sau în altă conversație) după mesajul de la care pornește întrebarea.
  const inAltaParte = r.ultimulOm > r.deLaAplicatie + TOLERANTA_MS;
  // O dată cât tace, oricâte zile ar trece. Dacă nu i-a răspuns, așteaptă să revină el.
  const ultimul = Math.max(r.ultimulSingur, ...scrise.filter((m) => m.kind === "nudge").map((m) => m.at));
  if ((r.faraRaspuns > 0 && !inAltaParte) || ultimul > r.ultimulOm) return { motiv: "Așteaptă să-i răspunzi.", minute: 2880 };
  if (inAltaParte && r.at - r.ultimulOm < LINISTE_MS) return { motiv: "Tocmai ați vorbit.", minute: pana(r.at, r.ultimulOm + LINISTE_MS) };
  // Noaptea, doar dacă omul tocmai a scris (deci e treaz).
  const h = ora(r.at);
  if ((h >= 22 || h < 9) && r.at - r.ultimulOm > ORA_MS) return { motiv: "E noapte.", minute: panaDimineata(r.at) };
  if (scrise.filter((m) => m.kind === "nudge" && zi(m.at) === zi(r.at)).length >= PE_ZI) return { motiv: "Ți-a scris destul pe azi.", minute: panaDimineata(r.at) };
  // Nu unul după altul: și Chogni, mailurile și mementourile se pun la socoteală.
  const aproape = Math.max(0, ...scrise.filter((m) => Math.abs(m.at - r.at) < PAUZA_MS).map((m) => m.at));
  if (aproape) return { motiv: "Ți-a scris de curând.", minute: pana(r.at, aproape + PAUZA_MS + 20 * MIN) };
  const memento = Math.max(0, ...r.mementouri.filter((t) => t > r.at - PAUZA_MS && t - r.at < ORA_MS));
  if (memento) return { motiv: "Vine un memento.", minute: pana(r.at, memento + PAUZA_MS) };
  // Chogni are ora lui și nu se mută după nimeni: dacă e pe cale să se uite (sau tocmai se uită), așteptăm să vedem dacă scrie el.
  if (r.chogni) {
    if (r.chogni.urmatoarea - r.at < CHOGNI_APROAPE_MS) return { motiv: "Se uită întâi Chogni.", minute: pana(r.at, r.chogni.urmatoarea + 4 * MIN) };
    if (r.at - r.chogni.ultima < 2 * MIN) return { motiv: "Se uită întâi Chogni.", minute: 5 };
  }
  return null;
}

/**
 * Când se uită Chogni, după setările lui și ultima dată când s-a uitat (ora exactă o știe doar programarea din QStash).
 * null = nu se știe sau e oprit.
 */
export function candChogni(s: { on: boolean; mod: string; ora: string; ore: number; ultimaRulare?: number }, at: number) {
  if (!s.on) return null;
  if (s.mod === "ora") {
    const [h, m] = s.ora.split(":").map(Number);
    let t = Math.floor(at / MIN) * MIN;
    for (let i = 0; i < 24 * 60 + 60; i++, t += MIN) if (new Date(t).getUTCMinutes() === m && ora(t) === h) return { ultima: t - 24 * ORA_MS, urmatoarea: t };
    return null;
  }
  if (!s.ultimaRulare || !(s.ore > 0)) return null;
  const pas = s.ore * ORA_MS;
  const urmatoarea = s.ultimaRulare + Math.ceil((at - s.ultimaRulare) / pas) * pas;
  // Din oră în oră se uită doar între 8 și 22.
  const treaz = (t: number) => s.ore !== 1 || (ora(t) >= 8 && ora(t) <= 22);
  return { ultima: treaz(urmatoarea - pas) ? urmatoarea - pas : 0, urmatoarea: treaz(urmatoarea) ? urmatoarea : Infinity };
}

const faraSemne = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const cuvinte = (s: string) => faraSemne(s).split(/[^a-z0-9]+/).filter((c) => c.length > 2);

/** Vorbele de la care spune că pornește chiar sunt ale omului? (cele mai multe cuvinte se găsesc în ce a scris el; formele pot diferi) */
export function eDinVorbeleLui(citat: string, istoric: Tura[]) {
  // Ce a zis la telefon stă în mesajul apelului („Omul: …”), care e al lui Fulger.
  const zise = istoric.map((t) => (t.role === "user" ? t.content : t.content.startsWith("[Apel vocal") ? (t.content.match(/^Omul: .*$/gm) ?? []).map((r) => r.slice(6)).join("\n") : ""));
  const stiute = new Set(cuvinte(zise.join(" ")).map((x) => x.slice(0, 4)));
  const parte = (text: string) => {
    const c = cuvinte(text);
    return { n: c.length, din: c.length ? c.filter((x) => stiute.has(x.slice(0, 4))).length / c.length : 0 };
  };
  // Întreg, sau măcar o propoziție a lui, chiar dacă modelul a mai adăugat ceva pe lângă.
  return parte(citat).din >= 0.6 || citat.split(/[.!?;\n"„”]+/).some((x) => parte(x).n >= 3 && parte(x).din >= 0.8);
}

const GENERICE = new Set(["amin", "adu", "zis", "zice", "azi", "acum", "aste", "asta", "treb", "ora", "uita", "salu", "hei", "gata", "mome", "veni", "pent", "deci", "sa", "nu", "iti", "imi", "min", "vrei", "face", "faci"]);
/** Despre ce e un memento, pe scurt: rădăcinile cuvintelor care contează. */
export function desprece(mesaj: string): string[] {
  return [...new Set(cuvinte(mesaj).filter((c) => !/^\d+$/.test(c)).map((c) => c.slice(0, 4)).filter((c) => !GENERICE.has(c)))].sort();
}
/** Același memento, poate spus altfel („sună la bancă” / „ai de sunat la bancă”), nu altul pus la aceeași oră („pastila de tensiune” / „pastila de colesterol”):
 *  unul dintre ele nu are nimic în plus față de celălalt. Rădăcini de 3 litere, ca „sună” și „suni” să fie tot una. */
export function acelasiMemento(a: string, b: string) {
  const scurt = (m: string) => [...new Set(desprece(m).map((c) => c.slice(0, 3)))];
  const x = scurt(a), y = scurt(b);
  if (!x.length || !y.length) return true;
  return x.filter((c) => y.includes(c)).length === Math.min(x.length, y.length);
}

const dataScurta = (ms: number) => new Date(ms).toLocaleString("ro-RO", { timeZone: FUS, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dataLunga = (ms: number) => new Date(ms).toLocaleString("ro-RO", { timeZone: FUS, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** `scrise` vine cu cele mai noi întâi. Pune în fața mesajelor omului data la care le-a scris (aplicația trimite doar textul): fără ea, „la finalul lui ianuarie” ajunge „azi”. */
export function cuDate<T extends Tura>(istoric: T[], scrise: { content: string; at: number }[]): T[] {
  // de la coadă spre început: același text („Normal”) se potrivește cu mesajul lui, nu cu altul mai vechi
  const deLaCoada = [...scrise].sort((a, b) => b.at - a.at);
  const out = [...istoric];
  let k = 0;
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].role !== "user") continue;
    const text = out[i].content.trim();
    let j = deLaCoada.findIndex((m, x) => x >= k && m.content.trim() === text);
    let cate = 1;
    // Trimise la rând: pe server sunt mesaje separate, scrise deodată, iar aici un singur mesaj, cu câte un rând de fiecare.
    if (j < 0 && text.includes("\n"))
      j = deLaCoada.findIndex((m, x) => {
        if (x < k || deLaCoada[x - 1]?.at === m.at) return false;
        const lot = deLaCoada.slice(x).filter((y) => y.at === m.at);
        if (lot.length < 2 || lot.map((y) => y.content.trim()).reverse().join("\n") !== text) return false;
        cate = lot.length;
        return true;
      });
    if (j < 0) continue;
    k = j + cate;
    out[i] = { ...out[i], content: `[${dataScurta(deLaCoada[j].at)}] ${out[i].content}` };
  }
  return out;
}

/** Motivele fixe, și în engleză: aplicația le lipește de alt text („A decis să mai aștepte: …”) și nu le mai poate traduce ea. */
const MOTIVE_EN: Record<string, string> = {
  "Așteaptă să-i răspunzi.": "Waiting for your reply.",
  "Tocmai ați vorbit.": "You just talked.",
  "E noapte.": "It's night.",
  "Ți-a scris destul pe azi.": "That's enough messages for today.",
  "Ți-a scris de curând.": "He wrote to you recently.",
  "Vine un memento.": "A reminder is coming.",
  "Se uită întâi Chogni.": "Chogni looks first.",
  "Nu am putut verifica acum.": "Couldn't check right now.",
  "Îți scrie doar dacă are un motiv bun.": "He only writes if he has a good reason.",
  "Bugetul lunii e consumat.": "This month's budget is used up.",
  "Fără acord.": "No consent given.",
};
export const inLimba = (motiv: string, limba: string) => (limba === "en" ? (MOTIVE_EN[motiv] ?? motiv) : motiv);

/** Cererea către model: scrie doar dacă are un motiv adevărat, luat din ce au vorbit. */
export function notaTacere(o: { at: number; minute: number; singur: Singur[]; mementouri: { at: number; mesaj: string }[] }) {
  const lipsa = o.minute < 1 ? "mai puțin de un minut" : o.minute < 90 ? `${Math.round(o.minute)} minute` : `${Math.round(o.minute / 60)} ore`;
  const recente = [...o.singur]
    .filter((m) => m.at <= o.at && o.at - m.at < 4 * 24 * ORA_MS)
    .sort((a, b) => a.at - b.at)
    .slice(-12)
    .map((m) => `- [${dataScurta(m.at)}] ${m.content.replace(/\s+/g, " ").slice(0, 220)}`);
  const puse = o.mementouri.filter((m) => m.at > o.at - ORA_MS).slice(0, 8).map((m) => `- [${dataScurta(m.at)}] ${m.mesaj.replace(/\s+/g, " ").slice(0, 160)}`);
  return `[Notă de sistem, nu de la om. Omul n-a mai scris de ${lipsa}. Acum e ${dataLunga(o.at)}. În fața mesajelor lui e data la care le-a scris.

Omul vrea să-i scrii și tu uneori când tace, dar rar și cu rost. Un mesaj pus doar ca să fie pus îl enervează. De cele mai multe ori răspunsul bun e scrie = false.

Îi scrii DOAR dacă ai un motiv adevărat, luat din ce a zis chiar el:
- a zis că face ceva sau că are ceva (o întâlnire, un drum, un examen, un termen, un telefon de dat) și momentul acela a venit, a trecut sau e foarte aproape;
- a rămas deschis ceva care contează pentru el (o hotărâre, bani, o problemă, un om drag) și ai de adus ceva nou și concret: o idee, un pas, un lucru de care să se ferească;
- era supărat, speriat sau îngrijorat de ceva anume și se potrivește o vorbă bună, legată de lucrul acela.
La lucrurile mari din viața lui (o operație în familie, un examen, un interviu), după ce a trecut momentul, mai bine îl întrebi cum a fost decât să taci.

NU îi scrii (scrie = false) când:
- n-ai decât un „ce faci”, „cum merge”, „ai mai făcut ceva cu…”, „ai apucat să…” despre ceva zis în treacăt;
- tocmai a închis vorba („te salut”, „noapte bună”, „mersi”, „bine”, „ok”) și nu s-a întâmplat nimic nou de atunci;
- lucrul acela încă nu e la vreme: uită-te la date și socotește. Ce a zis că face în ianuarie nu se întreabă în decembrie, ce a zis că face diseară nu se întreabă la prânz;
- i-ai mai scris singur despre asta, cu orice cuvinte, chiar dacă n-a răspuns (vezi lista de mai jos). Un „ține-mă la curent” sau „spor!” dintr-un răspuns de-al tău nu se pune: atunci încă nu se întâmplase;
- vine un memento pentru asta.

${recente.length ? `Ce i-ai scris deja singur în ultimele zile, în toate conversațiile (nu te întorci la niciunul dintre subiectele astea):\n${recente.join("\n")}` : "Nu i-ai scris singur nimic în ultimele zile."}
${puse.length ? `\nMementouri puse, care îi vin separat:\n${puse.join("\n")}\n` : ""}
Cum lucrezi: întâi cauți în mesajele LUI vorbele de la care pornești și le copiezi la „pornesc_de_la”, cu data lor. Nu merg vorbele tale și nu merge ceva ce doar presupui. Dacă nu găsești, lași gol și scrie = false. Apoi verifici la „de_ce_acum” dacă se potrivește cu ziua și ora de acum.

Dacă scrii: un singur subiect, una-două propoziții, firesc, ca un prieten atent, nu ca o notificare. Să se înțeleagă din mesaj de unde vine („ziceai că…”). Fără „mai ești acolo?”, fără să inventezi ce a făcut sau ce i s-a întâmplat, fără să pomenești nota asta.
La „revino_peste_minute” pui când s-ar putea să aibă rost să te mai uiți.]`;
}
