import AsyncStorage from "@react-native-async-storage/async-storage";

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

const pick = <T extends { id: string }>(list: readonly T[], id: unknown, fallback: string) => list.find((x) => x.id === id)?.id ?? fallback;

/** Ca pe site (cleanProfile): textele fără spații la capete și tăiate la lungimea maximă, alegerile doar dintre cele știute. */
export function cleanProfile(raw: unknown): Profile {
  const r = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1500) : "");
  const st = (r.style ?? {}) as Record<string, unknown>;
  const style: Style = {};
  for (const { id } of STYLE) {
    const v = typeof st[id] === "string" ? (st[id] as string).trim().slice(0, 600) : "";
    if (v) style[id] = v;
  }
  return {
    focus: pick(FOCUS, r.focus, "general"),
    about: text(r.about),
    length: pick(LENGTH, r.length, "normal"),
    tone: pick(TONE, r.tone, "prietenos"),
    extra: text(r.extra),
    style,
    invata: r.invata !== false,
  };
}

// ---------- Ce știm deja pentru Setări ----------
// Citit din telefon o dată, la pornirea aplicației (fișierul ăsta se încarcă odată cu restul), ca Setările să
// arate din primul cadru abonamentul, invitația, limba și „Ajută-l să învețe” așa cum sunt, fără să sară când vine răspunsul.
// Aceleași chei ca în lib/cont.ts. Abonamentul se uită la ieșirea din cont (lib/api.ts › logout).
export type InvitaStiut = { cod: string | null; adusi?: number; abonati?: number; zile?: number };
export const CHEIE_INVITA = "fulger-invita";
export const CHEIE_LIMBA = "fulger-limba";
export const CHEIE_ANTRENARE = "fulger-antrenare";
/** Abonamentul, cum l-a spus serverul ultima dată (valorile brute, ca datele să se judece din nou la citire). */
export const CHEIE_PLAN = "fulger-plan-v1";
/** „Consumul tău” (lib/consum.ts): procentul lunii și luna în care s-a arătat cardul de la 90%. */
export const CHEIE_CONSUM = "fulger-consum";
export const CHEIE_CARD90 = "fulger-consum-90";
/** Ce avertizări de limită (3D) s-au arătat deja. */
export const CHEIE_AVERTIZARI = "fulger-avertizari";
export const CHEIE_CONEXIUNI = "fulger-conexiuni";

/** Emailul contului de acum, ca acordurile lui (lib/acord.ts) să se știe și la o pornire fără internet.
 *  Altă cheie decât „fulger-cont” (lib/conv.ts), care rămâne și după ieșire: după ea se șterg conversațiile când intră alt cont. */
export const CHEIE_ACORD_CONT = "fulger-acord-cont";

/** Ce trimite /api/auth/eu despre abonament, ținut în telefon pentru contul cu emailul ăsta. */
export type PlanBrut = { email: string | null; pro: boolean; paidUntil: number; giftUntil: number; admin: boolean; apple: boolean; /** Ultima zi în care se poate retrage din contract (abonament de pe site); lipsește la cele ținute minte de o aplicație mai veche. */ retragere?: number };

const planBun = (v: unknown): v is PlanBrut => {
  const p = v as PlanBrut | null;
  return !!p && typeof p === "object" && typeof p.paidUntil === "number" && typeof p.giftUntil === "number" && typeof p.pro === "boolean";
};

export const stiut: { invita: InvitaStiut | null; limba: "ro" | "en" | null; antrenare: boolean | null; plan: PlanBrut | null } = { invita: null, limba: null, antrenare: null, plan: null };

// Crește la fiecare ieșire din cont: un răspuns pornit înainte nu mai are voie să scrie planul (era al altui cont).
let generatie = 0;
let planScris = "";
export const generatiePlan = () => generatie;

/** Planul proaspăt de pe server: în memorie pe loc, pe disc doar dacă s-a schimbat. */
export function tinePlan(p: PlanBrut, gen: number) {
  if (gen !== generatie) return;
  stiut.plan = p;
  const s = JSON.stringify(p);
  if (s === planScris) return;
  planScris = s;
  void AsyncStorage.setItem(CHEIE_PLAN, s).catch(() => {});
}

const deUitat = new Set<() => void>();
/** Ce mai are de uitat cineva (din memorie) la ieșirea din cont. */
export const laUitare = (f: () => void) => void deUitat.add(f);

/** La ieșirea din cont (și la intrarea în altul): abonamentul, invitația și „Ajută-l să învețe” ale celui de dinainte
 *  nu mai apar nicăieri. Limba rămâne: e a telefonului. */
export function uitaPlanul() {
  generatie++;
  stiut.plan = null;
  stiut.invita = null;
  stiut.antrenare = null;
  planScris = "";
  void AsyncStorage.multiRemove([CHEIE_PLAN, CHEIE_INVITA, CHEIE_ANTRENARE, CHEIE_ACORD_CONT, CHEIE_CONSUM, CHEIE_CARD90, CHEIE_AVERTIZARI, CHEIE_CONEXIUNI]).catch(() => {});
  deUitat.forEach((f) => f());
}

/** Planul de pe disc, dacă nu l-am citit încă la pornire (citirea de mai jos n-a terminat). */
export async function planDePeDisc(): Promise<PlanBrut | null> {
  if (stiut.plan) return stiut.plan;
  const gen = generatie;
  try {
    const p = JSON.parse((await AsyncStorage.getItem(CHEIE_PLAN)) || "null") as unknown;
    return gen === generatie && planBun(p) ? p : null;
  } catch {
    return null;
  }
}

const genPornire = generatie;
void AsyncStorage.multiGet([CHEIE_INVITA, CHEIE_LIMBA, CHEIE_ANTRENARE, CHEIE_PLAN])
  .then((kv) => {
    const m = new Map(kv);
    try {
      const inv = JSON.parse(m.get(CHEIE_INVITA) || "null") as InvitaStiut | null;
      if (!stiut.invita && inv && typeof inv === "object") stiut.invita = inv;
    } catch {}
    try {
      const p = JSON.parse(m.get(CHEIE_PLAN) || "null") as unknown;
      if (!stiut.plan && genPornire === generatie && planBun(p)) {
        stiut.plan = p;
        planScris = m.get(CHEIE_PLAN) ?? "";
      }
    } catch {}
    const l = m.get(CHEIE_LIMBA);
    if (stiut.limba === null && (l === "ro" || l === "en")) stiut.limba = l;
    const a = m.get(CHEIE_ANTRENARE);
    if (stiut.antrenare === null && (a === "1" || a === "0")) stiut.antrenare = a === "1";
  })
  .catch(() => {});

/** Ține minte „Ajută-l să învețe” (ca pe site), pentru data viitoare. */
export function tineMinteAntrenare(on: boolean) {
  stiut.antrenare = on;
  void AsyncStorage.setItem(CHEIE_ANTRENARE, on ? "1" : "0").catch(() => {});
}
