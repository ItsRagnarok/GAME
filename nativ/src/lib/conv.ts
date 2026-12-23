// Conversațiile, ca pe site: le aduce de pe server, le schimbă, începe una nouă, o șterge.
// Plus internetul: fără el, ce scrii așteaptă și pleacă singur când revine.
import { mailCaText } from "./mail-bloc";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { trimiteAcordul } from "./acord";
import { chogniServer, deleteServerConv, eu, pozeAzi, serverConvs } from "./api";
import { DEFAULT_PROFILE, generatiePlan, type Profile } from "./profil";
import { primesteChogni } from "./chogni";
import { isBusy, resetAhead, stop, trimiteCoada } from "./brain";
import { CONV_IDS, EMPTY, chatKey, esteConv, get, maxConv, saveConv, set, wipeConvs, type All, type Chat, type ConvId, type Msg } from "./store";

/** Până când a fost ștearsă fiecare conversație: ce e mai vechi nu mai apare. */
const WIPED_KEY = "fulger-sters-v1";
/** Contul căruia îi aparțin conversațiile din telefon. */
const CONT_KEY = "fulger-cont";

type Wiped = Partial<Record<ConvId, number>>;
const readWiped = async (): Promise<Wiped> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(WIPED_KEY)) || "{}") ?? {};
  } catch {
    return {};
  }
};
const writeWiped = (w: Wiped) => AsyncStorage.setItem(WIPED_KEY, JSON.stringify(w)).catch(() => {});

/** Titlul din meniu: începutul primului tău mesaj. */
export function titleOf(messages: Msg[]) {
  const first = messages.find((m) => m.role === "user" && !m.call && m.content.trim())?.content.trim();
  if (!first) return messages.some((m) => m.role === "user" && m.images?.length) ? "Poze" : "Conversație nouă";
  const one = first.replace(/\s+/g, " ");
  return one.length > 38 ? `${one.slice(0, 38)}…` : one;
}

const chatOf = (c: ConvId): Chat => (c === get().conv ? get().chat : (get().others[c] ?? EMPTY));

/** Răspunde, sau se gândește și un mesaj stă la rând (pleacă imediat, din conversația asta): până atunci nu trecem pe alta. */
export const seScrie = (a: All) => a.streaming || (a.thinking && a.chat.messages.some((m) => m.rand));

/** Deschide altă conversație. */
export function switchConv(c: ConvId) {
  const a = get();
  if (c === a.conv || seScrie(a)) return;
  if (isBusy()) stop();
  resetAhead();
  const others = { ...a.others, [a.conv]: a.chat };
  const chat = others[c] ?? EMPTY;
  delete others[c];
  saveConv(a.conv, a.chat);
  set({ conv: c, chat, others, convs: a.convs.includes(c) ? a.convs : [...a.convs, c], unread: a.unread === c ? null : a.unread });
  trimiteCoada();
}

export const canNewConv = () => get().convs.length < maxConv(get().pro) && !seScrie(get());

/** Începe o conversație nouă (Fulger: cel mult 2, Fulger Pro: 5). */
export function newConv(): boolean {
  const a = get();
  if (!canNewConv()) return false;
  const id = CONV_IDS.find((x) => !a.convs.includes(x));
  if (!id) return false;
  resetAhead();
  void AsyncStorage.removeItem(chatKey(id)).catch(() => {});
  const others = { ...a.others, [a.conv]: a.chat };
  delete others[id];
  saveConv(a.conv, a.chat);
  set({ conv: id, chat: EMPTY, others, convs: [...a.convs, id] });
  return true;
}

/** Șterge conversația de tot: dispare pe loc din ecran, iar serverul o uită în spate (fără să aștepți internetul). */
export async function removeConv(c: ConvId) {
  const a = get();
  if (seScrie(a)) return;
  if (isBusy()) stop();
  const acum = Date.now();
  const rest = a.convs.filter((x) => x !== c);
  const others = { ...a.others };
  delete others[c];
  if (c !== a.conv && rest.length) set({ convs: rest, others, unread: a.unread === c ? null : a.unread });
  else {
    resetAhead();
    const next: ConvId = rest[0] ?? "main";
    const chat = rest.length ? (others[next] ?? EMPTY) : EMPTY;
    delete others[next];
    set({ conv: next, chat, others, convs: rest.length ? rest : ["main"], unread: a.unread === c || a.unread === next ? null : a.unread });
  }
  // Din telefon: imediat, și nu o mai aducem înapoi de pe server (nici fără internet).
  void AsyncStorage.removeItem(chatKey(c)).catch(() => {});
  await writeWiped({ ...(await readWiped()), [c]: acum });
  // De pe server, în spate; ora lui de ștergere o păstrăm dacă e mai târzie.
  const sters = await deleteServerConv(c);
  if (sters && sters > acum) void writeWiped({ ...(await readWiped()), [c]: sters });
}

