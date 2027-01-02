import "server-only";
import { fisa } from "./fisa";
import { catStie } from "./legatura";
import { loadChogni } from "./chogni";
import { nrConv } from "./conversatii";
import { FOCUS, LENGTH, TONE, type Profile } from "./fulger-profil";
import type { Limba } from "./limba";

// Setările omului, așa cum sunt acum, ca Fulger să știe ce să răspundă când e întrebat („Chogni e pornit?”, „de ce nu mă suni?”).
// La fiecare mesaj merge doar un rând scurt; lista întreagă, doar când vorba e despre setări (altfel s-ar plăti degeaba la fiecare mesaj).

/** Ce ține doar de telefonul sau browserul de pe care scrie (nu stă pe server). Aplicațiile vechi nu trimit nimic. */
export type Aici = { unde?: "iphone" | "android" | "site"; notif?: boolean; tema?: string; vibratii?: string; lacat?: boolean; ascunde?: boolean };

export function cleanAici(raw: unknown): Aici {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const da = (v: unknown) => (typeof v === "boolean" ? v : undefined);
  return {
    unde: r.unde === "iphone" || r.unde === "android" || r.unde === "site" ? r.unde : undefined,
    notif: da(r.notif),
    // doar litere, cifre și spații: textul ajunge la model
    tema: typeof r.tema === "string" && /^[\p{L}\d ]{1,30}$/u.test(r.tema) ? r.tema : undefined,
    vibratii: r.vibratii === "oprite" || r.vibratii === "fină" || r.vibratii === "medie" || r.vibratii === "puternică" ? r.vibratii : undefined,
    lacat: da(r.lacat),
    ascunde: da(r.ascunde),
  };
}

const simplu = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const DESPRE =
  /c[h]?ogn|setar|setting|notific|notif|\bsun(a|i|at|ati)?\b|\bsuna-|suni\b|apel|call|singur|\btem(a|ele|e)\b|theme|vibra|abonament|subscription|\bpro\b|\bplan(ul)?\b|conect|connect|legat|\bmail|gmail|calendar|limb[ai]|language|personaliz|blocat|blocare|face id|amprent|lacat|\bporn|\bopr(it|esc|esti|este|i)\b|activ|dezactiv|turn (on|off)|enable|disable|stilul meu|cum vorbesc|cat de des|how often|nu-mi (mai )?scri|nu ma (mai )?sun|de ce (nu )?(imi|mi-ai|m-ai|ma)|trezest|nucleu|memori|amintir|(stii|stie|aflat|retinut|notat) (si |tot |ceva )?(despre|de) (mine|tine)|ma (stii|cunosti)|cat de bine|procent|nivel|provocar|spune-i|intreb(ai|area|ari|at|ase|i)\b|ce poti|ce stii|functi|buton|apas|nu merge|bug|versiun/;

/** Vorba de acum e despre setări? Ultimele două mesaje ale omului și răspunsul dintre ele. */
export const despreSetari = (h: { content: string }[]) => DESPRE.test(simplu(h.slice(-3).map((t) => t.content.slice(-600)).join("\n")));

const nume = (l: readonly { id: string; label: string }[], id: string) => l.find((x) => x.id === id)?.label ?? id;
const cat = (s: number) => (s >= 3600 ? "o oră" : `${Math.round(s / 60)} minute`);

