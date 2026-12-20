// Starea lui Fulger, ținută în telefon (AsyncStorage) și împărțită între ecrane.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import type { Decision, Metode } from "./api";
import { DEFAULT_PROFILE, type Profile } from "./profil";

export type Msg = {
  role: "user" | "assistant";
  content: string;
  at: number;
  /** Scris de el din proprie inițiativă. */
  nudge?: boolean;
  error?: boolean;
  /** Un apel vocal; „content” ține ce v-ați spus, ca să-și amintească. */
  call?: CallResult;
};
export type CallLine = { who: "tu" | "el"; text: string };
export type CallResult = { secs: number; lines: CallLine[]; at: number };
export type Chat = {
  messages: Msg[];
  /** Când se uită din nou dacă nu mai scrii (ms). null = nu se uită. */
  nextCheckAt: number | null;
  /** De câte ori ți-a scris singur fără să-i răspunzi. */
  unanswered: number;
  /** Ultima lui decizie, ca s-o vezi în setări. */
  note: string | null;
};
export type Step = { at: number; d: Decision };
/** Ce ar scrie dacă taci, gândit dinainte (ca să vină ca notificare chiar cu aplicația închisă). */
export type Ahead = { key: string; steps: Step[] };
export type Settings = { patience: number; notif: boolean };

type All = {
  loaded: boolean;
  /** Are sesiune salvată. */
  authed: boolean;
  /** Emailul contului (din ultima reînnoire). */
  email: string | null;
  /** Cum se poate intra (le spune serverul). */
  metode: Metode | null;
  chat: Chat;
  settings: Settings;
  profile: Profile;
  ahead: Ahead | null;
  streaming: boolean;
  thinking: boolean;
};

export const EMPTY: Chat = { messages: [], nextCheckAt: null, unanswered: 0, note: null };
const KEYS = { chat: "fulger-chat-v1", settings: "fulger-setari-v1", profile: "fulger-profil-v1", ahead: "fulger-inainte-v1" } as const;

let all: All = {
  loaded: false,
  authed: false,
  email: null,
  metode: null,
  chat: EMPTY,
  settings: { patience: 30, notif: false },
  profile: DEFAULT_PROFILE,
  ahead: null,
  streaming: false,
  thinking: false,
};
const listeners = new Set<() => void>();

export const get = () => all;

export function set(patch: Partial<All> | ((a: All) => Partial<All>)) {
  const p = typeof patch === "function" ? patch(all) : patch;
  all = { ...all, ...p };
  for (const k of ["chat", "settings", "profile", "ahead"] as const) {
    if (k in p && all.loaded) void AsyncStorage.setItem(KEYS[k], JSON.stringify(all[k])).catch(() => {});
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(pick: (a: All) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pick(all),
  );
}

export async function load() {
  const [chat, settings, profile, ahead] = await Promise.all(
    Object.values(KEYS).map((k) => AsyncStorage.getItem(k).then((v) => (v ? JSON.parse(v) : null)).catch(() => null)),
  );
  all = {
    ...all,
    loaded: true,
    chat: chat ?? EMPTY,
    settings: { ...all.settings, ...(settings ?? {}) },
    profile: { ...DEFAULT_PROFILE, ...(profile ?? {}) },
    ahead: ahead ?? null,
  };
  listeners.forEach((l) => l());
}
