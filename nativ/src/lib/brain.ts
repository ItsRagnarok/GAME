// Cum gândește Fulger: răspunde, iar când taci decide singur dacă îți scrie.
// Ce ar scrie se gândește dinainte și se programează ca notificare în telefon,
// ca să vină la timp chiar dacă aplicația e închisă.
import * as Notifications from "expo-notifications";
import { inregistreazaIphone } from "./notificari";
import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { acordAjuns, acordDat, acordPeDrum, acordRefuzat } from "./acord";
import { router } from "expo-router";
import { tinePozele } from "./insta";
import { cere, cuAici, decide, FARA_ABONAMENT, FARA_ACORD, NetError, pozeAzi, streamReply, type Decision, type Turn } from "./api";
import { get, saveConv, set, type CallResult, type Chat, type Msg } from "./store";
import { ascundePornit, lacatPornit } from "./lacat";
import { TEME, hexTema } from "./theme";
import { intensitateAleasa, vibratiiPornite, vibreaza } from "./vibratii";

const VIBRATII = { fina: "fină", medie: "medie", puternica: "puternică" } as const;
// Ce ține doar de telefon: pleacă odată cu mesajul, ca Fulger să știe ce să-ți răspundă dacă îl întrebi de setări.
cuAici(() => ({
  unde: Platform.OS === "android" ? "android" : "iphone",
  notif: !!get().settings.notif,
  tema: TEME.find((t) => t.c === hexTema())?.nume ?? "Verde Neon",
  vibratii: vibratiiPornite() ? VIBRATII[intensitateAleasa()] : "oprite",
  lacat: lacatPornit(),
  ascunde: ascundePornit(),
}));

/** O dată cât taci, ca pe site: dacă nu-i răspunzi, așteaptă să revii tu. */
export const MAX_UNANSWERED = 1;
export const CHANNEL = "mesaje";
const MAX_NOTIFS = 3;

const pozeText = (n: number) => (n === 1 ? "o poză" : `${n} poze`);
/** Ce vede el din conversație: pozele și mesajele vocale apar ca pe site. */
export function toHistory(messages: Msg[]): Turn[] {
  const out: Turn[] = [];
  for (const { role, content, images, voce, legat, error, asteapta } of messages) {
    if (error || asteapta || !(content.trim() || images?.length)) continue;
    const text = images?.length ? `[ți-a trimis ${pozeText(images.length)}]${content.trim() ? ` ${content}` : ""}` : voce != null ? `(vocal) ${content}` : content;
    const prev = out.at(-1);
    // Trimise la rând și răspunse o dată: pentru el sunt un singur mesaj.
    if (legat && role === "user" && prev?.role === "user") prev.content += `\n${text}`;
    else out.push({ role, content: text });
  }
  return out;
}
export const aheadKey = (c: Chat) => `${c.messages.length}:${c.unanswered}:${c.messages.at(-1)?.at ?? 0}:${c.nextCheckAt}`;

/** Ultima oară când ai scris sau ai vorbit la telefon cu el. */
const ultimaOaraTu = (messages: Msg[]) => [...messages].reverse().find((m) => m.role === "user" || m.call?.lines?.some((l) => l.who === "tu"));

/** Aplică o decizie a lui (scrie sau așteaptă) la momentul „at”. */
export function applyDecision(x: Chat, d: Decision, at: number): Chat {
  const unanswered = x.unanswered + (d.scrie ? 1 : 0);
  const stop = unanswered >= MAX_UNANSWERED;
  return {
    messages: d.scrie ? [...x.messages, { role: "assistant", content: d.mesaj, at, nudge: true }] : x.messages,
    unanswered,
    nextCheckAt: stop ? null : at + d.revino_peste_minute * 60_000,
    note: stop
      ? "Ți-a scris o dată cât ai tăcut. Acum așteaptă să revii tu."
      : d.scrie
        ? `Ți-a scris pentru că: ${d.motiv}`
        : `A decis să mai aștepte: ${d.motiv}`,
  };
}

/** Scrii ceva chiar acum: nu te întrerupe. */
export const ui = { typing: false };

/** O poză aleasă: varianta de trimis și una mică, de ținut în chat. */
export type Poza = { full: string; thumb: string };

let abort: AbortController | null = null;
let busy = false;
/** Când am deschis ultima oară alegerea abonamentului: mesajele de la rând nu o deschid încă o dată. */
let plataLa = 0;
/** Pozele mari ale mesajelor care așteaptă internetul sau stau la rând (în chat rămân doar cele mici). */
const pozeInAsteptare = new Map<number, string[]>();

