// Mesajele de după tăcere („Când taci”): când are voie să scrie și ce i se cere modelului.
// Fără bază de date și fără server aici, ca să se poată proba separat.

const FUS = "Europe/Bucharest";
const MIN = 60_000;
const ORA_MS = 60 * MIN;

/** Cel puțin atât între orice îi scrie Fulger singur (Chogni, mail, memento) și un mesaj de după tăcere. */
export const PAUZA_MS = 3 * ORA_MS;
/** Cel mult atâtea mesaje de după tăcere pe zi, în toate conversațiile. */
export const PE_ZI = 2;

/** Ce i-a scris Fulger singur (sau urmează să-i scrie, dacă telefonul a gândit dinainte). */
export type Singur = { kind: string; conv: string; content: string; at: number };
export type Reguli = {
  /** Momentul pentru care se decide. */
  at: number;
  conv: string;
  /** Telefonul gândește dinainte: ce pregătise pentru mai târziu în conversația asta se înlocuiește. */
  dinainte: boolean;
  singur: Singur[];
  /** Ultimul mesaj al omului, în orice conversație (ms; 0 = nu se știe). */
  ultimulOm: number;
  /** Mementourile puse, care încă nu au venit (ms). */
  mementouri: number[];
  /** Ce știe aplicația: de câte ori i-a scris fără răspuns în conversația asta. */
  faraRaspuns: number;
};
export type Asteapta = { motiv: string; minute: number };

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
  const scrise = r.singur.filter((m) => !(r.dinainte && m.kind === "nudge" && m.conv === r.conv && m.at >= r.at));
  // O dată cât tace. Dacă nu i-a răspuns, așteaptă să revină el.
  const ultimul = Math.max(0, ...scrise.filter((m) => m.kind === "nudge").map((m) => m.at));
  if (r.faraRaspuns > 0 || (r.ultimulOm > 0 && ultimul > r.ultimulOm)) return { motiv: "Așteaptă să-i răspunzi.", minute: 2880 };
  // Noaptea, doar dacă omul tocmai a scris (deci e treaz).
  const h = ora(r.at);
  if ((h >= 22 || h < 9) && r.at - r.ultimulOm > ORA_MS) return { motiv: "E noapte.", minute: panaDimineata(r.at) };
  if (scrise.filter((m) => m.kind === "nudge" && zi(m.at) === zi(r.at)).length >= PE_ZI) return { motiv: "Ți-a scris destul pe azi.", minute: panaDimineata(r.at) };
  // Nu unul după altul: și Chogni, mailurile și mementourile se pun la socoteală.
  const aproape = Math.max(0, ...scrise.filter((m) => Math.abs(m.at - r.at) < PAUZA_MS).map((m) => m.at));
  if (aproape) return { motiv: "Ți-a scris de curând.", minute: pana(r.at, aproape + PAUZA_MS + 20 * MIN) };
  const memento = r.mementouri.filter((t) => t > r.at - 5 * MIN && t - r.at < ORA_MS).sort((a, b) => a - b)[0];
  if (memento) return { motiv: "Vine un memento.", minute: pana(r.at, memento + PAUZA_MS) };
  return null;
}

const dataScurta = (ms: number) => new Date(ms).toLocaleString("ro-RO", { timeZone: FUS, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dataLunga = (ms: number) => new Date(ms).toLocaleString("ro-RO", { timeZone: FUS, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Tura = { role: "user" | "assistant"; content: string };
/** Pune în fața mesajelor omului data la care le-a scris (aplicația trimite doar textul): fără ea, „la finalul lui ianuarie” ajunge „azi”. */
export function cuDate<T extends Tura>(istoric: T[], scrise: { content: string; at: number }[]): T[] {
  // de la coadă spre început: același text („Normal”) se potrivește cu mesajul lui, nu cu altul mai vechi
  const deLaCoada = [...scrise].sort((a, b) => b.at - a.at);
  const out = [...istoric];
  let k = 0;
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].role !== "user") continue;
    const text = out[i].content.trim();
    const j = deLaCoada.findIndex((m, x) => x >= k && m.content.trim() === text);
    if (j < 0) continue;
    k = j + 1;
    out[i] = { ...out[i], content: `[${dataScurta(deLaCoada[j].at)}] ${out[i].content}` };
  }
  return out;
}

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
