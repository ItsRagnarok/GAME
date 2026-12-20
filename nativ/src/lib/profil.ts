// Alegerile din „Personalizează”. Textul pentru model îl face serverul din aceste id-uri.
export const FOCUS = [
  { id: "general", label: "General", hint: "Orice, ca un prieten deștept." },
  { id: "personal", label: "Asistent personal", hint: "Program, treburi, idei, mesaje de scris." },
  { id: "business", label: "Business și vânzări", hint: "Clienți, oferte, prețuri, marketing." },
  { id: "sport", label: "Sport și sănătate", hint: "Antrenamente, mâncare, somn, motivație." },
  { id: "studiu", label: "Învățat", hint: "Explici, verifici, dai exerciții." },
  { id: "bani", label: "Bani și buget", hint: "Cheltuieli, economii, planuri." },
  { id: "gatit", label: "Gătit", hint: "Rețete, ce faci din ce ai în frigider." },
] as const;
export const LENGTH = [
  { id: "scurt", label: "Scurt" },
  { id: "normal", label: "Normal" },
  { id: "detaliat", label: "Detaliat" },
] as const;
export const TONE = [
  { id: "prietenos", label: "Prietenos" },
  { id: "direct", label: "Direct" },
  { id: "amuzant", label: "Cu umor" },
] as const;

/** „Stilul meu”: cum vorbește omul, ca Fulger să vorbească exact ca el (ca pe site). */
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
  about: string;
  length: string;
  tone: string;
  extra: string;
  /** Stilul meu: cum vorbește, se bucură, ceartă, se miră, judecă. */
  style: Style;
  /** Învață singur din cum vorbește omul cu el (Învață cum vorbești). */
  invata: boolean;
};
export const DEFAULT_PROFILE: Profile = { focus: "general", about: "", length: "normal", tone: "prietenos", extra: "", style: {}, invata: true };