export const isBusy = () => busy;

// ---- Răspunsul care vine acum ----
// Bucățile răspunsului (din 60 în 60 ms) nu trec prin conversație: stau aici, într-un loc mic,
// pe care îl ascultă doar bula care se scrie. Lista de mesaje și restul ecranului nu se redesenează
// la fiecare bucată; răspunsul întreg intră în conversație o singură dată, la final.
export type Live = { conv: string; at: number; content: string; pasi?: string[] };
let live: Live | null = null;
const liveL = new Set<() => void>();
const setLive = (v: Live | null) => {
  live = v;
  liveL.forEach((l) => l());
};
export const getLive = () => live;
export function useLive<T>(pick: (l: Live | null) => T): T {
  return useSyncExternalStore(
    (l) => {
      liveL.add(l);
      return () => liveL.delete(l);
    },
    () => pick(live),
  );
}
/** Răspunsurile care s-au văzut deja scriindu-se: când intră în listă nu mai apar animat a doua oară. */
export const vazuteLive = new Set<number>();

const vibra = (k: "raspuns" | "eroare") => void vibreaza(k);

/** Mesajul rămâne în chat și pleacă singur: când revine internetul („Așteaptă internetul”) sau când termină răspunsul („La rând”). */
function pune(m: Msg, imgs?: Poza[]) {
  if (imgs) pozeInAsteptare.set(m.at, imgs.map((p) => p.full));
  set((a) => ({ chat: { ...a.chat, messages: [...a.chat.messages, m], nextCheckAt: null } }));
  salveaza();
}
/** Cât vine răspunsul, conversația nu se scrie pe disc singură; ce ai scris tu între timp da, ca să nu se piardă dacă închizi aplicația. */
const salveaza = () => saveConv(get().conv, get().chat);

/** Câte poze așteaptă să plece: serverul nu le-a numărat încă. */
export const pozeLaRand = (messages: Msg[]) => messages.reduce((n, m) => n + (m.asteapta ? (m.images?.length ?? 0) : 0), 0);

/** Cât din ce așteaptă pleacă odată: cel mult 4 poze și cât încape într-un mesaj. Restul, după răspunsul următor. */
function odata(q: Msg[]): Msg[] {
  let poze = 0, litere = 0, n = 0;
  for (const m of q) {
    poze += m.images?.length ?? 0;
    litere += m.content.length;
    if (n && (poze > 4 || litere > 7500 || n >= 20)) break;
    n++;
  }
  return q.slice(0, n);
}

/** Trimite ce s-a strâns (fără internet sau cât răspundea): un mesaj singur, mai multe împreună, fiecare cu bula lui. */
export function trimiteCoada() {
  const { chat, online, streaming } = get();
  if (busy || streaming || !acordDat() || acordPeDrum()) return;
  const q = chat.messages.filter((m) => m.asteapta);
  if (!q.length) return;
  if (!online) {
    // A picat internetul cât stăteau la rând: de acum îl așteaptă pe el.
    if (q.some((m) => m.rand)) set((a) => ({ chat: { ...a.chat, messages: a.chat.messages.map((m) => (m.rand ? { ...m, rand: undefined } : m)) } }));
    return;
  }
  void trimite(chat.messages.filter((m) => !m.asteapta), odata(q));
}

/** „Scoate”: mesajul de la rând nu mai pleacă. Întoarce ce era în el, ca să ajungă înapoi în câmpul de scris. */
export function scoateDinRand(at: number): { text: string; imgs: Poza[] } | null {
  const m = get().chat.messages.find((x) => x.rand && x.at === at);
  if (!m) return null;
  const mari = pozeInAsteptare.get(at);
  pozeInAsteptare.delete(at);
  set((a) => ({ chat: { ...a.chat, messages: a.chat.messages.filter((x) => x !== m) } }));
  salveaza();
  return { text: m.voce == null ? m.content : "", imgs: (m.images ?? []).map((thumb, k) => ({ thumb, full: mari?.[k] ?? thumb })) };
}

