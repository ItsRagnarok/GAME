// Culorile și literele lui Fulger (aceleași ca pe site).
// Culoarea de accent vine din temă (ca pe site: „fulger-tema”), ținută în telefon. C.lime o citește mereu pe cea de acum;
// ecranele care o folosesc cheamă useAccent(), ca să se redeseneze când se schimbă tema.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export const TEME = [
  { id: "verde", nume: "Verde Neon", c: "#C6FF4A" },
  { id: "albastru", nume: "Albastru Electric", c: "#00D2FF" },
  { id: "mov", nume: "Mov Cyber", c: "#A35CF0" },
  { id: "alb", nume: "Alb Pur", c: "#F4F4F1" },
  { id: "portocaliu", nume: "Portocaliu Foc", c: "#FF6B00" },
  { id: "roz", nume: "Roz Electrizant", c: "#FF2E93" },
] as const;

export type TemaId = (typeof TEME)[number]["id"];
export const TEMA_KEY = "fulger-tema";

const BG = "#0E0E0D";

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Luminozitatea relativă (WCAG). */
function lum(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Textul de pe accent: închis sau alb, cum se citește mai bine (la toate cele 6 iese închis). */
export function textPe(hex: string) {
  const l = lum(hex);
  return (l + 0.05) / (lum(BG) + 0.05) >= (1.05) / (l + 0.05) ? BG : "#FFFFFF";
}

/** Culoarea cu transparență (pentru margini și fundaluri slabe). */
export function alfa(hex: string, a: number) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Amestecă accentul în fundal (ca color-mix de pe site). */
export function amesteca(hex: string, pct: number, peste = BG) {
  const a = rgb(hex), b = rgb(peste);
  const m = a.map((v, i) => Math.round(v * pct + b[i] * (1 - pct)));
  return `#${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

let tema: TemaId = "verde";
const listeners = new Set<() => void>();

export const hexTema = (id: TemaId = tema) => TEME.find((t) => t.id === id)?.c ?? "#C6FF4A";
export const temaCurenta = () => tema;

export const C = {
  bg: BG,
  card: "#171716",
  bubble: "#1E1E1D",
  line: "#222220",
  edge: "#2A2A28",
  /** Accentul temei de acum (numele a rămas de la verdele de început). */
  get lime(): string {
    return hexTema();
  },
  /** Textul pus peste accent. */
  get onLime(): string {
    return textPe(hexTema());
  },
  text: "#F4F4F1",
  soft: "#CFCFC8",
  muted: "#A3A39C",
  dim: "#8A8A83",
  red: "#FF8A80",
};
export const F = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
};

/** Tema salvată pe telefon (la pornire, înainte de primul ecran). */
export async function incarcaTema() {
  const t = await AsyncStorage.getItem(TEMA_KEY).catch(() => null);
  if (TEME.some((x) => x.id === t)) tema = t as TemaId;
}

export function aplicaTema(id: TemaId) {
  if (id === tema) return;
  tema = id;
  void AsyncStorage.setItem(TEMA_KEY, id).catch(() => {});
  listeners.forEach((l) => l());
}

/** Accentul de acum; componenta se redesenează când se schimbă tema. */
export function useAccent(): string {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => hexTema(),
  );
}
