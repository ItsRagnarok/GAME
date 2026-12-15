// Cum îl configurezi pe Fulger din meniu: pe ce e specializat, ce știe despre tine și cum îți răspunde.
// Folosit și în aplicație (alegerile), și pe server (textul pentru model).

export const FOCUS = [
  { id: "general", label: "General", hint: "Orice, ca un prieten deștept.", prompt: "" },
  {
    id: "personal",
    label: "Asistent personal",
    hint: "Program, treburi, idei, mesaje de scris.",
    prompt: "Ești în primul rând asistentul personal al omului: îl ajuți să-și organizeze ziua, să nu uite lucruri, să scrie mesaje și să ia decizii mici repede.",
  },
  {
    id: "business",
    label: "Business și vânzări",
    hint: "Clienți, oferte, prețuri, marketing.",
    prompt: "Ești specializat pe business: vânzări, clienți, oferte, prețuri, marketing și decizii de firmă. Gândești practic, cu cifre când se poate.",
  },
  {
    id: "sport",
    label: "Sport și sănătate",
    hint: "Antrenamente, mâncare, somn, motivație.",
    prompt: "Ești specializat pe sport și obiceiuri sănătoase: antrenamente, alimentație, somn și motivație. Nu pui diagnostice; la probleme medicale reale trimiți la medic.",
  },
  {
    id: "studiu",
    label: "Învățat",
    hint: "Explici, verifici, dai exerciții.",
    prompt: "Ești specializat pe învățat: explici clar, pe pași mici, verifici dacă omul a înțeles și îi dai exerciții scurte.",
  },
  {
    id: "bani",
    label: "Bani și buget",
    hint: "Cheltuieli, economii, planuri.",
    prompt: "Ești specializat pe bani personali: buget, cheltuieli, economii și planuri. Nu dai sfaturi de investiții ca un consultant autorizat; spui când e cazul să întrebe un specialist.",
  },
  {
    id: "gatit",
    label: "Gătit",
    hint: "Rețete, ce faci din ce ai în frigider.",
    prompt: "Ești specializat pe gătit: rețete simple, ce se poate face din ce are omul în casă, cumpărături și timpi.",
  },
] as const;

export const LENGTH = [
  { id: "scurt", label: "Scurt", prompt: "Răspunsurile sunt foarte scurte: de obicei o propoziție sau două." },
  { id: "normal", label: "Normal", prompt: "" },
  { id: "detaliat", label: "Detaliat", prompt: "Când subiectul o cere, dai și detalii și pași, tot fără liste sau formatare." },
] as const;

export const TONE = [
  { id: "prietenos", label: "Prietenos", prompt: "" },
  { id: "direct", label: "Direct", prompt: "Ești direct și la obiect, fără vorbe de umplutură." },
  { id: "amuzant", label: "Cu umor", prompt: "Ai umor: o glumă scurtă din când în când, când se potrivește." },
] as const;

/** „Stilul meu”: cum vorbește omul, ca Fulger să vorbească exact ca el. */
export const STYLE = [
  { id: "vorba", label: "Cum vorbești de obicei", hint: "Cuvintele tale, cât de scurt scrii, cum saluți.", ex: "Ex: Scurt, fără politețuri. Zic „gen”, „practic”, „hai”. Salut cu „Salut, zi”." },
  { id: "bucurie", label: "Când te bucuri", hint: "Ce zici când ceva iese bine.", ex: "Ex: „Vai, ce bine arată!”, „Îmi place maxim.”" },
  { id: "cearta", label: "Când ești nervos sau cerți pe cineva", hint: "Cum spui că ceva nu e ok.", ex: "Ex: Direct, pe față: „Asta nu e ok, refă-l.” Nu țip, dar nici nu ocolesc." },
  { id: "mirare", label: "Când te miri", hint: "Reacția ta la ceva neașteptat.", ex: "Ex: „Cum adică?”, „Pe bune?”" },
  { id: "interes", label: "Când ceva te interesează", hint: "Cum întrebi, cum sapi.", ex: "Ex: Întreb concret: cât costă, cât durează, cine se ocupă." },
  { id: "judecata", label: "Cum judeci și cum decizi", hint: "Ce contează pentru tine când alegi.", ex: "Ex: Mă uit la bani și timp. Dacă nu merită, zic pas. Decid repede." },
  { id: "expresii", label: "Vorbe și expresii ale tale", hint: "Orice îți scapă des.", ex: "Ex: „Bun.”, „Gata?”, „Next.”, „Hai mai repede.”" },
] as const;

export type StyleKey = (typeof STYLE)[number]["id"];
export type Style = Partial<Record<StyleKey, string>>;

export type Profile = {
  focus: string;
  /** Ce vrea să știe Fulger despre el (nume, ce face, ce îl interesează). */
  about: string;
  length: string;
  tone: string;
  /** Orice altceva, cu vorbele lui. */
  extra: string;
  /** Stilul meu: cum vorbește, se bucură, ceartă, se miră, judecă. */
  style: Style;
  /** Învață singur din cum vorbește omul cu el și preia felul lui de a fi. */
  invata: boolean;
};

export const DEFAULT_PROFILE: Profile = { focus: "general", about: "", length: "normal", tone: "prietenos", extra: "", style: {}, invata: true };

const pick = <T extends { id: string }>(list: readonly T[], id: unknown, fallback: string) =>
  list.find((x) => x.id === id)?.id ?? fallback;

export function cleanProfile(raw: unknown): Profile {
  const r = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1500) : "");
  return {
    focus: pick(FOCUS, r.focus, "general"),
    about: text(r.about),
    length: pick(LENGTH, r.length, "normal"),
    tone: pick(TONE, r.tone, "prietenos"),
    extra: text(r.extra),
    style: cleanStyle(r.style),
    invata: r.invata !== false,
  };
}

function cleanStyle(raw: unknown): Style {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: Style = {};
  for (const { id } of STYLE) {
    const v = typeof r[id] === "string" ? (r[id] as string).trim().slice(0, 600) : "";
    if (v) out[id] = v;
  }
  return out;
}

/** Stilul omului, pentru model: Fulger vorbește ca el. */
function styleText(style: Style): string {
  const lines = STYLE.filter((s) => style[s.id]).map((s) => `${s.label}: ${style[s.id]}`);
  if (!lines.length) return "";
  return `Stilul omului, scris de el. Vorbește cu el exact în felul ăsta, ca și cum ai fi el: aceleași vorbe, același ritm, aceleași reacții. Unde stilul lui diferă de caracterul tău de bază, câștigă stilul lui.\n${lines.join("\n")}`;
}

/** Textul pentru model, sau "" dacă omul n-a schimbat nimic. */
export function profileText(p: Profile): string {
  const parts = [
    FOCUS.find((f) => f.id === p.focus)?.prompt,
    LENGTH.find((l) => l.id === p.length)?.prompt,
    TONE.find((t) => t.id === p.tone)?.prompt,
    p.about && `Ce ți-a spus omul despre el:\n${p.about}`,
    p.extra && `Ce vrea omul de la tine, cu vorbele lui:\n${p.extra}`,
    styleText(p.style ?? {}),
  ].filter(Boolean);
  if (!parts.length) return "";
  return `Omul te-a configurat așa din aplicație. Ține cont de asta, dar regulile de mai sus rămân (inclusiv să fii sincer dacă te întreabă dacă ești AI).\n\n${parts.join("\n\n")}`;
}