export function send(text: string, o: { imgs?: Poza[]; voce?: number } = {}) {
  const content = text.trim();
  const imgs = o.imgs?.length ? o.imgs : undefined;
  if (!content && !imgs) return;
  // Fără acordul pentru furnizorii de inteligență artificială nu pleacă nimic (ecranul de acord se ocupă).
  if (!acordDat()) return;
  const { chat, online } = get();
  // Mereu după ultimul mesaj, și niciodată de două ori aceeași oră: după ea se găsesc pozele și bula care se scrie.
  const at = Math.max(Date.now(), ...chat.messages.filter((m) => m.asteapta).map((m) => m.at + 1));
  const m: Msg = { role: "user", content, at, ...(imgs ? { images: imgs.map((p) => p.thumb) } : {}), ...(o.voce != null ? { voce: o.voce } : {}) };
  if (busy) {
    // Încă răspunde (sau se gândește): stă la rând și pleacă imediat ce termină.
    return pune({ ...m, asteapta: true, rand: true }, imgs);
  }
  if (imgs) pozeInAsteptare.set(at, imgs.map((p) => p.full));
  if (!online || chat.messages.some((x) => x.asteapta)) {
    // Fără internet sau cu altele care îl așteaptă: pleacă împreună, în ordine.
    pune({ ...m, asteapta: true });
    return trimiteCoada();
  }
  void trimite(chat.messages, [m]);
}

/** Trimite mesajele `ale` (de obicei unul) după conversația `base` și primește răspunsul. */
async function trimite(base: Msg[], ale: Msg[]) {
  if (!ale.length || busy) return;
  busy = true;
  const conv = get().conv;
  // Cele de la rând au fost scrise înainte să termine răspunsul: primesc ora la care pleacă, ca ordinea din conversație să rămână.
  const start = Math.max(Date.now(), (base.at(-1)?.at ?? 0) + ale.length);
  const mari = ale.map((m) => pozeInAsteptare.get(m.at) ?? m.images ?? []);
  ale.forEach((m) => pozeInAsteptare.delete(m.at));
  const trimise = ale.map(({ asteapta: _a, rand, legat: _l, ...m }, k): Msg => {
    const at = start - (ale.length - 1 - k);
    // Bula de la rând e deja pe ecran: în listă intră pe loc, fără să mai apară animat.
    if (rand) vazuteLive.add(at);
    return { ...m, at, ...(k ? { legat: true } : {}) };
  });
  trimise.forEach((m, k) => mari[k].length && tinePozele(m.at, mari[k]));
  const messages: Msg[] = [...base, ...trimise];
  const history = toHistory(messages);
  const imgs = mari.flat();
  if (imgs.length) history[history.length - 1] = { role: "user", content: trimise.length > 1 ? history[history.length - 1].content : trimise[0].content, images: imgs };
  const mesaje = trimise.length > 1 ? trimise.map((m) => ({ content: m.voce != null && !m.images?.length ? `(vocal) ${m.content}` : m.content, poze: m.images?.length ?? 0 })) : undefined;
  /** Ce mai stă la rând după cele care pleacă acum. */
  const restul = (l: Msg[]) => l.filter((m) => m.asteapta && !ale.includes(m));
  set((a) => ({
    streaming: true,
    ahead: null,
    chat: { messages: [...messages, { role: "assistant", content: "", at: start }, ...restul(a.chat.messages).map((m) => ({ ...m, rand: true }))], nextCheckAt: null, unanswered: 0, note: null },
  }));
  setLive({ conv, at: start, content: "" });
  void cancelScheduled();
  // Serverul numără pozele când le primește, nu când termină de răspuns.
  const numara = (n: number) => imgs.length && set((a) => (a.pozeInfo ? { pozeInfo: { ...a.pozeInfo, folosite: Math.max(0, a.pozeInfo.folosite + n) } } : {}));
  numara(imgs.length);
  // Cât vine răspunsul, doar bula care se scrie se schimbă (vezi „live”).
  const update = (patch: Partial<Live>) => {
    if (!live || live.at !== start) return;
    setLive({ ...live, ...patch });
  };
  let reply = "";
  let shown = 0;
  let later: ReturnType<typeof setTimeout> | null = null;
  /** Ce intră în conversație la final, în locul bulei goale (null = nimic, mesajul tău așteaptă internetul). */
  let fin: Partial<Msg> | null = null;
  const ctrl = new AbortController();
  abort = ctrl;
  try {
    await acordAjuns();
    reply = await streamReply(
      history,
      get().profile,
      conv,
      {
        onStep: (pasi) => update({ pasi }),
        onText: (t) => {
          if (!reply) vibra("raspuns");
          reply = t;
          // Pe ecran cel mult o dată la 60 ms: textul curge lin, fără să încarce telefonul.
          const now = Date.now();
          if (now - shown >= 60) {
            shown = now;
            if (later) clearTimeout(later);
            later = null;
            update({ content: t });
          } else if (!later) {
            later = setTimeout(() => {
              later = null;
              shown = Date.now();
              update({ content: reply });
            }, 60 - (now - shown));
          }
        },
      },
      ctrl.signal,
      mesaje,
    );
    if (later) clearTimeout(later);
    fin = { content: reply || "…", at: Date.now() };
  } catch (e) {
    if (later) clearTimeout(later);
    if (ctrl.signal.aborted) fin = { content: reply || "(oprit)" };
    else if (e instanceof NetError && !reply) {
      // A picat internetul: mesajul rămâne și pleacă singur când revine.
      numara(-imgs.length);
      if (get().conv === conv) {
        trimise.forEach((m, k) => mari[k].length && pozeInAsteptare.set(m.at, mari[k]));
        set((a) => ({ chat: { ...a.chat, messages: [...base, ...trimise.map((m) => ({ ...m, asteapta: true })), ...restul(a.chat.messages).map((m) => ({ ...m, rand: undefined }))], nextCheckAt: null } }));
      }
    } else {
      vibra("eroare");
      fin = { content: e instanceof Error ? e.message : "Ceva n-a mers.", error: true };
      // Pe iPhone, fără abonament: alegerea abonamentului (plata prin App Store).
      if (Platform.OS === "ios" && e instanceof Error && e.message === FARA_ABONAMENT && Date.now() - plataLa > 10_000) {
        plataLa = Date.now();
        setTimeout(() => router.push("/plata?din=chat"), 400);
      }
      if (e instanceof Error && e.message === FARA_ACORD) acordRefuzat();
    }
  } finally {
    abort = null;
    busy = false;
    const p = get().settings.patience;
    const l = live && live.at === start ? live : null;
    const pasi = fin && !fin.error ? l?.pasi : undefined;
    // Bula s-a văzut scriindu-se: în listă intră pe loc, fără să mai apară animat.
    if (fin && l?.content) vazuteLive.add(fin.at ?? start);
    // O singură schimbare: răspunsul întreg intră în conversație și se oprește „scrie…” (și se salvează o dată).
    set((a) => {
      if (a.conv !== conv) return { streaming: false };
      let messages = a.chat.messages;
      if (fin) {
        let k = messages.length - 1;
        while (k >= 0 && !(messages[k].role === "assistant" && messages[k].at === start && !messages[k].call)) k--;
        if (k >= 0) {
          messages = [...messages];
          messages[k] = { ...messages[k], ...(pasi?.length ? { pasi } : {}), ...fin };
        }
      }
      const asteapta = !!messages.at(-1)?.asteapta;
      return { streaming: false, chat: { ...a.chat, messages, ...(asteapta ? {} : { nextCheckAt: p > 0 ? Date.now() + p * 1000 : null }) } };
    });
    if (live?.at === start) setLive(null);
    // La o eroare serverul le dă înapoi: numărul adevărat îl știe el.
    if (fin && imgs.length) void pozeAzi().then((p) => p && set({ pozeInfo: p }));
    // Ce ai scris cât răspundea pleacă acum. Fără internet nu: îl trimite cine urmărește rețeaua.
    if (fin) trimiteCoada();
  }
}

