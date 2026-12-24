// Postările de Instagram scrise de Fulger: în răspuns vin ca un bloc (ca mailurile, vezi mail-bloc.ts)
//   <postare la="2027-01-03T18:00">
//   textul postării
//   </postare>
// „la” = ora României (a telefonului), sau „acum”. Pozele sunt cele trimise de om chiar înainte. Pleacă doar după ce apasă omul Aprob.
// Fișierul e la fel pe site și în aplicație (nativ/src/lib/postare-bloc.ts).

export type BlocPostare = { la: string; text: string; /** A doua oară același lucru: „2”, „3”… */ nr?: string; gata: boolean };

const ATRIBUTE = String.raw`(?=[\s>])((?:[^>"]|"[^"]*")*)>`;
const BLOC = new RegExp(String.raw`<postare${ATRIBUTE}\n?([\s\S]*?)(<\/postare>|$)`, "g");
/** Eticheta care tocmai se scrie: n-o arătăm. */
const NETERMINAT = /<(?:p(?:o(?:s(?:t(?:a(?:r(?:e(?:\s(?:[^>"]|"[^"]*(?:"|$))*)?)?)?)?)?)?)?)?$/;
const atribut = (s: string, nume: string) => (s.match(new RegExp(`(?:^|\\s)${nume}\\s*=\\s*"([^"]*)"`)) ?? [])[1]?.trim() ?? "";
const bloc = (a: string, corp: string, sfarsit: string): BlocPostare => {
  const nr = atribut(a, "nr");
  return { la: atribut(a, "la"), text: (sfarsit ? corp : corp.replace(/<\/?[a-z]*$/, "")).trim(), ...(/^\d{1,3}$/.test(nr) && Number(nr) > 1 ? { nr } : {}), gata: !!sfarsit };
};

export function despartePostare(content: string): { text: string; postari: BlocPostare[] } {
  if (!content.includes("<")) return { text: content, postari: [] };
  const postari: BlocPostare[] = [];
  const text = content
    .replace(BLOC, (_m, a: string, corp: string, sfarsit: string) => {
      postari.push(bloc(a, corp, sfarsit));
      return "\n";
    })
    .replace(NETERMINAT, "");
  return { text: postari.length ? text.trim() : text, postari };
}

/** Pentru voce, copiat, căutare și unde nu există cardul: postarea devine text obișnuit. */
export const postareCaText = (content: string, en = false): string =>
  content.includes("<postare")
    ? content
        .replace(BLOC, (_m, a: string, corp: string, sfarsit: string) => `${en ? "Instagram post" : "Postare pentru Instagram"}:\n\n${bloc(a, corp, sfarsit).text}`)
        .replace(NETERMINAT, "")
        .trim()
    : content;

/** Când pleacă, după ceasul telefonului. O oră trecută, neînțeleasă sau „acum” = 0 (acum). */
export function oraPostarii(la: string, acum = Date.now()): number {
  const m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/.exec(la);
  const t = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : 0;
  return t > acum + 60_000 ? t : 0;
}

/** Numele scurt al postării, același de fiecare dată: după el știm dacă a plecat. */
export function idPostare(p: Pick<BlocPostare, "la" | "text" | "nr">): string {
  const s = [p.la, p.text, p.nr ?? ""].join("\u0000");
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `c${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
