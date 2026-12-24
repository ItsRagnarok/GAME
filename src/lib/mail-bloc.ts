// Mailurile scrise de Fulger: în răspuns vin ca un bloc (ca SMS-urile, vezi sms.ts)
//   <mail catre="andrei@client.ro" nume="Andrei" de="contact@firma.ro" subiect="Re: Oferta" la="contact@firma.ro/123">
//   textul mailului
//   </mail>
// Chatul îl arată ca un card cu Trimite, Modifică și Renunță. Pleacă doar când apasă omul.
// La un mail important, mesajul lui Fulger se termină cu <raspunde la="contact@firma.ro/123" nume="Maria">: butonul „Scrie-i un răspuns”.
// Fișierul e la fel pe site și în aplicație (nativ/src/lib/mail-bloc.ts).

import { postareCaText } from "./postare-bloc";

export type BlocMail = {
  /** Cui: una sau mai multe adrese, cu virgulă. Gol dacă Fulger n-o știe. */
  catre: string;
  nume: string;
  /** De pe ce adresă a omului pleacă. */
  de: string;
  subiect: string;
  /** Mailul la care răspunde: „adresa/id”. Gol la un mail nou. */
  la: string;
  text: string;
  /** Același mail, încă o dată: „2”, „3”… Fără el, cardul ar arăta că a plecat deja. Lipsește la primul. */
  nr?: string;
  /** S-a terminat de scris. */
  gata: boolean;
};

