// Starea lui Fulger, ținută în telefon (AsyncStorage) și împărțită între ecrane.
// Conversațiile: „main” (prima, în cheia veche) și „a2”…„a5”, ca pe site (Fulger: 2, Fulger Pro: 5).
// „chat” e mereu conversația deschisă acum; celelalte stau în „others”.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import type { Decision, Metode } from "./api";
import type { ChogniForm } from "./chogni";
import { DEFAULT_PROFILE, type Profile } from "./profil";

export const CONV_IDS = ["main", "a2", "a3", "a4", "a5"] as const;
export type ConvId = (typeof CONV_IDS)[number];
export const esteConv = (v: unknown): v is ConvId => typeof v === "string" && (CONV_IDS as readonly string[]).includes(v);
/** Câte conversații poate avea contul. */
export const maxConv = (pro: boolean) => (pro ? 5 : 2);

export type Msg = {
  role: "user" | "assistant";
  content: string;
  at: number;
  /** Scris de el din proprie inițiativă. */
  nudge?: boolean;
  error?: boolean;
  /** Un apel vocal; „content” ține ce v-ați spus, ca să-și amintească. */
  call?: CallResult;
  /** Pozele trimise de om (micșorate, ca să încapă în telefon). */
  images?: string[];
  /** Ce a făcut Fulger ca să răspundă (a căutat pe internet, în mail...), în ordine. */
  pasi?: string[];
  /** Mesaj vocal: câte secunde a vorbit omul („content” e ce a zis, scris). 0 = nu știm. */
  voce?: number;
  /** Scris fără internet: pleacă singur când revine. */
  asteapta?: boolean;
  /** Scris cât Fulger încă răspundea: stă la rând (sub răspuns) și pleacă imediat ce termină. */
  rand?: boolean;
  /** A plecat împreună cu mesajul de dinainte (scrise la rând): Fulger le vede ca pe unul singur. */
  legat?: boolean;
  /** Nota dată de om răspunsului (bun = 1, slab = -1). */
  nota?: 1 | -1;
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
export type PozeInfo = { folosite: number; limita: number | null };

export type All = {
  loaded: boolean;
  /** Are sesiune salvată. */
  authed: boolean;
  /** Emailul contului (din ultima reînnoire). */
  email: string | null;
  /** Cum se poate intra (le spune serverul). */
  metode: Metode | null;
  /** Conversația deschisă acum. */
  chat: Chat;
  conv: ConvId;
  /** Conversațiile contului, în ordinea în care au fost începute. */
  convs: ConvId[];
  /** Celelalte conversații (cea deschisă e în „chat”). */
  others: Partial<Record<ConvId, Chat>>;
  /** O conversație care nu e deschisă are un mesaj nou. */
  unread: ConvId | null;
  /** E pe Fulger Pro (5 conversații, 30 de poze pe zi). */
  pro: boolean;
  /** E telefonul pe internet. */
  online: boolean;
  /** Câte poze a trimis azi și câte poate. */
  pozeInfo: PozeInfo | null;
  settings: Settings;
  profile: Profile;
  ahead: Ahead | null;
  /** Chogni, cum l-a spus serverul ultima dată (null = încă nu știm). */
  chogni: ChogniForm | null;
  streaming: boolean;
  thinking: boolean;
  /** Turul cu trăsnet: „intreaba” (prima dată), „direct” (din Setări › Refă turul). */
  tur: false | "intreaba" | "direct";
  /** Din Nucleu memorie › „Spune-i”: întrebarea pe care chatul o pune când revii în el. */
  spune: { id: string; q: string } | null;
};

export const EMPTY: Chat = { messages: [], nextCheckAt: null, unanswered: 0, note: null };
const KEYS = { settings: "fulger-setari-v1", profile: "fulger-profil-v1", ahead: "fulger-inainte-v1", chogni: "fulger-chogni-v1" } as const;
const CHAT_KEY = "fulger-chat-v1";
const CONVS_KEY = "fulger-convs-v1";
export const chatKey = (c: ConvId) => (c === "main" ? CHAT_KEY : `${CHAT_KEY}:${c}`);

let all: All = {
  loaded: false,
  authed: false,
  email: null,
  metode: null,
  chat: EMPTY,
  conv: "main",
  convs: ["main"],
  others: {},
  unread: null,
  pro: false,
  online: true,
  pozeInfo: null,
  settings: { patience: 30, notif: false },
  profile: DEFAULT_PROFILE,
  ahead: null,
  chogni: null,
  streaming: false,
  thinking: false,
  tur: false,
  spune: null,
};
const listeners = new Set<() => void>();

export const get = () => all;

// Conversația se scrie pe disc cel mult o dată la jumătate de secundă (răspunsul vine pe bucăți, des).
const pending = new Map<ConvId, Chat>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
export function flushSaves() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  for (const [c, chat] of pending) void AsyncStorage.setItem(chatKey(c), JSON.stringify(chat)).catch(() => {});
  pending.clear();
}
export function saveConv(c: ConvId, chat: Chat) {
  pending.set(c, chat);
  if (!saveTimer) saveTimer = setTimeout(flushSaves, 500);
}

