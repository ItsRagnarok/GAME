/** Temele aplicației: culoarea de accent a întregului chat. Se ține pe telefon. */
export const TEMA_KEY = "fulger-tema";

export const TEME = [
  { id: "verde", nume: "Verde Neon", c: "#C6FF4A" },
  { id: "albastru", nume: "Albastru Electric", c: "#00D2FF" },
  { id: "mov", nume: "Mov Cyber", c: "#A35CF0" },
  { id: "alb", nume: "Alb Pur", c: "#F4F4F1" },
  { id: "portocaliu", nume: "Portocaliu Foc", c: "#FF6B00" },
  { id: "roz", nume: "Roz Electrizant", c: "#FF2E93" },
] as const;

export type TemaId = (typeof TEME)[number]["id"];

export function temaCurenta(): TemaId {
  try {
    const t = localStorage.getItem(TEMA_KEY);
    if (TEME.some((x) => x.id === t)) return t as TemaId;
  } catch {}
  return "verde";
}

export function aplicaTema(id: TemaId) {
  try {
    localStorage.setItem(TEMA_KEY, id);
  } catch {}
  if (id === "verde") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = id;
  window.dispatchEvent(new Event("fulger-tema"));
}

export function hexTema(id: TemaId = temaCurenta()): string {
  return TEME.find((x) => x.id === id)?.c ?? "#C6FF4A";
}

export function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Rulează în <body> înainte de orice desen, ca să nu clipească verdele. */
export const TEMA_SCRIPT = `try{var t=localStorage.getItem("${TEMA_KEY}");if(t&&t!=="verde")document.documentElement.dataset.tema=t}catch(e){}`;
