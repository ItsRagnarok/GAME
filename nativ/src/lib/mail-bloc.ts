// Mailurile scrise de Fulger: în răspuns vin ca un bloc (ca SMS-urile, vezi sms.ts)
//   <mail catre="andrei@client.ro" nume="Andrei" de="contact@firma.ro" subiect="Re: Oferta" la="contact@firma.ro/123">
//   textul mailului
//   </mail>
// Chatul îl arată ca un card cu Trimite, Modifică și Renunță. Pleacă doar când apasă omul.
// La un mail important, mesajul lui Fulger se termină cu <raspunde la="contact@firma.ro/123" nume="Maria">: butonul „Scrie-i un răspuns”.
// Fișierul e la fel pe site și în aplicație (nativ/src/lib/mail-bloc.ts).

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
  /** S-a terminat de scris. */
  gata: boolean;
};

const BLOC = /<mail\b([^>]*)>\n?([\s\S]*?)(<\/mail>|$)/g;
const RASPUNDE = /\s*<raspunde\b([^>]*)>(?:\s*<\/raspunde>)?/g;
/** Eticheta care tocmai se scrie („<ma”, „<mail catre="an”): n-o arătăm. */
const NETERMINAT = /<(?:m(?:a(?:i(?:l(?:\s[^>]*)?)?)?)?|r(?:a(?:s(?:p(?:u(?:n(?:d(?:e(?:\s[^>]*)?)?)?)?)?)?)?)?)?$/;

const atribut = (s: string, nume: string) => (s.match(new RegExp(`(?:^|\\s)${nume}\\s*=\\s*"([^"]*)"`)) ?? [])[1]?.trim() ?? "";

/** Desparte un răspuns: textul obișnuit, mailurile scrise și butonul de răspuns. */
export function desparteMail(content: string): { text: string; mailuri: BlocMail[]; raspunde: { la: string; nume: string } | null } {
  if (!content.includes("<")) return { text: content, mailuri: [], raspunde: null };
  const mailuri: BlocMail[] = [];
  let raspunde: { la: string; nume: string } | null = null;
  const text = content
    .replace(BLOC, (_m, a: string, corp: string, sfarsit: string) => {
      mailuri.push({
        catre: atribut(a, "catre"),
        nume: atribut(a, "nume"),
        de: atribut(a, "de").toLowerCase(),
        subiect: atribut(a, "subiect"),
        la: atribut(a, "la"),
        text: (sfarsit ? corp : corp.replace(/<\/?(?:m(?:a(?:i(?:l)?)?)?)?$/, "")).trim(),
        gata: sfarsit === "</mail>",
      });
      return "\n";
    })
    .replace(RASPUNDE, (_m, a: string) => {
      const la = atribut(a, "la");
      if (la) raspunde = { la, nume: atribut(a, "nume") };
      return "";
    })
    .replace(NETERMINAT, "");
  return { text: mailuri.length || raspunde ? text.trim() : text, mailuri, raspunde };
}

/** Pentru voce, copiat, căutare și aplicațiile mai vechi: mailul devine text obișnuit, butonul dispare. */
export function mailCaText(content: string, en = false): string {
  if (!content.includes("<mail") && !content.includes("<raspunde")) return content;
  return content
    .replace(BLOC, (_m, a: string, corp: string) => {
      const cui = atribut(a, "nume") || atribut(a, "catre");
      const subiect = atribut(a, "subiect");
      return `${en ? "Email" : "Mail"}${cui ? (en ? ` to ${cui}` : ` pentru ${cui}`) : ""}${subiect ? `, ${en ? "subject" : "subiect"}: ${subiect}` : ""}\n\n${corp.trim()}`;
    })
    .replace(RASPUNDE, "")
    .trim();
}

/** Numele scurt al unui mail, același pe toate dispozitivele: după el ținem minte dacă a plecat. (cyrb53) */
export function idMail(m: Pick<BlocMail, "catre" | "de" | "subiect" | "la" | "text">): string {
  const s = [m.catre, m.de, m.subiect, m.la, m.text].join("\u0000");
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
