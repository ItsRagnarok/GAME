// Proba gratuită, aceiași pași ca pe site: 3 mesaje, un apel în care îl suni tu, unul în care te sună Chogni, apoi abonamentul.
// Serverul numără mesajele și apelurile; aici doar arătăm unde ai ajuns.
import { useSyncExternalStore } from "react";
import { cere, emailSesiune, sesiuneDeProba } from "./api";

export type Proba = { mesaje: number; apeluri: number; pas: number; max: { mesaje: number; apeluri: number } };
/** undefined: încă nu știm; null: contul nu e în probă. */
type Stare = { p: Proba | null | undefined; final: boolean };

let stare: Stare = { p: undefined, final: false };
let al: string | null = null;
const asculta = new Set<() => void>();
const pune = (s: Partial<Stare>) => {
  stare = { ...stare, ...s };
  asculta.forEach((f) => f());
};
const abonare = (f: () => void) => {
  asculta.add(f);
  return () => void asculta.delete(f);
};
export const useProba = () => useSyncExternalStore(abonare, () => stare.p);
/** Tocmai s-a terminat proba: se arată o dată ecranul de final. */
export const useFinalProba = () => useSyncExternalStore(abonare, () => stare.final);
export const inchideFinal = () => pune({ final: false });
export const probaAcum = () => stare.p ?? null;

/** Mesajele probei sunt folosite, iar apelurile făcute: rămâne doar abonamentul. */
export const probaGata = (p: Proba | null | undefined) => !!p && p.mesaje >= p.max.mesaje && (p.pas >= 4 || p.apeluri >= p.max.apeluri);

/** Întreabă serverul unde a ajuns. Fără internet rămâne ce știam. */
export async function incarcaProba() {
  const email = emailSesiune();
  if (email !== al) {
    al = email;
    pune({ p: undefined, final: false });
  }
  if (!sesiuneDeProba()) return pune({ p: null });
  const r = await cere("/api/cont/demo").catch(() => null);
  const d = r?.ok ? ((await r.json().catch(() => null)) as ({ demo?: boolean } & Partial<Proba>) | null) : null;
  if (!d || emailSesiune() !== email) return;
  if (!d.demo || !d.max) return pune({ p: null });
  // pasul merge doar înainte: unul făcut chiar acum poate n-a ajuns încă la server
  pune({ p: { mesaje: d.mesaje ?? 0, apeluri: d.apeluri ?? 0, pas: Math.max(d.pas ?? 0, stare.p?.pas ?? 0), max: d.max } });
}

const trimite = (b: object) => cere("/api/cont/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).catch(() => null);

export function pasProba(pas: number) {
  if (!stare.p || stare.p.pas >= pas) return;
  pune({ p: { ...stare.p, pas }, ...(pas === 4 ? { final: true } : {}) });
  void trimite({ pas });
}

/** Vocea nu s-a legat: apelul nu se pune la socoteală. */
export const apelProbaInapoi = () => void trimite({ apel: "inapoi" }).then(incarcaProba);
