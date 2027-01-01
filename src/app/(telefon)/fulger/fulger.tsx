"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Capacitor } from "@capacitor/core";
import Link from "next/link";
import { renderText } from "@/components/chat";
import { DEFAULT_PROFILE, FOCUS, cleanProfile, type Profile } from "@/lib/fulger-profil";
import { PRET, lei } from "@/lib/preturi";
import { Nucleu } from "./nucleu";
import { Trasnet } from "./logo";
import { CARD90_KEY, CONSUM_KEY, arataCard90, improspateaza, uitaConsum, useConsum, variantaAcum, type ConsumScurt } from "./consum-stare";
import { AlegeVarianta, AntetVarianta, BaraConsum, ButonVarianta, Card90 } from "./alege-varianta";
import { ConsumulTau } from "./consum-tau";
import { AVERTIZARI_KEY, Avertizare, areAvertizare, iaAvertizarea } from "./avertizare";
import type { Avertizare as Avertizare3D } from "./avertizari";
import { CHOGNI_UI_DEFAULT, Chogni, Connections, Menu, Personalize, TACERE, Teme, cleanChogniForm, type ChogniForm, type Page } from "./panouri";
import { TEME, temaCurenta } from "./tema";
import { sunetPocnet } from "./sunete";
import { intensitateAleasa, setIntensitate, setVibratii, undeVibreaza, vibratiiPornite, vibreaza, type Intensitate } from "@/lib/vibratii";
import { Call, CallIcon, type CallResult } from "./apel";
import { CardMail, mailuri } from "./card-mail";
import { cereRaspuns, desparteMail, dinCasuta, faraCopii, faraRaspunde, idMail, lipsesc, mailCaText } from "@/lib/mail-bloc";
import { postareCaText } from "@/lib/postare-bloc";
import { Cadou } from "./cadou";
import { limbaCookie, schimbaLimba, type Limba } from "./limba";
import { TeSuna } from "./te-suna";
import { TUR_KEY, Tur } from "./tur";
import { LegToast, NivelNou, ProvocareCard, RezumatDuminica, incarcaLeg, trimiteLeg, type Leg, type Provocare } from "./legatura";
import { DEMO_SUGESTII, DemoBar, DemoChogni, DemoFinal, DemoSpreApel, DemoStart, DemoSugestie, type DemoInfo } from "./demo-tur";
import { CONV_IDS, convDin, esteConv, maxConv, type ConvId } from "@/lib/conversatii";
import { lacat, lacatPornit, numeLacat, setLacat } from "@/lib/lacat";
import { EcranLacat, useLacat } from "./lacat-ecran";
import { Retragere, type PasRetragere } from "./retragere";
import { dataText } from "@/lib/retragere-text";
import { cheieAcord, EcranAcordAI, FaraAcordAI, useAcordAI } from "./acord-ai";

type Msg = {
  role: "user" | "assistant";
  content: string;
  at: number;
  /** Scris de Fulger din proprie inițiativă. */
  nudge?: boolean;
  error?: boolean;
  /** Milisecunde până la primul cuvânt și până la final. */
  ttft?: number;
  total?: number;
  /** Un apel vocal: în chat apare ca o cartelă; „content” ține ce v-ați spus, ca să-și amintească. */
  call?: CallResult;
  /** Nota dată de om răspunsului (👍 = 1, 👎 = -1). */
  nota?: 1 | -1;
  /** Pozele trimise de om (micșorate, ca să încapă în telefon). */
  images?: string[];
  /** Ce a făcut Fulger ca să răspundă (a căutat în mail, pe internet...), în ordine. */
  pasi?: string[];
  /** Mesaj vocal: câte secunde a vorbit omul („content” e ce a zis, scris). */
  voce?: number;
  /** Scris fără internet: pleacă singur când revine. */
  asteapta?: boolean;
  /** A plecat împreună cu mesajul de dinainte (scrise la rând): Fulger le vede ca pe unul singur. */
  legat?: boolean;
  /** Doar în ce se salvează în telefon: stătea la rând când s-a închis pagina, deci nu a plecat. */
  laRand?: boolean;
};
/** Un mesaj scris cât Fulger încă răspunde: stă la rând și pleacă singur după răspuns. */
type LaRand = { at: number; content: string; imgs?: Poza[]; voce?: number };

/** Pașii lui Fulger, cum îi vede omul: în timp ce lucrează și după. */
const PAS: Record<string, [string, string]> = {
  web_search: ["Caut pe internet", "Am căutat pe internet"],
  web_fetch: ["Citesc pagina", "Am citit pagina"],
  gmail_cauta: ["Mă uit în mail", "M-am uitat în mail"],
  gmail_citeste: ["Citesc mailul", "Am citit mailul"],
  calendar_vezi: ["Mă uit în calendar", "M-am uitat în calendar"],
  calendar_adauga: ["Pun în calendar", "Am pus în calendar"],
  aminteste: ["Aranjez mementoul", "Am aranjat mementoul"], // îl pune, îl schimbă sau îl scoate
  mementouri: ["Mă uit la mementouri", "M-am uitat la mementouri"],
  tine_minte: ["Îmi notez", "Mi-am notat"],
  cauta_in_conversatii: ["Caut în ce am vorbit", "Am căutat în ce am vorbit"],
  notion_cauta: ["Caut în Notion", "Am căutat în Notion"],
  notion_citeste: ["Citesc din Notion", "Am citit din Notion"],
  notion_adauga: ["Scriu în Notion", "Am scris în Notion"],
  notion_pagina_noua: ["Fac pagina în Notion", "Am făcut pagina în Notion"],
  imagine: ["Caut o poză", "Am găsit poza"],
  intreaba_chatgpt: ["Cer o a doua părere", "Am cerut o a doua părere"],
};
const pas = (u: string, gata: boolean) => (PAS[u] ?? ["Lucrez", "Gata"])[gata ? 1 : 0];

/** Pașii, unul sub altul: cel de acum se mișcă, cei făcuți au bifă. */
function Pasi({ pasi, lucreaza }: { pasi: string[]; lucreaza: boolean }) {
  return (
    <div className="mb-1 flex flex-col gap-1 self-start" aria-live="polite">
      {pasi.map((u, k) => {
        const acum = lucreaza && k === pasi.length - 1;
        return (
          <span key={k} className={`fg-in inline-flex items-center gap-1.5 text-[12.5px] ${acum ? "text-[#CFCFC8]" : "text-[#8A8A83]"}`}>
            {acum ? (
              <svg width="13" height="13" viewBox="0 0 24 24" className="fg-pas" aria-hidden>
                <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" style={{ fill: "var(--fg-acc)" }} />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--fg-acc)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )}
            {pas(u, !acum)}
            {acum ? "…" : ""}
          </span>
        );
      })}
    </div>
  );
}

/** O poză aleasă: varianta de trimis și una mică, de ținut în chat. */
type Poza = { full: string; thumb: string };
const POZE_PE_MESAJ = 4;
/** Cât din ce stă la rând pleacă odată: cel mult 4 poze și cât încape într-un mesaj. Restul, după răspunsul următor. */
function odata(rand: LaRand[]): LaRand[] {
  let poze = 0, litere = 0, n = 0;
  for (const r of rand) {
    poze += r.imgs?.length ?? 0;
    litere += r.content.length;
    if (n && (poze > POZE_PE_MESAJ || litere > 7500 || n >= 20)) break;
    n++;
  }
  return rand.slice(0, n);
}

/** Mai multe trimise odată, cum le vede el: un singur mesaj, cu câte un rând de fiecare. */
const caUnul = (l: LaRand[]) => {
  const imgs = l.flatMap((r) => r.imgs ?? []);
  return { text: l.map((r) => r.content).filter(Boolean).join("\n"), imgs: imgs.length ? imgs : undefined, voce: l.length === 1 ? l[0].voce : undefined };
};

/** Micșorează o poză în browser (JPEG), ca să plece repede și să nu umple telefonul. */
async function shrink(file: Blob, max: number, quality: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
const pozeText = (n: number) => (n === 1 ? "o poză" : `${n} poze`);

type State = {
  messages: Msg[];
  /** Când se uită Fulger din nou dacă nu mai scrii (ms). null = nu se uită. */
  nextCheckAt: number | null;
  /** De câte ori ți-a scris singur fără să-i răspunzi. */
  unanswered: number;
  /** Ultima lui decizie, ca s-o vezi în setări. */
  note: string | null;
};

type Decision = { scrie: boolean; mesaj: string; motiv: string; revino_peste_minute: number };

const EMPTY: State = { messages: [], nextCheckAt: null, unanswered: 0, note: null };
const STATE_KEY = "fulger-v1";
/** Conversațiile: „main” (prima, în cheia veche), apoi „a2”…„a5” (Fulger: 2, Fulger Pro: 5). */
const CONVS_KEY = "fulger-convs-v1";
const CHOGNI_KEY = "fulger-chogni-v1";
const INBOX_SINCE_KEY = "fulger-inbox-since";
/** Până când a fost ștearsă fiecare conversație (de pe orice dispozitiv): ce e mai vechi nu mai apare. */
const WIPED_KEY = "fulger-sters-v1";
/** Pozele din răspunsuri trec prin serverul nostru (multe site-uri nu le lasă afișate direct). */
const viaServer = (u: string) => `/api/fulger/imagine?u=${encodeURIComponent(u)}`;
/** Adresele din mesajele tale devin linkuri. */
function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s<>()]*[^\s<>().,;:!?"'”»])/g).map((p, i) =>
    /^https?:\/\//.test(p) ? (
      <a key={i} href={p} target="_blank" rel="noreferrer noopener" className="break-all underline underline-offset-2">
        {p}
      </a>
    ) : (
      p
    ),
  );
}
function readWiped(): Partial<Record<ConvId, number>> {
  try {
    return JSON.parse(localStorage.getItem(WIPED_KEY) || "{}") ?? {};
  } catch {
    return {};
  }
}
const stateKey = (c: ConvId) => (c === "main" ? STATE_KEY : `${STATE_KEY}:${c}`);
function readState(c: ConvId): State {
  try {
    const s = localStorage.getItem(stateKey(c));
    return s ? curataVocale({ ...EMPTY, ...JSON.parse(s) }) : EMPTY;
  } catch {
    return EMPTY;
  }
}
/** Mesajele vocale venite de pe server au „(vocal)” în față: le arătăm ca mesaj vocal și scoatem dublurile. */
const VOCAL = /^\(vocal\)\s*/;
function curataVocale(st: State): State {
  if (!st.messages?.some((m) => m.role === "user" && VOCAL.test(m.content))) return st;
  const out: Msg[] = [];
  for (const m of st.messages) {
    if (m.role !== "user" || !VOCAL.test(m.content)) { out.push(m); continue; }
    const content = m.content.replace(VOCAL, "");
    const dublura = st.messages.some((x) => x !== m && x.role === "user" && x.content === content && Math.abs(x.at - m.at) < 30 * 60_000);
    if (!dublura) out.push({ ...m, content, voce: m.voce ?? 0 });
  }
  return { ...st, messages: out };
}
/** Titlul din meniu: începutul primului tău mesaj. */
function titleOf(messages: Msg[]) {
  const first = messages.find((m) => m.role === "user" && !m.call)?.content.trim();
  return first ? (first.length > 38 ? `${first.slice(0, 38)}…` : first) : "Conversație nouă";
}
/** Fără diacritice și mari/mici, ca să găsească „mancare” și în „mâncare”. */
const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PROFILE_KEY = "fulger-profil-v1";
/** Contul căruia îi aparțin datele din telefon. */
const CONT_KEY = "fulger-cont";
const DATE_CONT = [CONVS_KEY, CHOGNI_KEY, INBOX_SINCE_KEY, WIPED_KEY, PROFILE_KEY, CONSUM_KEY, CARD90_KEY, AVERTIZARI_KEY];
/** Pe fulger.* fiecare pagină din meniu are adresa ei. */
const PATHS: Record<Page, string> = { setari: "/setari", personalizare: "/personalizare", chogni: "/chogni", conexiuni: "/conexiuni", nucleu: "/nucleu", consum: "/consum" };
/** După atâtea mesaje fără răspuns se oprește până îi scrii tu (după 3 trece în „modul liniștit”, cel mult unul pe zi). */
const MAX_UNANSWERED = 1;
const ERROR_MARK = "\u0000";
const TITLE = "Fulger";
const INBOX = "fulger-inbox";

/** off = se pot porni (sau sunt pornite, vezi pushOn); restul explică de ce nu se poate. */
type NotifyKind = "off" | "denied" | "install" | "server" | "unsupported" | "update";

/** Notificările locale din aplicația nativă (iOS/Android instalată din GitHub). */
/** Notificările trimise de server prin Firebase (aplicația Android). */
type PushNotif = {
  register(): Promise<void>;
  addListener(ev: "registration", cb: (t: { value: string }) => void): Promise<unknown>;
  addListener(ev: "pushNotificationReceived", cb: (n: { data?: Record<string, string> }) => void): Promise<unknown>;
  addListener(ev: "pushNotificationActionPerformed", cb: (a: { notification: { data?: Record<string, string> } }) => void): Promise<unknown>;
};
/** Un apel de la el: de ce sună, în ce conversație, când. */
type Apel = { motiv: string; conv: ConvId; at: number; respins?: boolean; raspunde?: boolean };
const toApel = (d: Record<string, unknown> | undefined | null): Apel | null =>
  d && typeof (d.apel ?? d.motiv) === "string" && String(d.apel ?? d.motiv).trim()
    ? { motiv: String(d.apel ?? d.motiv).slice(0, 200), conv: convDin(d.conv), at: Number(d.at) || Date.now(), respins: !!d.respins, raspunde: !!d.raspunde }
    : null;
type LocalNotif = {
  checkPermissions(): Promise<{ display: string }>;
  requestPermissions(): Promise<{ display: string }>;
  schedule(o: { notifications: { id: number; title: string; body: string; channelId?: string; schedule: { at: Date; allowWhileIdle?: boolean } }[] }): Promise<unknown>;
  cancel(o: { notifications: { id: number }[] }): Promise<void>;
  /** Doar pe Android. */
  createChannel?(c: { id: string; name: string; description?: string; importance?: number; visibility?: number; vibration?: boolean; lights?: boolean; lightColor?: string }): Promise<void>;
  checkExactNotificationSetting?(): Promise<{ exact_alarm: string }>;
  changeExactNotificationSetting?(): Promise<{ exact_alarm: string }>;
};
type Cap = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (n: string) => boolean;
  registerPlugin?: (n: string) => unknown;
  /** Pluginurile native din aplicație (isPluginAvailable vede doar ce a fost deja înregistrat din JS). */
  PluginHeaders?: { name: string }[];
};
// Puntea nativă din aplicație pune doar legătura brută; @capacitor/core adaugă registerPlugin peste ea.
// Fără el, pagina deschisă în aplicație nu putea folosi notificările native.
const capacitor = () => (typeof window === "undefined" ? undefined : (Capacitor as unknown as Cap));
const NATIVE_NOTIF_KEY = "fulger-notif-nativ";
const NOTIF_IDS = [7, 8, 9];
/** Canalul Android pentru mesajele lui: importanță mare, ca să apară peste ecran. */
const CHANNEL = "mesaje";
const isAndroid = () => typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
/** Ce i-ar scrie Fulger dacă taci până la următoarea verificare, gândit dinainte (ca să poată veni ca notificare). */
type Step = { at: number; d: Decision };

/** Aplică o decizie a lui Fulger (scrie sau așteaptă) la momentul „at”. */
function applyDecision(x: State, d: Decision, at: number): State {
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
const aheadKey = (s: State) => `${s.messages.length}:${s.unanswered}:${s.messages.at(-1)?.at ?? 0}:${s.nextCheckAt}`;




/** E telefonul pe internet? (după ce spune browserul; se schimbă singur când pică sau revine) */
function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const f = () => setOn(navigator.onLine !== false);
    f();
    window.addEventListener("online", f);
    window.addEventListener("offline", f);
    return () => {
      window.removeEventListener("online", f);
      window.removeEventListener("offline", f);
    };
  }, []);
  return on;
}

const LIME = "var(--fg-acc)";
const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const toHistory = (messages: Msg[]): { role: Msg["role"]; content: string; images?: string[] }[] => {
  const out: { role: Msg["role"]; content: string; images?: string[] }[] = [];
  for (const { role, content, images, voce, legat, error } of messages) {
    if (error || !(content.trim() || images?.length)) continue;
    const text = images?.length ? `[ți-a trimis ${pozeText(images.length)}]${content.trim() ? ` ${content}` : ""}` : voce != null ? `(vocal) ${content}` : content;
    const prev = out.at(-1);
    if (legat && role === "user" && prev?.role === "user") prev.content += `\n${text}`;
    else out.push({ role, content: text });
  }
  return out;
};
/** Mesajul tău, cum stă în conversație. */
/** Înapoi din bulă în „de trimis” (din telefon se întorc doar pozele mici). */
const deTrimisDin = (m: Msg): LaRand => ({ at: m.at, content: m.content, ...(m.images?.length ? { imgs: m.images.map((t) => ({ full: t, thumb: t })) } : {}), ...(m.voce != null ? { voce: m.voce } : {}) });
const cuPoze = (l: { imgs?: unknown[]; images?: unknown[] }[]) => l.reduce((n, x) => n + (x.imgs ?? x.images ?? []).length, 0);
const mesajulTau = (r: LaRand): Msg => ({ role: "user", content: r.content, at: r.at, ...(r.imgs?.length ? { images: r.imgs.map((p) => p.thumb) } : {}), ...(r.voce != null ? { voce: r.voce } : {}) });
const durata = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Ce e în bula ta: pozele, semnul de mesaj vocal și textul. */
function CeAiScris({ m, onZoom }: { m: Msg; onZoom: (src: string) => void }) {
  return (
    <>
      {!!m.images?.length && (
        <div className={`-mx-1.5 -mt-1 grid gap-1 ${m.images.length > 1 ? "grid-cols-2" : ""} ${m.content ? "mb-2" : "-mb-1"}`}>
          {m.images.map((src, k) => (
            <button key={k} type="button" onClick={() => onZoom(src)} aria-label="Mărește poza" className="overflow-hidden rounded-[14px]">
              <img src={src} alt="Poză trimisă" className={`block w-full object-cover ${m.images!.length > 1 ? "aspect-square" : "max-h-72"}`} />
            </button>
          ))}
        </div>
      )}
      {m.voce != null && (
        <span className="mb-0.5 flex items-center gap-1.5 text-[12px] font-semibold opacity-70">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          {m.voce > 0 ? `Mesaj vocal · ${durata(m.voce)}` : "Mesaj vocal"}
        </span>
      )}
      {m.content && <p translate="no" className="fg-text whitespace-pre-wrap break-words">{linkify(faraRaspunde(m.content))}</p>}
    </>
  );
}

/** Generator pseudo-aleator cu seed, ca particulele să fie la fel pe server și în browser. */
function rng(seed: number) {
  let t = seed;
  return () => ((t = (t * 16807) % 2147483647), (t - 1) / 2147483646);
}

type Vars = CSSProperties & Record<`--${string}`, string>;

