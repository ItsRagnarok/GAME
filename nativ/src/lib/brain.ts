// Cum gândește Fulger: răspunde, iar când taci decide singur dacă îți scrie.
// Ce ar scrie se gândește dinainte și se programează ca notificare în telefon,
// ca să vină la timp chiar dacă aplicația e închisă.
import * as Notifications from "expo-notifications";
import { AppState, Platform } from "react-native";
import { decide, streamReply, type Decision } from "./api";
import { EMPTY, get, set, type CallResult, type Chat, type Msg } from "./store";

export const MAX_UNANSWERED = 6;
export const CHANNEL = "mesaje";
const MAX_NOTIFS = 3;

export const toHistory = (messages: Msg[]) =>
  messages.filter((m) => !m.error && m.content.trim()).map(({ role, content }) => ({ role, content }));
export const aheadKey = (c: Chat) => `${c.messages.length}:${c.unanswered}:${c.messages.at(-1)?.at ?? 0}:${c.nextCheckAt}`;

/** Aplică o decizie a lui (scrie sau așteaptă) la momentul „at”. */
export function applyDecision(x: Chat, d: Decision, at: number): Chat {
  const unanswered = x.unanswered + (d.scrie ? 1 : 0);
  const stop = unanswered >= MAX_UNANSWERED;
  return {
    messages: d.scrie ? [...x.messages, { role: "assistant", content: d.mesaj, at, nudge: true }] : x.messages,
    unanswered,
    nextCheckAt: stop ? null : at + d.revino_peste_minute * 60_000,
    note: stop
      ? `Ți-a scris de ${MAX_UNANSWERED} ori fără răspuns, așa că așteaptă să revii tu.`
      : d.scrie
        ? `Ți-a scris pentru că: ${d.motiv}`
        : `A decis să mai aștepte: ${d.motiv}`,
  };
}

/** Scrii ceva chiar acum: nu te întrerupe. */
export const ui = { typing: false };

let abort: AbortController | null = null;
let busy = false;

export async function send(text: string) {
  const content = text.trim();
  if (!content || busy) return;
  busy = true;
  const start = Date.now();
  const messages: Msg[] = [...get().chat.messages, { role: "user", content, at: start }];
  set({ streaming: true, ahead: null, chat: { messages: [...messages, { role: "assistant", content: "", at: start }], nextCheckAt: null, unanswered: 0, note: null } });
  void cancelScheduled();
  const update = (patch: Partial<Msg>) =>
    set((a) => {
      const all = [...a.chat.messages];
      all[all.length - 1] = { ...all[all.length - 1], ...patch };
      return { chat: { ...a.chat, messages: all } };
    });
  let reply = "";
  abort = new AbortController();
  try {
    reply = await streamReply(toHistory(messages), get().profile, (t) => {
      reply = t;
      update({ content: t });
    }, abort.signal);
    update({ content: reply || "…", at: Date.now() });
  } catch (e) {
    if (abort?.signal.aborted) update({ content: reply || "(oprit)" });
    else update({ content: e instanceof Error ? e.message : "Ceva n-a mers.", error: true });
  } finally {
    abort = null;
    busy = false;
    const p = get().settings.patience;
    set((a) => ({ streaming: false, chat: { ...a.chat, nextCheckAt: p > 0 ? Date.now() + p * 1000 : null } }));
  }
}

export const stop = () => abort?.abort();

/** Apelul încheiat rămâne în chat, cu tot ce v-ați spus. */
export function addCall(r: CallResult) {
  const said = r.lines.map((l) => `${l.who === "tu" ? "Omul" : "Fulger"}: ${l.text}`).join("\n");
  const content = `[Apel vocal, ${Math.max(1, Math.round(r.secs / 60))} min]${said ? `\n${said}` : ""}`;
  set((a) => ({ chat: { ...a.chat, messages: [...a.chat.messages, { role: "assistant", content, at: Date.now(), call: r }] } }));
}

export function clearChat() {
  abort?.abort();
  void cancelScheduled();
  set({ chat: EMPTY, ahead: null });
}

