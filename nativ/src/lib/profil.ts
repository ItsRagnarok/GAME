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

export type Profile = { focus: string; about: string; length: string; tone: string; extra: string };
export const DEFAULT_PROFILE: Profile = { focus: "general", about: "", length: "normal", tone: "prietenos", extra: "" };
