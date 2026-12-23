// Apelul nativ pe iPhone (CallKit + PushKit): când te sună Fulger, sună telefonul ca la un apel adevărat.
// Pe Android, pe web și în construcțiile vechi modulul lipsește: totul întoarce null sau nu face nimic.
import { requireOptionalNativeModule, type EventSubscription } from "expo";

/** Un apel de la Fulger, cum îl dă telefonul: id-ul lui CallKit, motivul, conversația și ora (ms). */
export type ApelNativ = { id: string; motiv: string; conv: string; at: number };

type Evenimente = {
  /** Tokenul VoIP nou (sau null, dacă iOS l-a retras). */
  token: (e: { token: string | null }) => void;
  /** Ai răspuns din ecranul de apel al telefonului și sunetul e pornit. */
  raspuns: (e: ApelNativ) => void;
  /** Apelul s-a închis din ecranul telefonului. */
  inchis: (e: { id: string }) => void;
  /** Un apel ratat sau respins. */
  ratat: (e: ApelNativ) => void;
  /** Microfonul oprit sau pornit din ecranul telefonului. */
  mut: (e: { mut: boolean }) => void;
  /** Sunetul apelului a trecut pe difuzor sau de pe el (din aplicație, din telefon, la conectarea căștilor). */
  difuzor: (e: { pornit: boolean }) => void;
};

type Modul = {
  token(): Promise<string | null>;
  raspunsInAsteptare(): Promise<ApelNativ | null>;
  ratate(): Promise<ApelNativ[] | null>;
  activ(id: string): Promise<boolean>;
  incheie(id: string): void;
  mut(v: boolean): void;
  ocupat(v: boolean): void;
  peDifuzor(): Promise<boolean>;
  addListener<K extends keyof Evenimente>(nume: K, f: Evenimente[K]): EventSubscription;
};

const M = requireOptionalNativeModule<Modul>("FulgerApel");

/** Telefonul are apelul nativ (construcțiile noi de iPhone). */
export const areApelNativ = M != null;

const sigur = async <R>(f: () => Promise<R>, altfel: R): Promise<R> => {
  try {
    return await f();
  } catch {
    return altfel;
  }
};

/** Tokenul VoIP al telefonului, pentru server. */
export const tokenVoip = () => (M ? sigur(() => M.token(), null) : Promise.resolve(null));

/** Apelul la care ai răspuns și pe care nu l-a preluat încă nimeni (îl dă o singură dată). */
export const raspunsInAsteptare = () => (M ? sigur(() => M.raspunsInAsteptare(), null) : Promise.resolve(null));

/** Apelurile ratate sau respinse, încă nescrise în chat (le dă o singură dată). */
export const ratate = async (): Promise<ApelNativ[]> => (M ? ((await sigur(() => M.ratate(), null)) ?? []) : []);

/** Apelul nativ cu id-ul ăsta (gol = oricare) e încă în curs: sună sau vorbiți, nu l-a închis nimeni. */
export const apelNativActiv = (id = "") => (M ? sigur(() => M.activ(id), false) : Promise.resolve(false));

/** Închide apelul și pe ecranul telefonului: doar cel cu id-ul ăsta (gol = cel în curs). Fără apel, nu face nimic. */
export function incheieApelNativ(id = "") {
  try {
    M?.incheie(id);
  } catch {}
}

/** Microfonul oprit sau pornit din aplicație, ca butonul de pe ecranul telefonului să arate la fel. */
export function mutApelNativ(v: boolean) {
  try {
    M?.mut(v);
  } catch {}
}

/** Sunetul apelului iese acum prin difuzor (nu la ureche sau în căști). */
export const peDifuzor = () => (M ? sigur(() => M.peDifuzor(), false) : Promise.resolve(false));

/** Ecranul de apel din aplicație e deschis: un apel nou nu-l întrerupe (rămâne ratat). */
export function seteazaOcupat(v: boolean) {
  try {
    M?.ocupat(v);
  } catch {}
}

/** Ascultă un eveniment al apelului nativ. Întoarce oprirea. */
export function asculta<K extends keyof Evenimente>(nume: K, f: Evenimente[K]): () => void {
  if (!M) return () => {};
  try {
    const s = M.addListener(nume, f);
    return () => s.remove();
  } catch {
    return () => {};
  }
}