// După nume urmează un spațiu sau „>”: „<mail@firma.ro>” din textul lui e o adresă, nu un bloc. Între ghilimele poate fi și „>”.
const ATRIBUTE = String.raw`(?=[\s>])((?:[^>"]|"[^"]*")*)>`;
const BLOC = new RegExp(String.raw`<mail${ATRIBUTE}\n?([\s\S]*?)(<\/mail>|$)`, "g");
const RASPUNDE = new RegExp(String.raw`\s*<raspunde${ATRIBUTE}(?:\s*<\/raspunde>)?`, "g");
/** Eticheta care tocmai se scrie („<ma”, „<mail catre="an”): n-o arătăm. */
const NETERMINAT = /<(?:m(?:a(?:i(?:l(?:\s(?:[^>"]|"[^"]*(?:"|$))*)?)?)?)?|r(?:a(?:s(?:p(?:u(?:n(?:d(?:e(?:\s(?:[^>"]|"[^"]*(?:"|$))*)?)?)?)?)?)?)?)?)?$/;

const atribut = (s: string, nume: string) => (s.match(new RegExp(`(?:^|\\s)${nume}\\s*=\\s*"([^"]*)"`)) ?? [])[1]?.trim() ?? "";

function bloc(a: string, corp: string, sfarsit: string): BlocMail {
  const nr = atribut(a, "nr");
  return {
    catre: atribut(a, "catre"),
    nume: atribut(a, "nume"),
    de: atribut(a, "de").toLowerCase(),
    subiect: atribut(a, "subiect"),
    la: atribut(a, "la"),
    text: (sfarsit ? corp : corp.replace(/<\/?(?:m(?:a(?:i(?:l)?)?)?)?$/, "")).trim(),
    ...(/^\d{1,3}$/.test(nr) && Number(nr) > 1 ? { nr } : {}),
    gata: sfarsit === "</mail>",
  };
}

/** Desparte un răspuns: textul obișnuit, mailurile scrise și butonul de răspuns. */
export function desparteMail(content: string): { text: string; mailuri: BlocMail[]; raspunde: { la: string; nume: string } | null } {
  if (!content.includes("<")) return { text: content, mailuri: [], raspunde: null };
  const mailuri: BlocMail[] = [];
  let raspunde: { la: string; nume: string } | null = null;
  const text = content
    .replace(BLOC, (_m, a: string, corp: string, sfarsit: string) => {
      mailuri.push(bloc(a, corp, sfarsit));
      return "\n";
    })
    .replace(RASPUNDE, (_m, a: string) => {
      const la = atribut(a, "la");
      if (la) raspunde = { la, nume: atribut(a, "nume").slice(0, 80) };
      return "";
    })
    .replace(NETERMINAT, "");
  return { text: mailuri.length || raspunde ? text.trim() : text, mailuri, raspunde };
}

/** Pentru voce, copiat, căutare și aplicațiile mai vechi: mailul devine text obișnuit, butonul dispare. „nota” = ce se mai spune despre fiecare mail (dacă a plecat). */
export function mailCaText(content: string, en = false, nota?: (m: BlocMail) => string): string {
  content = postareCaText(content, en);
  if (!content.includes("<mail") && !content.includes("<raspunde")) return content;
  return content
    .replace(BLOC, (_m, a: string, corp: string, sfarsit: string) => {
      const m = bloc(a, corp, sfarsit);
      const cui = m.nume || m.catre;
      return `${en ? "Email" : "Mail"}${cui ? (en ? ` to ${cui}` : ` pentru ${cui}`) : ""}${m.subiect ? `, ${en ? "subject" : "subiect"}: ${m.subiect}` : ""}${nota && m.gata ? ` (${nota(m)})` : ""}\n\n${m.text}`;
    })
    .replace(RASPUNDE, "")
    .replace(NETERMINAT, "")
    .trim();
}

/** Numele scurt al unui mail, același pe toate dispozitivele: după el ținem minte dacă a plecat. (cyrb53) */
export function idMail(m: Pick<BlocMail, "catre" | "de" | "subiect" | "la" | "text" | "nr">): string {
  const s = [m.catre, m.de, m.subiect, m.la, m.text, ...(m.nr ? [m.nr] : [])].join("\u0000");
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** „Scrie-i un răspuns” trimite în chat și id-ul mailului, ca Fulger să știe la care. Omul vede doar ce ar fi scris el. */
export const cereRaspuns = (r: { la: string; nume: string }, en = false): string => `${en ? `Write a reply to the email from ${r.nume || "them"}` : `Scrie un răspuns la mailul${r.nume ? ` de la ${r.nume}` : ""}`}\n<raspunde la="${r.la}">`;
/** Un mesaj al omului, cum se vede în chat. */
export const faraRaspunde = (t: string): string => (t.includes("<raspunde") ? t.replace(RASPUNDE, "").trim() : t);

type Mesaj = { role: string; content: string };
/** Mesajele de pe server care lipsesc aici. „cheie” spune ce mesaje sunt la fel (compară doar începutul). Două variante ale unui mail încep
 *  la fel, deci la ele nu ajunge: e același mesaj dacă e același mail, sau dacă una dintre copii a rămas neterminată (l-a oprit din scris). */
export function lipsesc<T extends Mesaj>(aici: Mesaj[], server: T[], cheie: (role: string, content: string) => string): T[] {
  const mail = (m: Mesaj) => {
    const l = m.role === "assistant" ? desparteMail(m.content).mailuri : [];
    return l.length ? { id: l.every((x) => x.gata) ? l.map(idMail).join() : "", luat: false } : null;
  };
  const avem = new Set<string>();
  const mailuri = new Map<string, { id: string; luat: boolean }[]>();
  const tine = (m: Mesaj) => {
    const k = cheie(m.role, m.content);
    const x = mail(m);
    if (!x) return void avem.add(k);
    mailuri.set(k, [...(mailuri.get(k) ?? []), x]);
  };
  aici.forEach(tine);
  // Întâi perechile sigure, ca o copie neterminată să nu se lipească de altă variantă.
  const vazute = new Set<T>();
  for (const m of server) {
    const x = mail(m);
    const la = x?.id && mailuri.get(cheie(m.role, m.content))?.find((y) => y.id === x.id);
    if (la) (la.luat = true), vazute.add(m);
  }
  return server.filter((m) => {
    if (vazute.has(m)) return false;
    const x = mail(m);
    const k = cheie(m.role, m.content);
    const la = x && mailuri.get(k)?.find((y) => (x.id && y.id === x.id) || (!y.luat && (!x.id || !y.id)));
    if (x ? la : avem.has(k)) {
      if (la) la.luat = true;
      return false;
    }
    if (x) mailuri.set(k, [...(mailuri.get(k) ?? []), { ...x, luat: true }]);
    else avem.add(k);
    return true;
  });
}

/** Aplicațiile mai vechi primeau mailurile ca text obișnuit și așa le-au păstrat. Când serverul ne dă cardul, copia aceea dispare, altfel s-ar vedea de două ori. */
export function faraCopii<T extends Mesaj>(aici: T[], server: Mesaj[]): T[] {
  const texte = new Set(server.filter((m) => m.role === "assistant" && m.content.includes("<mail")).map((m) => mailCaText(m.content)));
  return texte.size ? aici.filter((m) => m.role !== "assistant" || m.content.includes("<mail") || !texte.has(m.content)) : aici;
}

/** Mesajul are ceva din mailurile sau calendarul omului: un mail scris de Fulger, ce a găsit în căsuță, sau ce i-a spus singur (de multe ori, despre un mail). */
export const dinCasuta = (m: { content: string; pasi?: string[]; nudge?: boolean }): boolean => !!m.nudge || /<(?:mail|raspunde)[\s>]/.test(m.content) || !!m.pasi?.some((p) => /^(?:gmail|calendar)_/.test(p));

/** Cât păstrăm dintr-un răspuns. Cu mailuri mai mult: tăiat la mijloc, ultimul n-ar mai avea butoane. */
export const maxRaspuns = (t: string): number => (t.includes("<mail") ? 30_000 : 8000);

/** Când a plecat, scurt: ora, iar în altă zi și data. */
export function candA(at: number, en = false): string {
  const d = new Date(at);
  const ora = d.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? ora : `${d.toLocaleDateString(en ? "en-US" : "ro-RO", { day: "numeric", month: "short" })}, ${ora}`;
}

/** Ce vine din mailurile primite, înainte să ajungă la model: dacă le citează, etichetele noastre scrise de altcineva nu se fac carduri. */
export const faraEtichete = (t: string): string => t.replace(/<(?=\/?(?:mail|raspunde|sms|postare)(?:[\s>]|$))/gi, "‹");

/** Cel mult atâția oameni la un mail. */
export const MAX_CATRE = 5;

/** Adresele din „catre”: goale dacă vreuna nu e bună (sau sunt prea multe). */
export function adreseleDin(catre: string): string[] {
  const l = catre
    .split(/[,;]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => (x.match(/<([^<>]+)>$/)?.[1] ?? x).trim());
  return l.length > 0 && l.length <= MAX_CATRE && l.every((x) => x.length <= 320 && /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/.test(x)) ? [...new Set(l)] : [];
}

/** Unde a ajuns un mail scris de Fulger. „nesigur” = serverul de mail n-a mai răspuns, poate a plecat, poate nu. */
export type StareMail = "ciorna" | "pleaca" | "trimite" | "trimis" | "renuntat" | "nesigur";
/** Cât îl mai poți opri după ce apeși Trimite. */
export const RAZGANDIRE = 5000;
/** Ce știe serverul despre un mail. de: adresa de pe care pleacă, cum a rămas în card. catre, subiect și text: doar dacă omul le-a schimbat. refuzati: adresele la care n-a ajuns. */
export type MailStiut = { stare: StareMail; at: number; de?: string; catre?: string; subiect?: string; text?: string; refuzati?: string };
/** O adresă a omului și dacă poate pleca un mail de pe ea. „voie” = Google trebuie întâi să ne lase; „oprit” = a oprit-o el din Conexiuni. */
export type DeTrimis = { email: string; fel: "gmail" | "firma"; poate: "da" | "voie" | "oprit" | "expirat" };
/** Ce răspunde serverul la o apăsare. voie: Google cere întâi permisiunea de trimis. */
export type RaspunsMail = MailStiut & { eroare?: string; voie?: boolean };