export const stop = () => abort?.abort();

/** Trimite din nou mesajul la care a dat eroare (sau tot ce plecase odată cu el). Ce ați vorbit după rămâne: el vine la final. */
export function retry(index: number) {
  const msgs = get().chat.messages;
  if (msgs[index - 1]?.role !== "user" || busy || !acordDat()) return;
  let de = index - 1;
  while (de > 0 && msgs[de].legat && msgs[de - 1].role === "user") de--;
  void trimite([...msgs.slice(0, de), ...msgs.slice(index + 1)].filter((m) => !m.asteapta), msgs.slice(de, index));
}

/** Apelul încheiat rămâne în chat, cu tot ce v-ați spus. */
export function addCall(r: CallResult) {
  const said = r.lines.map((l) => `${l.who === "tu" ? "Omul" : "Fulger"}: ${l.text}`).join("\n");
  const content = `[Apel vocal, ${Math.max(1, Math.round(r.secs / 60))} min]${said ? `\n${said}` : ""}`;
  // Ați vorbit: ce gândise înainte de apel nu mai e la zi, iar „cât taci” se numără de la apel.
  const vorbit = r.lines.some((l) => l.who === "tu");
  const p = get().settings.patience;
  if (vorbit) void cancelScheduled();
  set((a) => ({
    ...(vorbit ? { ahead: null } : {}),
    chat: {
      ...a.chat,
      messages: [...a.chat.messages, { role: "assistant", content, at: Date.now(), call: r }],
      ...(vorbit ? { unanswered: 0, note: null, nextCheckAt: p > 0 ? Date.now() + p * 1000 : null } : {}),
    },
  }));
}