// Același mesaj poate fi scris puțin diferit (spații, „[a trimis o poză]” pe server): comparăm doar literele.
const VOCAL = /^\(vocal\)\s*/;
const cheie = (role: string, t: string) =>
  `${role}|${mailCaText(t)
    .replace(VOCAL, "")
    .replace(/^\[a trimis [^\]]*\]\s*/, "")
    .toLowerCase()
    .replace(/[\s!-\/:-@[-`{-~„”“«»…–—’‘]+/g, " ")
    .trim()
    .slice(0, 120)}`;

/** Personalizarea stă doar în telefon: cât e altcineva în cont, a celui de dinainte se ține deoparte, pe emailul lui. */
export const cheieProfil = (email: string) => `fulger-profil-v1:${email.toLowerCase()}`;

/**
 * Alt cont pe același telefon: conversațiile celui de dinainte dispar (și mesajele lui care așteptau internetul nu mai pleacă),
 * iar personalizarea lui nu se vede și nu se trimite în contul nou.
 */
export async function aleContului(cine: string) {
  const email = cine.toLowerCase();
  const fost = await AsyncStorage.getItem(CONT_KEY).catch(() => null);
  if (fost && fost !== email) {
    // Ce stătea la rând e al celui de dinainte: nu pleacă din contul nou când se oprește răspunsul.
    set((a) => ({ chat: { ...a.chat, messages: a.chat.messages.filter((m) => !m.asteapta) } }));
    stop();
    resetAhead();
    await wipeConvs();
    await AsyncStorage.removeItem(WIPED_KEY).catch(() => {});
    const al = await AsyncStorage.getItem(cheieProfil(email))
      .then((v) => JSON.parse(v || "null") as Partial<Profile> | null)
      .catch(() => null);
    await AsyncStorage.setItem(cheieProfil(fost), JSON.stringify(get().profile)).catch(() => {});
    set({ conv: "main", convs: ["main"], chat: EMPTY, others: {}, unread: null, profile: { ...DEFAULT_PROFILE, ...(al ?? {}), style: { ...(al?.style ?? {}) } }, chogni: null, pozeInfo: null });
  }
  if (fost !== email) await AsyncStorage.setItem(CONT_KEY, email).catch(() => {});
}

let lastSync = 0;
let syncing = false;

/** Aduce de pe server tot ce lipsește aici: mesaje scrise pe alt telefon, pe site, sau pierdute la o reinstalare. */
export async function syncServer(force = false) {
  if (syncing || (!force && Date.now() - lastSync < 15_000)) return;
  syncing = true;
  lastSync = Date.now();
  // Alt cont a intrat cât așteptam serverul: ce vine acum e al celui de dinainte și nu mai intră nicăieri.
  const g = generatiePlan();
  const altCont = () => g !== generatiePlan();
  try {
    const cine = await eu();
    if (altCont()) return;
    if (cine) {
      set({ pro: cine.pro });
      if (cine.email) await aleContului(cine.email);
      if (altCont()) return;
    }
    void pozeAzi().then((p) => p && !altCont() && set({ pozeInfo: p }));
    const [srv, ch] = await Promise.all([serverConvs(), chogniServer()]);
    if (altCont()) return;
    const sterse = ch?.sters ?? null;
    // Chogni e pe server (același pe site și pe alt telefon): „îmi scrie când tac” vine de acolo.
    if (ch) primesteChogni(ch.setari);
    const wiped = await readWiped();
    if (altCont()) return;
    // Conversație ștearsă de pe alt telefon sau de pe site: o golim și aici.
    if (sterse) {
      let schimbat = false;
      for (const c of CONV_IDS) {
        const t = sterse[c] ?? 0;
        if (!t || t <= (wiped[c] ?? 0)) continue;
        wiped[c] = t;
        schimbat = true;
        if (c === get().conv && get().streaming) continue;
        const st = chatOf(c);
        const kept = st.messages.filter((m) => m.at > t || m.asteapta);
        if (kept.length === st.messages.length) continue;
        const nx: Chat = { ...st, messages: kept, unanswered: 0, nextCheckAt: null, note: null };
        if (c === get().conv) set({ chat: nx });
        else {
          set((a) => ({ others: { ...a.others, [c]: nx } }));
          saveConv(c, nx);
        }
      }
      if (schimbat) void writeWiped(wiped);
    }
    if (!srv || get().streaming) return;
    let list = [...get().convs];
    let goTo: ConvId | null = null;
    for (const c of CONV_IDS) {
      const rows = srv[c] ?? [];
      if (!rows.length) continue;
      const st = chatOf(c);
      const have = new Set(st.messages.map((m) => cheie(m.role, m.content)));
      const lipsa: Msg[] = rows
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.at > (wiped[c] ?? 0))
        .filter((m) => {
          const k = cheie(m.role, m.content);
          if (have.has(k)) return false;
          have.add(k);
          return true;
        })
        .map((m) => ({
          role: m.role as Msg["role"],
          content: m.role === "user" ? m.content.replace(VOCAL, "") : m.content,
          at: m.at,
          ...(m.role === "user" && VOCAL.test(m.content) ? { voce: 0 } : {}),
          ...(m.role === "assistant" && m.kind !== "chat" ? { nudge: true } : {}),
        }));
      if (!lipsa.length) continue;
      const messages = [...st.messages, ...lipsa].sort((x, y) => x.at - y.at);
      // Aici aștepta un răspuns la ce ți-a scris singur, iar tu ai răspuns de pe site sau de pe alt telefon: ai revenit.
      const ultimaTa = Math.max(0, ...lipsa.filter((m) => m.role === "user").map((m) => m.at));
      const p = get().settings.patience;
      const revenit = st.unanswered > 0 && ultimaTa > Math.max(0, ...st.messages.filter((m) => m.nudge).map((m) => m.at));
      const nx: Chat = { ...st, messages, ...(revenit ? { unanswered: 0, note: null, nextCheckAt: p > 0 ? Math.max(Date.now() + 60_000, ultimaTa + p * 1000) : null } : {}) };
      if (c === get().conv) set({ chat: nx });
      else {
        set((a) => ({ others: { ...a.others, [c]: nx }, unread: c }));
        saveConv(c, nx);
      }
      if (!list.includes(c)) list = [...list, c];
      // Conversația deschisă acum n-are niciun răspuns: deschidem pe cea adusă.
      if (c !== get().conv && !get().chat.messages.some((m) => m.role === "assistant" && !m.error)) goTo = c;
    }
    if (list.length !== get().convs.length) set({ convs: list.filter(esteConv) });
    if (goTo) switchConv(goTo);
  } finally {
    syncing = false;
    // Cererea contului nou s-a oprit la „syncing”: o facem acum.
    if (altCont() && get().authed) void syncServer(true);
  }
}

/** Câte poze a trimis azi (ca să-i spunem dinainte dacă a ajuns la limită). */
export async function loadPozeInfo() {
  const p = await pozeAzi();
  if (p) set({ pozeInfo: p });
  return get().pozeInfo;
}

/** Urmărește internetul: când revine, pleacă ce ai scris și ce ai ales despre datele tale. Reîncearcă și din 8 în 8 secunde. */
export function watchNetwork(): () => void {
  // Întâi acordul, apoi mesajele: altfel serverul le-ar refuza.
  const trimiteRamase = () => {
    if (get().online) void trimiteAcordul().then(trimiteCoada);
  };
  const unsub = NetInfo.addEventListener((s) => {
    // Doar „are rețea”: verificarea de internet a telefonului poate greși. Dacă rețeaua nu duce nicăieri,
    // cererea cade și mesajul intră oricum la „Așteaptă internetul”.
    const online = s.isConnected !== false;
    if (online !== get().online) set({ online });
    if (online) trimiteRamase();
  });
  const id = setInterval(trimiteRamase, 8000);
  return () => {
    unsub();
    clearInterval(id);
  };
}
