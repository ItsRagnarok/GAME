// SMS-urile scrise de Fulger: în răspuns vin ca un bloc
//   <sms catre="Andrei" numar="0722123456">
//   textul mesajului
//   </sms>
// Chatul îl arată ca un card cu „Trimite SMS”: se deschide aplicația de mesaje a telefonului,
// cu mesajul gata scris, și pleacă de pe numărul omului (fără cost de la noi).

export type BucataSms = { tip: "text"; text: string } | { tip: "sms"; catre: string; numar: string; text: string; gata: boolean };

const BLOC = /<sms\b([^>]*)>\n?([\s\S]*?)(<\/sms>|$)/g;

function atribut(s: string, nume: string): string {
  return (s.match(new RegExp(`${nume}\\s*=\\s*"([^"]*)"`)) ?? [])[1]?.trim() ?? "";
}

/** Numărul, doar cu cifre și + la început (ce înțelege aplicația de mesaje). */
export function numarCurat(n: string): string {
  const t = n.replace(/[^\d+]/g, "");
  return t.startsWith("+") ? `+${t.slice(1).replace(/\+/g, "")}` : t.replace(/\+/g, "");
}

/** Împarte răspunsul în text obișnuit și carduri SMS. Un bloc neînchis încă (se scrie acum) are gata: false. */
export function bucatiSms(text: string): BucataSms[] {
  if (!text.includes("<")) return [{ tip: "text", text }];
  const out: BucataSms[] = [];
  let ultim = 0;
  for (const m of text.matchAll(BLOC)) {
    const i = m.index ?? 0;
    if (i > ultim) out.push({ tip: "text", text: text.slice(ultim, i) });
    out.push({ tip: "sms", catre: atribut(m[1], "catre"), numar: numarCurat(atribut(m[1], "numar")), text: (m[3] ? m[2] : m[2].replace(/<(\/(s(m(s)?)?)?)?$/, "")).trim(), gata: m[3] === "</sms>" });
    ultim = i + m[0].length;
  }
  if (ultim < text.length) out.push({ tip: "text", text: text.slice(ultim) });
  // Cât timp se scrie eticheta de început („<sm”, „<sms catre="An”), n-o arătăm.
  const u = out.at(-1);
  if (u?.tip === "text") u.text = u.text.replace(/<(s(m(s(\s[^>\n]*)?)?)?)?$/, "");
  return out.filter((b) => b.tip === "sms" || b.text.trim());
}

/** Legătura care deschide aplicația de mesaje cu textul scris (merge și pe iPhone, și pe Android). */
export function legaturaSms(numar: string, text: string): string {
  return `sms:${numar}?&body=${encodeURIComponent(text)}`;
}

/** Pentru citit cu voce și pentru previzualizări: blocul devine „SMS pentru X: text”. */
export function smsCaText(text: string, en = false): string {
  return text.replace(BLOC, (_m, a: string, corp: string) => {
    const c = atribut(a, "catre");
    return `${en ? "Text" : "SMS"}${c ? (en ? ` to ${c}` : ` pentru ${c}`) : ""}: ${corp.trim()}`;
  });
}