/** Dacă a venit momentul, decide (sau folosește ce a gândit dinainte). Se cheamă des cât e deschisă aplicația. */
export async function check() {
  const typing = ui.typing;
  const { chat, ahead, profile } = get();
  if (busy || !chat.nextCheckAt || chat.nextCheckAt > Date.now()) return;
  if (typing) {
    set({ chat: { ...chat, nextCheckAt: Date.now() + 30_000 } });
    return;
  }
  const lastUser = [...chat.messages].reverse().find((m) => m.role === "user");
  if (!lastUser) return;
  // Ce a gândit dinainte: aplică tot ce era de trimis până acum, restul rămâne programat.
  if (ahead?.key === aheadKey(chat) && ahead.steps[0]) {
    let x = chat;
    const due = ahead.steps.filter((s) => s.at <= Date.now());
    if (due.length) {
      for (const s of due) x = applyDecision(x, s.d, s.at);
      const rest = ahead.steps.slice(due.length);
      set({ chat: x, ahead: rest.length ? { key: aheadKey(x), steps: rest } : null });
      return;
    }
  }
  busy = true;
  set({ thinking: true });
  try {
    const d = await decide({ history: toHistory(chat.messages), minutesAway: (Date.now() - lastUser.at) / 60000, unanswered: chat.unanswered, profile });
    set((a) => ({ chat: applyDecision(a.chat, d, Date.now()), ahead: null }));
  } catch (e) {
    set((a) => ({
      chat: { ...a.chat, nextCheckAt: Date.now() + 5 * 60_000, note: `N-a putut decide acum (${e instanceof Error ? e.message : "eroare"}). Reîncearcă în 5 minute.` },
    }));
  } finally {
    busy = false;
    set({ thinking: false });
  }
}

let thinkingAhead: string | null = null;

/** Se gândește dinainte la următoarele lui mesaje (până la 3) și le programează ca notificări. */
export async function thinkAhead() {
  const { chat, settings, ahead, streaming } = get();
  if (!settings.notif || streaming || !chat.nextCheckAt || chat.unanswered >= MAX_UNANSWERED) return;
  const key = aheadKey(chat);
  if (ahead?.key === key || thinkingAhead === key) return;
  thinkingAhead = key;
  let sim = chat;
  const steps: { at: number; d: Decision }[] = [];
  try {
    for (let k = 0; k < 5 && sim.nextCheckAt && sim.unanswered < MAX_UNANSWERED; k++) {
      if (steps.filter((s) => s.d.scrie).length >= MAX_NOTIFS) break;
      const at = sim.nextCheckAt;
      const lastUser = [...sim.messages].reverse().find((m) => m.role === "user");
      if (!lastUser) break;
      const d = await decide({ history: toHistory(sim.messages), minutesAway: (at - lastUser.at) / 60000, unanswered: sim.unanswered, at, profile: get().profile });
      if (aheadKey(get().chat) !== key) return; // ai scris între timp
      steps.push({ at, d });
      sim = applyDecision(sim, d, at);
      set({ ahead: { key, steps: [...steps] } });
      await schedule();
    }
  } catch {
    // Nu-i nimic: când e deschisă aplicația, verificarea obișnuită decide la timp.
  } finally {
    if (thinkingAhead === key) thinkingAhead = null;
  }
}

async function cancelScheduled() {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/** Programează în telefon mesajele gândite dinainte. */
async function schedule() {
  const { ahead, settings } = get();
  await cancelScheduled();
  if (!settings.notif || !ahead) return;
  const writes = ahead.steps.filter((s) => s.d.scrie && s.at > Date.now()).slice(0, MAX_NOTIFS);
  for (const s of writes) {
    await Notifications.scheduleNotificationAsync({
      content: { title: "Fulger", body: s.d.mesaj, sound: "default", data: { at: s.at } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: s.at, channelId: CHANNEL },
    }).catch(() => {});
  }
}

/** Notificările: canalul Android și ce se întâmplă cu ele cât e deschisă aplicația. */
export async function setupNotifications() {
  // Cât e deschisă aplicația, mesajul apare direct în chat, fără notificare peste.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: AppState.currentState !== "active",
      shouldShowList: AppState.currentState !== "active",
      shouldPlaySound: AppState.currentState !== "active",
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Mesaje de la Fulger",
      description: "Când îți scrie singur",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      lightColor: "#C6FF4A",
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }).catch(() => {});
  }
}

/** Pornește notificările: cere voie telefonului. */
export async function enableNotifications(): Promise<"ok" | "denied"> {
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return "denied";
  set((a) => ({ settings: { ...a.settings, notif: true }, ahead: null }));
  void thinkAhead();
  return "ok";
}

export function disableNotifications() {
  set((a) => ({ settings: { ...a.settings, notif: false }, ahead: null }));
  void cancelScheduled();
}

/** Android 12+: fără „alarme exacte”, telefonul poate întârzia notificările câteva minute. */
export async function exactAlarmsOk(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  const r = await Notifications.getExactAlarmPermissionsAsync().catch(() => null);
  return r ? r.granted : true;
}
export async function askExactAlarms(): Promise<boolean> {
  const r = await Notifications.requestExactAlarmPermissionsAsync().catch(() => null);
  return r ? r.granted : false;
}