export function Fulger({ cont, limba = "ro", limbaNoua = false }: { cont: string; limba?: Limba; limbaNoua?: boolean }) {
  // Blocarea cu Face ID (doar în aplicația de iPhone, dacă omul a pornit-o).
  const { blocat, deblocat } = useLacat();
  // Datele pentru Setări › Invită un prieten vin dinainte, ca secțiunea să nu apară cu întârziere.
  useEffect(() => {
    const t = setTimeout(() => void incarcaInvita(), 3000);
    return () => clearTimeout(t);
  }, []);
  // Limba contului vine de pe server; cookie-ul (pentru texte) trebuie să fie la fel. Dacă nu e, îl punem și reîncărcăm o dată.
  const [anuntLimba, setAnuntLimba] = useState(limbaNoua);
  useEffect(() => {
    if (limbaCookie() === limba) return;
    if (sessionStorage.getItem("fulger-limba-sync") === limba) return schimbaLimba(limba, false);
    sessionStorage.setItem("fulger-limba-sync", limba);
    schimbaLimba(limba);
  }, [limba]);
  const [state, setState] = useState<State>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  /** Chogni: fără el nu-ți scrie niciodată singur; „tacere” = după cât timp de liniște. */
  const [chogni, setChogni] = useState<ChogniForm>(CHOGNI_UI_DEFAULT);
  const patience = chogni.on ? chogni.tacere : 0;
  const [convs, setConvs] = useState<ConvId[]>(["main"]);
  const [conv, setConv] = useState<ConvId>("main");
  const convRef = useRef(conv);
  convRef.current = conv;
  const convsRef = useRef(convs);
  convsRef.current = convs;
  /** Conversația cealaltă are un mesaj nou de la el. */
  const [unread, setUnread] = useState<ConvId | null>(null);
  const [searching, setSearching] = useState(false);
  const [kb, setKb] = useState(false);
  const appRef = useRef<HTMLDivElement>(null);

  // iPhone în browser: tastatura nu micșorează pagina, iar Safari o mai și împinge în sus.
  // Ținem chatul exact peste partea vizibilă: îl măsurăm și îl corectăm până se potrivește.
  useEffect(() => {
    const vv = window.visualViewport;
    // Doar pe iPhone/iPad: pe Android pagina se micșorează singură cu tastatura (resizes-content).
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!vv || !ios) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const fit = () => {
      const el = appRef.current;
      if (!el) return;
      const open = Math.max(window.innerHeight, document.documentElement.clientHeight) - vv.height > 120;
      if (!open) {
        el.style.height = "";
        el.style.transform = "";
        el.dataset.ty = "0";
        setKb(false);
        return;
      }
      el.style.height = `${vv.height}px`;
      const cur = Number(el.dataset.ty) || 0;
      let ty = cur + (vv.offsetTop - el.getBoundingClientRect().top);
      if (!Number.isFinite(ty) || Math.abs(ty) > window.innerHeight) ty = vv.offsetTop;
      el.dataset.ty = String(ty);
      el.style.transform = Math.abs(ty) > 0.5 ? `translateY(${ty}px)` : "";
      setKb(true);
    };
    const run = () => requestAnimationFrame(fit);
    // tastatura de pe iPhone vine animat și nu anunță mereu sfârșitul: mai verificăm de câteva ori
    const later = () => {
      run();
      for (const ms of [120, 300, 600, 1000]) timers.push(setTimeout(run, ms));
    };
    vv.addEventListener("resize", run);
    vv.addEventListener("scroll", run);
    window.addEventListener("scroll", run);
    document.addEventListener("focusin", later);
    document.addEventListener("focusout", later);
    return () => {
      vv.removeEventListener("resize", run);
      vv.removeEventListener("scroll", run);
      window.removeEventListener("scroll", run);
      document.removeEventListener("focusin", later);
      document.removeEventListener("focusout", later);
      timers.forEach(clearTimeout);
    };
  }, []);
  /** Mesajul găsit prin căutare, scos în evidență câteva secunde. */
  const [flash, setFlash] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [attach, setAttach] = useState<Poza[]>([]);
  const [pozeNote, setPozeNote] = useState("");
  const [pozeInfo, setPozeInfo] = useState<{ folosite: number; limita: number | null } | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  // Mesajul vocal: cât înregistrezi și cât scrie ce ai zis.
  const [rec, setRec] = useState<number | null>(null); // când a pornit
  const [recSec, setRecSec] = useState(0);
  const [ascult, setAscult] = useState(false);
  const recRef = useRef<{ mr: MediaRecorder; stream: MediaStream; parts: Blob[]; start: number; anulat: boolean } | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notify, setNotify] = useState<NotifyKind>("off");
  const [pushOn, setPushOn] = useState(false);
  const pushKey = useRef<string | null>(null);
  /** Tokenul Firebase al telefonului (aplicația Android): atunci serverul trimite notificările. */
  const fcm = useRef<string | null>(null);
  const fcmPlugin = useRef<PushNotif | null>(null);
  const native = useRef<LocalNotif | null>(null);
  const [isNative, setIsNative] = useState(false);
  /** Acces cadou din admin: până când (ms). */
  const [gift, setGift] = useState(0);
  /** Android 12+: fără „alarme exacte”, telefonul poate întârzia notificările câteva minute. */
  const [exactOff, setExactOff] = useState(false);
  const [minApp, setMinApp] = useState(0);
  /** Ultima aplicație de telefon publicată (Android/iPhone), ca să știm când e una nouă. */
  const [latest, setLatest] = useState<{ android: number | null; ios: number | null; ver: string | null }>({ android: null, ios: null, ver: null });
  /** E o versiune nouă a site-ului, dar nu am reîncărcat ca să nu-ți tăiem ce scrii. */
  const [siteNou, setSiteNou] = useState<string | null>(null);
  /** Tocmai s-a actualizat singur: arătăm scurt la ce versiune. */
  const [actualizat, setActualizat] = useState<string | null>(null);
  const [bunVenit, setBunVenit] = useState(false);
  const ahead = useRef<{ key: string; steps: Step[] } | null>(null);
  const pushOnRef = useRef(pushOn);
  pushOnRef.current = pushOn;
  const planned = useRef(false);
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState<Page | null>(null);
  /** Pagina de sub cea deschisă (Setările, sub „Consumul tău”): înapoi duce la ea, nu în chat. */
  const [subPage, setSubPage] = useState<Page | null>(null);
  const [calling, setCalling] = useState(false);
  /** Fulger te sună acum (ecranul de apel care intră). */
  const [incoming, setIncoming] = useState<Apel | null>(null);
  /** Apelul pornit de el: începe cu motivul. */
  const [callMotiv, setCallMotiv] = useState<string | undefined>(undefined);
  const ringRef = useRef<(a: Apel) => void>(() => {});
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [admin, setAdmin] = useState(false);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const ownHost = () => location.hostname.replace(/^www\./, "").startsWith("fulger.");
  const pageFromPath = (): Page | null =>
    (Object.keys(PATHS) as Page[]).find((k) => PATHS[k] === location.pathname) ?? null;
  const openPage = useCallback((p: Page, sub: Page | null = null) => {
    setMenu(false);
    setPage(p);
    setSubPage(sub);
    if (ownHost() && location.pathname !== PATHS[p]) {
      if (sub) history.pushState({ sub }, "", PATHS[p]);
      else if (location.pathname === "/chat") history.pushState(null, "", PATHS[p]);
      else history.replaceState(null, "", PATHS[p]);
    }
  }, []);
  const closePage = useCallback(() => {
    setPage(null);
    setSubPage(null);
    if (ownHost() && location.pathname !== "/chat") history.replaceState(null, "", "/chat");
  }, []);
  /** Înapoi din „Consumul tău”: de unde a fost deschis. */
  const inapoiConsum = useCallback(() => {
    if (!subPage) return closePage();
    setPage(subPage);
    setSubPage(null);
    if (ownHost()) history.back();
  }, [subPage, closePage]);
  const sheet = page === "setari" || subPage === "setari";
  const pasRetragere = useRef<PasRetragere>("");
  useEffect(() => {
    const dinAdresa = () => {
      setPage(pageFromPath());
      setSubPage(history.state?.sub === "setari" && location.pathname === PATHS.consum ? "setari" : null);
    };
    if (ownHost()) dinAdresa();
    const onPop = () => {
      if (!ownHost()) return;
      // retragerea din contract: cât se trimite rămâne pe ecran, iar după ea aplicația se reîncarcă (s-a schimbat accesul)
      if (pasRetragere.current === "gata") return location.assign("/chat");
      if (pasRetragere.current === "trimite") return history.pushState(null, "", PATHS.setari);
      dinAdresa();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [burst, setBurst] = useState(0);
  const [account, setAccount] = useState<string | null>(null);
  /** În aplicația de telefon: acordul pentru furnizorii externi de AI, înainte de primul mesaj. */
  const acordAI = useAcordAI(account);
  const poateAI = useRef(true);
  poateAI.current = acordAI.poate;
  const acordRefuzat = acordAI.refuzat;
  const acordAjuns = acordAI.ajuns;
  /** Are abonament plătit (poate să-l vadă sau să-l oprească). */
  const [billing, setBilling] = useState(false);
  /** Până în ce zi se mai poate retrage din contract (primele 14 zile, abonament de pe site); 0 = nu e cazul. */
  const [retragere, setRetragere] = useState(0);
  /** Are doar acces de probă (sau a expirat): poate alege abonamentul din Setări. */
  const [canBuy, setCanBuy] = useState(false);
  /** E pe Fulger Pro. */
  const [pro, setPro] = useState(false);
  /** Cât s-a folosit din lună și, la Fulger Pro, alegerea dintre Pro și Pro V3.2 (null: încă nu știm sau e în demo). */
  const consum = useConsum();
  const varianta = consum?.pro && consum.alegere ? consum.varianta : null;
  const [alege, setAlege] = useState(false);
  /** Prețul Pro de acum (din server). */
  const [proPret, setProPret] = useState<ProPret>({ pret: lei(PRET.pro), bani: PRET.pro });
  /** Demo-ul gratuit: unde e în tur și ce ecran de tur se vede acum. */
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  /** Turul cu trăsnet: o dată, pe cont nou, cu chatul gol. */
  const [tur, setTur] = useState<false | "intreaba" | "direct">(false);
  // Cât te știe Fulger: provocarea zilei, nivelul nou, rezumatul de duminică.
  const [leg, setLeg] = useState<Leg | null>(null);
  const [provActiva, setProvActiva] = useState<Provocare | null>(null);
  const [legToast, setLegToast] = useState<Leg | null>(null);
  const [nivelNou, setNivelNou] = useState<Leg | null>(null);
  const [rezumatDeschis, setRezumatDeschis] = useState(false);
  /** Turul pornește singur doar dacă contul nu l-a văzut niciodată (ținut minte pe server, nu pe telefon). */
  const [turVazut, setTurVazut] = useState<boolean | null>(null);
  const demoRef = useRef<DemoInfo | null>(null);
  demoRef.current = demo;
  const [demoVede, setDemoVede] = useState<"start" | "chogni" | "final" | null>(null);
  const [demoCall, setDemoCall] = useState<"om" | "chogni" | undefined>(undefined);
  const demoTeSuna = useRef(false);
  // Venit din „Încearcă gratis”: turul apare primul, înaintea animației de intrare.
  const [demoNou, setDemoNou] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.has("demo")) return;
    setDemoNou(true);
    setDemoVede("start");
    history.replaceState(null, "", location.pathname);
  }, []);
  /** Până apasă „Începem”, aplicația stă ascunsă; apoi pornește animația de intrare. */
  const demoAscuns = demoVede === "start" && (demoNou || demo?.pas === 0);
  const [, tick] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const busy = useRef(false);
  /** Ce ai scris cât încă răspundea (sau se gândea): pleacă singur, împreună, imediat ce termină. */
  const [rand, setRand] = useState<LaRand[]>([]);
  const randRef = useRef(rand);
  randRef.current = rand;
  /** Ce așteaptă internetul: pleacă singur, împreună, când revine. În chat se văd cu „asteapta”. */
  const coada = useRef<LaRand[] | null>(null);
  const [inCoada, setInCoada] = useState(false);
  const online = useOnline();
  const inputRef = useRef(input);
  inputRef.current = input;
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const unseen = useRef(0);

  /** Pleacă din conversația deschisă: ce n-a apucat să plece rămâne scris în ea. */
  const lasaConv = useCallback(() => {
    const st = stateRef.current;
    const s: State = { ...st, messages: [...st.messages, ...randRef.current.map((r) => ({ ...mesajulTau(r), asteapta: true }))] };
    localStorage.setItem(stateKey(convRef.current), JSON.stringify(s));
  }, []);
  /** Deschide conversația din telefon (null: una goală). Ce aștepta internetul pleacă singur; ce stătea la rând când s-a închis pagina se întoarce în câmpul de scris. */
  const deschide = useCallback((c: ConvId | null) => {
    const st = c ? readState(c) : EMPTY;
    const netrimise = st.messages.filter((m) => m.asteapta).map(deTrimisDin);
    let nepuse = st.messages.filter((m) => m.laRand).map(deTrimisDin);
    // Mai multe poze decât încap în câmpul de scris: pleacă și ele singure, pe rând, ca să nu se piardă niciuna.
    if (cuPoze(nepuse) > POZE_PE_MESAJ) nepuse = (netrimise.push(...nepuse), []);
    coada.current = null;
    setInCoada(false);
    setRand(netrimise);
    setState(netrimise.length || nepuse.length ? { ...st, messages: st.messages.filter((m) => !m.asteapta && !m.laRand) } : st);
    if (!nepuse.length) return;
    const u = caUnul(nepuse);
    setInput((t) => t || u.text);
    if (u.imgs) setAttach(u.imgs);
  }, []);

  // Același cont pe mai multe dispozitive: aducem de pe server tot ce lipsește aici (mesaje scrise pe alt telefon sau pe PC).
  const lastSync = useRef(0);
  const streamingRef = useRef(false);
  streamingRef.current = streaming;
  const syncServer = useCallback(async () => {
    if (streamingRef.current) return; // răspunsul încă vine: îl comparăm data viitoare, întreg
    lastSync.current = Date.now();
    const d: { conv?: Record<string, { role: string; content: string; kind: string; at: number }[]> } | null = await fetch("/api/fulger/conversatie?mail=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (!d?.conv) return;
    // același mesaj poate fi scris puțin diferit (spații, „[a trimis o poză]” pe server): comparăm doar literele
    const cheie = (role: string, t: string) =>
      `${role}|${mailCaText(t).replace(VOCAL, "").replace(/^\[a trimis [^\]]*\]\s*/, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 120)}`;
    const wiped = readWiped();
    let list = [...convsRef.current];
    let goTo: ConvId | null = null;
    for (const c of CONV_IDS) {
      const srv = d.conv[c] ?? [];
      if (!srv.length) continue;
      const st = c === convRef.current ? stateRef.current : readState(c);
      const acolo = srv.filter((m) => (m.role === "user" || m.role === "assistant") && m.at > (wiped[c] ?? 0));
      const aici = faraCopii(st.messages, acolo);
      const lipsa: Msg[] = lipsesc(aici, acolo, cheie).map((m) => ({
        role: m.role as Msg["role"],
        content: m.role === "user" ? m.content.replace(VOCAL, "") : m.content,
        at: m.at,
        ...(m.role === "user" && VOCAL.test(m.content) ? { voce: 0 } : {}),
        ...(m.role === "assistant" && m.kind !== "chat" ? { nudge: true } : {}),
      }));
      if (!lipsa.length) continue;
      const nx = { ...st, messages: [...aici, ...lipsa].sort((a, b) => a.at - b.at) };
      localStorage.setItem(stateKey(c), JSON.stringify(nx));
      if (c === convRef.current) setState(nx);
      else setUnread(c);
      if (!list.includes(c)) list = [...list, c];
      // conversația deschisă acum n-are niciun răspuns bun: deschidem pe cea adusă
      if (c !== convRef.current && !stateRef.current.messages.some((m) => m.role === "assistant" && !m.error)) goTo = c;
    }
    if (list.length !== convsRef.current.length) setConvs(list);
    if (goTo) {
      lasaConv();
      convRef.current = goTo;
      setConv(goTo);
      deschide(goTo);
    }
  }, [lasaConv, deschide]);

  // Când revii pe pagină (alt tab, telefonul deblocat), vezi și ce ai scris între timp pe celălalt dispozitiv.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSync.current > 15_000) void syncServer();
      if (!demoRef.current) improspateaza();
      mailuri.reciteste();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    window.addEventListener("online", mailuri.reciteste);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
      window.removeEventListener("online", mailuri.reciteste);
    };
  }, [syncServer]);

  // Încarcă conversația și setările din telefon.
  useEffect(() => {
    // Alt cont pe același telefon: ștergem tot ce era al contului de dinainte (mesaje, Chogni, profil).
    try {
      if (localStorage.getItem(CONT_KEY) !== cont) {
        for (const k of Object.keys(localStorage)) if (k.startsWith(STATE_KEY) || DATE_CONT.includes(k)) localStorage.removeItem(k);
        localStorage.setItem(CONT_KEY, cont);
        uitaConsum();
        mailuri.uita();
      }
    } catch {}
    try {
      const cv = JSON.parse(localStorage.getItem(CONVS_KEY) || "null");
      const list: ConvId[] = Array.isArray(cv?.list) ? cv.list.filter(esteConv) : [];
      const all: ConvId[] = list.length ? list : ["main"];
      const act: ConvId = all.includes(cv?.active) ? cv.active : all[0];
      convRef.current = act;
      setConvs(all);
      setConv(act);
      deschide(act);
      const ch = localStorage.getItem(CHOGNI_KEY);
      if (ch) setChogni(cleanChogniForm(JSON.parse(ch)));
      const pr = localStorage.getItem(PROFILE_KEY);
      if (pr) setProfile(cleanProfile(JSON.parse(pr)));
    } catch {}
    setLoaded(true);
    // Mesajele scrise pe alt telefon sau pe PC (sau pierdute la o reinstalare) vin de pe server.
    void syncServer();
    fetch("/api/fulger/chogni")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const v = cleanChogniForm(d);
        setChogni(v);
        // profilul salvat pe server pentru contul ăsta, dacă telefonul nu-l are
        if (d.profile && !localStorage.getItem(PROFILE_KEY)) {
          const p = cleanProfile(d.profile);
          setProfile(p);
          localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
        }
        localStorage.setItem(CHOGNI_KEY, JSON.stringify(v));
        // conversație ștearsă de pe alt telefon/browser (sau de pe server): o golim și aici
        const seen = readWiped();
        for (const c of CONV_IDS) {
          const t = Number(d.sters?.[c]) || 0;
          if (!t || t <= (seen[c] ?? 0)) continue;
          seen[c] = t;
          mailuri.sterge(c, t);
          const st = readState(c);
          const kept = st.messages.filter((m) => m.at > t);
          if (kept.length !== st.messages.length) {
            const nx = { ...st, messages: kept, unanswered: 0, nextCheckAt: null, note: null };
            localStorage.setItem(stateKey(c), JSON.stringify(nx));
            // ce n-a plecat încă e deja la rând sau în câmpul de scris
            if (c === convRef.current) setState({ ...nx, messages: kept.filter((m) => !m.laRand && !(m.asteapta && !coada.current)) });
          }
        }
        localStorage.setItem(WIPED_KEY, JSON.stringify(seen));
      })
      .catch(() => {});
    // semn de viață pentru admin (bulina de online): la deschidere și la fiecare minut cât e pe ecran
    // și când o închide sau trece în altă parte, ca să știm cât a stat
    const here = () => void (document.visibilityState === "visible" ? fetch("/api/auth/aici", { method: "POST" }).catch(() => {}) : navigator.sendBeacon?.("/api/auth/aici"));
    here();
    const beat = setInterval(() => document.visibilityState === "visible" && here(), 60_000);
    document.addEventListener("visibilitychange", here);
    fetch("/api/auth/eu")
      .then((r) => r.json())
      .then((d) => {
        setAccount(typeof d.email === "string" ? d.email : null);
        setBilling(!!d.plata && typeof d.email === "string" && d.paidUntil > 0);
        setCanBuy(!!d.plata && typeof d.email === "string" && !(d.paidUntil > 0) && !d.admin && !d.pro);
        setAdmin(!!d.admin);
        setPro(!!d.pro);
        setRetragere(Number(d.retragere) || 0);
        if (typeof d.proPret === "string") setProPret({ pret: d.proPret, bani: Number(d.proBani) || 0 });
        if (typeof d.giftUntil === "number" && d.giftUntil > Date.now()) setGift(d.giftUntil);
        if (d.demo && typeof d.demo.pas === "number") setDemo(d.demo);
        else improspateaza();
      })
      .catch(() => {});
    return () => {
      clearInterval(beat);
      document.removeEventListener("visibilitychange", here);
    };
  }, []);

  // Notificări reale: service worker + abonament push. Serverul îți scrie și cu aplicația închisă.
  const pullInbox = useCallback(async () => {
    try {
      const got: (Msg & { conv: ConvId })[] = [];
      const wiped = readWiped();
      const add = (m: { content?: unknown; at?: unknown; conv?: unknown } | null) => {
        if (!m || typeof m.content !== "string" || !m.content) return;
        const c: ConvId = convDin(m.conv);
        const at = Number(m.at) || Date.now();
        if (at <= (wiped[c] ?? 0)) return; // din înainte de ștergere
        got.push({ role: "assistant", content: m.content, at, nudge: true, conv: c });
      };
      if (typeof caches !== "undefined") {
        const cache = await caches.open(INBOX);
        for (const k of await cache.keys()) {
          const r = await cache.match(k);
          add(r ? await r.json().catch(() => null) : null);
          await cache.delete(k);
        }
      }
      // ce a scris serverul cât ai lipsit (Chogni, mesaje singur), chiar dacă notificarea s-a pierdut
      const since = Number(localStorage.getItem(INBOX_SINCE_KEY)) || Math.max(0, ...stateRef.current.messages.map((m) => m.at)) || Date.now() - 864e5;
      const srv = await fetch(`/api/fulger/inbox?since=${since}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (srv) localStorage.setItem(INBOX_SINCE_KEY, String(Date.now() - 60_000));
      for (const m of srv?.msgs ?? []) add(m);
      // ce e pentru cealaltă conversație intră direct acolo, cu bulină în meniu
      for (const c of convsRef.current) {
        if (c === convRef.current) continue;
        const theirs = got.filter((g) => g.conv === c);
        if (!theirs.length) continue;
        const st = readState(c);
        const seen = new Set(st.messages.slice(-60).map((m) => m.content));
        const fresh = theirs.filter((g) => !seen.has(g.content) && (seen.add(g.content), true)).map(({ conv: _c, ...m }) => (void _c, m));
        if (!fresh.length) continue;
        localStorage.setItem(stateKey(c), JSON.stringify({ ...st, messages: [...st.messages, ...fresh].sort((a, b) => a.at - b.at) }));
        setUnread(c);
      }
      if (typeof caches !== "undefined") {
        const ap = await caches.open("fulger-apel");
        for (const k of await ap.keys()) {
          const r = await ap.match(k);
          const a = toApel(r ? await r.json().catch(() => null) : null);
          await ap.delete(k);
          if (a) ringRef.current(a);
        }
      }
      const mine = got.filter((g) => g.conv === convRef.current).map(({ conv: _c, ...m }) => (void _c, m));
      if (!mine.length) return;
      if (!document.hidden) void vibreaza("singur");
      setState((x) => {
        const seen = new Set(x.messages.slice(-60).map((m) => m.content));
        const fresh = mine.filter((g) => !seen.has(g.content) && (seen.add(g.content), true));
        if (!fresh.length) return x;
        const unanswered = Math.min(MAX_UNANSWERED, x.unanswered + fresh.length);
        return {
          ...x,
          messages: [...x.messages, ...fresh].sort((a, b) => a.at - b.at),
          unanswered,
          nextCheckAt: unanswered >= MAX_UNANSWERED ? null : x.nextCheckAt,
        };
      });
    } catch {}
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const cap = capacitor();
    if (cap?.isNativePlatform?.()) {
      setIsNative(true);
      const hasNotif = cap.PluginHeaders?.some((h) => h.name === "LocalNotifications") || cap.isPluginAvailable?.("LocalNotifications");
      if (!hasNotif || !cap.registerPlugin) {
        setNotify("update");
        return;
      }
      const n = (native.current = cap.registerPlugin("LocalNotifications") as LocalNotif);
      // Android cu Firebase: notificările vin de la server, ca pe site (merg și cu aplicația închisă de tot).
      if (isAndroid() && /FulgerPush\/1/.test(navigator.userAgent) && cap.PluginHeaders?.some((h) => h.name === "PushNotifications")) {
        void fetch("/api/fulger/plan")
          .then((r) => r.json())
          .then((info) => {
            if (!info?.fcm) return;
            const p = (fcmPlugin.current = cap.registerPlugin!("PushNotifications") as PushNotif);
            void p.addListener("registration", (t) => {
              fcm.current = t.value;
              // aplicația cu ecran de apel: serverul află că o poate suna pe tot ecranul
              if (/FulgerApel\/1/.test(navigator.userAgent))
                void fetch("/api/fulger/chogni", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: { fcm: t.value, apel: 1 } }) }).catch(() => {});
            });
            void p.addListener("pushNotificationReceived", (m) => {
              const a = toApel(m.data);
              if (a) ringRef.current(a);
            });
            void p.addListener("pushNotificationActionPerformed", (x) => {
              const a = toApel(x.notification?.data);
              if (a) ringRef.current(a);
            });
            return n.checkPermissions().then((perm) => {
              if (perm.display === "granted") return p.register();
            });
          })
          .catch(() => {});
      }
      void n.cancel({ notifications: NOTIF_IDS.map((id) => ({ id })) }).catch(() => {});
      let onBack: (() => void) | null = null;
      if (isAndroid()) {
        void n
          .createChannel?.({ id: CHANNEL, name: "Mesaje de la Fulger", description: "Când îți scrie singur", importance: 4, visibility: 1, vibration: true, lights: true, lightColor: "#C6FF4A" })
          .catch(() => {});
        void n
          .createChannel?.({ id: "apeluri", name: "Fulger te sună", description: "Când te sună el", importance: 5, visibility: 1, vibration: true, lights: true, lightColor: "#C6FF4A" })
          .catch(() => {});
        const checkExact = () =>
          void n
            .checkExactNotificationSetting?.()
            .then((r) => setExactOff(r.exact_alarm !== "granted"))
            .catch(() => {});
        checkExact();
        // Revine din setările telefonului: verificăm iar.
        onBack = () => document.visibilityState === "visible" && checkExact();
        document.addEventListener("visibilitychange", onBack);
      }
      n.checkPermissions()
        .then((p) => {
          setNotify(p.display === "denied" ? "denied" : "off");
          setPushOn(p.display === "granted" && localStorage.getItem(NATIVE_NOTIF_KEY) !== "0");
        })
        .catch(() => setNotify("unsupported"));
      return () => {
        if (onBack) document.removeEventListener("visibilitychange", onBack);
      };
    }
    const nav = navigator as Navigator & { standalone?: boolean };
    const canPush = "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
    if (!canPush) {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      setNotify(ios && !nav.standalone ? "install" : "unsupported");
      return;
    }
    let gone = false;
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === "fulger-inbox") void pullInbox();
      if (e.data?.type === "fulger-apel") {
        void caches?.open("fulger-apel").then((c) => c.delete(`/apel/${e.data.at}`)).catch(() => {});
        const a = toApel(e.data);
        if (a) ringRef.current(a);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    (async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const info = await fetch("/api/fulger/plan").then((r) => r.json()).catch(() => null);
        pushKey.current = info?.key ?? null;
        let sub = await reg.pushManager.getSubscription();
        // Cheia serverului s-a schimbat: abonamentul vechi nu mai merge, îl refacem.
        if (sub && pushKey.current && Notification.permission === "granted") {
          const have = sub.options.applicationServerKey;
          const now = have ? btoa(String.fromCharCode(...new Uint8Array(have))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "";
          if (now !== pushKey.current) {
            await sub.unsubscribe();
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey.current });
          }
        }
        if (gone) return;
        setPushOn(!!sub && !!pushKey.current);
        setNotify(Notification.permission === "denied" ? "denied" : !pushKey.current ? "server" : "off");
        if (sub && pushKey.current) await fetch("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: '{"cancel":true}' });
        await pullInbox();
      } catch {
        if (!gone) setNotify("unsupported");
      }
    })();
    return () => {
      gone = true;
      navigator.serviceWorker.removeEventListener("message", onMsg);
    };
  }, [loaded, pullInbox]);

  // Pleci din aplicație: serverul preia „nu uita de mine”. Revii: anulăm și aducem ce ți-a scris.
  useEffect(() => {
    if (!loaded || !pushOn || isNative) return;
    const onVis = async () => {
      if (document.hidden) {
        const s = stateRef.current;
        if (!s.nextCheckAt || s.unanswered >= MAX_UNANSWERED) return;
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!sub) return;
        planOnServer(sub.toJSON());
      } else {
        if (planned.current) {
          planned.current = false;
          fetch("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: '{"cancel":true}' }).catch(() => {});
        }
        void pullInbox();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [loaded, pushOn, pullInbox, isNative]);

  /** Pleci din aplicație: serverul se trezește la momentul potrivit și îți scrie (web push sau Firebase). */
  function planOnServer(sub: unknown) {
    const s = stateRef.current;
    if (!s.nextCheckAt || s.unanswered >= MAX_UNANSWERED) return;
    let history = toHistory(s.messages).slice(-40).map((m) => ({ ...m, content: m.content.slice(0, 4000) }));
    const lastUser = [...s.messages].reverse().find((m) => m.role === "user");
    const body = () =>
      JSON.stringify({
        sub,
        history,
        lastUserAt: lastUser?.at ?? Date.now(),
        unanswered: s.unanswered,
        profile: profileRef.current,
        conv: convRef.current,
        delaySec: Math.max(5, (s.nextCheckAt! - Date.now()) / 1000),
      });
    while (body().length > 60_000 && history.length > 2) history = history.slice(2);
    planned.current = true;
    fetch("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: body(), keepalive: true }).catch(() => {});
  }

  // Aplicația nativă: ce ar scrie Fulger se gândește dinainte, apoi pleacă în telefon ca notificare programată.
  const scheduleNative = useCallback(() => {
    if (fcm.current) {
      if (pushOnRef.current) planOnServer({ fcm: fcm.current, ...(/FulgerApel\/1/.test(navigator.userAgent) ? { apel: 1 } : {}) });
      return;
    }
    const n = native.current, s = stateRef.current, a = ahead.current;
    if (!n || !pushOnRef.current || !a || a.key !== aheadKey(s)) return;
    const writes = a.steps.filter((st) => st.d.scrie).slice(0, NOTIF_IDS.length);
    if (!writes.length) return;
    void n
      .schedule({
        notifications: writes.map((st, i) => ({
          id: NOTIF_IDS[i],
          title: TITLE,
          body: st.d.mesaj,
          channelId: CHANNEL,
          schedule: { at: new Date(Math.max(st.at, Date.now() + 3000)), allowWhileIdle: true },
        })),
      })
      .catch(() => {});
  }, []);

  // Se gândește dinainte la următoarele lui mesaje (până la 3), fiecare pornind de la cel dinainte,
  // ca să poată veni ca notificări chiar dacă aplicația e închisă.
  const thinkAhead = useCallback(async () => {
    const s = stateRef.current;
    if (fcm.current || !native.current || !pushOnRef.current || !s.nextCheckAt || s.unanswered >= MAX_UNANSWERED) return;
    const key = aheadKey(s);
    if (ahead.current?.key === key) return;
    ahead.current = { key, steps: [] };
    let sim = s;
    for (let k = 0; k < 5 && sim.nextCheckAt && sim.unanswered < MAX_UNANSWERED; k++) {
      if (ahead.current.steps.filter((st) => st.d.scrie).length >= NOTIF_IDS.length) break;
      const at = sim.nextCheckAt;
      const lastUser = [...sim.messages].reverse().find((m) => m.role === "user");
      if (!lastUser) return;
      try {
        const res = await fetch("/api/fulger/nudge", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            history: toHistory(sim.messages),
            minutesAway: (at - lastUser.at) / 60000,
            unanswered: sim.unanswered,
            at,
            profile: profileRef.current,
            conv: convRef.current,
          }),
        });
        const d: Decision | { error: string } = await res.json();
        if ("error" in d) throw new Error(d.error);
        if (ahead.current?.key !== key) return; // s-a schimbat ceva între timp
        ahead.current = { key, steps: [...ahead.current.steps, { at, d }] };
        sim = applyDecision(sim, d, at);
        if (document.hidden) scheduleNative();
      } catch {
        if (ahead.current?.key === key && !ahead.current.steps.length) ahead.current = null;
        return;
      }
    }
  }, [scheduleNative]);

  // Nu la fiecare mesaj: cât vorbiți, ce gândește dinainte s-ar arunca la mesajul următor.
  // Pornește după 2 minute de liniște sau imediat ce ieși din aplicație.
  useEffect(() => {
    if (!isNative || !pushOn || !state.nextCheckAt || streaming) return;
    if (document.hidden) return void thinkAhead();
    const t = setTimeout(() => void thinkAhead(), 120_000);
    return () => clearTimeout(t);
  }, [isNative, pushOn, state.nextCheckAt, state.messages.length, state.unanswered, streaming, thinkAhead]);

  useEffect(() => {
    if (!isNative) return;
    const onVis = () => {
      if (document.hidden) {
        scheduleNative();
        if (pushOnRef.current) void thinkAhead();
      } else {
        void native.current?.cancel({ notifications: NOTIF_IDS.map((id) => ({ id })) }).catch(() => {});
        if (planned.current) {
          planned.current = false;
          fetch("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: '{"cancel":true}' }).catch(() => {});
        }
        if (fcm.current) void pullInbox();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [isNative, scheduleNative, pullInbox, thinkAhead]);

  // Se actualizează singur: când pe server e o versiune nouă a site-ului, pagina se reîncarcă
  // (doar dacă nu scrii și nu așteaptă un răspuns). Chatul rămâne, e salvat în telefon.
  useEffect(() => {
    const mine = process.env.NEXT_PUBLIC_FULGER_VERSIUNE;
    const look = async () => {
      const v = await fetch("/api/fulger/versiune", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (!v) return;
      if (typeof v.minApp === "number") setMinApp(v.minApp);
      const a = v.aplicatii;
      if (a) setLatest({ android: a.android?.build ?? null, ios: a.ios?.build ?? null, ver: a.android?.ver ?? a.ios?.ver ?? null });
      const newer = typeof v.site === "string" && v.site !== "local" && mine && mine !== "local" && v.site !== mine;
      if (!newer || sessionStorage.getItem("fulger-reincarcat") === v.site) return;
      if (busy.current || inputRef.current.trim()) {
        setSiteNou(typeof v.ver === "string" ? v.ver : "");
        return;
      }
      sessionStorage.setItem("fulger-reincarcat", v.site);
      sessionStorage.setItem("fulger-actualizat", typeof v.ver === "string" ? v.ver : "");
      location.reload();
    };
    // Tocmai a plătit: îi spunem scurt că i s-a deschis contul și curățăm adresa.
    if (new URLSearchParams(location.search).has("bun-venit")) {
      history.replaceState(null, "", location.pathname);
      setBunVenit(true);
      setTimeout(() => setBunVenit(false), 5000);
    }
    const just = sessionStorage.getItem("fulger-actualizat");
    if (just !== null) {
      sessionStorage.removeItem("fulger-actualizat");
      setActualizat(just || (process.env.NEXT_PUBLIC_FULGER_VER ?? ""));
      setTimeout(() => setActualizat(null), 4500);
    }
    void look();
    const onVis = () => !document.hidden && void look();
    document.addEventListener("visibilitychange", onVis);
    const id = setInterval(look, 10 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(id);
    };
  }, []);

  // Salvarea în telefon: nu la fiecare bucățică de text cât scrie Fulger (pe Android încetinea tot),
  // ci la scurt timp după; dacă ieși din aplicație între timp, se salvează pe loc.
  const deSalvat = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const k = stateKey(convRef.current);
    // Ce stă încă la rând se salvează și el: dacă închizi pagina acum, se întoarce în câmpul de scris.
    const s = rand.length ? { ...state, messages: [...state.messages, ...rand.map((r) => ({ ...mesajulTau(r), laRand: true }))] } : state;
    const scrie = () => {
      deSalvat.current = null;
      try {
        localStorage.setItem(k, JSON.stringify(s));
      } catch {}
    };
    deSalvat.current = scrie;
    const id = setTimeout(scrie, streaming ? 1200 : 150);
    return () => clearTimeout(id);
  }, [state, loaded, streaming, rand]);
  useEffect(() => {
    const acum = () => deSalvat.current?.();
    const ascuns = () => document.visibilityState === "hidden" && acum();
    window.addEventListener("pagehide", acum);
    document.addEventListener("visibilitychange", ascuns);
    return () => {
      acum();
      window.removeEventListener("pagehide", acum);
      document.removeEventListener("visibilitychange", ascuns);
    };
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(CONVS_KEY, JSON.stringify({ list: convs, active: conv }));
  }, [convs, conv, loaded]);

  const cateMesaje = useRef(0);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const nou = state.messages.length !== cateMesaje.current;
    cateMesaje.current = state.messages.length;
    if (nou || thinking) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else el.scrollTop = el.scrollHeight;
  }, [state.messages, thinking, rand.length]);

  // Când apare tastatura (sau se schimbă înălțimea chatului), rămânem jos la ultimele mesaje,
  // dacă erai deja jos sau tocmai ai apăsat pe câmpul de scris.
  const pinUntil = useRef(0);
  const nearBottom = useRef(true);
  const toBottom = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  };
  // Când intri în aplicație sau într-o conversație: direct jos, la ultimul mesaj
  // (de mai multe ori, cât se mai așază mesajele și pozele).
  useEffect(() => {
    if (!loaded) return;
    const jos = () => {
      nearBottom.current = true;
      toBottom();
    };
    const raf = requestAnimationFrame(jos);
    const ids = [80, 250, 600, 1200].map((ms) => setTimeout(jos, ms));
    const onVis = () => {
      if (document.visibilityState === "visible") {
        jos();
        setTimeout(jos, 300);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      ids.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loaded, conv]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => {
      nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    };
    let lastH = el.clientHeight;
    const ro = new ResizeObserver(() => {
      const h = el.clientHeight;
      if (h !== lastH && (Date.now() < pinUntil.current || nearBottom.current)) toBottom();
      lastH = h;
    });
    el.addEventListener("scroll", onScroll, { passive: true });
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [loaded, state.messages.length === 0, conv]);

  // Câmpul de text crește odată cu mesajul, până la câteva rânduri.
  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);

  // Safari pe iPhone ignoră uneori blocarea zoom-ului din meta; oprim și gestul de „ciupit”.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop);
    document.addEventListener("gesturechange", stop);
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
    };
  }, []);

  // Când revii în aplicație, titlul revine la normal.
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) {
        unseen.current = 0;
        document.title = TITLE;
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Pozele: câte a trimis azi (Fulger 5, Fulger Pro 30), ca să-i spunem dinainte.
  const loadPozeInfo = useCallback(async () => {
    const d = await fetch("/api/fulger/poze", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (d && typeof d.folosite === "number") setPozeInfo({ folosite: d.folosite, limita: typeof d.limita === "number" ? d.limita : null });
  }, []);
  useEffect(() => {
    if (loaded) void loadPozeInfo();
  }, [loaded, loadPozeInfo]);

  const send = useCallback(
    async (text: string, base?: Msg[], imgs?: Poza[], voce?: number, lot?: LaRand[]) => {
      const content = text.trim();
      if ((!content && !imgs?.length) || !poateAI.current) return;
      // Încă răspunde: mesajul stă la rând, sub răspunsul care vine, și pleacă imediat ce termină.
      if (busy.current) {
        if (base || lot || demoRef.current) return;
        setRand((r) => [...r, { at: Date.now(), content, ...(imgs?.length ? { imgs } : {}), ...(voce != null ? { voce } : {}) }]);
        setInput("");
        void vibreaza("trimite");
        return;
      }
      /** Mesajele care pleacă acum: unul sau, dacă au stat la rând, câte s-au strâns (fiecare cu bula lui). */
      const ale = (la: number): Msg[] =>
        (lot ?? [{ at: 0, content, imgs, voce }]).map((r, k, l) => ({ ...mesajulTau(r), at: la - (l.length - 1 - k), ...(k ? { legat: true } : {}) }));
      // Fără internet: rămân în chat, după ce e deja acolo, și pleacă singure când revine.
      const asteaptaNet = (inainte: Msg[], l: LaRand[]) => {
        let u = inainte.at(-1)?.at ?? 0;
        const c = l.map((r) => ({ ...r, at: (u = Math.max(r.at, u + 1)) }));
        coada.current = c;
        setInCoada(true);
        setState((st) => ({ ...st, messages: [...inainte, ...c.map((r) => ({ ...mesajulTau(r), asteapta: true }))] }));
      };
      const deTrimis: LaRand[] = lot ?? [{ at: Date.now(), content, ...(imgs?.length ? { imgs } : {}), ...(voce != null ? { voce } : {}) }];
      const inainte = (base ?? stateRef.current.messages).filter((m) => !m.asteapta);
      // Și dacă altele îl așteaptă deja: pleacă toate împreună, în ordinea în care au fost scrise.
      if (navigator.onLine === false || coada.current) {
        asteaptaNet(inainte, [...(coada.current ?? []), ...deTrimis]);
        setInput("");
        void vibreaza("trimite");
        return;
      }
      busy.current = true;
      setStreaming(true);
      setInput("");
      setBurst((n) => n + 1);
      void vibreaza("trimite");
      // Cele de la rând au fost scrise înainte să termine răspunsul: primesc ora la care pleacă, ca ordinea din conversație să rămână.
      const start = Math.max(Date.now(), lot ? (inainte.at(-1)?.at ?? 0) + lot.length : 0);
      const trimise = ale(start);
      const messages: Msg[] = [...inainte, ...trimise];
      const history = toHistory(messages);
      if (imgs?.length) history[history.length - 1] = { role: "user", content: trimise.length > 1 ? history[history.length - 1].content : content, images: imgs.map((p) => p.full) };
      const mesaje = trimise.length > 1 ? trimise.map((m) => ({ content: m.voce != null && !m.images?.length ? `(vocal) ${m.content}` : m.content, poze: m.images?.length ?? 0 })) : undefined;
      setState({ messages: [...messages, { role: "assistant", content: "", at: start }], nextCheckAt: null, unanswered: 0, note: null });
      // Serverul numără pozele când le primește, nu când termină de răspuns.
      const pozele = imgs?.length ?? 0;
      const numara = (n: number) => pozele && setPozeInfo((x) => (x ? { ...x, folosite: Math.max(0, x.folosite + n) } : x));
      numara(pozele);

      const update = (patch: Partial<Msg>) =>
        setState((s) => {
          const all = [...s.messages];
          all[all.length - 1] = { ...all[all.length - 1], ...patch };
          return { ...s, messages: all };
        });

      const t0 = performance.now();
      let ttft: number | undefined;
      let reply = "";
      let ultimaAfisare = 0;
      const controller = new AbortController();
      abort.current = controller;
      try {
        await acordAjuns();
        const res = await fetch("/api/fulger", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ history, mesaje, fast: true, profile: profileRef.current, conv: convRef.current, varianta: variantaAcum(), mail: 1, aici: { ...(native.current ? {} : { unde: "site" }), notif: pushOnRef.current, tema: TEME.find((t) => t.id === temaCurenta())?.nume } }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const t = await res.text();
          if (res.status === 409) acordRefuzat();
          throw new Error(t === "DEMO_GATA" ? "Ai folosit cele 3 mesaje din demo. Hai la pasul 2: sună-l pe Fulger." : t || "Ceva n-a mers.");
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let rest = "";
        const pasi: string[] = [];
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          // Pașii vin între două semne \u0001 (ex. „gmail_cauta”); restul e textul răspunsului.
          rest += decoder.decode(value, { stream: true });
          for (;;) {
            const a = rest.indexOf("\u0001");
            if (a < 0) {
              reply += rest;
              rest = "";
              break;
            }
            reply += rest.slice(0, a);
            const b = rest.indexOf("\u0001", a + 1);
            if (b < 0) {
              rest = rest.slice(a);
              break;
            }
            const u = rest.slice(a + 1, b);
            if (u && pasi.at(-1) !== u) pasi.push(u);
            rest = rest.slice(b + 1);
            update({ pasi: [...pasi] });
          }
          if (ttft === undefined && reply.length) {
            ttft = performance.now() - t0;
            if (reply.indexOf(ERROR_MARK) < 0) void vibreaza("raspuns");
          }
          const err = reply.indexOf(ERROR_MARK);
          if (err >= 0) {
            void vibreaza("eroare");
            update({ content: reply.slice(err + 1) || "Ceva n-a mers.", error: true });
            reply = "";
            break;
          }
          const acum = performance.now();
          if (acum - ultimaAfisare > 60) {
            ultimaAfisare = acum;
            update({ content: reply, ttft });
          }
        }
        if (reply) update({ content: reply, ttft, total: performance.now() - t0, at: Date.now() });
        // la o eroare serverul le dă înapoi: numărul adevărat îl știe el
        if (pozele) void loadPozeInfo();
      } catch (e) {
        if (controller.signal.aborted) update({ content: reply || "(oprit)", total: performance.now() - t0 });
        else if (e instanceof TypeError && !reply) {
          // A picat internetul: mesajul rămâne și pleacă singur când revine.
          // Ce stătea la rând îl așteaptă și el, după el.
          const laRand = randRef.current;
          setRand((r) => r.filter((x) => !laRand.includes(x)));
          numara(-pozele);
          asteaptaNet(inainte, [...deTrimis, ...laRand]);
        } else {
          void vibreaza("eroare");
          update({ content: e instanceof Error ? e.message : "Ceva n-a mers.", error: true });
          if (pozele) void loadPozeInfo();
        }
      } finally {
        abort.current = null;
        busy.current = false;
        setStreaming(false);
        if (demoRef.current) void reloadDemo();
        // serverul trece costul la câteva clipe după ce termină; de aici cresc inelul și avertizările de la 50% și 90%
        else setTimeout(() => improspateaza(true), 2500);
        setState((s) => ({ ...s, nextCheckAt: patience > 0 ? Date.now() + patience * 1000 : null }));
      }
    },
    [patience, acordRefuzat, acordAjuns, loadPozeInfo],
  );

  // A terminat de răspuns (sau de gândit): pleacă ce s-a strâns la rând. Un mesaj pleacă singur, mai multe pleacă împreună.
  useEffect(() => {
    // Cu altele care așteaptă internetul, le lasă pe ele întâi (vezi trimiteCoada).
    if (streaming || thinking || !rand.length || busy.current || coada.current || !poateAI.current) return;
    const lot = odata(rand);
    setRand((r) => r.slice(lot.length));
    const u = caUnul(lot);
    void send(u.text, undefined, u.imgs, u.voce, lot);
  }, [rand, streaming, thinking, send, acordAI.poate, inCoada]);
  /** „Scoate”: mesajul de la rând nu mai pleacă; textul se întoarce în câmpul de scris, dacă e gol. */
  const scoateDinRand = (r: LaRand) => {
    setRand((l) => l.filter((x) => x.at !== r.at));
    if (!inputRef.current.trim() && r.voce == null) setInput(r.content);
    if (r.imgs?.length && !attach.length) setAttach(r.imgs);
    void vibreaza("tick");
  };

  // Revine internetul: trimitem ce a scris omul între timp. Reîncercăm și din 8 în 8 secunde.
  useEffect(() => {
    const trimiteCoada = () => {
      const c = coada.current;
      if (!c || busy.current || navigator.onLine === false || !poateAI.current) return;
      coada.current = null;
      setInCoada(false);
      const lot = odata(c);
      if (c.length > lot.length) setRand((r) => [...c.slice(lot.length), ...r]);
      const u = caUnul(lot);
      void send(u.text, undefined, u.imgs, u.voce, lot);
    };
    window.addEventListener("online", trimiteCoada);
    const t = setInterval(trimiteCoada, 8000);
    return () => {
      window.removeEventListener("online", trimiteCoada);
      clearInterval(t);
    };
  }, [send]);

  const pickPoze = async (files: FileList | File[] | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name));
    if (!list.length) return;
    setPozeNote("");
    let loc = POZE_PE_MESAJ - attach.length;
    if (pozeInfo?.limita != null) {
      // și cele care stau la rând sau așteaptă internetul: serverul nu le-a numărat încă
      const ramase = pozeInfo.limita - pozeInfo.folosite - cuPoze(randRef.current) - cuPoze(stateRef.current.messages.filter((m) => m.asteapta)) - attach.length;
      if (ramase <= 0) {
        setPozeNote(
          pozeInfo.limita < 30
            ? `Azi ai trimis toate cele ${pozeInfo.limita} poze. Cu Fulger Pro poți trimite 30 pe zi.`
            : `Azi ai trimis toate cele ${pozeInfo.limita} poze. De la miezul nopții poți iar.`,
        );
        return;
      }
      loc = Math.min(loc, ramase);
    }
    if (loc <= 0) return setPozeNote(`Cel mult ${POZE_PE_MESAJ} poze într-un mesaj.`);
    const take = list.slice(0, loc);
    if (list.length > take.length) setPozeNote(`Am luat doar ${pozeText(take.length)}.`);
    try {
      const out = await Promise.all(take.map(async (f) => ({ full: await shrink(f, 1568, 0.82), thumb: await shrink(f, 560, 0.72) })));
      setAttach((a) => [...a, ...out].slice(0, POZE_PE_MESAJ));
    } catch {
      setPozeNote("N-am putut deschide poza. Încearcă alta.");
    }
  };

  // ---- Mesaje vocale ----
  const opresteVocal = (anuleaza: boolean) => {
    const r = recRef.current;
    if (!r) return;
    r.anulat = anuleaza;
    recRef.current = null;
    setRec(null);
    if (r.mr.state !== "inactive") r.mr.stop();
    else r.stream.getTracks().forEach((t) => t.stop());
  };
  const gataVocal = async (r: { mr: MediaRecorder; parts: Blob[]; start: number; anulat: boolean }) => {
    if (r.anulat) return;
    const sec = Math.max(1, Math.round((Date.now() - r.start) / 1000));
    const tip = r.mr.mimeType || r.parts[0]?.type || "audio/webm";
    const blob = new Blob(r.parts, { type: tip });
    if (Date.now() - r.start < 700 || !blob.size) return setPozeNote("Prea scurt. Apasă pe microfon, vorbește, apoi trimite.");
    setAscult(true);
    try {
      await acordAjuns();
      const res = await fetch("/api/fulger/vocal", { method: "POST", headers: { "content-type": tip, "x-durata": String(sec) }, body: blob });
      const d = (await res.json().catch(() => null)) as { text?: string; eroare?: string } | null;
      if (res.status === 409) acordRefuzat();
      if (!res.ok || !d?.text) throw new Error(d?.eroare || "Nu am putut înțelege mesajul vocal. Mai încearcă.");
      setAscult(false);
      void send(d.text, undefined, undefined, sec);
    } catch (e) {
      setAscult(false);
      setPozeNote(e instanceof Error ? e.message : "Nu a mers. Mai încearcă.");
    }
  };
  const incepeVocal = async () => {
    if (recRef.current || ascult || (demo && busy.current)) return;
    if (!poateAI.current) return acordAI.acord === false ? acordAI.dinNou() : undefined;
    setPozeNote("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      return setPozeNote("Pe telefonul ăsta nu pot înregistra aici. Încearcă din aplicația Fulger.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      return setPozeNote("Ca să-mi trimiți vocale, lasă-mă să folosesc microfonul, din setările telefonului.");
    }
    const fel = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported?.(t));
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(stream, fel ? { mimeType: fel, audioBitsPerSecond: 48_000 } : undefined);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      return setPozeNote("Nu pot porni înregistrarea. Mai încearcă.");
    }
    const r = { mr, stream, parts: [] as Blob[], start: Date.now(), anulat: false };
    mr.ondataavailable = (e) => {
      if (e.data.size) r.parts.push(e.data);
    };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      void gataVocal(r);
    };
    recRef.current = r;
    mr.start(1000);
    setRecSec(0);
    setRec(r.start);
    void vibreaza("tick");
  };
  useEffect(() => {
    if (rec == null) return;
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - rec) / 1000);
      setRecSec(s);
      if (s >= 180) opresteVocal(false); // cel mult 3 minute
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec]);
  // Dacă ieși din aplicație în timp ce înregistrezi, înregistrarea se anulează (nu rămâne microfonul pornit).
  useEffect(() => {
    const ascuns = () => document.visibilityState === "hidden" && opresteVocal(true);
    document.addEventListener("visibilitychange", ascuns);
    return () => {
      document.removeEventListener("visibilitychange", ascuns);
      opresteVocal(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Pune întrebarea provocării ca mesaj de la Fulger și deschide tastatura. */
  const startProvocare = (p: Provocare) => {
    setProvActiva(p);
    setState((s) => ({ ...s, messages: [...s.messages, { role: "assistant", content: p.q, at: Date.now(), nudge: true }] }));
    setTimeout(() => document.querySelector<HTMLTextAreaElement>("textarea")?.focus(), 120);
  };

  const submit = () => {
    if ((!input.trim() && !attach.length) || (demo && (busy.current || thinking))) return;
    if (!acordAI.poate) return acordAI.acord === false ? acordAI.dinNou() : undefined;
    if (provActiva && input.trim()) {
      const p = provActiva;
      setProvActiva(null);
      void trimiteLeg({ fac: "raspuns", id: p.id, text: input.trim() }).then((d) => {
        if (!d) return;
        setLeg(d);
        setLegToast(d);
        setTimeout(() => setLegToast(null), 3800);
        if (d.nivel > d.nivelVazut) setTimeout(() => setNivelNou(d), 2600);
      });
    }
    const a = attach;
    setAttach([]);
    setPozeNote("");
    void send(input, undefined, a);
  };

  const check = useCallback(async () => {
    const s = stateRef.current;
    if (busy.current || !s.nextCheckAt || !poateAI.current) return;
    // Dacă tocmai scrii ceva, nu te întrerupe.
    if (inputRef.current.trim()) {
      setState((x) => ({ ...x, nextCheckAt: Date.now() + 30_000 }));
      return;
    }
    const history = toHistory(s.messages);
    if (!history.some((m) => m.role === "user")) return;
    // Ce s-a gândit dinainte (aplicația nativă): aplică tot ce era de trimis până acum.
    const a = ahead.current;
    if (a?.key === aheadKey(s) && a.steps[0] && a.steps[0].at <= Date.now()) {
      let x = s;
      for (const st of a.steps) if (st.at <= Date.now()) x = applyDecision(x, st.d, st.at);
      if (!document.hidden && a.steps.some((st) => st.at <= Date.now() && st.d.scrie)) void vibreaza("singur");
      setState(x);
      return;
    }
    busy.current = true;
    setThinking(true);
    const lastUser = [...s.messages].reverse().find((m) => m.role === "user");
    const minutesAway = lastUser ? (Date.now() - lastUser.at) / 60000 : 0;
    try {
      const d: Decision | { error: string } = await fetch("/api/fulger/nudge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ history, minutesAway, unanswered: s.unanswered, profile: profileRef.current, conv: convRef.current }),
      }).then((r) => r.json());
      if ("error" in d) throw new Error(d.error);
      // Intră în chat și dacă a scris între timp: serverul l-a salvat deja. Mesajul care stă la rând pleacă imediat după.
      const now = Date.now();
      setState((x) => applyDecision(x, d, now));
      if (d.scrie && !document.hidden) void vibreaza("singur");
      if (d.scrie && document.hidden) {
        unseen.current += 1;
        document.title = `(${unseen.current}) ${TITLE}`;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
          if (reg) void reg.showNotification(TITLE, { body: d.mesaj, tag: "fulger", icon: "/fulger-192.png" });
          else {
            try {
              new Notification(TITLE, { body: d.mesaj, tag: "fulger" });
            } catch {}
          }
        }
      }
    } catch (e) {
      setState((x) => ({
        ...x,
        nextCheckAt: Date.now() + 5 * 60_000,
        note: `N-a putut decide acum (${e instanceof Error ? e.message : "eroare"}). Reîncearcă în 5 minute.`,
      }));
    } finally {
      busy.current = false;
      setThinking(false);
    }
  }, []);

  // Bucla care „nu uită de tine”: verifică des dacă a venit momentul.
  // (Când aplicația e în fundal, browserul o rulează cel mult o dată pe minut.)
  useEffect(() => {
    if (!loaded) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      const at = stateRef.current.nextCheckAt;
      // Cât ești plecat și serverul se ocupă, bucla de aici stă.
      if (document.hidden && planned.current) return;
      if (at && Date.now() >= at) void check();
    }, 2000);
    return () => clearInterval(id);
  }, [loaded, check]);

  /** Chogni salvat: mesajele singure pornesc sau se opresc de acum. */
  function chogniSaved(v: ChogniForm) {
    setChogni(v);
    localStorage.setItem(CHOGNI_KEY, JSON.stringify(v));
    const sec = v.on ? v.tacere : 0;
    if (!sec && planned.current) {
      planned.current = false;
      fetch("/api/fulger/plan", { method: "POST", headers: { "content-type": "application/json" }, body: '{"cancel":true}' }).catch(() => {});
    }
    setState((s) => {
      if (!s.messages.length) return s;
      const lastAt = s.messages.at(-1)!.at;
      return { ...s, nextCheckAt: sec > 0 && s.unanswered < MAX_UNANSWERED ? Math.max(Date.now(), lastAt + sec * 1000) : null };
    });
  }

  /** Lasă în conversația lui un rând de la Fulger (ex. „Te-am sunat”). */
  function leaveNote(c: ConvId, text: string) {
    const m: Msg = { role: "assistant", content: text, at: Date.now(), nudge: true };
    if (c === convRef.current) return setState((x) => ({ ...x, messages: [...x.messages, m] }));
    if (!convsRef.current.includes(c)) return;
    const st = readState(c);
    localStorage.setItem(stateKey(c), JSON.stringify({ ...st, messages: [...st.messages, m] }));
    setUnread(c);
  }

  // --- Demo-ul gratuit ---
  async function reloadDemo() {
    const d = await fetch("/api/cont/demo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (d?.demo) setDemo({ mesaje: d.mesaje, apeluri: d.apeluri, pas: d.pas, max: d.max });
  }
  function pasDemo(pas: number) {
    setDemo((x) => (x ? { ...x, pas: Math.max(x.pas, pas) } : x));
    void fetch("/api/cont/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pas }) }).catch(() => {});
  }
  function demoSuna() {
    if (!acordAI.poate) return acordAI.dinNou();
    pasDemo(2);
    setDemoCall("om");
    setCallMotiv(undefined);
    setCalling(true);
  }
  function demoTeSunaAcum() {
    if (!acordAI.poate) return acordAI.dinNou();
    setDemoVede(null);
    const ultim = [...stateRef.current.messages].reverse().find((m) => m.role === "user" && m.content.trim())?.content.trim() ?? "";
    const scurt = ultim.length > 80 ? `${ultim.slice(0, 80).trim()}…` : ultim;
    const motiv = scurt ? `Mi-ai scris mai devreme: «${scurt}». M-am gândit la asta.` : "M-am trezit singur și m-am gândit la ce am vorbit.";
    setTimeout(() => {
      demoTeSuna.current = true;
      setIncoming({ motiv, conv: convRef.current, at: Date.now() });
    }, 2500);
  }
  function demoGataTot() {
    demoTeSuna.current = false;
    pasDemo(4);
    setDemoVede("final");
  }
  // Turul pornește după animația de intrare (fulgerul și meniul), apoi continuă de unde a rămas.
  const demoPas = demo?.pas ?? -1;
  const demoTerminat = !!demo && demo.mesaje >= demo.max.mesaje && (demo.pas >= 3 || demo.apeluri >= demo.max.apeluri);
  useEffect(() => {
    if (!loaded || demoPas < 0) return;
    if (demoPas === 0) setDemoVede("start");
    if (demoPas === 3) setDemoVede((v) => v ?? "chogni");
  }, [loaded, demoPas]);

  function answer(a: Apel) {
    if (a.conv !== convRef.current && convsRef.current.includes(a.conv)) switchConv(a.conv);
    setIncoming(null);
    setCallMotiv(a.motiv);
    setCalling(true);
  }

  // Un apel de la el: dacă e proaspăt sună, dacă l-ai respins sau a trecut, rămâne în chat „Te-am sunat”.
  ringRef.current = (a: Apel) => {
    if (calling || incoming) return;
    if (a.respins || Date.now() - a.at > 120_000) return leaveNote(a.conv, `Te-am sunat: ${a.motiv}`);
    setAlege(false); // ecranul de apel intră sub foaie
    if (a.raspunde) return answer(a);
    setIncoming(a);
  };
  useEffect(() => {
    if (!loaded) return;
    const q = new URLSearchParams(location.search);
    const a = toApel({ apel: q.get("apel"), conv: q.get("conv"), at: q.get("at"), raspunde: q.get("raspunde") === "1", respins: q.get("respins") === "1" });
    if (!a) return;
    history.replaceState(null, "", location.pathname);
    void caches?.open("fulger-apel").then((c) => c.delete(`/apel/${a.at}`)).catch(() => {});
    ringRef.current(a);
  }, [loaded]);

  function switchConv(c: ConvId) {
    if (busy.current || c === convRef.current) return;
    void vibreaza("gest");
    abort.current?.abort();
    ahead.current = null;
    lasaConv();
    convRef.current = c;
    setConv(c);
    deschide(c);
    if (unread === c) setUnread(null);
    setSearching(false);
    setMenu(false);
  }

  function newConv() {
    if (busy.current || convsRef.current.length >= maxConv(pro)) return;
    sunetPocnet();
    const id = CONV_IDS.find((x) => !convsRef.current.includes(x));
    if (!id) return;
    lasaConv();
    localStorage.removeItem(stateKey(id));
    ahead.current = null;
    convRef.current = id;
    setConvs([...convsRef.current, id]);
    setConv(id);
    deschide(null);
    setMenu(false);
  }

  /** Șterge conversația de tot: din telefon și din memoria de pe server. */
  function removeConv(c: ConvId) {
    if (busy.current) return;
    void fetch("/api/fulger/conversatie", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ conv: c }) })
      .then((r) => r.json())
      .then((d) => {
        // ștergerea asta e a noastră: nu mai golim încă o dată ce scrii de acum
        if (typeof d?.sters === "number") localStorage.setItem(WIPED_KEY, JSON.stringify({ ...readWiped(), [c]: d.sters }));
      })
      .catch(() => {});
    planned.current = false;
    ahead.current = null;
    localStorage.removeItem(stateKey(c));
    mailuri.sterge(c);
    const rest = convsRef.current.filter((x) => x !== c);
    const next: ConvId = rest[0] ?? "main";
    if (unread === c) setUnread(null);
    setConvs(rest.length ? rest : ["main"]);
    if (c === convRef.current || !rest.length) {
      convRef.current = next;
      setConv(next);
      deschide(rest.length ? next : null);
    }
    // Chogni citea sau scria în ea: trece pe ce a rămas
    if (chogni.conv === c || chogni.scrieIn === c) {
      const v: ChogniForm = { ...chogni, conv: "", scrieIn: next };
      chogniSaved(v);
      void fetch("/api/fulger/chogni", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(v) }).catch(() => {});
    }
  }

  async function toggleNotify() {
    if (notify === "unsupported" || notify === "install" || notify === "server" || notify === "update") return;
    const n = native.current;
    if (n) {
      if (pushOn) {
        localStorage.setItem(NATIVE_NOTIF_KEY, "0");
        setPushOn(false);
        void n.cancel({ notifications: NOTIF_IDS.map((id) => ({ id })) }).catch(() => {});
        return;
      }
      const p = await n.requestPermissions().catch(() => ({ display: "denied" }));
      if (p.display !== "granted") return setNotify(p.display === "denied" ? "denied" : "off");
      localStorage.setItem(NATIVE_NOTIF_KEY, "1");
      setPushOn(true);
      void fcmPlugin.current?.register().catch(() => {});
      return;
    }
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    if (pushOn) {
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      setPushOn(false);
      return;
    }
    const perm = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (perm !== "granted") {
      setNotify(perm === "denied" ? "denied" : "off");
      return;
    }
    try {
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey.current! });
      setPushOn(true);
      // Serverul află pe loc de browserul ăsta: și pentru Chogni, mementouri, mailuri și apeluri, nu doar după ce salvezi ceva la Chogni.
      void fetch("/api/fulger/chogni", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON() }) }).catch(() => {});
    } catch {
      setNotify("unsupported");
    }
  }

  /** Acordul pentru îmbunătățirea Fulger: null = neîntrebat; „cere” ține nota care așteaptă răspunsul. */
  const [acordAntrenare, setAcordAntrenare] = useState<boolean | null | undefined>(undefined);
  const [cereAcord, setCereAcord] = useState<{ i: number; nota: 1 | -1 } | null>(null);
  useEffect(() => {
    fetch("/api/fulger/antrenare")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAcordAntrenare(d ? d.acord : null))
      .catch(() => setAcordAntrenare(null));
  }, []);

  function trimiteNota(i: number, nota: 1 | -1) {
    const m = state.messages[i];
    if (!m || m.role !== "assistant") return;
    const before = state.messages.slice(0, i).filter((x) => !x.call && !x.error && x.content);
    const intrebare = [...before].reverse().find((x) => x.role === "user")?.content ?? "";
    setState((x) => ({ ...x, messages: x.messages.map((y, k) => (k === i ? { ...y, nota: y.nota === nota ? undefined : nota } : y)) }));
    if (m.nota === nota) return; // a doua apăsare doar o scoate
    void fetch("/api/fulger/antrenare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nota, intrebare, raspuns: m.content, context: before.slice(-6).map((x) => ({ role: x.role, content: x.content })), casuta: [m, ...before.slice(-6)].some(dinCasuta) }),
    }).catch(() => {});
  }

  function noteaza(i: number, nota: 1 | -1) {
    if (acordAntrenare === null) return setCereAcord({ i, nota });
    trimiteNota(i, nota);
  }

  async function alegeAcord(da: boolean) {
    const c = cereAcord;
    setCereAcord(null);
    setAcordAntrenare(da);
    await fetch("/api/fulger/antrenare", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: da }) }).catch(() => {});
    if (c) trimiteNota(c.i, c.nota);
  }

  /** Trimite din nou mesajul la care a dat eroare (sau tot ce plecase odată cu el). Ce ați vorbit după rămâne: el vine la final. */
  function retry(index: number) {
    const msgs = stateRef.current.messages;
    if (msgs[index - 1]?.role !== "user") return;
    let de = index - 1;
    while (de > 0 && msgs[de].legat && msgs[de - 1].role === "user") de--;
    const lot = msgs.slice(de, index).map(deTrimisDin);
    const u = caUnul(lot);
    void send(u.text, [...msgs.slice(0, de), ...msgs.slice(index + 1)], u.imgs, u.voce, lot);
  }

  const dust = useMemo(() => {
    const n = rng(3);
    return Array.from({ length: 40 }, () => {
      const left = n() * 100, top = n() * 100, s = 1 + n() * 2.5, c = n() > 0.7 ? LIME : "#FFFFFF";
      const o = 0.15 + n() * 0.45, mx = (n() - 0.5) * 90, my = -40 - n() * 140, t = 6 + n() * 8, d = -n() * 10;
      return {
        left: `${left.toFixed(1)}%`, top: `${top.toFixed(1)}%`, width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`, background: c,
        "--o": o.toFixed(2), "--mx": `${mx.toFixed(0)}px`, "--my": `${my.toFixed(0)}px`, "--t": `${t.toFixed(1)}s`, "--d": `${d.toFixed(1)}s`,
      } as Vars;
    });
  }, []);

  const msgs = state.messages;
  const last = msgs.at(-1);
  const waiting = streaming && last?.role === "assistant" && !last.content;
  const empty = loaded && msgs.length === 0;
  useEffect(() => {
    if (!account || demo) return;
    let viu = true;
    const local = !!(localStorage.getItem(TUR_KEY) || localStorage.getItem(TUR_KEY + "-admin"));
    fetch("/api/fulger/tur")
      .then((r) => (r.ok ? r.json() : { vazut: null }))
      .then((d: { vazut: boolean | null }) => {
        if (!viu) return;
        // fără bază de date ne bazăm pe telefon; dacă l-a văzut deja aici, îl trecem și pe cont
        if (d.vazut === null) return setTurVazut(local);
        if (!d.vazut && local) void fetch("/api/fulger/tur", { method: "POST" }).catch(() => {});
        setTurVazut(d.vazut || local);
      })
      .catch(() => viu && setTurVazut(local));
    return () => {
      viu = false;
    };
  }, [account, demo]);

  // Cât te știe Fulger: o dată la intrare (și după ce închizi Nucleu memorie). Duminică seara se deschide rezumatul.
  useEffect(() => {
    if (!account || demo) return;
    let viu = true;
    void incarcaLeg().then((d) => {
      if (!viu || !d) return;
      setLeg(d);
      if (d.rezumat && !tur) setTimeout(() => viu && setRezumatDeschis(true), 1800);
    });
    return () => {
      viu = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account, demo]);
  useEffect(() => {
    if (tur || !loaded || !account || demo || menu || alege || page || calling || incoming || !acordAI.poate) return;
    const force = new URLSearchParams(location.search).has("tur");
    // doar la prima logare: contul n-a văzut turul și chatul e gol (pe admin, o dată, chiar cu conversații)
    if (!force && (turVazut !== false || !(empty || admin))) return;
    const t = setTimeout(() => setTur("intreaba"), force ? 1500 : 2600);
    return () => clearTimeout(t);
  }, [tur, loaded, account, admin, demo, menu, alege, page, calling, incoming, empty, turVazut, acordAI.poate]);
  // Avertizările 3D (50%, 90%, final; pe zi și pe lună): când a terminat de scris și nu e nimic altceva deschis sau început.
  const [avert, setAvert] = useState<Avertizare3D | null>(null);
  const poateAvert =
    loaded && !avert && !blocat && !demo && !tur && !menu && !alege && !page && !calling && !incoming && !streaming && !nivelNou && !rezumatDeschis && !zoom && !cereAcord && !input.trim() && attach.length === 0 && acordAI.poate && areAvertizare(consum);
  useEffect(() => {
    if (!poateAvert) return;
    const t = setTimeout(() => setAvert(iaAvertizarea(consum)), 900);
    return () => clearTimeout(t);
  }, [poateAvert, consum]);
  const gataAvert = useCallback(() => setAvert(null), []);
  /** La deschidere, cu chatul gol, bara de scris apare abia după fulger. */
  const firstEmpty = useRef<boolean | null>(null);
  if (loaded && firstEmpty.current === null) firstEmpty.current = msgs.length === 0;
  const deschideAlegerea = () => {
    void vibreaza("gest");
    setAlege(true);
  };
  /** Meniul: pe telefon se deschide din stânga, pe calculator stă mereu lângă chat. */
  const menuProps = {
    onOpen: openPage,
    convs: convs.map((c) => ({
      id: c,
      title: titleOf(c === conv ? msgs : readState(c).messages),
      active: c === conv,
      unread: unread === c,
    })),
    onSwitch: switchConv,
    onNewConv: convs.length < maxConv(pro) && !streaming ? newConv : null,
    onDelete: removeConv,
    busy: streaming,
    account,
    pro,
    chogni: chogni.on ? (chogni.mod === "ora" ? `pornit · ${chogni.ora}` : `pornit · ${chogni.ore} h`) : null,
  };

  return (
    <div ref={appRef} className="fg-app fixed inset-0 flex justify-center bg-[#0B0B0A]">
      {blocat && <EcranLacat onGata={deblocat} />}
      {avert && !blocat && <Avertizare a={avert} onGata={gataAvert} />}
      <div key={demoAscuns ? "demo" : "app"} className={`relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-[#0E0E0D] font-sans text-[#F4F4F1] lg:max-w-none lg:flex-row ${demoAscuns ? "invisible" : ""}`}>
        {loaded && <Menu {...menuProps} docked current={page} onClose={noop} />}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {dust.map((style, i) => (
            <span key={i} className="fg-dust" style={style} />
          ))}
        </div>

        {/* Antet: arată ca un contact, nu ca un produs. */}
        <header className={`${!loaded ? "opacity-0 " : firstEmpty.current ? "fg-intro " : ""}relative z-10 flex items-center border-b border-[#222220] bg-[#0E0E0D] pt-[max(12px,env(safe-area-inset-top))] pb-3 pl-1.5 lg:pl-5 ${varianta && !empty ? "gap-1.5 pr-2.5 max-[389px]:flex-wrap max-[374px]:gap-0.5" : "gap-2 pr-4"}`}>
          <button
            onClick={() => {
              void vibreaza("gest");
              setMenu(true);
            }}
            aria-label="Meniu"
            className="relative grid size-11 shrink-0 lg:hidden place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)]"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
            {unread && <span aria-label="Mesaj nou în cealaltă conversație" className="absolute top-2 right-2 size-2.5 rounded-full bg-[color:var(--fg-acc)] ring-2 ring-[#0E0E0D]" />}
          </button>
          {consum && varianta && (empty ? <ButonVarianta d={consum} v={varianta} deschis={alege} onOpen={deschideAlegerea} /> : <AntetVarianta d={consum} v={varianta} scrie={streaming} deschis={alege} onOpen={deschideAlegerea} />)}
          {!empty && !varianta && (
            <>
              <Avatar size={42} />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] leading-tight font-semibold">Fulger</p>
                <p className="text-[13px] leading-snug text-[#A3A39C]" aria-live="polite">
                  {streaming ? "scrie…" : "activ acum"}
                </p>
              </div>
            </>
          )}
          {gift > 0 &&
            (varianta && !empty ? (
              // pe ecrane înguste ceasul stă pe rândul lui: altfel n-ar mai încăpea pe care ești
              <div className="contents max-[389px]:order-last max-[389px]:flex max-[389px]:w-full max-[389px]:pt-1.5 max-[389px]:pr-1.5">
                <Cadou until={gift} />
              </div>
            ) : (
              <Cadou until={gift} />
            ))}
          {!empty && (
            <button
              onClick={() => setSearching(true)}
              aria-label="Caută în conversație"
              className={`${gift > 0 ? "" : "ml-auto "}grid size-11 shrink-0 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)]`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="6.5" />
                <path d="m20 20-4.2-4.2" />
              </svg>
            </button>
          )}
          <button
            onClick={() => (demo ? demoSuna() : acordAI.poate ? setCalling(true) : acordAI.dinNou())}
            disabled={streaming || (!!demo && (demo.pas >= 3 || demo.mesaje < demo.max.mesaje || demo.apeluri >= demo.max.apeluri))}
            aria-label="Sună-l pe Fulger"
            className={`${gift > 0 || !empty ? "" : "ml-auto "}grid size-11 shrink-0 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[color:var(--fg-acc)] disabled:opacity-40`}
          >
            <CallIcon name="phone" size={21} />
          </button>
        </header>
        {(!online || inCoada) && loaded && (
          <div role="status" className="fg-offline relative z-10 mx-3 mt-2 flex items-center gap-2.5 rounded-[14px] border border-[#4A3A1C] bg-[#241C10] px-3 py-2.5 text-[13.5px] leading-snug text-[#F2D9A8]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0">
              <path className="fg-offline-arc" d="M2 8.5a15 15 0 0 1 20 0" />
              <path className="fg-offline-arc" style={{ animationDelay: ".25s" }} d="M5.5 12a10 10 0 0 1 13 0" />
              <path className="fg-offline-arc" style={{ animationDelay: ".5s" }} d="M9 15.5a5 5 0 0 1 6 0" />
              <path d="M3 3l18 18" />
            </svg>
            {online ? "Revine internetul. Trimit ce ai scris." : "Fără internet. Ce scrii pleacă singur când revine."}
          </div>
        )}

        {demo && loaded && <DemoBar demo={demo} onPlata={() => location.assign("/plata?alege=1")} />}
        <Install />
        {isNative && <AppUpdate minApp={minApp} missing={notify === "update"} latest={latest} />}
        {siteNou !== null && (
          <div role="status" className="fg-up relative z-10 mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-[color:var(--fg-acc)]/35 bg-[#171716] p-3.5">
            <p className="flex-1 text-[14px] leading-snug">
              <span className="font-semibold">E o versiune nouă{siteNou ? ` (v${siteNou})` : ""}.</span>{" "}
              <span className="text-[#A3A39C]">Chatul rămâne.</span>
            </p>
            <button
              onClick={() => {
                sessionStorage.setItem("fulger-actualizat", siteNou);
                location.reload();
              }}
              className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D]"
            >
              Reîncarcă
            </button>
          </div>
        )}
        {bunVenit && (
          <div role="status" className="fg-up pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+72px)] z-30 flex justify-center px-4">
            <span className="rounded-full border border-[color:var(--fg-acc)]/35 bg-[#171716] px-4 py-2 text-[14px] font-medium shadow-lg">
              Bine ai venit! Contul tău e deschis.
            </span>
          </div>
        )}
        {actualizat !== null && (
          <div role="status" className="fg-up pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+72px)] z-30 flex justify-center">
            <span className="rounded-full border border-[color:var(--fg-acc)]/35 bg-[#171716] px-3.5 py-2 text-[13px] font-medium shadow-lg">
              <svg width="12" height="12" viewBox="0 0 24 24" className="mr-1 inline -translate-y-px" aria-hidden>
                <path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" style={{ fill: "var(--fg-acc)" }} />
              </svg>
              Fulger s-a actualizat{actualizat ? ` la v${actualizat}` : ""}
            </span>
          </div>
        )}

        {leg?.azi && !provActiva && !demo && !tur && loaded && (
          <ProvocareCard
            p={leg.azi}
            serie={leg.serie}
            puncte={leg.puncte}
            onRaspunde={() => startProvocare(leg.azi!)}
            onAscunde={() => {
              setLeg((l) => (l ? { ...l, azi: null } : l));
              void trimiteLeg({ fac: "ascunde" });
            }}
          />
        )}
        {legToast && <LegToast pct={legToast.pct} serie={legToast.serie} />}
        {nivelNou && (
          <NivelNou
            leg={nivelNou}
            onGata={() => {
              const n = nivelNou.nivel;
              setNivelNou(null);
              void trimiteLeg({ fac: "nivel", nivel: n }).then((d) => d && setLeg(d));
            }}
          />
        )}
        {rezumatDeschis && leg?.rezumat && (
          <RezumatDuminica
            r={leg.rezumat}
            onClose={() => {
              setRezumatDeschis(false);
              setLeg((l) => (l ? { ...l, rezumat: null } : l));
              void trimiteLeg({ fac: "rezumat" });
            }}
          />
        )}
        {empty ? (
          <Welcome />
        ) : (
          <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pt-4 pb-2" aria-live="polite">
            <div className="mx-auto flex min-h-full w-full max-w-[780px] flex-col justify-end gap-1">
              {msgs.map((m, i) => {
                const prev = msgs[i - 1], next = msgs[i + 1];
                const mine = m.role === "user";
                const first = !prev || prev.role !== m.role || !!prev.nudge !== !!m.nudge;
                const lastOfGroup = !next || next.role !== m.role || !!next.nudge !== !!m.nudge;
                const newBlock = m.nudge && !prev?.nudge;
                if (!mine && !m.content && !m.error) return null; // bulele goale = punctele de mai jos (cu pașii, dacă sunt)
                if (m.call) return <CallCard key={i} call={m.call} onAgain={() => (acordAI.poate ? setCalling(true) : acordAI.dinNou())} />;
                const b = mine || m.error ? null : desparteMail(postareCaText(m.content));
                const radius = mine ? `20px ${first ? 20 : 6}px 6px 20px` : `${first ? 20 : 6}px 20px 20px 6px`;
                return (
                  <div key={i} id={`fg-m-${i}`} className={`fg-in flex flex-col ${mine ? "items-end" : "items-start"} ${first && i > 0 ? "mt-1.5" : ""}`}>
                    {newBlock && <Divider label={`Mesaje noi · ${clock(m.at)}`} />}
                    {!mine && !!m.pasi?.length && <Pasi pasi={m.pasi} lucreaza={false} />}
                    {(!b || b.text || !b.mailuri.length) && (
                    <div
                      style={{ borderRadius: radius }}
                      className={`max-w-[80%] px-3.5 py-2.5 text-[15px] leading-[1.45] transition-shadow duration-500 ${flash === i ? "shadow-[0_0_0_3px_var(--fg-acc)]" : ""} ${
                        mine
                          ? "bg-[color:var(--fg-acc)] font-medium text-[#0E0E0D]"
                          : m.error
                            ? "border border-[#4A2A25] bg-[#1E1E1D] text-[#FF9C8F]"
                            : m.nudge
                              ? "border border-[color:var(--fg-acc)]/35 bg-[#1E1E1D]"
                              : "bg-[#1E1E1D]"
                      }`}
                    >
                      {mine ? (
                        <CeAiScris m={m} onZoom={setZoom} />
                      ) : <div translate="no" className="fg-text space-y-1.5 break-words">{renderText(b ? b.text : m.content, { imageSrc: viaServer })}</div>}
                      {/* doar sub mesajele puse de aplicație: într-un răspuns obișnuit, eticheta ar putea veni dintr-un mail citat */}
                      {m.nudge && b?.raspunde && (
                        <button
                          type="button"
                          disabled={streaming}
                          onClick={() => {
                            if (!acordAI.poate) return acordAI.acord === false ? acordAI.dinNou() : undefined;
                            void send(cereRaspuns(b.raspunde!, limbaCookie() === "en"));
                          }}
                          className="mt-2 mb-0.5 min-h-11 rounded-full bg-[color:color-mix(in_srgb,var(--fg-acc)_16%,#0E0E0D)] px-4 text-[15px] font-semibold text-[color:var(--fg-acc)] transition active:scale-[0.97] disabled:opacity-50"
                        >
                          Scrie-i un răspuns
                        </button>
                      )}
                    </div>
                    )}
                    {b?.mailuri.map((x, k) => (
                      // Cheia ține de conversație și de mail: ce scrii într-un card nu trece în altul, din altă conversație, și nu se pierde când se termină de scris răspunsul.
                      <div key={`${conv}:${k}:${x.gata ? idMail(x) : ""}`} className="my-1.5 w-full">
                        <CardMail bloc={x} conv={conv} onConexiuni={() => openPage("conexiuni")} />
                      </div>
                    ))}
                    {mine && m.asteapta && inCoada && (
                      <span className="fg-in mx-1.5 mt-1 mb-1.5 flex items-center gap-1 text-[11px] text-[#8A8A83]">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                          <circle cx="12" cy="12" r="9" />
                          <path className="fg-ceas" d="M12 7v5l3 2" />
                        </svg>
                        Așteaptă internetul
                      </span>
                    )}
                    {m.error && (
                      <button onClick={() => retry(i)} disabled={streaming} className="mt-1 min-h-11 px-2 text-[13px] font-medium text-[color:var(--fg-acc)] disabled:opacity-40">
                        Reîncearcă
                      </button>
                    )}
                    {(lastOfGroup || m.nudge) && !m.error && (
                      <span className="mx-1.5 mt-1 mb-1.5 flex items-center gap-1 text-[11px] text-[#8A8A83]">
                        {mine && next ? `Văzut ${clock(m.at)}` : clock(m.at)}
                        {!mine && !(streaming && i === msgs.length - 1) && (
                          <>
                            <Nota sus on={m.nota === 1} onClick={() => noteaza(i, 1)} />
                            <Nota on={m.nota === -1} onClick={() => noteaza(i, -1)} />
                            {!!m.content.trim() && <Asculta text={mailCaText(m.content, limbaCookie() === "en")} />}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
              {waiting && !!last?.pasi?.length && <Pasi pasi={last.pasi} lucreaza />}
              {waiting && (
                <div className="fg-in flex gap-1.5 self-start rounded-[20px_20px_20px_6px] bg-[#1E1E1D] px-4 py-[15px]" aria-label="Fulger scrie">
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                </div>
              )}
              {rand.map((r, k) => (
                <div key={r.at} className={`fg-in flex flex-col items-end ${k ? "" : "mt-1.5"}`}>
                  <div style={{ borderRadius: `20px ${k ? 6 : 20}px 6px 20px` }} className="max-w-[80%] bg-[color:var(--fg-acc)] px-3.5 py-2.5 text-[15px] leading-[1.45] font-medium text-[#0E0E0D] opacity-60">
                    <CeAiScris m={mesajulTau(r)} onZoom={setZoom} />
                  </div>
                  <span className="mx-1.5 mt-1 mb-1.5 flex items-center gap-1 text-[11px] text-[#8A8A83]">
                    La rând
                    <button type="button" onClick={() => scoateDinRand(r)} className="-my-2 min-h-9 px-1.5 font-medium text-[#CFCFC8] hover:text-[#F4F4F1]">
                      Scoate
                    </button>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {demo && acordAI.poate && demo.pas >= 1 && demo.pas <= 2 && demo.mesaje < demo.max.mesaje && !streaming && (
          <DemoSugestie text={DEMO_SUGESTII[Math.min(demo.mesaje, DEMO_SUGESTII.length - 1)]} onPick={() => void send(DEMO_SUGESTII[Math.min(demo.mesaje, DEMO_SUGESTII.length - 1)])} />
        )}
        {demo && acordAI.poate && demo.pas <= 2 && demo.mesaje >= demo.max.mesaje && demo.apeluri < demo.max.apeluri && !streaming && !calling && <DemoSpreApel onCall={demoSuna} />}
        {demoTerminat && (
          <div className="relative z-10 border-t border-[#222220] px-3 pt-2.5 pb-[max(12px,calc(env(safe-area-inset-bottom)-8px))]">
            <button onClick={() => location.assign("/plata?alege=1")} className="min-h-12 w-full rounded-full bg-[color:var(--fg-acc)] text-[15px] font-bold text-[#0E0E0D]">
              Demo terminat · Alege abonamentul
            </button>
          </div>
        )}
        {acordAI.cere && acordAI.acord === false && !demoTerminat && <FaraAcordAI onDinNou={acordAI.dinNou} />}
        {consum && varianta && loaded && acordAI.poate && !demo && !tur && !alege && !cereAcord && arataCard90(consum) && <Card90 d={consum} v={varianta} />}
        <form
          hidden={(!!demo && demo.mesaje >= demo.max.mesaje) || (acordAI.cere && acordAI.acord === false)}
          className={`${!loaded ? "opacity-0 " : firstEmpty.current ? "fg-compose " : ""}relative z-10 flex flex-wrap items-end gap-2 border-t border-[#222220] bg-[#0E0E0D] px-3 pt-2.5 lg:px-[max(12px,calc((100%-780px)/2))] ${kb ? "pb-2.5" : "pb-[max(12px,calc(env(safe-area-inset-bottom)-8px))]"}`}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {(attach.length > 0 || pozeNote) && (
            <div className="flex w-full flex-col gap-2 pb-1">
              {attach.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pt-2 pr-2">
                  {attach.map((p, k) => (
                    <div key={k} className="relative size-[68px] shrink-0">
                      <img src={p.thumb} alt={`Poza ${k + 1}`} className="size-full rounded-[14px] border border-[#2A2A28] object-cover" />
                      <button
                        type="button"
                        onClick={() => setAttach((a) => a.filter((_, j) => j !== k))}
                        aria-label={`Scoate poza ${k + 1}`}
                        className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full border border-[#2A2A28] bg-[#0E0E0D] text-[#CFCFC8]"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                    </div>
                  ))}
                  {pozeInfo?.limita != null && (
                    <span className="self-end pb-1 text-[11.5px] whitespace-nowrap text-[#8A8A83]">
                      {pozeInfo.folosite + cuPoze(rand) + cuPoze(msgs.filter((m) => m.asteapta)) + attach.length} din {pozeInfo.limita} azi
                    </span>
                  )}
                </div>
              )}
              {attach.length > 0 && !input.trim() && !(demo && streaming) && (
                <button
                  type="button"
                  onClick={() => {
                    if (!acordAI.poate) return;
                    const a = attach;
                    setAttach([]);
                    setPozeNote("");
                    void send(a.length > 1 ? "Ce scrie în hârtiile astea și ce am de făcut?" : "Ce scrie în hârtia asta și ce am de făcut?", undefined, a);
                  }}
                  className="inline-flex min-h-9 items-center gap-2 self-start rounded-full border border-[color:var(--fg-acc)]/40 px-3.5 text-[13.5px] font-semibold text-[color:var(--fg-acc)] active:scale-[.98]"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                    <path d="M14 3v5h5M9 13h6M9 17h4" />
                  </svg>
                  Explică-mi ce scrie
                </button>
              )}
              {pozeNote && <p className="text-[12.5px] leading-snug text-[#FFB86B]">{pozeNote}</p>}
            </div>
          )}
          <input
            ref={pickRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              void pickPoze(e.target.files);
              e.target.value = "";
            }}
          />
          {rec != null || ascult ? (
            <div className="flex min-h-[46px] min-w-0 flex-1 items-center gap-2.5 rounded-[23px] border border-[#2A2A28] bg-[#171716] pr-4 pl-1.5" aria-live="polite">
              {rec != null ? (
                <>
                  <button type="button" onClick={() => opresteVocal(true)} aria-label="Anulează mesajul vocal" className="grid size-9 shrink-0 place-items-center rounded-full text-[#A3A39C] hover:text-[#F4F4F1]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                  </button>
                  <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#FF5A4E]" />
                  <span className="text-[15px] tabular-nums">{durata(recSec)}</span>
                  <span className="min-w-0 truncate text-[14px] text-[#8A8A83]">Te ascult…</span>
                </>
              ) : (
                <span className="flex items-center gap-2 pl-3 text-[14px] text-[#A3A39C]">
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                  <span className="fg-typing" />
                  <span className="ml-1">Scriu ce ai zis</span>
                </span>
              )}
            </div>
          ) : (
          <>
          <button
            type="button"
            onClick={() => {
              void loadPozeInfo();
              pickRef.current?.click();
            }}
            disabled={(!!demo && streaming) || attach.length >= POZE_PE_MESAJ}
            aria-label="Trimite o poză"
            className="grid size-[46px] shrink-0 place-items-center rounded-full text-[#A3A39C] transition-colors hover:bg-white/5 hover:text-[#F4F4F1] disabled:opacity-40"
          >
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <circle cx="9" cy="10" r="1.8" />
              <path d="m4 18 5.5-5.5 3.5 3.5 2.5-2.5L20 18" />
            </svg>
          </button>
          <div className="relative flex min-w-0 flex-1">
          <textarea
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
              if (files.length) {
                e.preventDefault();
                void pickPoze(files);
              }
            }}
            ref={field}
            onFocus={() => {
              pinUntil.current = Date.now() + 1500;
              toBottom();
              for (const ms of [150, 350, 700]) setTimeout(toBottom, ms);
            }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            enterKeyHint="send"
            aria-label="Mesaj"
            placeholder="Mesaj"
            className={`min-h-[46px] min-w-0 flex-1 resize-none rounded-[23px] border border-[#2A2A28] bg-[#171716] py-[11px] pl-[18px] text-base leading-6 text-[#F4F4F1] placeholder:text-[#8A8A83] focus:border-[color:var(--fg-acc)] focus:outline-none ${streaming ? "pr-[50px]" : "pr-[18px]"}`}
          />
          {/* Oprirea stă în câmp, ca butonul din dreapta să rămână pentru mesajul următor. */}
          {streaming && (
            <button type="button" onClick={() => abort.current?.abort()} aria-label="Oprește" className="absolute right-px bottom-px grid size-11 place-items-center rounded-full text-[color:var(--fg-acc)]">
              <span className="grid size-[30px] place-items-center rounded-full border border-current">
                <span className="size-2.5 rounded-[2px] bg-current" />
              </span>
            </button>
          )}
          </div>
          </>
          )}
          <div className="relative size-[46px] shrink-0">
            {rec != null ? (
              <button
                type="button"
                onClick={() => opresteVocal(false)}
                aria-label="Trimite mesajul vocal"
                className="grid size-[46px] place-items-center rounded-full bg-[color:var(--fg-acc)] text-[#0E0E0D]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 19V5" />
                  <path d="M5 12l7-7 7 7" />
                </svg>
              </button>
            ) : !input.trim() && !attach.length ? (
              <button
                type="button"
                onClick={() => void incepeVocal()}
                disabled={ascult || (!!demo && (streaming || thinking))}
                aria-label="Trimite un mesaj vocal"
                className="grid size-[46px] place-items-center rounded-full bg-[color:var(--fg-acc)] text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
              >
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            ) : (
              <button
                type="submit"
                disabled={(!input.trim() && !attach.length) || (!!demo && (streaming || thinking))}
                aria-label="Trimite"
                className="grid size-[46px] place-items-center rounded-full bg-[color:var(--fg-acc)] text-[#0E0E0D] transition-colors disabled:bg-[#242422] disabled:text-[#8A8A83]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 19V5" />
                  <path d="M5 12l7-7 7 7" />
                </svg>
              </button>
            )}
            {burst > 0 && <Burst key={burst} seed={burst} />}
          </div>
        </form>

        {zoom && (
          <button type="button" onClick={() => setZoom(null)} aria-label="Închide poza" className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4">
            <img src={zoom} alt="Poză" className="max-h-full max-w-full rounded-2xl object-contain" />
          </button>
        )}
        {searching && (
          <Search
            messages={msgs}
            onClose={() => setSearching(false)}
            onPick={(i) => {
              setSearching(false);
              setFlash(i);
              setTimeout(() => document.getElementById(`fg-m-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
              setTimeout(() => setFlash((f) => (f === i ? null : f)), 2600);
            }}
          />
        )}
        {incoming && (
          <TeSuna
            motiv={incoming.motiv}
            onAnswer={() => {
              if (demoTeSuna.current) setDemoCall("chogni");
              answer(incoming);
            }}
            onDecline={() => {
              leaveNote(incoming.conv, `Te-am sunat: ${incoming.motiv}`);
              setIncoming(null);
              if (demoTeSuna.current) demoGataTot();
            }}
            onMissed={() => {
              leaveNote(incoming.conv, `Te-am sunat: ${incoming.motiv}`);
              setIncoming(null);
              if (demoTeSuna.current) demoGataTot();
            }}
            onLater={() => {
              if (demoTeSuna.current) {
                setIncoming(null);
                return demoGataTot();
              }
              void fetch("/api/fulger/apel/mai-tarziu", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ motiv: incoming.motiv, conv: incoming.conv }),
              }).catch(() => {});
              leaveNote(incoming.conv, `Bine, te sun peste o oră. Voiam să-ți zic: ${incoming.motiv}`);
              setIncoming(null);
            }}
            onText={() => {
              if (demoTeSuna.current) demoGataTot();
              if (incoming.conv !== convRef.current && convsRef.current.includes(incoming.conv)) switchConv(incoming.conv);
              leaveNote(incoming.conv, incoming.motiv);
              setIncoming(null);
              setTimeout(() => field.current?.focus(), 80);
            }}
          />
        )}
        {calling && (
          <Call
            conv={conv}
            history={toHistory(msgs)}
            profile={profile}
            motiv={callMotiv}
            demo={demoCall}
            inainte={acordAjuns}
            onFaraAcord={acordRefuzat}
            onEnd={(r) => {
              setCalling(false);
              setCallMotiv(undefined);
              // apelul n-a pornit deloc (microfon, rețea): rămâne la pasul 2 și poate încerca iar
              if (demoCall === "om") {
                if (r) {
                  pasDemo(3);
                  setDemoVede("chogni");
                }
              } else if (demoCall === "chogni" && !r && !acordAI.poate) {
                // refuzat fără acord: pasul rămâne, îl poate face după ce și-l dă
                demoTeSuna.current = false;
                setDemoVede("chogni");
              } else if (demoCall === "chogni") demoGataTot();
              setDemoCall(undefined);
              if (demo) void reloadDemo();
              if (!r) return;
              const said = r.lines.map((l) => `${l.who === "tu" ? "Omul" : "Fulger"}: ${l.text}`).join("\n");
              const content = `[Apel vocal, ${Math.max(1, Math.round(r.secs / 60))} min]${said ? `\n${said}` : ""}`;
              setState((x) => ({ ...x, messages: [...x.messages, { role: "assistant", content, at: Date.now(), call: r }] }));
            }}
          />
        )}

        {demoVede === "start" && (
          <DemoStart
            onStart={() => {
              pasDemo(1);
              setDemoVede(null);
              setTimeout(() => field.current?.focus(), 120);
            }}
          />
        )}
        {demoVede === "chogni" && !calling && !incoming && <DemoChogni onCallMe={demoTeSunaAcum} />}
        {demoVede === "final" && !calling && <DemoFinal onPlata={() => location.assign("/plata?alege=1")} onLater={() => setDemoVede(null)} />}

        {menu && <Menu {...menuProps} onClose={() => setMenu(false)} />}
        {alege && consum && varianta && (
          <AlegeVarianta
            d={consum}
            v={varianta}
            onClose={() => setAlege(false)}
            onConsum={() => {
              setAlege(false);
              openPage("consum");
            }}
          />
        )}
        {acordAI.deschis && (
          <EcranAcordAI
            onDa={() => {
              firstEmpty.current = false; // câmpul de scris apare pe loc, fără animația de la intrare
              acordAI.da();
            }}
            onNuAcum={acordAI.nuAcum}
          />
        )}
      {anuntLimba && <LimbaAnunt onClose={() => setAnuntLimba(false)} />}
        {page === "personalizare" && (
          <Personalize
            profile={profile}
            onBack={closePage}
            onSave={(p) => {
              const clean = cleanProfile(p);
              setProfile(clean);
              localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
              closePage();
            }}
          />
        )}
        {tur && (
          <Tur
            direct={tur === "direct"}
            onMenu={setMenu}
            onChogni={(open) => (open ? openPage("chogni") : closePage())}
            onDone={() => {
              localStorage.setItem(TUR_KEY, "1");
              if (admin) localStorage.setItem(TUR_KEY + "-admin", "1");
              if (turVazut !== true) void fetch("/api/fulger/tur", { method: "POST" }).catch(() => {});
              setTurVazut(true);
              setTur(false);
              if (new URLSearchParams(location.search).has("tur")) history.replaceState(null, "", location.pathname);
            }}
          />
        )}
        {page === "chogni" && (
          <Chogni
            onBack={closePage}
            profile={profile}
            value={chogni}
            onSaved={chogniSaved}
            convs={convs.map((c) => ({ id: c, title: titleOf(c === conv ? msgs : readState(c).messages), active: c === conv, unread: false }))}
            getSub={async () => {
              if (fcm.current) return { fcm: fcm.current, ...(/FulgerApel\/1/.test(navigator.userAgent) ? { apel: 1 } : {}) };
              if (!("serviceWorker" in navigator)) return null;
              const reg = await navigator.serviceWorker.getRegistration();
              return (await reg?.pushManager.getSubscription())?.toJSON() ?? null;
            }}
            onMessage={(text, c) => {
              const m: Msg = { role: "assistant", content: text, at: Date.now(), nudge: true };
              if (c !== convRef.current) {
                if (!convsRef.current.includes(c)) return;
                const st = readState(c);
                if (!st.messages.slice(-60).some((x) => x.content === text)) localStorage.setItem(stateKey(c), JSON.stringify({ ...st, messages: [...st.messages, m] }));
                setUnread(c);
                return;
              }
              setState((x) => (x.messages.slice(-60).some((y) => y.content === text) ? x : { ...x, messages: [...x.messages, m] }));
            }}
          />
        )}
        {page === "conexiuni" && <Connections onBack={closePage} onInchis={mailuri.reciteste} />}
        {page === "nucleu" && (
          <Nucleu
            onBack={closePage}
            invata={profile.invata !== false}
            onSpune={(p) => {
              closePage();
              startProvocare(p);
            }}
          />
        )}
        {cereAcord && <AcordAntrenare onAlege={alegeAcord} onClose={() => setCereAcord(null)} />}
        {sheet && (
          <Settings
            onClose={closePage}
            notify={notify}
            notifyOn={pushOn}
            onNotify={toggleNotify}
            exactOff={isNative && pushOn && exactOff}
            onExact={() => void native.current?.changeExactNotificationSetting?.().then((r) => setExactOff(r.exact_alarm !== "granted")).catch(() => {})}
            account={account}
            billing={billing}
            retragere={retragere}
            pasRetragere={pasRetragere}
            canBuy={canBuy}
            pro={pro}
            proPret={proPret}
            onProPret={setProPret}
            onPro={() => {
              setPro(true);
              improspateaza(true); // apare și alegerea dintre Pro și Pro V3.2
            }}
            admin={admin}
            consum={consum}
            onConsum={() => openPage("consum", "setari")}
            acoperit={page === "consum"}
            acord={
              acordAI.inSetari
                ? {
                    on: acordAI.acord === true,
                    nesalvat: acordAI.nesalvat,
                    deschis: acordAI.deschis,
                    schimba: () => {
                      if (acordAI.acord === "?") return;
                      // Pornit doar din ecranul lui, unde scrie ce pleacă și la cine.
                      if (acordAI.acord !== true) return acordAI.dinNou();
                      acordAI.retrage();
                      abort.current?.abort();
                      opresteVocal(true);
                    },
                  }
                : null
            }
            onTur={() => {
              closePage();
              setTimeout(() => setTur("direct"), 350);
            }}
            chogni={chogni}
            onChogni={chogniSaved}
          />
        )}
        {page === "consum" && (
          <ConsumulTau
            pauza={calling || !!incoming}
            onBack={inapoiConsum}
            onPro={() => {
              // Trecerea pe Pro e una singură: rândul din Setări (are abonament) sau pagina de plată.
              // Cât nu știm încă dacă are abonament: în Setări, unde rândul potrivit apare singur.
              if (canBuy) return location.assign("/plata?alege=1");
              if (subPage) inapoiConsum();
              else openPage("setari");
              setTimeout(() => document.getElementById("fg-treci-pro")?.scrollIntoView({ block: "center" }), 80);
            }}
          />
        )}
        </div>
      </div>
    </div>
  );
}

const noop = () => {};

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";

/** Caută în conversația deschisă (pe telefon, instant): atingi un rezultat și sari la mesaj. */
function Search({ messages, onClose, onPick }: { messages: Msg[]; onClose: () => void; onPick: (i: number) => void }) {
  const [q, setQ] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const needle = fold(q.trim());
  const hits = needle.length < 2 ? [] : messages.map((m, i) => ({ m, i })).filter(({ m }) => !m.error && m.content && fold(mailCaText(m.content)).includes(needle)).reverse().slice(0, 40);
  const snippet = (text: string) => {
    const at = fold(text).indexOf(needle);
    const from = Math.max(0, at - 40);
    const cut = text.slice(from, at + needle.length + 70);
    const k = at - from;
    return (
      <>
        {from > 0 && "…"}
        {cut.slice(0, k)}
        <mark className="rounded bg-[color:var(--fg-acc)] px-0.5 text-[#0E0E0D]">{cut.slice(k, k + needle.length)}</mark>
        {cut.slice(k + needle.length)}
        {at + needle.length + 70 < text.length && "…"}
      </>
    );
  };
  const day = (ms: number) => new Date(ms).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div role="dialog" aria-modal="true" aria-label="Caută în conversație" className="absolute inset-0 z-30 flex flex-col bg-[#0E0E0D]">
      <div className="flex items-center gap-2 border-b border-[#222220] pt-[max(12px,env(safe-area-inset-top))] pr-3 pb-3 pl-2">
        <button onClick={onClose} aria-label="Înapoi" className="grid size-11 shrink-0 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <input
          ref={field}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Caută în conversație"
          enterKeyHint="search"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-[#2A2A28] bg-[#171716] px-4 text-base text-[#F4F4F1] placeholder:text-[#8A8A83] outline-none focus:border-[color:var(--fg-acc)]"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3.5 py-3">
        {needle.length < 2 ? (
          <p className="px-1 pt-2 text-[14px] text-[#8A8A83]">Scrie un cuvânt și găsești pe loc unde ați vorbit despre el.</p>
        ) : hits.length === 0 ? (
          <p className="px-1 pt-2 text-[14px] text-[#8A8A83]">Nimic despre „{q.trim()}” în conversația asta.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {hits.map(({ m, i }) => (
              <li key={i}>
                <button onClick={() => onPick(i)} className="w-full rounded-2xl border border-[#222220] bg-[#141413] p-3.5 text-left hover:border-[color:var(--fg-acc)]/50">
                  <p className="mb-1 text-[12px] font-medium text-[#8C8C85]">
                    {m.role === "user" ? "Tu" : "Fulger"} · {day(m.at)}
                  </p>
                  <p className="text-[14px] leading-snug break-words text-[#E4E4DF]">{snippet(mailCaText(m.content))}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Avatar({ size }: { size: number }) {
  return (
    <div role="img" aria-label="Fulger" className="grid shrink-0 place-items-center rounded-full border border-[#2A2A28] bg-[#141413] text-[color:var(--fg-acc)]" style={{ width: size, height: size }}>
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d={BOLT} />
      </svg>
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="my-3.5 flex w-full items-center gap-2.5 px-1">
      <span className="relative h-px flex-1 bg-[#2A2A28]">
        <span className="fg-sweep" />
      </span>
      <span className="text-xs font-semibold text-[color:var(--fg-acc)]">{label}</span>
      <span className="relative h-px flex-1 bg-[#2A2A28]">
        <span className="fg-sweep" style={{ animationDelay: ".35s" }} />
      </span>
    </div>
  );
}

/** Apelul, în chat: cât a durat și, la cerere, tot ce v-ați spus. */
function CallCard({ call, onAgain }: { call: CallResult; onAgain: () => void }) {
  const [open, setOpen] = useState(false);
  const m = Math.floor(call.secs / 60), s = call.secs % 60;
  return (
    <div className="fg-in my-2 w-full self-center">
      <div className="mx-auto max-w-[88%] rounded-[20px] border border-[#2A2A28] bg-[#161615] p-3.5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1E1E1D] text-[color:var(--fg-acc)]">
            <CallIcon name="phone" size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">Apel vocal</p>
            <p className="text-[13px] text-[#A3A39C] tabular-nums">
              {clock(call.at)} · {m ? `${m} min ` : ""}
              {s} s
            </p>
          </div>
          <button onClick={onAgain} aria-label="Sună din nou" className="grid size-11 place-items-center rounded-full text-[color:var(--fg-acc)] hover:bg-white/5">
            <CallIcon name="phone" size={20} />
          </button>
        </div>
        {call.lines.length > 0 && (
          <>
            <button onClick={() => setOpen(!open)} aria-expanded={open} className="mt-2 min-h-11 w-full rounded-xl text-left text-[13px] font-medium text-[color:var(--fg-acc)]">
              {open ? "Ascunde" : "Vezi ce v-ați spus"}
            </button>
            {open && (
              <div className="mt-1 space-y-2.5 border-t border-[#222220] pt-3">
                {call.lines.map((l, i) => (
                  <p key={i} className="text-[14px] leading-snug text-[#CFCFC8]">
                    <span className={`mb-0.5 block text-[11px] font-semibold tracking-[.06em] uppercase ${l.who === "el" ? "text-[color:var(--fg-acc)]" : "text-[#6E6E68]"}`}>{l.who === "el" ? "Fulger" : "Tu"}</span>
                    {l.text}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Scântei care sar din butonul de trimis. */
function Burst({ seed }: { seed: number }) {
  const sparks = useMemo(() => {
    const k = rng(seed * 131);
    return Array.from({ length: 18 }, () => {
      const a = k() * Math.PI * 2, dist = 26 + k() * 44, s = 1.5 + k() * 2.5;
      return {
        width: `${s.toFixed(1)}px`, height: `${s.toFixed(1)}px`, margin: `-${(s / 2).toFixed(1)}px`,
        background: k() > 0.4 ? LIME : "#FFFFFF",
        "--dx": `${(Math.cos(a) * dist).toFixed(0)}px`, "--dy": `${(Math.sin(a) * dist - 10).toFixed(0)}px`,
        animationDelay: `${(k() * 0.08).toFixed(2)}s`,
      } as Vars;
    });
  }, [seed]);
  return (
    <span aria-hidden className="pointer-events-none absolute top-[23px] left-[23px]">
      {sparks.map((style, i) => (
        <span key={i} className="fg-spark" style={style} />
      ))}
    </span>
  );
}

/** Chatul gol: trăsnetul lovește și apare fulgerul. */
function Welcome() {
  const mark = useRef<HTMLDivElement>(null);
  const zona = useRef<HTMLElement>(null);
  return (
    <>
      <main
        ref={zona}
        className="relative flex min-h-0 flex-1 touch-manipulation flex-col items-center justify-center gap-6 overflow-hidden px-8 py-6 text-center select-none [-webkit-touch-callout:none]"
      >
        <div ref={mark} data-tur="fulger" className="size-28" />
        <Trasnet anchor={mark} zona={zona} />
        <div className="flex flex-col gap-2">
          <h1 className="fg-up text-3xl font-bold tracking-tight" style={{ animationDelay: ".7s" }}>
            Fulger
          </h1>
          <p className="fg-up text-base leading-normal text-[#A3A39C]" style={{ animationDelay: ".8s" }}>
            Scrie-i ceva.
          </p>
        </div>
      </main>
    </>
  );
}

/** Îndemn la aplicația adevărată, în browserul telefonului: pe Android o descarcă, pe iPhone duce în App Store (doar după ce e publicată). */
function Install() {
  const [kind, setKind] = useState<"ios" | "android" | null>(null);
  const [link, setLink] = useState("/descarca/android");

  useEffect(() => {
    // fără fereastra Chrome de „instalare” a site-ului: aplicația e una adevărată, nu site-ul pus pe ecran
    const opreste = (e: Event) => e.preventDefault();
    window.addEventListener("beforeinstallprompt", opreste);
    const curata = () => window.removeEventListener("beforeinstallprompt", opreste);
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone || Capacitor.isNativePlatform();
    if (installed || localStorage.getItem("fulger-instalare") === "nu") return curata;
    const ua = navigator.userAgent;
    let viu = true;
    if (/Android/.test(ua)) setKind("android");
    else if (/iPhone|iPod/.test(ua))
      void fetch("/api/fulger/versiune", { cache: "no-store" })
        .then((r) => r.json())
        .then((v) => {
          if (!viu || typeof v?.appStore !== "string") return;
          setLink(v.appStore);
          setKind("ios");
        })
        .catch(() => {});
    return () => {
      viu = false;
      curata();
    };
  }, []);

  if (!kind) return null;
  const close = () => {
    localStorage.setItem("fulger-instalare", "nu");
    setKind(null);
  };

  return (
    <div className="fg-up relative z-10 mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-[#2A2A28] bg-[#171716] p-3 pr-1.5">
      <img src="/fulger-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-[11px]" />
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className="text-[15px] font-semibold">{kind === "ios" ? "Fulger pentru iPhone" : "Fulger pentru Android"}</p>
        <p className="mt-0.5 text-[#A3A39C]">{kind === "ios" ? "Aplicația e în App Store." : "Descarcă aplicația pe telefon."}</p>
      </div>
      <a href={link} className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D]">
        {kind === "ios" ? "Deschide" : "Descarcă"}
      </a>
      <button onClick={close} aria-label="Nu acum" className="grid size-10 shrink-0 place-items-center rounded-full text-[#8A8A83] hover:bg-white/5">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--fg-acc)] ${on ? "bg-[color:var(--fg-acc)]" : "bg-[#3A3A38]"}`}
    >
      <span
        className={`absolute top-[3px] size-[26px] rounded-full transition-[left] duration-200 ${on ? "left-[23px] bg-[#0E0E0D]" : "left-[3px] bg-[#CFCFC8]"}`}
      />
    </button>
  );
}

const appBuild = () => {
  const m = typeof navigator === "undefined" ? null : navigator.userAgent.match(/FulgerApp\/(\d+)/);
  return m ? Number(m[1]) : null;
};

/** Apare când a apărut o aplicație nouă sau când cea instalată e prea veche pentru site. */
function AppUpdate({ minApp, missing, latest }: { minApp: number; missing: boolean; latest: { android: number | null; ios: number | null; ver: string | null } }) {
  const [build, setBuild] = useState<number | null>(null);
  const [android, setAndroid] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setBuild(appBuild());
    setAndroid(/Android/i.test(navigator.userAgent));
    setHidden(sessionStorage.getItem("fulger-update-ascuns") === "1");
  }, []);
  const newest = android ? latest.android : latest.ios;
  const needed = missing || (build !== null && build < minApp);
  const old = needed || (build !== null && newest !== null && newest > build);
  if (!old || (hidden && !needed)) return null;
  const url = android
    ? "https://github.com/ItsRagnarok/GAME/releases/download/android-latest/Fulger.apk"
    : "https://github.com/ItsRagnarok/GAME/releases/download/ios-latest/Fulger.ipa";
  return (
    <div role="status" className="fg-up relative z-10 mx-3 mt-3 rounded-2xl border border-[color:var(--fg-acc)]/35 bg-[#171716] p-3.5">
      <button
        aria-label="Ascunde"
        onClick={() => {
          sessionStorage.setItem("fulger-update-ascuns", "1");
          setHidden(true);
        }}
        className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full text-[#A3A39C] hover:bg-white/5"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <p className="pr-10 text-[15px] font-semibold">
        E o versiune nouă a aplicației
      </p>
      {android && (
        <a href={url} className="mt-2.5 inline-flex min-h-10 items-center rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D]">
          Descarcă
        </a>
      )}
    </div>
  );
}

/** Aceleași versiuni peste tot: aplicația și modelul. */
function Version() {
  return (
    <p className="pt-3.5 text-center text-[12px] text-[#6E6E68] tabular-nums">
      A.O. v{process.env.NEXT_PUBLIC_FULGER_VER} · Model Fulger v{process.env.NEXT_PUBLIC_FULGER_MODEL}
    </p>
  );
}

const ROW = "flex min-h-[58px] items-center gap-3.5 px-4 py-3";
const GRP = "overflow-hidden rounded-[20px] border border-[#1F1F1E] bg-[#141413] divide-y divide-[#1F1F1E]";
const SEC = "mb-2 px-1.5 text-[12px] font-semibold tracking-[.06em] text-[#6E6E68] uppercase";

function RowIcon({ d, lime }: { d: React.ReactNode; lime?: boolean }) {
  return (
    <span className={`grid size-9 shrink-0 place-items-center rounded-[11px] bg-[#1E1E1D] ${lime ? "text-[color:var(--fg-acc)]" : "text-[#CFCFC8]"}`}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {d}
      </svg>
    </span>
  );
}

function RowText({ title, sub }: { title: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-[15.5px] font-medium">{title}</span>
      {sub && <span className="mt-0.5 block text-[13px] leading-snug text-[#8A8A83]">{sub}</span>}
    </span>
  );
}

const Chev = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-[#4A4A46]">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

const BIFA = <path d="M20 6 9 17l-5-5" />;

/** Setări › Limbă: română sau engleză. În engleză: toată aplicația, Fulger și apelurile sunt doar în engleză. */
/** Invită un prieten: el are 7 zile pe noi; tu, o lună când se abonează. */
type InvitaDate = { cod: string | null; adusi?: number; abonati?: number; zile?: number };
const INVITA_CHEIE = "fulger-invita";
/** Ce știm despre invitații: ținut în telefon, ca secțiunea să apară pe loc când deschizi Setările. */
function invitaStiut(): InvitaDate | null {
  try {
    return JSON.parse(localStorage.getItem(INVITA_CHEIE) || "null");
  } catch {
    return null;
  }
}
/** Aduce de pe server (la intrarea în aplicație și când deschizi Setările) și ține minte. */
function incarcaInvita(): Promise<InvitaDate | null> {
  return fetch("/api/fulger/invita", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: InvitaDate | null) => {
      if (d)
        try {
          localStorage.setItem(INVITA_CHEIE, JSON.stringify(d));
        } catch {}
      return d;
    })
    .catch(() => null);
}

function InvitaSectiune() {
  const [d, setD] = useState<InvitaDate | null>(() => (typeof window === "undefined" ? null : invitaStiut()));
  const [gata, setGata] = useState("");
  useEffect(() => {
    void incarcaInvita().then((x) => x && setD(x));
  }, []);
  if (!d?.cod) return null;
  const link = `https://www.fulger.app/i/${d.cod}`;
  const trimite = async () => {
    const text = `Încearcă Fulger: îți scrie primul, te sună și învață cum vorbești. Cu linkul meu ai ${d.zile ?? 7} zile pe noi.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Fulger", text, url: link });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${link}`);
      setGata("Linkul e copiat. Lipește-l unde vrei.");
    } catch {
      setGata(link);
    }
  };
  return (
    <div>
      <p className={SEC}>Invită un prieten</p>
      <div className={GRP}>
        <div className="px-4 py-4">
          <p className="text-[15.5px] leading-snug font-semibold">{`El are ${d.zile ?? 7} zile de Fulger pe noi. Tu, o lună pe noi când se abonează.`}</p>
          <button onClick={() => void trimite()} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--fg-acc)] text-[15px] font-semibold text-[#0E0E0D]">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
            Trimite linkul
          </button>
          {gata && <p className="mt-2 text-[13px] break-all text-[#A3A39C]">{gata}</p>}
          {!!d.adusi && (
            <p className="mt-2.5 text-[13px] text-[#8A8A83]">
              {`Ai adus ${d.adusi === 1 ? "un prieten" : `${d.adusi} prieteni`}${d.abonati ? ` · ${d.abonati === 1 ? "unul s-a abonat" : `${d.abonati} s-au abonat`}, deci ai ${d.abonati === 1 ? "o lună" : `${d.abonati} luni`} pe noi` : ""}.`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function LimbaSectiune() {
  const [l, setL] = useState<Limba>("ro");
  const [busy, setBusy] = useState(false);
  useEffect(() => setL(limbaCookie()), []);
  const alege = async (n: Limba) => {
    if (n === l || busy) return;
    setL(n);
    setBusy(true);
    await fetch("/api/fulger/limba", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ limba: n }) }).catch(() => {});
    schimbaLimba(n);
  };
  return (
    <div>
      <p className={SEC}>Limbă</p>
      <div className="rounded-[20px] border border-[#1F1F1E] bg-[#141413] p-4">
        <div role="radiogroup" aria-label="Limba aplicației" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0E0E0D] p-1.5">
          {(["ro", "en"] as const).map((x) => (
            <button
              key={x}
              translate="no"
              role="radio"
              aria-checked={l === x}
              disabled={busy}
              onClick={() => void alege(x)}
              className={`min-h-[46px] rounded-xl text-[15px] transition-colors ${l === x ? "bg-[color:var(--fg-acc)] font-semibold text-[#0E0E0D]" : "font-medium text-[#B5B5AE]"}`}
            >
              {x === "ro" ? "Română" : "English"}
            </button>
          ))}
        </div>
        {l === "en" ? (
          <ul className="mt-3.5 space-y-2">
            {["Toată aplicația e în engleză", "Fulger îți scrie doar în engleză", "Apelurile sunt doar în engleză, cu o voce englezească"].map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-[14.5px] leading-snug text-[#D8D8D2]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 text-[color:var(--fg-acc)]" aria-hidden="true">{BIFA}</svg>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3.5 text-[14px] leading-snug text-[#A3A39C]">Pe English, toată aplicația, Fulger și apelurile sunt doar în engleză.</p>
        )}
        <p className="mt-3.5 border-t border-[#1F1F1E] pt-3 text-[13px] leading-snug text-[#8A8A84]">Aleasă singură după țara ta, la prima intrare în cont.</p>
      </div>
    </div>
  );
}

/** Setări › Siguranță (doar în aplicația de iPhone): blocare cu Face ID și ascunderea conversației în lista de aplicații. */
function SigurantaSectiune() {
  const [tip, setTip] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const [ascuns, setAscuns] = useState(false);
  const [nota, setNota] = useState("");
  useEffect(() => {
    const l = lacat();
    if (!l) return;
    setOn(lacatPornit());
    void l
      .disponibil()
      .then((d) => {
        setTip(d.are ? d.tip : null);
        setAscuns(d.ascunde);
      })
      .catch(() => {});
  }, []);
  if (!tip) return null;
  const nume = numeLacat(tip);
  const comuta = async () => {
    setNota("");
    if (on) {
      setLacat(false);
      setOn(false);
      return;
    }
    // Înainte să pornim, verificăm o dată că merge (și telefonul cere acordul pentru Face ID).
    const r = await lacat()!.deblocheaza({ motiv: "Pornește blocarea lui Fulger" }).catch(() => ({ ok: false, cod: 0 }));
    if (!r.ok) return setNota(`Nu s-a pornit. Dacă ai refuzat ${nume}, îl permiți din Setările telefonului › Fulger.`);
    setLacat(true);
    setOn(true);
    void vibreaza("atingere");
  };
  return (
    <div>
      <p className={SEC}>Siguranță</p>
      <div className={GRP}>
        <div className="flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block text-[15.5px] font-medium">Blocare cu {nume}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[#8A8A83]">Cere {tip === "faceid" ? "fața ta" : nume} când deschizi Fulger sau te întorci după 5 minute.</span>
          </span>
          <Switch on={on} label={`Blocare cu ${nume}`} onChange={() => void comuta()} />
        </div>
        <div className="flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block text-[15.5px] font-medium">Ascunde în lista de aplicații</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[#8A8A83]">Când schimbi aplicația, conversația nu se vede în previzualizare.</span>
          </span>
          <Switch
            on={ascuns}
            label="Ascunde în lista de aplicații"
            onChange={() => {
              void lacat()?.ascunde({ on: !ascuns });
              setAscuns(!ascuns);
            }}
          />
        </div>
      </div>
      {nota && <p role="alert" className="fg-in mt-2 px-1.5 text-[13px] leading-snug text-[#FF9C8F]">{nota}</p>}
    </div>
  );
}

/** Setări › Vibrații: pornite sau oprite și cât de tare. Apare doar unde telefonul chiar poate vibra. */
function VibratiiSectiune() {
  const [unde, setUnde] = useState<"aplicatie" | "site" | "nu">("nu");
  const [on, setOn] = useState(true);
  const [k, setK] = useState<Intensitate>("medie");
  useEffect(() => {
    setUnde(undeVibreaza());
    setOn(vibratiiPornite());
    setK(intensitateAleasa());
  }, []);
  if (unde === "nu") return null;
  return (
    <div>
      <p className={SEC}>Vibrații</p>
      <div className="rounded-[20px] border border-[#1F1F1E] bg-[#141413] p-4">
        <div className="flex items-center justify-between gap-3">
          <span>
            <span className="block text-[15.5px] font-medium">Vibrații</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[#8A8A83]">Împreună cu sunetele, la mesaje și la apel.</span>
          </span>
          <Switch
            on={on}
            label="Vibrații"
            onChange={() => {
              setVibratii(!on);
              setOn(!on);
              if (!on) void vibreaza("atingere", k);
            }}
          />
        </div>
        {on && (
          <div role="radiogroup" aria-label="Cât de tare" className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#0E0E0D] p-1.5">
            {(
              [
                ["fina", "Fină"],
                ["medie", "Medie"],
                ["puternica", "Puternică"],
              ] as const
            ).map(([x, l]) => (
              <button
                key={x}
                role="radio"
                aria-checked={k === x}
                onClick={() => {
                  setIntensitate(x);
                  setK(x);
                  void vibreaza("atingere", x);
                }}
                className={`min-h-[46px] rounded-xl text-[15px] transition-colors ${k === x ? "bg-[color:var(--fg-acc)] font-semibold text-[#0E0E0D]" : "font-medium text-[#B5B5AE]"}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** După prima intrare, dacă limba s-a pus singură pe engleză (după țară): spunem și lăsăm omul să schimbe. */
function LimbaAnunt({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const ro = async () => {
    setBusy(true);
    await fetch("/api/fulger/limba", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ limba: "ro" }) }).catch(() => {});
    schimbaLimba("ro");
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 lg:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="lb-titlu" onClick={(e) => e.stopPropagation()} className="w-full max-w-[440px] rounded-t-[28px] border-t border-[#2A2A28] bg-[#161615] px-5.5 pt-6 pb-[max(28px,env(safe-area-inset-bottom))] lg:rounded-[28px] lg:border">
        <span className="grid size-[52px] place-items-center rounded-2xl bg-[#1B2408] text-[color:var(--fg-acc)]">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" /></svg>
        </span>
        <h2 id="lb-titlu" className="mt-4 text-[24px] leading-tight font-bold tracking-[-0.02em]">Fulger e în engleză</h2>
        <p className="mt-2 text-[15.5px] leading-relaxed text-[#B5B5AE]">L-am pus după țara ta. Fulger îți va scrie și va vorbi la telefon doar în engleză. Poți schimba oricând din Setări.</p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button onClick={onClose} disabled={busy} className="min-h-[52px] rounded-full bg-[color:var(--fg-acc)] text-base font-semibold text-[#0E0E0D]">Rămâi pe engleză</button>
          <button translate="no" onClick={() => void ro()} disabled={busy} className="min-h-[50px] rounded-full border border-[#2A2A28] text-[15px] font-medium text-[#D8D8D2]">Schimbă în română</button>
        </div>
      </div>
    </div>
  );
}

/** „Când taci” (Setări › Notificări): continuă discuția după o pauză, rar și doar cu un motiv. Merge cât e pornit Chogni.
 *  Se vede pe loc; la salvat pleacă de la ce e pe server (restul setărilor puteau fi schimbate de pe alt telefon). */
function CandTaci({ f, onSaved }: { f: ChogniForm; onSaved: (f: ChogniForm) => void }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  /** Ultima alegere: la atingeri repezi, salvările merg pe rând și rămâne cea din urmă. */
  const ultima = useRef(0);
  const rand = useRef<Promise<void>>(Promise.resolve());
  const alege = (tacere: number) => {
    if (tacere === f.tacere) return;
    const nr = ++ultima.current;
    setErr("");
    onSaved({ ...f, tacere });
    rand.current = rand.current.then(async () => {
      if (nr !== ultima.current) return;
      const cere = (init?: RequestInit) => fetch("/api/fulger/chogni", init).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const acum = await cere();
      const v = acum && { ...cleanChogniForm(acum), tacere };
      const ok = v && (await cere({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(v) }));
      if (nr !== ultima.current) return;
      if (ok) return onSaved(v);
      onSaved(acum ? cleanChogniForm(acum) : f);
      setErr("Nu am putut salva acum. Mai încearcă.");
    });
  };
  const eticheta = TACERE.find((x) => x.id === String(f.tacere))?.label;
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={`${ROW} w-full text-left`}>
        <RowIcon d={<path d="M20.5 12a8 8 0 0 1-8.2 7.8 8.6 8.6 0 0 1-3.6-.8L4 20l1.2-3.9A7.6 7.6 0 0 1 4 12a8 8 0 0 1 8.2-7.8A8 8 0 0 1 20.5 12z" />} />
        <RowText title="Când taci" sub={!f.on ? "Nu scrie cât e oprit Chogni" : f.tacere ? `Scrie după ${eticheta}, dacă are un motiv` : "Nu scrie"} />
        <span className={`transition-transform ${open ? "rotate-90" : ""}`}>
          <Chev />
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-4 pb-4">
          <div role="radiogroup" aria-label="Când taci" className="flex flex-wrap gap-2">
            {TACERE.map((x) => {
              const on = String(f.tacere) === x.id;
              return (
                <button
                  key={x.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => alege(Number(x.id))}
                  className={`min-h-10 rounded-full border px-3.5 text-[14px] font-medium ${on ? "border-[color:var(--fg-acc)] bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border-[#2A2A28] bg-[#1C1C1B] text-[#CFCFC8]"}`}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          <p className="text-[12.5px] leading-snug text-[#8A8A83]">Continuă discuția cel mult de două ori pe zi și doar dacă are un motiv din ce ați vorbit. Merge cât e pornit Chogni.</p>
          {err && (
            <p role="alert" className="text-[12.5px] leading-snug text-[#FF9C8F]">
              {err}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Settings(props: {
  onClose: () => void;
  notify: NotifyKind;
  notifyOn: boolean;
  onNotify: () => void;
  exactOff: boolean;
  onExact: () => void;
  account: string | null;
  billing: boolean;
  /** Ultima zi în care se poate retrage din contract (o clipă din ea); 0 = rândul nu apare. */
  retragere: number;
  pasRetragere: RefObject<PasRetragere>;
  canBuy: boolean;
  pro: boolean;
  proPret: ProPret;
  onProPret: (p: ProPret) => void;
  onPro: () => void;
  admin?: boolean;
  /** Cât s-a folosit din lună; null = rândul „Consumul tău” nu apare. */
  consum: ConsumScurt | null;
  onConsum: () => void;
  /** „Consumul tău” e deschis peste Setări. */
  acoperit: boolean;
  /** Acordul pentru trimiterea datelor la furnizori; null = contul n-a fost întrebat, rândul nu apare. */
  acord: { on: boolean; nesalvat: boolean; deschis: boolean; schimba: () => void } | null;
  /** Pornește din nou turul cu trăsnet. */
  onTur: () => void;
  /** „Când taci”. */
  chogni: ChogniForm;
  onChogni: (f: ChogniForm) => void;
}) {
  const { onClose } = props;
  const peste = !!props.acord?.deschis || props.acoperit;
  const [confirmOut, setConfirmOut] = useState(false);
  const [teme, setTeme] = useState(false);
  const [retrag, setRetrag] = useState(false);
  const [tema, setTema] = useState<string>("Verde Neon");
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const id = temaCurenta();
    if (!teme) setTema(TEME.find((t) => t.id === id)?.nume ?? "Verde Neon");
  }, [teme]);

  useEffect(() => {
    if (!retrag && !peste) panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !teme && !retrag && !peste && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, teme, retrag, peste]);

  const notifText = {
    off: props.notifyOn ? "Pornite pe telefonul ăsta" : "Află când îți scrie, și cu aplicația închisă",
    denied: "Blocate. Le pornești din setările telefonului.",
    install: "Pe iPhone, notificările merg doar în aplicația Fulger.",
    server: "Încă nu sunt pornite pe server.",
    unsupported: "Telefonul nu permite notificări aici.",
    update: "Instalează versiunea nouă a aplicației ca să meargă.",
  }[props.notify];
  const initial = (props.account ?? "F").trim().charAt(0).toUpperCase();

  return (
    <>
    <section
      ref={panel}
      tabIndex={-1}
      inert={retrag || peste}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fg-setari"
      className="fg-page absolute inset-0 z-20 flex flex-col overflow-y-auto bg-[#0E0E0D] outline-none"
    >
      <div className="flex items-center gap-1.5 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-2">
        <button onClick={onClose} aria-label="Înapoi" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
        <h2 id="fg-setari" className="text-[20px] font-semibold tracking-tight">
          Setări
        </h2>
      </div>

      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-5 px-4 pt-1 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3.5 px-1.5 pt-1">
          <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-[color:color-mix(in_srgb,var(--fg-acc)_17%,#0E0E0D)] text-[20px] font-bold text-[color:var(--fg-acc)]">{initial}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-semibold">{props.account ?? "Intrat cu codul de acces"}</span>
            <span className={`text-[13px] ${props.pro ? "text-[color:var(--fg-acc)]" : "text-[#8A8A83]"}`}>
              {props.pro ? "Fulger Pro · activ" : props.billing ? "Fulger · activ" : props.canBuy ? "Acces de probă" : "Fulger"}
            </span>
          </span>
        </div>

        {(props.billing || props.canBuy || props.retragere > 0 || props.consum) && (
          <div className={GRP}>
            {props.canBuy && (
              <a href="/plata?alege=1" className={ROW}>
                <RowIcon lime d={<path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />} />
                <RowText title="Alege abonamentul" sub="Fulger sau Fulger Pro, ca să rămâi cu el" />
                <Chev />
              </a>
            )}
            {props.billing && !props.pro && <ProRow pro={false} pret={props.proPret} onPret={props.onProPret} onPro={props.onPro} />}
            {props.billing && <Billing />}
            {props.retragere > 0 && (
              // Butonul cerut de lege în primele 14 zile: cuvintele lui sunt cele din OUG 34/2014, articolul 11^1.
              <button onClick={() => setRetrag(true)} className={`${ROW} w-full bg-[color:color-mix(in_srgb,var(--fg-acc)_6%,transparent)] text-left`}>
                <RowIcon lime d={<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>} />
                <RowText
                  title="Retrageți-vă din contract aici"
                  sub={<span data-en={`Only until ${dataText(props.retragere, true, false)}`}>Doar până pe {dataText(props.retragere, false, false)}</span>}
                />
                <Chev />
              </button>
            )}
            {props.consum && (
              <button onClick={props.onConsum} className={`${ROW} w-full text-left`}>
                <RowIcon d={<path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l3.6-4.6" />} />
                <RowText
                  title="Consumul tău"
                  sub={
                    <>
                      <span data-en={`${props.consum.folosit}% used, starts over on ${dataText(props.consum.revine, true, false).replace(" ", "\u00a0")}`}>{`${props.consum.folosit}% folosit, se reia pe ${dataText(props.consum.revine, false, false).replace(" ", "\u00a0")}`}</span>
                      <BaraConsum d={props.consum} />
                    </>
                  }
                />
                <Chev />
              </button>
            )}
          </div>
        )}

        <div>
          <p className={SEC}>Notificări</p>
          <div className={GRP}>
            <div className={ROW}>
              <RowIcon d={<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" />} />
              <RowText title="Notificări" sub={notifText} />
              {props.notify === "off" && <Switch on={props.notifyOn} onChange={props.onNotify} label="Notificări" />}
            </div>
            {props.exactOff && (
              <div className={ROW}>
                <RowIcon d={<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>} />
                <RowText title="Să vină la timp" sub="Fără asta, Android le poate întârzia" />
                <button onClick={props.onExact} className="min-h-10 shrink-0 rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D]">
                  Permite
                </button>
              </div>
            )}
            <CandTaci f={props.chogni} onSaved={props.onChogni} />
          </div>
        </div>

        <InvitaSectiune />
        <LimbaSectiune />
        <SigurantaSectiune />
        <VibratiiSectiune />

        <div>
          <p className={SEC}>Aspect</p>
          <div className={GRP}>
            <button onClick={() => setTeme(true)} className={`${ROW} w-full text-left`}>
              <RowIcon lime d={<><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" /></>} />
              <RowText title="Temă" sub={tema} />
              <Chev />
            </button>
          </div>
        </div>

        <div>
          <p className={SEC}>Ajutor</p>
          <div className={GRP}>
            <button onClick={props.onTur} className={`${ROW} w-full text-left`}>
              <RowIcon lime d={<path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" fill="currentColor" />} />
              <RowText title="Refă turul" sub="Îți arată din nou ce poate Fulger" />
              <Chev />
            </button>
          </div>
        </div>

        <div>
          <p className={SEC}>Datele tale</p>
          <div className={GRP}>
            {props.acord && (
              <div className={ROW}>
                <RowIcon d={<path d="M4 5h16v11H9l-5 4zM8.5 10.5l2.3 2.3 4.7-4.6" />} />
                <RowText title="Acordul pentru răspunsuri" sub={props.acord.on ? "Mesajele, pozele și vocea ajung la furnizorii care îl ajută să răspundă" : props.acord.nesalvat ? "Oprit, dar încă nesalvat. Mai încerc singur." : "Oprit. Fără acord nu-ți poate răspunde."} />
                <Switch on={props.acord.on} label="Acordul pentru răspunsuri" onChange={props.acord.schimba} />
              </div>
            )}
            <AntrenareRow />
            <a href="/confidentialitate" className={ROW}>
              <RowIcon d={<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />} />
              <RowText title="Confidențialitate și termeni" />
              <Chev />
            </a>
          </div>
        </div>

        {props.admin && (
          <div className={GRP}>
            <Link href="/admin" className={ROW}>
              <RowIcon lime d={<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />} />
              <RowText title="Panou admin" sub="Doar pentru tine" />
              <Chev />
            </Link>
          </div>
        )}

        <button
          onClick={async () => {
            if (!confirmOut) return setConfirmOut(true);
            await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
            location.replace("/login");
          }}
          className="min-h-12 text-[15px] font-medium text-[#FF8A7A]"
        >
          {confirmOut ? "Atinge din nou ca să ieși" : "Ieși din cont"}
        </button>
        {!props.admin && <StergeCont cont={props.account} retragere={props.retragere > 0} />}

        <div className="mt-auto">
          <Version />
        </div>
      </div>
    </section>
    {teme && <Teme onBack={() => setTeme(false)} />}
    {retrag && <Retragere onBack={() => setRetrag(false)} pas={props.pasRetragere} />}
    </>
  );
}

/** Ștergerea contului (o cere și Apple): definitiv, după o confirmare. */
/** `retragere`: e în primele 14 zile, când își poate lua banii înapoi pe zilele nefolosite. */
function StergeCont({ cont, retragere }: { cont: string | null; retragere: boolean }) {
  const [pas, setPas] = useState<"" | "intreb" | "sterg">("");
  const [err, setErr] = useState("");
  const sterge = async () => {
    setPas("sterg");
    setErr("");
    const r = await fetch("/api/cont/sterge", { method: "POST", headers: { "content-type": "application/json" }, body: '{"eu":true}' }).catch(() => null);
    if (!r?.ok) {
      const d = await r?.json().catch(() => null);
      setErr(d?.error || "Nu am putut șterge contul acum. Mai încearcă.");
      return setPas("intreb");
    }
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith(STATE_KEY) || DATE_CONT.includes(k) || k === CONT_KEY || (cont && k === cheieAcord(cont))) localStorage.removeItem(k);
    } catch {}
    await fetch("/api/auth/iesire", { method: "POST" }).catch(() => {});
    location.replace("/login");
  };
  if (!pas)
    return (
      <button onClick={() => setPas("intreb")} className="-mt-2 min-h-11 text-[14px] text-[#8A8A83]">
        Șterge contul
      </button>
    );
  return (
    <div role="alert" className="rounded-2xl border border-[#FF6B5A]/40 bg-[#FF6B5A]/[.08] p-4 text-[14px] leading-5">
      <p>Ștergi definitiv contul, cu toate mesajele, memoria și setările lui. Dacă ai abonament, se oprește pe loc și pierzi zilele rămase din luna plătită. Nu se mai poate recupera.</p>
      {retragere && (
        <p className="mt-2">Ești în primele 14 zile. Ca să primești banii pe zilele nefolosite, retrage-te întâi din contract, din rândul de sub Abonament. Pentru ștergerea contului ne scrii apoi la contact@fulger.app.</p>
      )}
      {err && <p className="mt-2 text-[13px] text-[#FFB39A]">{err}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => void sterge()} disabled={pas === "sterg"} className="min-h-11 rounded-full bg-[#FF6B5A] px-5 font-semibold text-[#0E0E0D] disabled:opacity-60">
          {pas === "sterg" ? "Se șterge…" : "Da, șterge definitiv"}
        </button>
        <button onClick={() => setPas("")} disabled={pas === "sterg"} className="min-h-11 rounded-full border border-[#2A2A28] px-5 font-medium">
          Renunță
        </button>
      </div>
    </div>
  );
}

/** Prețul Pro de acum, de pe server: cum se scrie și suma în bani (o trimitem la plată, ca să nu ia alt preț decât cel văzut). */
type ProPret = { pret: string; bani: number };

/** Fulger Pro (prețul vine din server), cu modelul cel mai puternic. Cine are deja abonament plătește acum doar diferența. */
function ProRow({ pro, pret, onPret, onPro }: { pro: boolean; pret: ProPret; onPret?: (p: ProPret) => void; onPro: () => void }) {
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const alegere = useConsum()?.alegere;
  if (pro)
    return (
      <div className={ROW}>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-medium">
            Fulger <span className="rounded-md border border-[color:var(--fg-acc)] px-1.5 text-[11px] leading-[18px] font-bold tracking-wide text-[color:var(--fg-acc)]">PRO</span>
          </p>
          <p className="mt-0.5 text-[13px] text-[#A3A39C]">{msg || (alegere ? "Ai Pro și Pro V3.2, le schimbi din chat." : "Răspunsuri mai bune, mai multe apeluri și poze.")}</p>
        </div>
      </div>
    );
  return (
    <div id="fg-treci-pro" className="px-4 py-3">
      <div className="flex min-h-[34px] items-center gap-3.5">
        <RowIcon lime d={<path d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15.5px] font-medium">
            Treci la Fulger <span className="rounded-md border border-[color:var(--fg-acc)] px-1.5 text-[11px] leading-[18px] font-bold tracking-wide text-[color:var(--fg-acc)]">PRO</span>
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#8A8A83]">{msg || `Mai deștept la orice. ${pret.pret} pe lună.`}</p>
        </div>
        {!ask && (
          <button
            onClick={() => {
              setAsk(true);
              // aplicație rămasă deschisă: luăm prețul de acum
              void fetch("/api/auth/eu")
                .then((r) => r.json())
                .then((d) => typeof d.proPret === "string" && onPret?.({ pret: d.proPret, bani: Number(d.proBani) || 0 }))
                .catch(() => {});
            }}
            className="min-h-11 rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D] hover:brightness-105"
          >
            Treci
          </button>
        )}
      </div>
      {ask && (
        <div className="mt-3 rounded-2xl border border-[#2A2A28] bg-[#171716] p-3.5">
          <p className="text-[14px] leading-snug">
            Abonamentul devine <span className="font-semibold">{pret.pret} pe lună</span>. Acum plătești doar diferența pentru zilele rămase din luna asta.
          </p>
          <p className="mt-1.5 text-[12.5px] leading-snug text-[#A3A39C]">
            <span>Dacă apeși pe „Plătește”, ești de acord cu</span>{" "}
            <a href="/termeni" target="_blank" rel="noopener" className="underline underline-offset-2">Termenii</a>
            <span> și ceri ca Pro să pornească imediat. Suma plătită nu se rambursează, în afară de cazurile prevăzute de lege.</span>
          </p>
          <div className="mt-3 flex gap-2">
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMsg("");
                const res = await fetch("/api/plata/pro", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bani: pret.bani }) }).catch(() => null);
                const data = await res?.json().catch(() => null);
                if (res?.ok && data?.url) return location.assign(data.url);
                if (res?.ok && data?.pro) {
                  setMsg("Gata, ești pe Fulger Pro.");
                  onPro();
                } else if (res?.status === 409 && typeof data?.bani === "number") {
                  // prețul s-a schimbat între timp: îl arătăm pe cel nou și întrebăm iar
                  onPret?.({ pret: data.pret, bani: data.bani });
                  setMsg(data.error);
                  return setBusy(false);
                } else setMsg(data?.error ?? "N-a mers. Mai încearcă.");
                setBusy(false);
                setAsk(false);
              }}
              className="min-h-11 flex-1 rounded-full bg-[color:var(--fg-acc)] px-4 text-sm font-semibold text-[#0E0E0D] disabled:opacity-50"
            >
              {busy ? "…" : "Plătește și treci pe Pro"}
            </button>
            <button disabled={busy} onClick={() => setAsk(false)} className="min-h-11 rounded-full border border-[#2A2A28] px-4 text-sm font-medium">
              Nu acum
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Abonamentul: pagina Stripe unde vezi plățile, schimbi cardul sau te oprești. */
function Billing() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const res = await fetch("/api/plata/abonament", { method: "POST" }).catch(() => null);
          const data = await res?.json().catch(() => null);
          if (res?.ok && data?.url) return location.assign(data.url);
          setMsg(data?.error ?? "Nu s-a deschis. Mai încearcă.");
          setBusy(false);
        }}
        className={`${ROW} w-full text-left disabled:opacity-60`}
      >
        <RowIcon d={<><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18" /></>} />
        <RowText title="Abonament" sub={msg || (busy ? "Se deschide…" : "Plăți, card sau oprire")} />
        <Chev />
      </button>
  );
}


/** Butonul 👍 / 👎 de sub un răspuns. */
/** Un singur răspuns citit odată: dacă pornești altul, primul se oprește. */
let seCiteste: (() => void) | null = null;
/** O clipă de liniște: o pornim chiar în atingere, ca iPhone-ul să lase playerul să cânte și după ce vine vocea. */
let liniste: string | null = null;
function linisteWav() {
  if (liniste) return liniste;
  const n = 800, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const w = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
  v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  return (liniste = URL.createObjectURL(new Blob([b], { type: "audio/wav" })));
}

/** „Ascultă”: răspunsul lui Fulger citit cu vocea lui (apare sub fiecare răspuns). */
function Asculta({ text }: { text: string }) {
  const [st, setSt] = useState<"" | "incarc" | "canta" | "eroare">("");
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const apasa = () => {
    if (st === "incarc" || st === "canta") return stop.current?.();
    seCiteste?.();
    // pe iPhone, fără asta vocea tace când telefonul e pe silențios; așa cântă ca un video
    const sesiune = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    try {
      if (sesiune) sesiune.type = "playback";
    } catch {}
    const audio = new Audio(linisteWav());
    audio.setAttribute("playsinline", "");
    void audio.play().catch(() => {});
    const ctrl = new AbortController();
    let url = "";
    let gata = false;
    const opreste = (eroare = false) => {
      if (gata) return;
      gata = true;
      ctrl.abort();
      audio.pause();
      try {
        if (sesiune) sesiune.type = "auto";
      } catch {}
      if (url) URL.revokeObjectURL(url);
      setSt(eroare ? "eroare" : "");
      if (eroare) setTimeout(() => setSt((x) => (x === "eroare" ? "" : x)), 2500);
      if (seCiteste === stop.current) seCiteste = null;
      stop.current = null;
    };
    const opresteSimplu = () => opreste();
    stop.current = opresteSimplu;
    seCiteste = opresteSimplu;
    setSt("incarc");
    let pas = "cerere";
    const raport = (e: unknown) =>
      void fetch("/api/fulger/voce", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pas: `${pas} · ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}` }),
        keepalive: true,
      }).catch(() => {});
    void (async () => {
      try {
        const res = await fetch("/api/fulger/voce", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: text.slice(0, 1500) }),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`status ${res.status}`);
        pas = "descărcare";
        const blob = await res.blob();
        if (gata) return;
        pas = `redare ${blob.type} ${blob.size}`;
        url = URL.createObjectURL(blob);
        audio.onplaying = () => !gata && setSt("canta");
        audio.onended = () => opreste();
        audio.onerror = () => {
          if (gata) return;
          raport(new Error(`player ${audio.error?.code ?? "?"} ${audio.error?.message ?? ""}`));
          opreste(true);
        };
        audio.src = url;
        await audio.play();
      } catch (e) {
        if (gata) return;
        raport(e);
        opreste(true);
      }
    })();
  };
  return (
    <button
      type="button"
      onClick={apasa}
      aria-label={st === "incarc" || st === "canta" ? "Oprește" : "Ascultă răspunsul"}
      className={`-my-2 ml-0.5 inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-semibold ${st === "incarc" || st === "canta" ? "text-[color:var(--fg-acc)]" : "text-[#8A8A83] hover:text-[#CFCFC8]"}`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {st === "canta" ? (
          <path d="M8 5v14M16 5v14" />
        ) : (
          <>
            <path d="M11 5 6 9H3v6h3l5 4z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        )}
      </svg>
      {st === "incarc" ? "Se încarcă" : st === "canta" ? "Oprește" : st === "eroare" ? "Nu a mers" : "Ascultă"}
    </button>
  );
}

function Nota({ sus, on, onClick }: { sus?: boolean; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={sus ? "Răspuns bun" : "Răspuns slab"}
      aria-pressed={on}
      className={`-my-2 grid size-8 place-items-center rounded-full ${on ? "text-[color:var(--fg-acc)]" : "text-[#6E6E68] hover:text-[#CFCFC8]"}`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={sus ? undefined : { transform: "rotate(180deg)" }}>
        <path d="M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z" />
      </svg>
    </button>
  );
}

/** Prima dată când dă o notă: îl întrebăm dacă vrea să ajute la îmbunătățirea Fulger. */
function AcordAntrenare({ onAlege, onClose }: { onAlege: (da: boolean) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button aria-label="Închide" onClick={onClose} className="absolute inset-0 bg-black/55" />
      <section role="dialog" aria-modal="true" aria-labelledby="fg-acord" className="fg-up relative w-full max-w-[480px] rounded-t-[28px] border-t border-[#2A2A28] bg-[#141413] px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))]">
        <h2 id="fg-acord" className="text-xl font-semibold">Ne ajuți să-l facem mai bun?</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#CFCFC8]">
          Când dai o notă, păstrăm mesajul tău și răspunsul lui Fulger, ca să învețe ce merge și ce nu. Fără numele sau contul tău. Mailurile, telefoanele și alte numere le scoatem înainte.
        </p>
        <p className="mt-2 text-[13px] leading-snug text-[#8A8A83]">Poți opri oricând din Setări.</p>
        <div className="mt-5 flex flex-col gap-2">
          <button onClick={() => onAlege(true)} className="min-h-12 rounded-full bg-[color:var(--fg-acc)] text-[15px] font-semibold text-[#0E0E0D]">
            Da, ajut
          </button>
          <button onClick={() => onAlege(false)} className="min-h-12 rounded-full border border-[#2A2A28] text-[15px] font-medium text-[#F4F4F1]">
            Doar nota, fără mesaje
          </button>
        </div>
      </section>
    </div>
  );
}

/** În Setări: pornește sau oprește ajutorul la îmbunătățirea Fulger. */
function AntrenareRow() {
  // Rândul apare imediat (cu ultima valoare știută), ca Setările să nu sară când vine răspunsul.
  const [on, setOn] = useState(false);
  const [gata, setGata] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("fulger-antrenare") === "1") setOn(true);
    } catch {}
    fetch("/api/fulger/antrenare")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setOn(!!d.acord);
        try {
          localStorage.setItem("fulger-antrenare", d.acord ? "1" : "0");
        } catch {}
      })
      .catch(() => {})
      .finally(() => setGata(true));
  }, []);
  return (
    <div className={ROW}>
      <RowIcon d={<path d="M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z" />} />
      <RowText title="Ajută-l să învețe" sub={on ? "Din notele tale, cu mesajul, anonim" : "Se păstrează doar notele, fără mesaje"} />
      <Switch
        on={on}
        label="Ajută la îmbunătățirea Fulger"
        onChange={() => {
          if (!gata) return;
          const v = !on;
          setOn(v);
          try {
            localStorage.setItem("fulger-antrenare", v ? "1" : "0");
          } catch {}
          void fetch("/api/fulger/antrenare", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ acord: v }) }).catch(() => {});
        }}
      />
    </div>
  );
}