/** S-a schimbat conversația: ce gândise dinainte pentru cealaltă nu mai e valabil. */
export function resetAhead() {
  void cancelScheduled();
  set({ ahead: null });
}

/** Dacă a venit momentul, decide (sau folosește ce a gândit dinainte). Se cheamă des cât e deschisă aplicația. */
export async function check() {
  const typing = ui.typing;
  const { chat, ahead, profile } = get();
  if (busy || !chat.nextCheckAt || chat.nextCheckAt > Date.now() || chat.messages.at(-1)?.asteapta || !acordDat()) return;
  if (typing) {
    set({ chat: { ...chat, nextCheckAt: Date.now() + 30_000 } });
    return;
  }
  const lastUser = ultimaOaraTu(chat.messages);
  if (!lastUser) return;
  // Ce a gândit dinainte: aplică tot ce era de trimis până acum, restul rămâne programat.
  if (ahead?.key === aheadKey(chat) && ahead.steps[0]) {
    let x = chat;
    const due = ahead.steps.filter((s) => s.at <= Date.now());
    if (due.length) {
      for (const s of due) x = applyDecision(x, s.d, s.at);
      if (due.some((s) => s.d.scrie) && AppState.currentState === "active") void vibreaza("singur");
      const rest = ahead.steps.slice(due.length);
      set({ chat: x, ahead: rest.length ? { key: aheadKey(x), steps: rest } : null });
      return;
    }
  }
  busy = true;
  const conv = get().conv;
  set({ thinking: true });
  try {
    const d = await decide({ history: toHistory(chat.messages), minutesAway: (Date.now() - lastUser.at) / 60000, unanswered: chat.unanswered, profile, conv });
    // Intră în chat și dacă ai scris între timp: serverul l-a salvat deja. Ce stă la rând pleacă imediat după el.
    set((a) => {
      if (a.conv !== conv) return {};
      const rand = a.chat.messages.filter((m) => m.asteapta);
      const x = applyDecision({ ...a.chat, messages: a.chat.messages.filter((m) => !m.asteapta) }, d, Date.now());
      return { chat: rand.length ? { ...x, messages: [...x.messages, ...rand], nextCheckAt: null } : x, ahead: null };
    });
    if (d.scrie && AppState.currentState === "active") void vibreaza("singur");
  } catch (e) {
    set((a) =>
      a.conv === conv
        ? { chat: { ...a.chat, nextCheckAt: Date.now() + 5 * 60_000, note: `N-a putut decide acum (${e instanceof Error ? e.message : "eroare"}). Reîncearcă în 5 minute.` } }
        : {},
    );
  } finally {
    busy = false;
    set({ thinking: false });
    trimiteCoada();
  }
}

let thinkingAhead: string | null = null;

/** Se gândește dinainte la următoarele lui mesaje (până la 3) și le programează ca notificări. */
export async function thinkAhead() {
  const { chat, settings, ahead, streaming, conv } = get();
  if (!acordDat() || !settings.notif || streaming || !chat.nextCheckAt || chat.unanswered >= MAX_UNANSWERED || chat.messages.at(-1)?.asteapta) return;
  // Momentul a venit deja: e treaba lui check(). Altfel întreabă amândouă și pot ieși două mesaje.
  if (busy || chat.nextCheckAt <= Date.now()) return;
  const key = aheadKey(chat);
  if (ahead?.key === key || thinkingAhead === key) return;
  thinkingAhead = key;
  let sim = chat;
  const steps: { at: number; d: Decision }[] = [];
  try {
    for (let k = 0; k < 5 && sim.nextCheckAt && sim.unanswered < MAX_UNANSWERED; k++) {
      if (steps.filter((s) => s.d.scrie).length >= MAX_NOTIFS) break;
      const at = sim.nextCheckAt;
      const lastUser = ultimaOaraTu(sim.messages);
      if (!lastUser) break;
      const d = await decide({ history: toHistory(sim.messages), minutesAway: (at - lastUser.at) / 60000, unanswered: sim.unanswered, at, profile: get().profile, conv });
      // Ai scris între timp, ai trecut pe altă conversație sau ți-ai retras acordul.
      if (get().conv !== conv || aheadKey(get().chat) !== key || !acordDat()) return;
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
  void inregistreazaIphone();
  void thinkAhead();
  return "ok";
}

export function disableNotifications() {
  set((a) => ({ settings: { ...a.settings, notif: false }, ahead: null }));
  void cancelScheduled();
  void inregistreazaIphone();
  // Pe iPhone mesajul de după tăcere îl trimite serverul: anulează și trezirea de acolo.
  void cere("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: '{"cancel":true}' }).catch(() => {});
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
