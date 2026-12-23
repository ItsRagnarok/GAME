// Mailurile scrise de Fulger, în aplicație: starea lor (mail-stare.ts, la fel ca pe site) și foaia în care le schimbi.
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { useSyncExternalStore } from "react";
import { cere } from "./api";
import type { BlocMail } from "./mail-bloc";
import { faceMailuri, type MailDeTrimis } from "./mail-stare";
import { laUitare } from "./profil";

const NESPUSE = "fulger-mail-nespuse-v1";
export const mailuri = faceMailuri((cale, init) => cere(cale, init as Parameters<typeof cere>[1]) as unknown as Promise<Response>, {
  citeste: () => AsyncStorage.getItem(NESPUSE),
  scrie: (v) => (v === null ? AsyncStorage.removeItem(NESPUSE) : AsyncStorage.setItem(NESPUSE, v)).catch(() => {}),
});

// A revenit internetul: poate un mail a plecat între timp, poate cardul nu știa nimic despre el.
let net = true;
NetInfo.addEventListener((s) => {
  const are = s.isConnected !== false;
  if (are && !net) mailuri.reciteste();
  net = are;
});

/** Ce se schimbă acum în foaie. „mesaj” = de ce s-a deschis singură (îi lipsește adresa, de exemplu). */
export type Scris = { conv: string; bloc: BlocMail; m: MailDeTrimis; mesaj: string };
let scris: Scris | null = null;
const asculta = new Set<() => void>();
export function deschideScris(s: Scris | null) {
  scris = s;
  asculta.forEach((f) => f());
}
export const useScris = () =>
  useSyncExternalStore(
    (f) => {
      asculta.add(f);
      return () => void asculta.delete(f);
    },
    () => scris,
  );

laUitare(() => {
  mailuri.uita();
  deschideScris(null);
});