export function set(patch: Partial<All> | ((a: All) => Partial<All>)) {
  const p = typeof patch === "function" ? patch(all) : patch;
  if (!Object.keys(p).length) return;
  const era = all.streaming;
  all = { ...all, ...p };
  if (all.loaded) {
    for (const k of ["settings", "profile", "ahead", "chogni"] as const) {
      if (k in p) void AsyncStorage.setItem(KEYS[k], JSON.stringify(all[k])).catch(() => {});
    }
    // Cât vine răspunsul nu scriem conversația pe disc (cu tot cu poze) la fiecare schimbare:
    // o dată când pleacă mesajul tău și o dată la final, cu răspunsul întreg.
    if (era && !all.streaming) saveConv(all.conv, all.chat);
    else if ("chat" in p && !(era && all.streaming)) saveConv(all.conv, all.chat);
    if ("conv" in p || "convs" in p) void AsyncStorage.setItem(CONVS_KEY, JSON.stringify({ list: all.convs, active: all.conv })).catch(() => {});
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

const readJson = (k: string) => AsyncStorage.getItem(k).then((v) => (v ? JSON.parse(v) : null)).catch(() => null);
const cleanChat = (v: unknown): Chat => {
  const c = v as Partial<Chat> | null;
  return c && Array.isArray(c.messages) ? { ...EMPTY, ...c, messages: c.messages } : EMPTY;
};

export async function load() {
  const [settings, profile, ahead, chogni, cv, ...chats] = await Promise.all([
    readJson(KEYS.settings),
    readJson(KEYS.profile),
    readJson(KEYS.ahead),
    readJson(KEYS.chogni),
    readJson(CONVS_KEY),
    ...CONV_IDS.map((c) => readJson(chatKey(c))),
  ]);
  const list: ConvId[] = Array.isArray(cv?.list) ? (cv.list as unknown[]).filter(esteConv) : [];
  const convs: ConvId[] = list.length ? [...new Set(list)] : ["main"];
  const conv: ConvId = convs.includes(cv?.active) ? cv.active : convs[0];
  const others: Partial<Record<ConvId, Chat>> = {};
  CONV_IDS.forEach((c, i) => {
    if (c !== conv && convs.includes(c) && chats[i]) others[c] = cleanChat(chats[i]);
  });
  all = {
    ...all,
    loaded: true,
    chat: cleanChat(chats[CONV_IDS.indexOf(conv)]),
    conv,
    convs,
    others,
    settings: { ...all.settings, ...(settings ?? {}) },
    profile: { ...DEFAULT_PROFILE, ...(profile ?? {}), style: { ...((profile as { style?: object } | null)?.style ?? {}) } },
    ahead: ahead ?? null,
    chogni: chogni && typeof chogni === "object" ? (chogni as ChogniForm) : null,
  };
  listeners.forEach((l) => l());
}

/** Altă persoană pe același telefon: tot ce era al contului de dinainte dispare. */
export async function wipeConvs() {
  pending.clear();
  await AsyncStorage.multiRemove([...CONV_IDS.map(chatKey), CONVS_KEY]).catch(() => {});
}