/** Textul pentru model. „” dacă nu știm (baza de date nu răspunde): atunci răspunde ca înainte. */
export async function setariOm(account: string, o: { pro: boolean; limba: Limba; profile: Profile; gmail: boolean; calendar: boolean; adrese?: string[]; aici?: Aici; tot: boolean }): Promise<string> {
  const [c, f, s] = await Promise.all([loadChogni(account).catch(() => null), o.tot ? fisa(account).catch(() => null) : null, o.tot ? catStie(account).catch(() => null) : null]);
  if (!c) return "";
  const scurt = `Chogni e ${c.on ? `pornit${c.suna ? " și ai voie să-l suni singur" : ", dar nu ai voie să-l suni singur"}` : "oprit"}`;
  if (!o.tot) return `\n\n(Notă de sistem, nu de la om: acum ${scurt}. Nu o pomeni decât dacă întreabă.)`;
  const a = o.aici ?? {};
  const care = c.conv ? `doar conversația ${nrConv(c.conv)}` : "toate conversațiile";
  const chogni = c.on
    ? [
        "pornit",
        c.mod === "ora" ? `te trezești o dată pe zi, la ${c.ora}` : c.ore === 1 ? "te trezești din oră în oră, ziua, între 8 și 22" : `te trezești din ${c.ore} în ${c.ore} ore, ziua, între 8 și 22`,
        c.fel === "idei" ? "îi aduci idei" : c.fel === "intrebari" ? "îi pui întrebări" : "îi aduci idei și întrebări",
        `citești ${care}`,
        c.subiect ? `doar despre „${c.subiect.replace(/[„”"<>\n]/g, " ")}”` : "",
        c.suna ? "ai voie să-l suni singur (între 9 și 21, cel mult o dată pe zi)" : "nu ai voie să-l suni singur; dacă îți cere el un apel la o oră anume, îl suni",
      ]
        .filter(Boolean)
        .join("; ")
    : "oprit; nu-i scrii și nu-l suni singur, nici la ora cerută, până nu-l pornește. Mementourile merg";
  const tel = [
    a.notif !== undefined && `notificările ${a.notif ? "pornite" : "oprite"}`,
    a.tema && `tema ${a.tema}`,
    a.vibratii && (a.vibratii === "oprite" ? "vibrațiile oprite" : `vibrații: ${a.vibratii}`),
    a.lacat !== undefined && `blocarea aplicației ${a.lacat ? "pornită" : "oprită"}`,
    a.ascunde !== undefined && `ascunderea în lista de aplicații ${a.ascunde ? "pornită" : "oprită"}`,
  ].filter(Boolean);
  return `\n\n(Notă de sistem, nu de la om: setările lui, chiar acum. Răspunzi din ele, scurt, doar la ce întreabă; nu le înșiri și nu le pomeni nechemat. Dacă mai sus în conversație scrie altceva, le-a schimbat între timp. Tu nu le poți schimba: îi spui de unde.
- Chogni (meniu › Chogni): ${chogni}.
- Când tace (Setări › Notificări): ${!c.on ? "oprit, cât Chogni e oprit" : c.tacere ? `îi poți scrie după ${cat(c.tacere)}` : "nu-i scrii"}.
- Conexiuni (meniu › Conexiuni): ${o.gmail ? `mail legat${o.adrese?.length ? ` (${o.adrese.join(", ")})` : ""}` : "niciun mail legat"}; Google Calendar ${o.calendar ? "legat" : "nelegat"}.
- Personalizează (meniu): ${nume(FOCUS, o.profile.focus)}; răspunsuri: ${nume(LENGTH, o.profile.length).toLowerCase()}; ton: ${nume(TONE, o.profile.tone).toLowerCase()}; învățatul stilului ${o.profile.invata ? "pornit" : "oprit"}.
${f && s ? `- Nucleu memorie (meniu): îl știi ${s.pct}%, nivelul „${s.nivel}”; ai notat ${f.l.length === 1 ? "un lucru" : `${f.l.length} lucruri`} despre viața lui; ținutul minte singur, din ce îți povestește, e ${f.on ? "pornit" : "oprit"}.${s.intrebari.length ? ` Întrebările tale la care n-a răspuns încă: ${s.intrebari.map((x) => `„${x}”`).join(" ")}` : " A răspuns la toate întrebările tale."}
` : ""}- Setări: abonament ${o.pro ? "Fulger Pro" : "Fulger"}; limba ${o.limba === "en" ? "engleză" : "română"}.
- ${a.unde === "site" ? "În browserul ăsta" : "Pe telefonul ăsta"}: ${tel.length ? `${tel.join("; ")}. Restul nu se vede` : "tema, notificările, vibrațiile și blocarea nu se văd"} de aici: găsește tot în Setări.)`;
}
