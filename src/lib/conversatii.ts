// Conversațiile separate ale unui cont: Fulger are 2, Fulger Pro are 5.
// Fără „server-only”: le folosesc și telefonul, și serverul.

export const CONV_IDS = ["main", "a2", "a3", "a4", "a5"] as const;
export type ConvId = (typeof CONV_IDS)[number];
export const esteConv = (v: unknown): v is ConvId => typeof v === "string" && (CONV_IDS as readonly string[]).includes(v);
/** Conversația cerută, sau prima dacă nu e una de-a noastră. */
export const convDin = (v: unknown): ConvId => (esteConv(v) ? v : "main");
/** Câte conversații poate avea contul. */
export const maxConv = (pro: boolean) => (pro ? 5 : 2);
/** Numărul conversației, pentru oameni (1–5). */
export const nrConv = (c: ConvId) => CONV_IDS.indexOf(c) + 1;
