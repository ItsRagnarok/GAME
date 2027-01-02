import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { File } from "expo-file-system";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import * as Notifications from "expo-notifications";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type MutableRefObject, type ReactNode, type RefObject } from "react";
import {
  AccessibilityInfo,
  ActionSheetIOS,
  Alert,
  Animated,
  AppState,
  Dimensions,
  Easing,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { acordAjuns, acordDat, acordRefuzat, cereDinNouAcord, useAcord } from "@/lib/acord";
import { useBlocat } from "@/lib/lacat";
import { FARA_ACORD, transcrie } from "@/lib/api";
import { pozeLaRand, retry, scoateDinRand, send, stop, trimiteCoada, ui, useLive, vazuteLive, type Live, type Poza } from "@/lib/brain";
import { chogniEticheta } from "@/lib/chogni";
import { arataCard90, improspateaza, useConsum } from "@/lib/consum";
import { antrenareCerut, setAntrenare } from "@/lib/cont";
import { incarcaLeg, trimiteLeg, trimiteNota, turGata, turVazut, type Leg, type Provocare } from "@/lib/legatura";
import { loadPozeInfo, newConv, removeConv, seScrie, switchConv, syncServer, titleOf, watchNetwork } from "@/lib/conv";
import { POZE_PE_MESAJ, RECORDING, VOCAL_MAX_SEC, VOCAL_TIP, alegePoze, citeste, opresteCitirea, useCitire } from "@/lib/media";
import { flushSaves, get, maxConv, set, useStore, type ConvId, type Msg } from "@/lib/store";
import { C, F, alfa, amesteca, useAccent } from "@/lib/theme";
import { AlegeVarianta, AntetVarianta, Card90 } from "@/ui/AlegeVarianta";
import { Avertizare } from "@/ui/Avertizare";
import type { Avertizare as Avertizare3D } from "@/lib/avertizari";
import { areAvertizare, avertizariCitite, iaAvertizarea } from "@/lib/avertizari-stare";
import { Bolt, CALL_ICONS, CHAT_ICONS, Icon, ICONS } from "@/ui/Bolt";
import { FaraAcord } from "@/ui/Acord";
import { ButonRaspuns, CardMail, ScrieMail } from "@/ui/CardMail";
import { mailuri, useScris } from "@/lib/mail";
import { despartePostare } from "@/lib/postare-bloc";
import { incarcaInsta } from "@/lib/insta";
import { CardPostare } from "@/ui/CardPostare";
import { cereRaspuns, desparteMail, dinCasuta, faraRaspunde, mailCaText, type BlocMail } from "@/lib/mail-bloc";
import { Actualizare } from "@/ui/Actualizare";
import { Cauta } from "@/ui/Cauta";
import { LegToast, NivelNou, ProvocareCard, RezumatDuminica } from "@/ui/Legatura";
import { AcordAntrenare, NotaBtn } from "@/ui/Nota";
import { TUR_KEY, Tur } from "@/ui/Tur";
import { Dust } from "@/ui/Dust";
import { lin } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { TextFulger, TextTau } from "@/ui/Mesaj";
import { sunetOcupat, sunetPocnet } from "@/lib/sunete";
import { ChatGol } from "@/ui/Trasnet";
import { AnunturiCadou, PastilaCadou, useCadou } from "@/ui/Cadou";
import { vibreaza } from "@/lib/vibratii";
import { limbaUi, tr } from "@/lib/limba";
import { smsCaText } from "@/lib/sms";
import { laCerereaDeScris } from "@/lib/apel";
import { incarcaProba, inchideFinal, pasProba, probaGata, useFinalProba, useProba } from "@/lib/proba";
import { ProbaBara, ProbaChogni, ProbaFinal, ProbaSpreApel, ProbaStart, ProbaSugestie, ProbaTerminata } from "@/ui/Proba";

const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const durata = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** Ziua, ca număr (aaaallzz): ieftin de comparat. */
const ziDin = (ms: number) => {
  const d = new Date(ms);
  return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
};
const dayLabel = (ms: number) => {
  const now = new Date();
  const ieri = new Date(now);
  ieri.setDate(now.getDate() - 1);
  const z = ziDin(ms);
  if (z === ziDin(now.getTime())) return "Azi";
  if (z === ziDin(ieri.getTime())) return "Ieri";
  return new Date(ms).toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
};
const tap = () => void vibreaza("gest");

// Curbele de pe site (globals.css).
/** fg-pop / fg-drawer / fg-offline: cubic-bezier(.2, .85, .2, 1). */
const EASE_POP = Easing.bezier(0.2, 0.85, 0.2, 1);
/** ease-in-out din CSS. */
const EASE_IO = Easing.bezier(0.42, 0, 0.58, 1);
/** „ease” din CSS (implicit). */
const EASE_CSS = Easing.bezier(0.25, 0.1, 0.25, 1);

/** Pașii lui Fulger, cum îi vede omul: în timp ce lucrează și după (ca pe site). */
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
  // Fără nume de furnizori în aplicație.
  intreaba_chatgpt: ["Cer o a doua părere", "Am cerut o a doua părere"],
};
const pas = (u: string, gata: boolean) => (PAS[u] ?? ["Lucrez", "Gata"])[gata ? 1 : 0];

/** „Reduce mișcarea” din setările telefonului: fără animații. */
function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOn);
    return () => sub.remove();
  }, []);
  return on;
}

/** O valoare care merge în buclă 0 → 1, pe firul nativ (oprită când telefonul cere mai puțină mișcare). */
function useBucla(ms: number, still: boolean, pornit = true) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still || !pornit) return;
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [v, ms, still, pornit]);
  return v;
}
/** Progresul unei bucle întârziate cu `d` din ciclu (ca animation-delay pe site). */
const faza = (v: Animated.Value, d: number) => Animated.modulo(Animated.add(v, 1 - d), 1);

// ---- Lista de mesaje ----

type MsgItem = { k: string; type: "msg"; m: Msg; i: number; first: boolean; last: boolean; next: boolean };
type Item = { k: string; type: "day"; label: string } | { k: string; type: "new"; label: string } | MsgItem;

/** Bula goală (încă vine răspunsul) nu apare: în locul ei sunt pașii, punctele sau bula care se scrie. */
const vizibil = (m: Msg) => m.role === "user" || !!m.content || !!m.error || !!m.call;
/** Același mesaj, cu aceeași poziție în grup: același obiect (lista nu-l redesenează degeaba). */
const itemCache = new WeakMap<Msg, MsgItem>();

function build(messages: Msg[]): Item[] {
  const out: Item[] = [];
  let ziPrev = -1;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    // Cele de la rând stau sub răspunsul care vine (vezi „LaRand”), nu în listă.
    if (!vizibil(m) || m.rand) continue;
    // Ca pe site: grupurile și „Văzut” se uită la mesajul de dinainte și de după, chiar dacă e bula goală care se scrie.
    const prev = messages[i - 1], next = messages[i + 1];
    const zi = ziDin(m.at);
    if (zi !== ziPrev) out.push({ k: `d${zi}`, type: "day", label: dayLabel(m.at) });
    ziPrev = zi;
    if (m.nudge && !prev?.nudge) out.push({ k: `n${i}`, type: "new", label: `Mesaje noi · ${clock(m.at)}` });
    const first = !prev || prev.role !== m.role || !!prev.nudge !== !!m.nudge;
    const last = !next || next.role !== m.role || !!next.nudge !== !!m.nudge;
    const c = itemCache.get(m);
    if (c && c.i === i && c.first === first && c.last === last && c.next === !!next) out.push(c);
    else {
      const it: MsgItem = { k: `m${i}`, type: "msg", m, i, first, last, next: !!next };
      itemCache.set(m, it);
      out.push(it);
    }
  }
  return out.reverse();
}

/** Cele trei puncte care clipesc (ca pe site: 1,1 s, pe rând). */
function Puncte({ still, gap }: { still: boolean; gap: number }) {
  useAccent();
  const v = useBucla(1100, still);
  const ops = useMemo(
    () => [0, 0.15, 0.3].map((d) => faza(v, d / 1.1).interpolate({ inputRange: [0, 0.4, 0.8, 1], outputRange: [0.25, 1, 0.25, 0.25], easing: EASE_IO })),
    [v],
  );
  return (
    <View style={{ flexDirection: "row", gap }}>
      {ops.map((o, i) => (
        <Animated.View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime, opacity: still ? 0.6 : o }} />
      ))}
    </View>
  );
}

function Dots({ still }: { still: boolean }) {
  return (
    <Intrare on={!still}>
      <View accessibilityLabel={tr("Fulger scrie")} style={{ alignSelf: "flex-start", paddingVertical: 15, paddingHorizontal: 16, backgroundColor: C.bubble, borderRadius: 20, borderBottomLeftRadius: 6, marginTop: 4 }}>
        <Puncte still={still} gap={6} />
      </View>
    </Intrare>
  );
}

/** Pasul de acum: trăsnetul pulsează (ca pe site: 1 s, se aprinde și crește puțin). */
function Pulse({ still }: { still: boolean }) {
  const v = useBucla(1000, still);
  const st = useMemo(
    () => ({
      opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.45, 1, 0.45], easing: EASE_IO }),
      transform: [{ scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.9, 1.1, 0.9], easing: EASE_IO }) }],
    }),
    [v],
  );
  return (
    <Animated.View style={still ? undefined : st}>
      <Bolt size={13} />
    </Animated.View>
  );
}

/** Pașii, unul sub altul: cel de acum se mișcă, cei făcuți au bifă. Fiecare intră ușor (`pop`). */
function Pasi({ pasi, lucreaza, still, pop }: { pasi: string[]; lucreaza: boolean; still: boolean; pop: boolean }) {
  useAccent();
  return (
    <View accessibilityLiveRegion="polite" style={{ alignSelf: "flex-start", gap: 4, marginBottom: 4 }}>
      {pasi.map((u, k) => {
        const acum = lucreaza && k === pasi.length - 1;
        return (
          <Intrare key={k} on={pop}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {acum ? <Pulse still={still} /> : <Icon d={CHAT_ICONS.check} size={13} color={C.lime} width={3} />}
              <T style={{ fontSize: 12.5, color: acum ? C.soft : C.dim }}>{`${pas(u, !acum)}${acum ? "…" : ""}`}</T>
            </View>
          </Intrare>
        );
      })}
    </View>
  );
}

/** Bulele noi intră ușor de jos (ca pe site: 300 ms; fără, dacă telefonul cere mai puțină mișcare). */
function Intrare({ on, children }: { on: boolean; children: ReactNode }) {
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (on) Animated.timing(v, { toValue: 1, duration: 300, easing: EASE_POP, useNativeDriver: true }).start();
  }, [on, v]);
  if (!on) return <>{children}</>;
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>;
}

/** Urcă și apare la deschidere (ca „fg-up” de pe site: 500 ms, cu întârziere). */
function Urca({ delay, still, children }: { delay: number; still: boolean; children: ReactNode }) {
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 500, delay, easing: EASE_CSS, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, still]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}

/** Apelul, în chat: cât a durat și, la cerere, tot ce v-ați spus. */
function CallCard({ call }: { call: NonNullable<Msg["call"]> }) {
  useAccent();
  const [open, setOpen] = useState(false);
  const m = Math.floor(call.secs / 60), s = call.secs % 60;
  return (
    <View style={{ alignSelf: "center", width: "88%", marginVertical: 8, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: C.edge, backgroundColor: "#161615" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.bubble, alignItems: "center", justifyContent: "center" }}>
          <Icon d={CALL_ICONS.phone} size={19} color={C.lime} />
        </View>
        <View style={{ flex: 1 }}>
          <T weight="semibold">Apel vocal</T>
          <T style={{ fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>{`${clock(call.at)} · ${m ? `${m} min ` : ""}${s} s`}</T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Sună din nou")}
          onPress={() => {
            if (!acordDat()) return cereDinNouAcord();
            opresteCitirea();
            router.push("/apel");
          }}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Icon d={CALL_ICONS.phone} size={20} color={C.lime} />
        </Pressable>
      </View>
      {call.lines.length > 0 && (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 44, justifyContent: "center", marginTop: 4 }}>
            <T weight="medium" style={{ fontSize: 13, color: C.lime }}>
              {open ? "Ascunde" : "Vezi ce v-ați spus"}
            </T>
          </Pressable>
          {open && (
            <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, gap: 10 }}>
              {call.lines.map((l, i) => (
                <View key={i}>
                  <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.7, color: l.who === "el" ? C.lime : "#6E6E68" }}>
                    {l.who === "el" ? "FULGER" : "TU"}
                  </T>
                  <T selectable style={{ fontSize: 14, lineHeight: 20, color: C.soft }}>
                    {l.text}
                  </T>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** „Ascultă”: răspunsul citit cu vocea lui. */
function Asculta({ k, text }: { k: string; text: string }) {
  useAccent();
  const st = useCitire(k);
  const activ = st === "incarc" || st === "canta";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(activ ? "Oprește citirea" : "Ascultă răspunsul")}
      onPress={() => {
        // Citirea trimite textul la furnizorul de voce: și ea cere acordul.
        if (!activ && !acordDat()) return cereDinNouAcord();
        tap();
        citeste(k, text);
      }}
      hitSlop={8}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 28, paddingHorizontal: 6 }}
    >
      <Icon d={st === "canta" ? CHAT_ICONS.pause : CHAT_ICONS.speaker} size={14} color={activ ? C.lime : C.dim} />
      <T weight="semibold" style={{ fontSize: 11, color: activ ? C.lime : C.dim }}>
        {st === "incarc" ? "Se încarcă" : st === "canta" ? "Oprește" : st === "eroare" ? "Nu a mers" : "Ascultă"}
      </T>
    </Pressable>
  );
}

/** „Reîncearcă” sub mesajul cu eroare (stins cât Fulger scrie, ca pe site). */
/** Cardul cu un mail scris de el, în conversația deschisă. */
function MailDinChat({ bloc }: { bloc: BlocMail }) {
  const conv = useStore((a) => a.conv);
  return <CardMail bloc={bloc} conv={conv} />;
}

/** Sub mesajul despre un mail important: cere un răspuns, ca și cum ai scrie tu în chat. */
function RaspundeMail({ la, nume }: { la: string; nume: string }) {
  const streaming = useStore((a) => a.streaming);
  return <ButonRaspuns disabled={streaming} onPress={() => (acordDat() ? void send(cereRaspuns({ la, nume }, limbaUi() === "en")) : cereDinNouAcord())} />;
}

function Reincearca({ i }: { i: number }) {
  useAccent();
  const streaming = useStore((a) => a.streaming);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: streaming }}
      disabled={streaming}
      onPress={() => retry(i)}
      style={{ marginTop: 4, minHeight: 44, justifyContent: "center", paddingHorizontal: 8, opacity: streaming ? 0.4 : 1 }}
    >
      <T weight="medium" style={{ fontSize: 13, color: C.lime }}>
        Reîncearcă
      </T>
    </Pressable>
  );
}

/** Ceasul mesajului care așteaptă internetul: acul se învârte (4 s). */
function CeasCoada({ still }: { still: boolean }) {
  const v = useBucla(4000, still);
  const rot = useMemo(() => v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }), [v]);
  return (
    <View style={{ width: 12, height: 12 }}>
      <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z" size={12} color={C.dim} width={2.2} />
      <Animated.View style={{ position: "absolute", left: 0, top: 0, transform: still ? undefined : [{ rotate: rot }] }}>
        <Icon d="M12 7v5l3 2" size={12} color={C.dim} width={2.2} />
      </Animated.View>
    </View>
  );
}

type Colturi = { tl: number; tr: number; bl: number; br: number };

/** Inelul din căutare: 3 px în culoarea temei în jurul bulei, apare și se stinge în 500 ms (ca pe site). */
function Inel({ on, r, onGata }: { on: boolean; r: Colturi; onGata: () => void }) {
  const v = useRef(new Animated.Value(0)).current;
  const gata = useRef(onGata);
  gata.current = onGata;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: 500, easing: EASE_CSS, useNativeDriver: true }).start(({ finished }) => {
      if (finished && !on) gata.current();
    });
  }, [on, v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: -3,
        left: -3,
        right: -3,
        bottom: -3,
        borderWidth: 3,
        borderColor: C.lime,
        borderTopLeftRadius: r.tl + 3,
        borderTopRightRadius: r.tr + 3,
        borderBottomLeftRadius: r.bl + 3,
        borderBottomRightRadius: r.br + 3,
        opacity: v,
      }}
    />
  );
}

// Lățimea maximă a unei bule: 80% din lista de mesaje (ecranul fără marginile ei).
const BUBBLE_W = Math.floor((Dimensions.get("window").width - 28) * 0.8);

type BubbleProps = {
  m: Msg;
  i: number;
  first: boolean;
  last: boolean;
  next: boolean;
  /** Se scrie acum (fără note și „Ascultă” până termină). */
  live: boolean;
  anim: boolean;
  still: boolean;
  /** Găsit din căutare: se aprinde o clipă. */
  aprins: boolean;
  onZoom: (src: string) => void;
  onCopy: (t: string) => void;
  onNota: (i: number, nota: 1 | -1) => void;
  /** Mesajul stă la rând: „Scoate” îl ia înapoi. */
  onScoate?: (at: number) => void;
};

const Bubble = memo(function Bubble({ m, i, first, last, next, live, anim, still, aprins, onZoom, onCopy, onNota, onScoate }: BubbleProps) {
  useAccent();
  const [inel, setInel] = useState(false);
  if (aprins && !inel) setInel(true);
  if (m.call)
    return (
      <Intrare on={anim}>
        <CallCard call={m.call} />
      </Intrare>
    );
  const mine = m.role === "user";
  const p = mine || m.error ? null : despartePostare(m.content);
  const b = p && desparteMail(p.text);
  const r = 20, s = 6;
  const colturi: Colturi = { tl: !mine && !first ? s : r, tr: mine && !first ? s : r, bl: !mine ? s : r, br: mine ? s : r };
  const copy = m.content.trim() ? () => onCopy(m.content) : undefined;
  const imgs = m.images ?? [];
  const inner = BUBBLE_W - 28;
  return (
    <Intrare on={anim}>
      <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginTop: first ? 10 : 4 }}>
        {!mine && !!m.pasi?.length && !m.error && <Pasi pasi={m.pasi} lucreaza={false} still={still} pop={anim} />}
        {(!b || !!b.text || !(b.mailuri.length + p!.postari.length)) && (
        <Pressable
          onLongPress={copy}
          delayLongPress={350}
          accessibilityHint={copy ? "Ține apăsat ca să copiezi" : undefined}
          style={{
            maxWidth: "80%",
            paddingVertical: 10,
            paddingHorizontal: 14,
            opacity: m.rand ? 0.6 : 1,
            backgroundColor: mine ? C.lime : C.bubble,
            borderWidth: m.error || m.nudge ? 1 : 0,
            borderColor: m.error ? "#4A2A25" : alfa(C.lime, 0.35),
            borderTopLeftRadius: colturi.tl,
            borderTopRightRadius: colturi.tr,
            borderBottomLeftRadius: colturi.bl,
            borderBottomRightRadius: colturi.br,
          }}
        >
          {mine ? (
            <>
              {imgs.length > 0 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginHorizontal: -6, marginTop: -4, marginBottom: m.content ? 8 : -4, width: inner + 12 }}>
                  {imgs.map((src, k) => (
                    <Pressable key={k} accessibilityRole="imagebutton" accessibilityLabel={tr("Mărește poza")} onPress={() => onZoom(src)} onLongPress={copy}>
                      <Image
                        source={{ uri: src }}
                        accessibilityIgnoresInvertColors
                        resizeMode="cover"
                        style={imgs.length > 1 ? { width: (inner + 8) / 2, height: (inner + 8) / 2, borderRadius: 14 } : { width: inner + 12, height: Math.min(288, inner + 12), borderRadius: 14 }}
                      />
                    </Pressable>
                  ))}
                </View>
              )}
              {m.voce != null && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 2, opacity: 0.7 }}>
                  <Icon d={CHAT_ICONS.mic} size={13} color={C.onLime} width={2.4} />
                  <T weight="semibold" style={{ fontSize: 12, color: C.onLime }}>
                    {m.voce > 0 ? `Mesaj vocal · ${durata(m.voce)}` : "Mesaj vocal"}
                  </T>
                </View>
              )}
              {!!m.content && <TextTau text={faraRaspunde(m.content)} onLongPress={copy} />}
            </>
          ) : m.error ? (
            <T brut style={{ fontSize: 15, lineHeight: 22, color: "#FF9C8F" }}>
              {m.content}
            </T>
          ) : (
            <TextFulger text={b ? b.text : m.content} color={C.text} maxW={inner} onLongPress={copy} />
          )}
          {/* doar sub mesajele puse de aplicație: într-un răspuns obișnuit, eticheta ar putea veni dintr-un mail citat */}
          {m.nudge && b?.raspunde && <RaspundeMail {...b.raspunde} />}
          {inel && <Inel on={aprins} r={colturi} onGata={() => setInel(false)} />}
        </Pressable>
        )}
        {b?.mailuri.map((x, k) => <MailDinChat key={k} bloc={x} />)}
        {p?.postari.map((x, k) => <CardPostare key={`p${k}`} bloc={x} at={m.at} />)}
        {m.error && <Reincearca i={i} />}
        {m.rand ? (
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 6, marginHorizontal: 6 }}>
            <T style={{ fontSize: 11, color: C.dim }}>La rând</T>
            <Pressable accessibilityRole="button" onPress={() => onScoate?.(m.at)} hitSlop={{ top: 12, bottom: 12, left: 4, right: 10 }} style={{ paddingHorizontal: 8 }}>
              <T weight="medium" style={{ fontSize: 11, color: "#CFCFC8" }}>
                Scoate
              </T>
            </Pressable>
          </View>
        ) : mine && m.asteapta ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginBottom: 6, marginHorizontal: 6 }}>
            <CeasCoada still={still} />
            <T style={{ fontSize: 11, color: C.dim }}>Așteaptă internetul</T>
          </View>
        ) : (last || m.nudge) && !m.error && m.content ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginBottom: 6, marginHorizontal: 6 }}>
            <T style={{ fontSize: 11, color: C.dim }}>{mine && next ? `Văzut ${clock(m.at)}` : clock(m.at)}</T>
            {!mine && !live && (
              <>
                <NotaBtn sus on={m.nota === 1} onPress={() => onNota(i, 1)} />
                <NotaBtn on={m.nota === -1} onPress={() => onNota(i, -1)} />
                <Asculta k={`${m.at}:${i}`} text={mailCaText(m.content, limbaUi() === "en")} />
              </>
            )}
          </View>
        ) : null}
      </View>
    </Intrare>
  );
});

type Actiuni = { onZoom: (src: string) => void; onCopy: (t: string) => void; onNota: (i: number, nota: 1 | -1) => void };

/** Răspunsul care vine acum: punctele (și pașii) până apare textul, apoi bula care se scrie.
 *  Doar componenta asta ascultă bucățile răspunsului; lista de deasupra nu se redesenează. */
const LiveZone = memo(function LiveZone({ still, onZoom, onCopy, onNota }: { still: boolean } & Actiuni) {
  const conv = useStore((a) => a.conv);
  // Încă vine răspunsul în conversația asta (bula goală e ultima).
  const activ = useStore((a) => {
    if (!a.streaming) return false;
    // După ea pot sta doar mesajele de la rând.
    const ms = a.chat.messages;
    let k = ms.length - 1;
    while (k >= 0 && ms[k].rand) k--;
    const l = ms[k];
    return !!l && l.role === "assistant" && !l.content && !l.error && !l.call;
  });
  const l = useLive((x) => (x && x.conv === conv ? x : null));
  if (!activ || !l) return null;
  if (!l.content)
    return (
      <View>
        {!!l.pasi?.length && (
          <View style={{ marginTop: 4 }}>
            <Pasi pasi={l.pasi} lucreaza still={still} pop={!still} />
          </View>
        )}
        <Dots still={still} />
      </View>
    );
  return <LiveBubble l={l} still={still} onZoom={onZoom} onCopy={onCopy} onNota={onNota} />;
});

/** Ce ai scris cât încă răspunde: stă sub răspunsul care vine și pleacă imediat ce termină. */
const LaRand = memo(function LaRand({ still, onZoom, onCopy, onNota, onScoate }: { still: boolean; onScoate: (at: number) => void } & Actiuni) {
  const messages = useStore((a) => a.chat.messages);
  const q = useMemo(() => messages.filter((m) => m.rand), [messages]);
  if (!q.length) return null;
  return (
    <View accessibilityLiveRegion="polite">
      {q.map((m, k) => (
        <Bubble key={m.at} m={m} i={-1} first={k === 0} last next={false} live={false} anim={!still} still={still} aprins={false} onZoom={onZoom} onCopy={onCopy} onNota={onNota} onScoate={onScoate} />
      ))}
    </View>
  );
});

function LiveBubble({ l, still, onZoom, onCopy, onNota }: { l: Live; still: boolean } & Actiuni) {
  const m = useMemo<Msg>(() => ({ role: "assistant", content: l.content, at: l.at, ...(l.pasi?.length ? { pasi: l.pasi } : {}) }), [l]);
  return <Bubble m={m} i={-1} first last next={false} live anim={!still} still={still} aprins={false} onZoom={onZoom} onCopy={onCopy} onNota={onNota} />;
}

/** „Mesaje noi”: pe fiecare linie aleargă un punct mic (ca pe site: 2,6 s, al doilea după 0,35 s). */
const NouDivider = memo(function NouDivider({ label, still }: { label: string; still: boolean }) {
  useAccent();
  const [w, setW] = useState(0);
  const v = useBucla(2600, still, w > 0);
  const puncte = useMemo(
    () =>
      [0, 0.35].map((d) => {
        const p = faza(v, d / 2.6);
        return {
          opacity: p.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0], easing: EASE_IO }),
          transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, w], easing: EASE_IO }) }],
        };
      }),
    [v, w],
  );
  const linie = (k: 0 | 1) => (
    <View onLayout={k === 0 ? (e) => setW(e.nativeEvent.layout.width) : undefined} style={{ flex: 1, height: 1, backgroundColor: C.edge }}>
      {!still && w > 0 && <Animated.View style={[{ position: "absolute", left: 0, top: -1, width: 3, height: 3, borderRadius: 1.5, backgroundColor: C.lime }, puncte[k]]} />}
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4, marginTop: 24, marginBottom: 4 }}>
      {linie(0)}
      <T weight="semibold" style={{ fontSize: 12, color: C.lime }}>
        {label}
      </T>
      {linie(1)}
    </View>
  );
});

const ZiPill = memo(function ZiPill({ label }: { label: string }) {
  return (
    <View style={{ alignSelf: "center", marginVertical: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: C.bubble }}>
      <T weight="medium" style={{ fontSize: 12, color: C.muted }}>
        {label}
      </T>
    </View>
  );
});

type ListaProps = Actiuni & {
  listRef: RefObject<FlatList<Item> | null>;
  /** Chatul îi cere listei să sară la mesajul `i` (din căutare). */
  saltRef: MutableRefObject<((i: number) => void) | null>;
  still: boolean;
  aprins: number | null;
  onJos: (jos: boolean) => void;
  onScoate: (at: number) => void;
};

/** Lista de mesaje: ascultă singură conversația, ca restul ecranului să nu se redeseneze odată cu ea. */
const Lista = memo(function Lista({ listRef, saltRef, still, aprins, onJos, onZoom, onCopy, onNota, onScoate }: ListaProps) {
  const messages = useStore((a) => a.chat.messages);
  const conv = useStore((a) => a.conv);
  const items = useMemo(() => build(messages), [messages]);
  // Doar bulele care apar de acum încolo intră animat (nu tot istoricul la deschidere sau la schimbarea conversației).
  const deschis = useRef({ conv, at: Date.now() });
  if (deschis.current.conv !== conv) deschis.current = { conv, at: Date.now() };
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const incercari = useRef(0);

  // Conversație schimbată: începe de jos.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [conv, listRef]);

  useEffect(() => {
    saltRef.current = (i: number) => {
      const idx = itemsRef.current.findIndex((it) => it.type === "msg" && it.i === i);
      if (idx < 0) return;
      incercari.current = 0;
      listRef.current?.scrollToIndex({ index: idx, animated: !still, viewPosition: 0.5 });
    };
    return () => {
      saltRef.current = null;
    };
  }, [saltRef, listRef, still]);

  // Un mesaj de departe, încă nedesenat: sărim aproximativ acolo (se desenează ce e în jur), apoi încercăm iar, de câteva ori.
  const onFail = useCallback(
    (e: { index: number; averageItemLength: number }) => {
      const L = listRef.current;
      if (!L || ++incercari.current > 8) return;
      L.scrollToOffset({ offset: e.averageItemLength * e.index, animated: false });
      setTimeout(() => listRef.current?.scrollToIndex({ index: e.index, animated: false, viewPosition: 0.5 }), 90);
    },
    [listRef],
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      onJos(e.nativeEvent.contentOffset.y < 300);
    },
    [onJos],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Item>) =>
      item.type === "msg" ? (
        <Bubble
          m={item.m}
          i={item.i}
          first={item.first}
          last={item.last}
          next={item.next}
          live={false}
          anim={!still && item.m.at >= deschis.current.at && !vazuteLive.has(item.m.at)}
          still={still}
          aprins={aprins === item.i}
          onZoom={onZoom}
          onCopy={onCopy}
          onNota={onNota}
        />
      ) : item.type === "day" ? (
        <ZiPill label={item.label} />
      ) : (
        <NouDivider label={item.label} still={still} />
      ),
    [still, aprins, onZoom, onCopy, onNota],
  );
  const live = useMemo(
    () => (
      <View>
        <LiveZone still={still} onZoom={onZoom} onCopy={onCopy} onNota={onNota} />
        <LaRand still={still} onZoom={onZoom} onCopy={onCopy} onNota={onNota} onScoate={onScoate} />
      </View>
    ),
    [still, onZoom, onCopy, onNota, onScoate],
  );

  return (
    <FlatList
      ref={listRef}
      inverted
      data={items}
      keyExtractor={(it) => it.k}
      renderItem={renderItem}
      onScrollToIndexFailed={onFail}
      // Lista e întoarsă: „sus” în stil e jos pe ecran. Ca pe site: 16 deasupra primului mesaj, 8 sub ultimul.
      contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 16 }}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={64}
      initialNumToRender={16}
      maxToRenderPerBatch={12}
      windowSize={15}
      ListHeaderComponent={live}
    />
  );
});

// ---- Meniul ----

const MenuRand = memo(function MenuRand({ label, icon, onPress, right, lime }: { label: string; icon: string; onPress: () => void; right?: string | null; lime?: boolean }) {
  useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(right ? `${label}, ${right}` : label)}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 10, borderRadius: 14, backgroundColor: pressed ? "rgba(255,255,255,.05)" : "transparent" })}
    >
      <Icon d={icon} color={lime ? C.lime : C.muted} width={2} />
      <T style={{ flex: 1, fontSize: 16 }}>{label}</T>
      {right ? <T style={{ fontSize: 12.5, color: lime ? C.lime : "#6E6E68" }}>{right}</T> : null}
    </Pressable>
  );
});

const versiune = (() => {
  const v = Constants.expoConfig?.version;
  const model = (Constants.expoConfig?.extra as { model?: unknown } | undefined)?.model;
  const b = (Constants.expoConfig?.extra as { build?: unknown } | undefined)?.build;
  return `AN v${v}${b ? ` (#${String(b)})` : ""}${model ? ` · Model Fulger v${String(model)}` : ""}`;
})();

const Menu = memo(function Menu({ open, onClose, still }: { open: boolean; onClose: () => void; still: boolean }) {
  useAccent();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const W = Math.min(318, Math.round(width * 0.86));
  const v = useRef(new Animated.Value(0)).current;
  // Rămâne pe ecran cât se închide (animat), apoi dispare.
  const [montat, setMontat] = useState(open);
  if (open && !montat) setMontat(true);
  const deschis = useRef(open);
  deschis.current = open;
  const [confirm, setConfirm] = useState<ConvId | null>(null);
  const email = useStore((a) => a.email);
  const convs = useStore((a) => a.convs);
  const conv = useStore((a) => a.conv);
  const others = useStore((a) => a.others);
  const unread = useStore((a) => a.unread);
  const pro = useStore((a) => a.pro);
  const streaming = useStore(seScrie);
  const activeTitle = useStore((a) => (open ? titleOf(a.chat.messages) : ""));
  const poateNoua = useStore((a) => a.convs.length < maxConv(a.pro) && !seScrie(a));
  const chogni = useStore((a) => chogniEticheta(a.chogni));
  useEffect(() => {
    if (!open) setConfirm(null);
    if (still) {
      v.setValue(open ? 1 : 0);
      if (!open) setMontat(false);
      return;
    }
    // Ca pe site (fg-drawer): vine din stânga 40 px și apare, 300 ms.
    const a = Animated.timing(v, { toValue: open ? 1 : 0, duration: open ? 300 : 200, easing: open ? EASE_POP : EASE_CSS, useNativeDriver: true });
    if (open) {
      a.start();
      return () => a.stop();
    }
    // Închis = scos de tot, și când închiderea e întreruptă: altfel fereastra ar rămâne sus, invizibilă,
    // și ar lua toate atingerile (iar iOS n-ar mai deschide nicio altă fereastră peste chat).
    const scoate = () => {
      if (!deschis.current) setMontat(false);
    };
    a.start(scoate);
    const t = setTimeout(scoate, 450);
    return () => {
      a.stop();
      clearTimeout(t);
    };
  }, [open, v, still]);
  const go = (path: "/setari" | "/personalizare" | "/chogni" | "/conexiuni" | "/nucleu") => {
    onClose();
    router.push(path);
  };
  const initiala = (email ?? "F").trim().charAt(0).toUpperCase();
  return (
    <Modal visible={montat} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.6)", opacity: v }}>
        <Pressable accessibilityLabel={tr("Închide meniul")} onPress={onClose} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: W,
          backgroundColor: "#121211",
          borderRightWidth: 1,
          borderRightColor: "#1F1F1E",
          opacity: v,
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }],
        }}
      >
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: Math.max(24, insets.top), paddingBottom: Math.max(20, insets.bottom) }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 24 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.bg, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
              <Bolt size={22} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="semibold" style={{ fontSize: 19 }}>
                Fulger
              </T>
              <T style={{ fontSize: 13, color: C.dim }}>Ce facem azi?</T>
            </View>
            {pro && (
              <View style={{ borderWidth: 1, borderColor: alfa(C.lime, 0.4), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                <T weight="bold" style={{ fontSize: 12, color: C.lime }}>
                  PRO
                </T>
              </View>
            )}
          </View>

          <View style={{ paddingHorizontal: 14, paddingBottom: 24 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, paddingBottom: 8 }}>
              <T weight="semibold" style={{ fontSize: 12, letterSpacing: 0.72, color: "#6E6E68" }}>
                CONVERSAȚII
              </T>
              {poateNoua && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr("Conversație nouă")}
                  onPress={() => {
                    tap();
                    if (newConv()) {
                      sunetPocnet();
                      onClose();
                    }
                  }}
                  hitSlop={6}
                  style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 6, marginRight: -6 }}
                >
                  <T weight="semibold" style={{ fontSize: 14, color: C.lime }}>
                    + Nouă
                  </T>
                </Pressable>
              )}
            </View>
            <View style={{ gap: 4 }}>
              {convs.map((c, i) => {
                const active = c === conv;
                const title = active ? activeTitle : titleOf(others[c]?.messages ?? []);
                if (confirm === c)
                  return (
                    <View key={c} style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: "#1C1C1B" }}>
                      <T style={{ fontSize: 14, lineHeight: 20 }}>Ștergi conversația? Se șterge tot din ea, și din memoria lui.</T>
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setConfirm(null);
                            void vibreaza("sterge");
                            void removeConv(c);
                          }}
                          style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: "#FF8A7A", alignItems: "center", justifyContent: "center" }}
                        >
                          <T weight="semibold" style={{ fontSize: 14, color: C.bg }}>
                            Da, șterge
                          </T>
                        </Pressable>
                        <Pressable accessibilityRole="button" onPress={() => setConfirm(null)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
                          <T weight="medium" style={{ fontSize: 14 }}>
                            Renunță
                          </T>
                        </Pressable>
                      </View>
                    </View>
                  );
                return (
                  <View key={c} style={{ flexDirection: "row", alignItems: "center", borderRadius: 14, backgroundColor: active ? "#1C1C1B" : "transparent" }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: active, disabled: streaming && !active }}
                      disabled={streaming && !active}
                      onPress={() => {
                        if (!active) {
                          tap();
                          switchConv(c);
                        }
                        onClose();
                      }}
                      style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, paddingLeft: 12, opacity: streaming && !active ? 0.5 : 1 }}
                    >
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: active ? C.lime : "#3A3A37" }} />
                      <T brut numberOfLines={1} weight={active ? "medium" : "regular"} style={{ flex: 1, fontSize: 15, color: active ? C.text : C.muted }}>
                        {title}
                      </T>
                      {unread === c && (
                        <View accessibilityLabel={tr("Mesaj nou")} style={{ borderRadius: 999, backgroundColor: C.lime, paddingHorizontal: 7, paddingVertical: 1 }}>
                          <T weight="semibold" style={{ fontSize: 11, color: C.onLime }}>
                            nou
                          </T>
                        </View>
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tr(`Șterge conversația ${i + 1}`)}
                      disabled={streaming}
                      onPress={() => setConfirm(c)}
                      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: streaming ? 0.4 : 1 }}
                    >
                      <Icon d={CHAT_ICONS.trash} size={17} color="#5A5A56" width={2} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
            {!poateNoua && convs.length >= maxConv(pro) && (
              <T style={{ fontSize: 12, lineHeight: 16.5, color: "#6E6E68", marginTop: 8, paddingHorizontal: 6 }}>
                {pro ? "Cel mult 5 conversații. Șterge una ca să începi alta." : "Cel mult 2 conversații. Șterge una ca să începi alta."}
              </T>
            )}
          </View>

          <View style={{ paddingHorizontal: 14 }}>
            <T weight="semibold" style={{ fontSize: 12, letterSpacing: 0.72, color: "#6E6E68", marginBottom: 4, paddingHorizontal: 6 }}>
              FULGER
            </T>
            <View style={{ gap: 2 }}>
              <MenuRand label="Chogni" icon={ICONS.chogni} onPress={() => go("/chogni")} right={chogni} lime={!!chogni && chogni !== "oprit"} />
              <MenuRand label="Nucleu memorie" icon={ICONS.nucleu} onPress={() => go("/nucleu")} />
              <MenuRand label="Stilul tău" icon={ICONS.sliders} onPress={() => go("/personalizare")} />
              <MenuRand label="Conexiuni" icon={ICONS.link} onPress={() => go("/conexiuni")} />
            </View>
          </View>

          {/* Contul, ca pe site: cardul duce în Setări (ieșirea din cont e acolo). */}
          <View style={{ marginTop: "auto", paddingHorizontal: 14, paddingTop: 24 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={email ? `${email}, ${tr("Setări și cont")}` : tr("Setări și cont")}
              onPress={() => go("/setari")}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: pressed ? C.edge : "#1F1F1E", backgroundColor: C.card })}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: amesteca(C.lime, 0.17), alignItems: "center", justifyContent: "center" }}>
                <T brut weight="bold" style={{ fontSize: 16, color: C.lime }}>
                  {initiala}
                </T>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                {email ? (
                  <T brut weight="medium" numberOfLines={1} style={{ fontSize: 14.5 }}>
                    {email}
                  </T>
                ) : (
                  <T weight="medium" numberOfLines={1} style={{ fontSize: 14.5 }}>
                    Contul tău
                  </T>
                )}
                <T style={{ fontSize: 12.5, color: C.dim }}>Setări și cont</T>
              </View>
              <Icon d={ICONS.gear} size={20} color={C.muted} width={2} />
            </Pressable>
            <T brut style={{ marginTop: 12, paddingHorizontal: 6, fontSize: 11.5, color: "#4E4E4A", fontVariant: ["tabular-nums"] }}>
              {versiune}
            </T>
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
});

// ---- Fără internet ----

const WIFI = ["M2 8.5a15 15 0 0 1 20 0", "M5.5 12a10 10 0 0 1 13 0", "M9 15.5a5 5 0 0 1 6 0"];

/** Banda de sus când nu e internet (sau tocmai a revenit și pleacă ce ai scris). */
function FaraInternet({ still }: { still: boolean }) {
  const online = useStore((a) => a.online);
  const coada = useStore((a) => a.chat.messages.some((m) => m.asteapta && !m.rand));
  if (online && !coada) return null;
  return <BandaOffline online={online} still={still} />;
}

/** Ca pe site: coboară și apare (350 ms), undele semnalului pulsează pe rând. */
function BandaOffline({ online, still }: { online: boolean; still: boolean }) {
  const intra = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (!still) Animated.timing(intra, { toValue: 1, duration: 350, easing: EASE_POP, useNativeDriver: true }).start();
  }, [intra, still]);
  const v = useBucla(1600, still);
  const unde = useMemo(() => [0, 0.25, 0.5].map((d) => faza(v, d / 1.6).interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 1, 0.3], easing: EASE_IO })), [v]);
  return (
    <Animated.View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginHorizontal: 12,
        marginTop: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#4A3A1C",
        backgroundColor: "#241C10",
        opacity: intra,
        transform: [{ translateY: intra.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
      }}
    >
      <View style={{ width: 18, height: 18 }}>
        {WIFI.map((d, k) => (
          <Animated.View key={k} style={{ position: "absolute", left: 0, top: 0, opacity: still ? 1 : unde[k] }}>
            <Icon d={d} size={18} color="#F2D9A8" width={2} />
          </Animated.View>
        ))}
        <View style={{ position: "absolute", left: 0, top: 0 }}>
          <Icon d="M3 3l18 18" size={18} color="#F2D9A8" width={2} />
        </View>
      </View>
      <T style={{ flex: 1, fontSize: 13.5, lineHeight: 18, color: "#F2D9A8" }}>{online ? "Revine internetul. Trimit ce ai scris." : "Fără internet. Ce scrii pleacă singur când revine."}</T>
    </Animated.View>
  );
}

// ---- Bara de scris ----

/** Scântei care sar din butonul de trimis (ca pe site: 18, 0,8 s). */
function rng(seed: number) {
  let t = seed;
  return () => ((t = (t * 16807) % 2147483647), (t - 1) / 2147483646);
}
const EASE_SPARK = Easing.bezier(0.15, 0.7, 0.3, 1);
function Burst({ seed }: { seed: number }) {
  useAccent();
  const v = useRef(new Animated.Value(0)).current;
  const sparks = useMemo(() => {
    const k = rng(seed * 131);
    const T0 = 880;
    return Array.from({ length: 18 }, () => {
      const a = k() * Math.PI * 2, dist = 26 + k() * 44, s = 1.5 + k() * 2.5;
      const c = k() > 0.4 ? C.lime : "#FFFFFF";
      const d = k() * 80;
      const range = { inputRange: [d / T0, (d + 800) / T0], easing: EASE_SPARK, extrapolate: "clamp" as const };
      return {
        s,
        c,
        opacity: v.interpolate({ ...range, outputRange: [1, 0] }),
        transform: [
          { translateX: v.interpolate({ ...range, outputRange: [0, Math.round(Math.cos(a) * dist)] }) },
          { translateY: v.interpolate({ ...range, outputRange: [0, Math.round(Math.sin(a) * dist - 10)] }) },
          { scale: v.interpolate({ ...range, outputRange: [1, 0.3] }) },
        ],
      };
    });
  }, [seed, v]);
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 880, easing: Easing.linear, useNativeDriver: true }).start();
  }, [v]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 23, top: 23, width: 0, height: 0, overflow: "visible" }}>
      {sparks.map((p, i) => (
        <Animated.View key={i} style={{ position: "absolute", left: -p.s / 2, top: -p.s / 2, width: p.s, height: p.s, borderRadius: p.s, backgroundColor: p.c, opacity: p.opacity, transform: p.transform }} />
      ))}
    </View>
  );
}

/** Punctul roșu care pulsează cât înregistrezi (ca „animate-pulse”: 2 s, până la jumătate). */
function RecDot({ still }: { still: boolean }) {
  const v = useBucla(2000, still);
  const op = useMemo(() => v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.5, 1], easing: Easing.bezier(0.4, 0, 0.6, 1) }), [v]);
  return <Animated.View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FF5A4E", opacity: still ? 1 : op }} />;
}

/** Cronometrul înregistrării: se redesenează doar el. */
function RecTimer({ start }: { start: number }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setS(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(id);
  }, [start]);
  return <T style={{ fontSize: 15, fontVariant: ["tabular-nums"] }}>{durata(s)}</T>;
}

type CompozitorProps = {
  campRef: RefObject<ComponentRef<typeof TextInput> | null>;
  /** Ținta turului („aici scrii”). */
  tinta: RefObject<ComponentRef<typeof View> | null>;
  acord: ReturnType<typeof useAcord>["acord"];
  still: boolean;
  laCapat: () => void;
  /** Pleacă un mesaj scris (pentru provocarea zilei). */
  laTrimis: (text: string) => void;
  /** Pornește / se oprește înregistrarea (antetul stinge butonul de apel). */
  onRec: (on: boolean) => void;
  /** Aici se întoarce un mesaj scos de la rând: textul și pozele lui, dacă n-ai început alt mesaj. */
  inapoi: MutableRefObject<((x: { text: string; imgs: Poza[] }) => void) | null>;
};

/** Bara de scris: textul, pozele, mesajul vocal. Ține singură ce scrii, ca restul ecranului să nu se redeseneze la fiecare literă. */
const Compozitor = memo(function Compozitor({ campRef, tinta, acord, still, laCapat, laTrimis, onRec, inapoi }: CompozitorProps) {
  useAccent();
  const insets = useSafeAreaInsets();
  const streaming = useStore((a) => a.streaming);
  const pozeInfo = useStore((a) => a.pozeInfo);
  const laRand = useStore((a) => pozeLaRand(a.chat.messages));
  const conv = useStore((a) => a.conv);
  const [input, setInput] = useState("");
  const [attach, setAttach] = useState<Poza[]>([]);
  const [pozeNote, setPozeNote] = useState("");
  const [pregatesc, setPregatesc] = useState(false);
  const [kb, setKb] = useState(false);
  const [focus, setFocus] = useState(false);
  const [burst, setBurst] = useState(0);
  // Mesajul vocal: când a pornit înregistrarea și dacă scrie ce ai zis.
  const recorder = useAudioRecorder(RECORDING);
  const [rec, setRec] = useState<number | null>(null);
  const [ascult, setAscult] = useState(false);
  const recStart = useRef<number | null>(null);
  const tinut = useRef(false);
  const scanteie = () => setBurst((n) => n + 1);

  useEffect(() => {
    ui.typing = !!input.trim();
  }, [input]);

  useEffect(() => {
    inapoi.current = (x) => {
      setInput((t) => (t.trim() ? t : x.text));
      setAttach((a) => (a.length ? a : x.imgs));
    };
    return () => {
      inapoi.current = null;
    };
  }, [inapoi]);

  // Conversație schimbată: fără pozele alese pentru cealaltă.
  useEffect(() => {
    setAttach([]);
    setPozeNote("");
  }, [conv]);

  // Tastatura: compozitorul stă lipit de ea (fără spațiul de jos al ecranului cât e deschisă).
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKb(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const submit = () => {
    if (pregatesc || (!input.trim() && !attach.length)) return;
    if (!acordDat()) return cereDinNouAcord();
    void vibreaza("trimite");
    laTrimis(input);
    const a = attach;
    const text = input;
    setAttach([]);
    setPozeNote("");
    setInput("");
    scanteie();
    void send(text, { imgs: a });
    laCapat();
  };

  // ---- Pozele ----
  const ataseaza = () => {
    if (attach.length >= POZE_PE_MESAJ || pregatesc) return;
    const info = loadPozeInfo().catch(() => get().pozeInfo);
    const alege = (de: "galerie" | "camera") =>
      void (async () => {
        setPozeNote("");
        const p = await info;
        let loc = POZE_PE_MESAJ - attach.length;
        if (p?.limita != null) {
          // și cele care stau la rând sau așteaptă internetul: serverul nu le-a numărat încă
          const ramase = p.limita - p.folosite - pozeLaRand(get().chat.messages) - attach.length;
          if (ramase <= 0)
            return setPozeNote(
              p.limita < 30 ? `Azi ai trimis toate cele ${p.limita} poze. Cu Fulger Pro poți trimite 30 pe zi.` : `Azi ai trimis toate cele ${p.limita} poze. De la miezul nopții poți iar.`,
            );
          loc = Math.min(loc, ramase);
        }
        if (loc <= 0) return setPozeNote(`Cel mult ${POZE_PE_MESAJ} poze într-un mesaj.`);
        setPregatesc(true);
        const r = await alegePoze(de, loc).catch(() => ({ pozeNoi: [] as Poza[], note: "N-am putut deschide poza. Încearcă alta." }));
        setPregatesc(false);
        if (!r) return;
        if (r.pozeNoi.length) setAttach((x) => [...x, ...r.pozeNoi].slice(0, POZE_PE_MESAJ));
        if (r.note) setPozeNote(r.note);
      })();
    Keyboard.dismiss();
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: "Trimite o poză", options: ["Alege din galerie", "Fă o poză", "Renunță"], cancelButtonIndex: 2, userInterfaceStyle: "dark", tintColor: C.lime },
        (k) => (k === 0 ? alege("galerie") : k === 1 ? alege("camera") : undefined),
      );
    } else {
      Alert.alert("Trimite o poză", undefined, [
        { text: "Din galerie", onPress: () => alege("galerie") },
        { text: "Fă o poză", onPress: () => alege("camera") },
        { text: "Renunță", style: "cancel" },
      ]);
    }
  };

  // ---- Mesajul vocal ----
  const opresteVocal = async (anuleaza: boolean) => {
    const start = recStart.current;
    if (start == null) return;
    recStart.current = null;
    tinut.current = false;
    setRec(null);
    try {
      await recorder.stop();
    } catch {}
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    sunetOcupat("vocal", false);
    const uri = recorder.uri;
    const sterge = () => {
      try {
        if (uri) new File(uri).delete();
      } catch {}
    };
    // Acordul retras cât înregistra: vocea nu mai pleacă nicăieri.
    if (anuleaza || !acordDat()) return sterge();
    const sec = Math.max(1, Math.round((Date.now() - start) / 1000));
    if (Date.now() - start < 700 || !uri) {
      sterge();
      return setPozeNote("Prea scurt. Apasă pe microfon, vorbește, apoi trimite.");
    }
    setAscult(true);
    try {
      const sunet = await new File(uri).bytes();
      sterge();
      await acordAjuns();
      const text = await transcrie(sunet, VOCAL_TIP, sec);
      setAscult(false);
      tap();
      scanteie();
      void send(text, { voce: sec });
      laCapat();
    } catch (e) {
      setAscult(false);
      sterge();
      if (e instanceof Error && e.message === FARA_ACORD) acordRefuzat();
      setPozeNote(e instanceof Error ? e.message : "Nu a mers. Mai încearcă.");
    }
  };
  const opresteRef = useRef(opresteVocal);
  opresteRef.current = opresteVocal;
  const incepeVocal = async () => {
    if (recStart.current != null || ascult) return;
    if (!acordDat()) return cereDinNouAcord();
    setPozeNote("");
    opresteCitirea();
    const p = await requestRecordingPermissionsAsync().catch(() => null);
    if (!p?.granted) return setPozeNote("Ca să-mi trimiți vocale, lasă-mă să folosesc microfonul, din setările telefonului.");
    sunetOcupat("vocal", true);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      sunetOcupat("vocal", false);
      return setPozeNote("Nu pot porni înregistrarea. Mai încearcă.");
    }
    const now = Date.now();
    recStart.current = now;
    setRec(now);
    void vibreaza("atingere");
  };
  // Cel mult 3 minute: pleacă singur (un singur ceas, nu la fiecare secundă).
  useEffect(() => {
    onRec(rec != null);
    if (rec == null) return;
    const t = setTimeout(() => void opresteRef.current(false), Math.max(0, VOCAL_MAX_SEC * 1000 - (Date.now() - rec)));
    return () => clearTimeout(t);
  }, [rec, onRec]);
  // Acordul retras (din Setări, cu chatul dedesubt): microfonul se oprește pe loc, iar înregistrarea se șterge.
  useEffect(() => {
    if (acord === false && recStart.current != null) void opresteRef.current(true);
  }, [acord]);
  // Aplicația pleacă în fundal: înregistrarea se anulează. La ieșirea din ecran se oprește.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" && recStart.current != null) void opresteRef.current(true);
    });
    return () => {
      sub.remove();
      if (recStart.current != null) {
        recStart.current = null;
        void recorder.stop().catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recording = rec != null;
  // Ținut apăsat pe microfon: când ridici degetul, pleacă (doar dacă înregistrarea chiar a pornit).
  // Butonul de trimis care îi ia locul cât înregistrezi primește același semn, ca să nu se piardă ridicarea degetului.
  const onMicOut = () => {
    if (tinut.current && recStart.current != null) void opresteVocal(false);
    else tinut.current = false;
  };
  const gol = !input.trim() && !attach.length;
  const sus = input.trim() || attach.length;

  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: kb ? 10 : Math.max(12, insets.bottom - 8), borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg }}>
      {(attach.length > 0 || pozeNote || pregatesc) && (
        <View style={{ gap: 8, paddingBottom: 12 }}>
          {(attach.length > 0 || pregatesc) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 6, paddingRight: 8, alignItems: "flex-end" }}>
              {attach.map((p, k) => (
                <View key={k} style={{ width: 68, height: 68 }}>
                  <Image source={{ uri: p.thumb }} accessibilityLabel={tr(`Poza ${k + 1}`)} style={{ width: 68, height: 68, borderRadius: 14, borderWidth: 1, borderColor: C.edge }} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tr(`Scoate poza ${k + 1}`)}
                    onPress={() => setAttach((a) => a.filter((_, j) => j !== k))}
                    hitSlop={10}
                    style={{ position: "absolute", top: -6, right: -6, width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: C.edge, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}
                  >
                    <Icon d={ICONS.close} size={12} width={3} />
                  </Pressable>
                </View>
              ))}
              {pregatesc && (
                <View style={{ width: 68, height: 68, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", alignItems: "center", justifyContent: "center" }}>
                  <Pulse still={still} />
                </View>
              )}
              {pozeInfo?.limita != null && attach.length > 0 && <T style={{ fontSize: 11.5, color: C.dim, paddingBottom: 4 }}>{`${pozeInfo.folosite + laRand + attach.length} din ${pozeInfo.limita} azi`}</T>}
            </ScrollView>
          )}
          {attach.length > 0 && !input.trim() && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (!acordDat()) return cereDinNouAcord();
                tap();
                const a = attach;
                setAttach([]);
                setPozeNote("");
                scanteie();
                void send(tr(a.length > 1 ? "Ce scrie în hârtiile astea și ce am de făcut?" : "Ce scrie în hârtia asta și ce am de făcut?"), { imgs: a });
                laCapat();
              }}
              style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: alfa(C.lime, 0.4) }}
            >
              <Icon d={CHAT_ICONS.doc} size={15} color={C.lime} />
              <T weight="semibold" style={{ fontSize: 13.5, color: C.lime }}>
                Explică-mi ce scrie
              </T>
            </Pressable>
          )}
          {!!pozeNote && <T style={{ fontSize: 12.5, lineHeight: 17, color: "#FFB86B" }}>{pozeNote}</T>}
        </View>
      )}
      {acord === false ? (
        <FaraAcord />
      ) : (
        <View ref={tinta} collapsable={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          {recording || ascult ? (
            <View accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 23, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingLeft: 6, paddingRight: 16 }}>
              {recording ? (
                <>
                  <Pressable accessibilityRole="button" accessibilityLabel={tr("Anulează mesajul vocal")} onPress={() => void opresteVocal(true)} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
                    <Icon d={CHAT_ICONS.trash} size={18} color={C.muted} width={2} />
                  </Pressable>
                  <RecDot still={still} />
                  <RecTimer start={rec} />
                  <T numberOfLines={1} style={{ flex: 1, fontSize: 14, color: C.dim }}>
                    {tinut.current ? "Ridică degetul ca să trimiți" : "Te ascult…"}
                  </T>
                </>
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12 }}>
                  <Puncte still={still} gap={8} />
                  <T style={{ fontSize: 14, color: C.muted, marginLeft: 4 }}>Scriu ce ai zis</T>
                </View>
              )}
            </View>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Trimite o poză")}
                disabled={attach.length >= POZE_PE_MESAJ || pregatesc}
                onPress={ataseaza}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", opacity: attach.length >= POZE_PE_MESAJ || pregatesc ? 0.4 : 1 }}
              >
                <Icon d={CHAT_ICONS.photo} size={23} color={C.muted} width={2} />
              </Pressable>
              <View style={{ flex: 1 }}>
              <TextInput
                ref={campRef}
                value={input}
                onChangeText={setInput}
                placeholder={tr("Mesaj")}
                placeholderTextColor={C.dim}
                multiline
                // Ca pe site: Enter trimite.
                returnKeyType="send"
                submitBehavior="submit"
                onSubmitEditing={submit}
                accessibilityLabel={tr("Mesaj")}
                onFocus={() => {
                  setFocus(true);
                  setTimeout(() => laCapat(), 120);
                }}
                onBlur={() => setFocus(false)}
                style={{
                  minHeight: 46,
                  maxHeight: 132,
                  borderRadius: 23,
                  borderWidth: 1,
                  borderColor: focus ? C.lime : C.edge,
                  backgroundColor: "#171716",
                  paddingLeft: 18,
                  paddingRight: streaming ? 50 : 18,
                  paddingTop: 11,
                  paddingBottom: 11,
                  color: C.text,
                  fontFamily: F.regular,
                  fontSize: 16,
                  lineHeight: 22,
                }}
              />
              {/* Oprirea stă în câmp, ca butonul din dreapta să rămână pentru mesajul următor. */}
              {streaming && (
                <Pressable accessibilityRole="button" accessibilityLabel={tr("Oprește")} onPress={() => stop()} style={{ position: "absolute", right: 1, bottom: 1, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
                  <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.lime, alignItems: "center", justifyContent: "center" }}>
                    <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: C.lime }} />
                  </View>
                </Pressable>
              )}
              </View>
            </>
          )}
          <View style={{ width: 46, height: 46 }}>
            {recording ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr("Trimite mesajul vocal")} onPress={() => void opresteVocal(false)} onPressOut={onMicOut} style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: C.lime }}>
                <Icon d={ICONS.up} size={20} width={2.6} color={C.onLime} />
              </Pressable>
            ) : gol ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Trimite un mesaj vocal")}
                accessibilityHint="Atinge ca să înregistrezi, sau ține apăsat și ridică degetul ca să trimiți"
                disabled={ascult || pregatesc}
                onPress={() => void incepeVocal()}
                onLongPress={() => {
                  tinut.current = true;
                  void incepeVocal();
                }}
                delayLongPress={250}
                onPressOut={onMicOut}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: ascult || pregatesc ? "#242422" : C.lime }}
              >
                <Icon d={CHAT_ICONS.mic} size={21} width={2.3} color={ascult || pregatesc ? C.dim : C.onLime} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Trimite")}
                disabled={pregatesc}
                onPress={submit}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: sus && !pregatesc ? C.lime : "#242422" }}
              >
                <Icon d={ICONS.up} size={20} width={2.6} color={sus && !pregatesc ? C.onLime : C.dim} />
              </Pressable>
            )}
            {burst > 0 && !still && <Burst key={burst} seed={burst} />}
          </View>
        </View>
      )}
    </View>
  );
});

const NIMIC: Msg[] = [];

/** Căutarea: primește mesajele doar cât e deschisă. */
const CautaChat = memo(function CautaChat({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (i: number) => void }) {
  const messages = useStore((a) => (visible ? a.chat.messages : NIMIC));
  return <Cauta visible={visible} messages={messages} onClose={onClose} onPick={onPick} />;
});

export default function Chat() {
  useAccent();
  const insets = useSafeAreaInsets();
  const cadou = useCadou();
  const reduce = useReduceMotion();
  // Chatul ascultă doar ce îi schimbă antetul (lista, bula care se scrie și bara de scris ascultă singure restul).
  const gol = useStore((a) => !a.chat.messages.some(vizibil));
  const faraMesaje = useStore((a) => a.chat.messages.length === 0);
  const streaming = useStore((a) => a.streaming);
  const unread = useStore((a) => a.unread);
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [copiat, setCopiat] = useState(false);
  const [jos, setJos] = useState(true);
  const [recording, setRecording] = useState(false);
  const list = useRef<FlatList<Item>>(null);
  const salt = useRef<((i: number) => void) | null>(null);
  const campRef = useRef<ComponentRef<typeof TextInput>>(null);
  // „Răspunde cu mesaj” din ecranul de apel: deschide tastatura.
  useEffect(() => laCerereaDeScris(() => campRef.current?.focus()), []);
  // Țintele turului (le măsoară când trăsnește).
  const tMeniu = useRef<ComponentRef<typeof View>>(null);
  const tMesaj = useRef<ComponentRef<typeof View>>(null);
  const tSuna = useRef<ComponentRef<typeof View>>(null);
  const tFulger = useRef<ComponentRef<typeof View>>(null);
  const email = useStore((a) => a.email);
  const authed = useStore((a) => a.authed);
  const loaded = useStore((a) => a.loaded);
  const tur = useStore((a) => a.tur);
  const spune = useStore((a) => a.spune);
  const { acord } = useAcord();
  const blocat = useBlocat();
  const [cauta, setCauta] = useState(false);
  const [aprins, setAprins] = useState<number | null>(null);
  // Cât te știe Fulger: provocarea zilei, mesajul de după răspuns, nivelul nou și rezumatul de duminică.
  const [leg, setLeg] = useState<Leg | null>(null);
  const [provActiva, setProvActiva] = useState<Provocare | null>(null);
  const [legToast, setLegToast] = useState<Leg | null>(null);
  const [nivelNou, setNivelNou] = useState<Leg | null>(null);
  const [rezumatDeschis, setRezumatDeschis] = useState(false);
  const rezumatAratat = useRef(false);
  // Notele: acordul pentru îmbunătățirea Fulger (null = neîntrebat), și nota care așteaptă răspunsul.
  const [acordAntrenare, setAcordAntrenare] = useState<boolean | null | undefined>(undefined);
  const [cereAntrenare, setCereAntrenare] = useState<{ i: number; nota: 1 | -1 } | null>(null);
  const [turVazutCont, setTurVazutCont] = useState<boolean | null>(null);
  // Cât s-a folosit din lună și, la Fulger Pro, alegerea dintre Pro și Pro V3.2 (null: n-are ce alege, antetul rămâne ca înainte).
  const pro = useStore((a) => a.pro);
  const consum = useConsum();
  const varianta = consum?.pro && consum.alegere ? consum.varianta : null;
  /** Foaia alegerii: sus, sau „abia” închisă (iOS nu deschide altă fereastră chiar atunci). */
  const [foaie, setFoaie] = useState<"" | "sus" | "abia">("");

  // Proba gratuită (ca pe site): unde a ajuns și ce vede. Cât nu știm încă, turul și cardurile așteaptă.
  const proba = useProba();
  const finalProba = useFinalProba();
  useEffect(() => {
    if (authed && !streaming) void incarcaProba();
  }, [authed, email, streaming]);
  const spreAbonament = useCallback(() => router.push("/plata?din=chat"), []);
  const mesajeProba = !!proba && proba.mesaje >= proba.max.mesaje;
  const probaInchisa = probaGata(proba);
  const sunaProba = () => {
    if (!acordDat()) return cereDinNouAcord();
    opresteCitirea();
    pasProba(2);
    router.push({ pathname: "/apel", params: { demo: "om" } });
  };
  const teSunaProba = () => {
    if (!acordDat()) return cereDinNouAcord();
    const ultim = [...get().chat.messages].reverse().find((m) => m.role === "user" && m.content.trim())?.content.trim() ?? "";
    const scurt = ultim.length > 80 ? `${ultim.slice(0, 80).trim()}…` : ultim;
    const motiv = scurt ? `Mi-ai scris mai devreme: „${scurt}”. M-am gândit la asta.` : "M-am trezit singur și m-am gândit la ce am vorbit.";
    router.push({ pathname: "/te-suna", params: { motiv, conv: get().conv, at: String(Date.now()), demo: "1" } });
  };

  const empty = loaded && faraMesaje;
  const chatGol = gol;

  // Ca pe site: la prima deschidere, cu chatul gol, antetul apare și bara de scris urcă abia după fulger.
  const firstEmpty = useRef<boolean | null>(null);
  if (loaded && firstEmpty.current === null) firstEmpty.current = faraMesaje;
  const intro = useRef(new Animated.Value(1)).current;
  const introPornit = useRef(false);
  if (firstEmpty.current && !introPornit.current) {
    introPornit.current = true;
    intro.setValue(0);
  }
  useEffect(() => {
    if (!introPornit.current) return;
    if (reduce) return intro.setValue(1);
    const a = Animated.timing(intro, { toValue: 1, duration: 500, delay: 750, easing: EASE_CSS, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [intro, reduce, loaded]);
  const urcaCompozitor = useMemo(() => ({ opacity: intro, transform: [{ translateY: intro.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }), [intro]);

  useEffect(() => {
    if (!authed) return;
    void antrenareCerut().then(setAcordAntrenare);
    // turul: o dată pe cont (serverul ține minte); fără răspuns de la server, ce știe telefonul
    let viu = true;
    void (async () => {
      const local = !!(await AsyncStorage.getItem(TUR_KEY).catch(() => null));
      const v = await turVazut();
      if (!viu) return;
      if (v === null) return setTurVazutCont(local);
      if (!v && local) void turGata();
      setTurVazutCont(v || local);
    })();
    return () => {
      viu = false;
    };
  }, [authed, email]);

  // La fiecare întoarcere în chat (și după Nucleu memorie): cât te știe. Duminică seara se deschide rezumatul, o dată.
  useFocusEffect(
    useCallback(() => {
      if (!authed) return;
      improspateaza();
      mailuri.reciteste(); // poate vine din Conexiuni
      let viu = true;
      let t: ReturnType<typeof setTimeout> | undefined;
      void incarcaLeg().then((d) => {
        if (!viu || !d) return;
        setLeg(d);
        if (d.rezumat && !rezumatAratat.current && !get().tur) {
          rezumatAratat.current = true;
          t = setTimeout(() => viu && setRezumatDeschis(true), 1800);
        }
      });
      return () => {
        viu = false;
        clearTimeout(t);
      };
    }, [authed]),
  );

  // Turul: doar la prima intrare pe cont, cu chatul gol și după acord.
  useEffect(() => {
    if (tur || !loaded || !authed || acord !== true || menu || foaie || turVazutCont !== false || !empty || proba !== null) return;
    const t = setTimeout(() => set({ tur: "intreaba" }), 2600);
    return () => clearTimeout(t);
  }, [tur, loaded, authed, acord, menu, foaie, turVazutCont, empty, proba]);
  const turTerminat = () => {
    void AsyncStorage.setItem(TUR_KEY, "1").catch(() => {});
    if (turVazutCont !== true) void turGata();
    setTurVazutCont(true);
    set({ tur: false });
  };

  /** Pune întrebarea provocării ca mesaj de la Fulger și deschide tastatura. */
  const startProvocare = useCallback((p: Provocare) => {
    if (!acordDat()) return cereDinNouAcord();
    setProvActiva(p);
    set((a) => ({ chat: { ...a.chat, messages: [...a.chat.messages, { role: "assistant", content: p.q, at: Date.now(), nudge: true }] } }));
    setTimeout(() => campRef.current?.focus(), 350);
  }, []);
  // Din Nucleu memorie › „Spune-i”
  useEffect(() => {
    if (!spune) return;
    // Se golește abia când apare: golită din prima, schimbarea oprea chiar așteptarea asta, iar întrebarea nu mai venea.
    const t = setTimeout(() => {
      set({ spune: null });
      startProvocare(spune);
      setTimeout(() => list.current?.scrollToOffset({ offset: 0, animated: false }), 60);
    }, 400);
    return () => clearTimeout(t);
  }, [spune, startProvocare]);

  // Răspunsul la provocarea zilei pleacă împreună cu mesajul.
  const provRef = useRef(provActiva);
  provRef.current = provActiva;
  const laTrimis = useCallback((text: string) => {
    const p = provRef.current;
    if (!p || !text.trim()) return;
    setProvActiva(null);
    void trimiteLeg({ fac: "raspuns", id: p.id, text: text.trim() }).then((d) => {
      if (!d) return;
      setLeg(d);
      setLegToast(d);
      setTimeout(() => setLegToast(null), 3800);
      if (d.nivel > d.nivelVazut) setTimeout(() => setNivelNou(d), 2600);
    });
  }, []);

  // „Scoate”: mesajul de la rând nu mai pleacă și se întoarce în câmpul de scris.
  const inapoi = useRef<((x: { text: string; imgs: Poza[] }) => void) | null>(null);
  const onScoate = useCallback((at: number) => {
    const x = scoateDinRand(at);
    if (x) inapoi.current?.(x);
    void vibreaza("tick");
  }, []);

  // ---- Notele (bun / slab) ----
  const trimiteNotaLa = useCallback((i: number, nota: 1 | -1) => {
    const msgs = get().chat.messages;
    const m = msgs[i];
    if (!m || m.role !== "assistant") return;
    const before = msgs.slice(0, i).filter((x) => !x.call && !x.error && x.content);
    const intrebare = [...before].reverse().find((x) => x.role === "user")?.content ?? "";
    set((a) => ({ chat: { ...a.chat, messages: a.chat.messages.map((y, k) => (k === i ? { ...y, nota: y.nota === nota ? undefined : nota } : y)) } }));
    void vibreaza("tick");
    if (m.nota === nota) return; // a doua apăsare doar o scoate
    void trimiteNota({ nota, intrebare, raspuns: m.content, context: before.slice(-6).map((x) => ({ role: x.role, content: x.content })), casuta: [m, ...before.slice(-6)].some(dinCasuta) });
  }, []);
  const acordAntrenareRef = useRef(acordAntrenare);
  acordAntrenareRef.current = acordAntrenare;
  const onNota = useCallback(
    (i: number, nota: 1 | -1) => {
      if (acordAntrenareRef.current === null) return setCereAntrenare({ i, nota });
      trimiteNotaLa(i, nota);
    },
    [trimiteNotaLa],
  );
  const alegeAntrenare = (da: boolean) => {
    const c = cereAntrenare;
    setCereAntrenare(null);
    setAcordAntrenare(da);
    void setAntrenare(da);
    if (c) trimiteNotaLa(c.i, c.nota);
  };

  // ---- Căutarea: sare la mesaj și îl aprinde (ca pe site: 2,6 s) ----
  const laMesaj = useCallback((i: number) => {
    setCauta(false);
    setTimeout(() => {
      salt.current?.(i);
      setAprins(i);
      setTimeout(() => setAprins((x) => (x === i ? null : x)), 2600);
    }, 300);
  }, []);
  const inchideCauta = useCallback(() => setCauta(false), []);

  // Internetul, conversațiile de pe server (la pornire și când revii în aplicație), salvarea pe disc când pleci.
  useEffect(() => {
    const unwatch = watchNetwork();
    void syncServer(true);
    trimiteCoada();
    void incarcaInsta();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void syncServer();
        trimiteCoada();
        improspateaza();
        mailuri.reciteste();
      } else {
        flushSaves();
        opresteCitirea();
      }
    });
    // Cu aplicația deschisă, ce-ți scrie singur vine tot ca notificare de la server, dar fără banner: îl aducem pe loc în chat.
    const venit = Notifications.addNotificationReceivedListener((n) => {
      if (!(n.request.content.data as { apel?: unknown } | null)?.apel) void syncServer(true);
    });
    return () => {
      unwatch();
      sub.remove();
      venit.remove();
      flushSaves();
    };
  }, []);

  // După fiecare răspuns, inelul crește (serverul trece costul la câteva clipe după ce termină de scris).
  const scria = useRef(false);
  useEffect(() => {
    const era = scria.current;
    scria.current = streaming;
    if (!era || streaming) return;
    // mereu, nu cel mult o dată pe minut: de aici pleacă și avertizările de la 50% și 90%
    const t = setTimeout(() => improspateaza(true), 2500);
    return () => clearTimeout(t);
  }, [streaming]);
  // Tocmai a trecut pe Pro (sau nu mai e): alegerea apare fără să aștepte minutul.
  useEffect(() => {
    if (consum && consum.pro !== pro) improspateaza(true);
  }, [pro]);

  const laCapat = useCallback(() => {
    list.current?.scrollToOffset({ offset: 0, animated: !reduce });
  }, [reduce]);

  const onJos = useCallback((v: boolean) => setJos((x) => (x === v ? x : v)), []);
  const onCopy = useCallback((t: string) => {
    void Clipboard.setStringAsync(smsCaText(mailCaText(t, limbaUi() === "en"), limbaUi() === "en"))
      .then(() => {
        void vibreaza("copiat");
        setCopiat(true);
        setTimeout(() => setCopiat(false), 1400);
      })
      .catch(() => {});
  }, []);
  const onZoom = useCallback((src: string) => setZoom(src), []);
  const inchideMeniu = useCallback(() => setMenu(false), []);
  // Când vine blocarea, meniul și poza mărită se închid: iOS nu deschide fereastra de blocare peste altă fereastră.
  useEffect(() => {
    if (!blocat) return;
    setMenu(false);
    setZoom(null);
    setFoaie("");
  }, [blocat]);
  // După deblocare, ferestrele chatului revin abia după ce iOS a închis-o de tot pe cea de blocare: una cerută chiar atunci
  // e refuzată, iar RN o crede deschisă (căutarea, de exemplu, n-ar mai porni din buton).
  const [liber, setLiber] = useState(!blocat);
  const scris = useScris();
  // Foaia de mail stă peste orice ecran: când se deschide altul (te sună Fulger, de exemplu), coboară, iar ce ai scris te așteaptă la întoarcere.
  const [inFata, setInFata] = useState(true);
  useFocusEffect(
    useCallback(() => {
      const t = setTimeout(() => setInFata(true), 400);
      return () => {
        clearTimeout(t);
        setInFata(false);
      };
    }, []),
  );
  useEffect(() => {
    if (blocat) return setLiber(false);
    const t = setTimeout(() => setLiber(true), 400);
    return () => clearTimeout(t);
  }, [blocat]);
  useEffect(() => {
    if (foaie === "sus" && !varianta) return setFoaie("abia"); // nu mai are ce alege
    if (foaie !== "abia") return;
    const t = setTimeout(() => setFoaie(""), 400);
    return () => clearTimeout(t);
  }, [foaie, varianta]);
  const deschideAlegerea = () => {
    if (foaie === "sus") return;
    tap();
    Keyboard.dismiss();
    setFoaie("sus");
  };
  // Cardul de la 90% stă singur deasupra barei de scris: apare lin, când nu e nimic altceva deschis, și rămâne până răspunzi.
  const poate90 = !!varianta && arataCard90(consum) && acord === true && !chatGol && !recording && !tur && !cadou.scade;
  const acoperit = streaming || menu || !!foaie || cauta || !!zoom || !!cereAntrenare || !!nivelNou || rezumatDeschis || !!scris || !liber;
  const [aratat90, setAratat90] = useState(false);
  useEffect(() => {
    if (!poate90) return setAratat90(false);
    if (acoperit) return;
    lin();
    setAratat90(true);
  }, [poate90, acoperit]);
  // Avertizările 3D (50%, 90%, final; pe zi și pe lună): când a terminat de scris și nu e nimic altceva deschis sau început.
  const [avert, setAvert] = useState<Avertizare3D | null>(null);
  const [avertCitite, setAvertCitite] = useState(false);
  useEffect(() => void avertizariCitite.then(() => setAvertCitite(true)), []);
  const poateAvert = avertCitite && !avert && inFata && acord === true && !proba && !recording && !tur && !cadou.scade && !acoperit && areAvertizare(consum);
  useEffect(() => {
    if (!poateAvert) return;
    let t: ReturnType<typeof setTimeout>;
    const incearca = () => {
      // cât scrii ceva, așteaptă: nu-ți ia tastatura din față
      if (campRef.current?.isFocused() && Keyboard.isVisible()) t = setTimeout(incearca, 1500);
      else setAvert(iaAvertizarea(consum));
    };
    t = setTimeout(incearca, 900);
    return () => clearTimeout(t);
  }, [poateAvert, consum]);
  const gataAvert = useCallback(() => setAvert(null), []);
  const card90 = poate90 && aratat90;
  const card90Ref = useRef(card90);
  card90Ref.current = card90;
  const onRec = useCallback((r: boolean) => {
    if (card90Ref.current) lin(); // la vocal, cardul se dă la o parte
    setRecording(r);
  }, []);
  /** Cu numele și alegerea în antet, cronometrul de la cadou nu mai are loc lângă ele: stă pe rândul de dedesubt. */
  const cadouJos = !!varianta && !chatGol && (cadou.activ || cadou.gata);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Dust ascuns={reduce} />
      <Animated.View style={{ opacity: intro, paddingTop: Math.max(12, insets.top), paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: varianta && !chatGol ? 6 : 8, paddingLeft: 6, paddingRight: varianta && !chatGol ? 10 : 16 }}>
          <Pressable
            ref={tMeniu}
            accessibilityRole="button"
            accessibilityLabel={tr(unread ? "Meniu, ai un mesaj nou" : "Meniu")}
            onPress={() => {
              tap();
              setMenu(true);
            }}
            hitSlop={6}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Icon d={ICONS.menu} />
            {unread && <View style={{ position: "absolute", top: 6, right: 6, width: 14, height: 14, borderRadius: 7, backgroundColor: C.lime, borderWidth: 2, borderColor: C.bg }} />}
          </Pressable>
          {/* Ca în A.O.: cu chatul gol, sus rămân doar meniul și apelul; fulgerul mare e în mijloc. */}
          {consum && varianta ? (
            <AntetVarianta d={consum} v={varianta} scrie={streaming} deschis={foaie === "sus"} doarPastila={chatGol} tinta={tFulger} onOpen={deschideAlegerea} />
          ) : chatGol ? (
            <View style={{ flex: 1 }} />
          ) : (
            <>
              <View ref={tFulger} collapsable={false} style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
                <Bolt size={23} />
              </View>
              <View style={{ flex: 1 }}>
                <T weight="semibold" style={{ fontSize: 17 }}>
                  Fulger
                </T>
                <T style={{ fontSize: 13, color: C.muted }}>{streaming ? "scrie…" : "activ acum"}</T>
              </View>
            </>
          )}
          {!cadouJos && <PastilaCadou s={cadou} />}
          {!faraMesaje && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr("Caută în conversație")} onPress={() => setCauta(true)} hitSlop={4} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
              <Icon d={ICONS.search} size={20} />
            </Pressable>
          )}
          <Pressable
            ref={tSuna}
            accessibilityRole="button"
            accessibilityLabel={tr("Sună-l pe Fulger")}
            disabled={streaming || recording || (!!proba && (!mesajeProba || proba.pas >= 3 || proba.apeluri >= proba.max.apeluri))}
            onPress={() => {
              if (!acordDat()) return cereDinNouAcord();
              tap();
              if (proba) return sunaProba();
              opresteCitirea();
              router.push("/apel");
            }}
            hitSlop={6}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: streaming || recording || (proba && (!mesajeProba || proba.pas >= 3)) ? 0.4 : 1 }}
          >
            <Icon d={CALL_ICONS.phone} size={21} />
          </Pressable>
        </View>
        {cadouJos && (
          <View style={{ alignItems: "flex-end", paddingTop: 8, paddingRight: 16 }}>
            <PastilaCadou s={cadou} />
          </View>
        )}
      </Animated.View>
      <FaraInternet still={reduce} />
      <Actualizare />
      {proba ? <ProbaBara p={proba} onPlata={spreAbonament} /> : null}
      {leg?.azi && !provActiva && proba === null && !tur && loaded && acord === true && !card90 && (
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

      <View style={{ flex: 1 }}>
        <Lista listRef={list} saltRef={salt} still={reduce} aprins={aprins} onJos={onJos} onZoom={onZoom} onCopy={onCopy} onNota={onNota} onScoate={onScoate} />
        {chatGol && (
          <ChatGol still={reduce} tinta={tFulger}>
            <Urca delay={700} still={reduce}>
              <T weight="bold" style={{ fontSize: 30, lineHeight: 36, letterSpacing: -0.75, textAlign: "center" }}>
                Fulger
              </T>
            </Urca>
            <Urca delay={800} still={reduce}>
              <T style={{ color: C.muted, fontSize: 16, lineHeight: 24, marginTop: 8, textAlign: "center" }}>Scrie-i ceva.</T>
            </Urca>
          </ChatGol>
        )}
        {!jos && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr("Du-te la ultimul mesaj")}
            onPress={() => {
              tap();
              laCapat();
            }}
            style={{ position: "absolute", right: 14, bottom: 12, width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.edge, backgroundColor: "#1A1A19", alignItems: "center", justifyContent: "center" }}
          >
            <Icon d={CHAT_ICONS.down} size={19} color={C.lime} width={2.4} />
          </Pressable>
        )}
        {legToast && <LegToast pct={legToast.pct} serie={legToast.serie} />}
        {copiat && (
          <View pointerEvents="none" style={{ position: "absolute", top: 12, left: 0, right: 0, alignItems: "center" }}>
            <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: alfa(C.lime, 0.35), backgroundColor: C.card }}>
              <T weight="medium" style={{ fontSize: 13 }}>
                Copiat
              </T>
            </View>
          </View>
        )}
      </View>

      {card90 && consum && <Card90 d={consum} v="v32" />}
      <Animated.View style={urcaCompozitor}>
        {proba && acord === true && !mesajeProba && proba.pas >= 1 && !streaming && !recording ? (
          <ProbaSugestie
            n={proba.mesaje}
            onPick={(t) => {
              tap();
              void send(t);
              laCapat();
            }}
          />
        ) : null}
        {probaInchisa && !streaming ? (
          <ProbaTerminata onPlata={spreAbonament} />
        ) : mesajeProba && acord === true && !streaming ? (
          <ProbaSpreApel onSuna={sunaProba} />
        ) : (
          <Compozitor campRef={campRef} tinta={tMesaj} acord={acord} still={reduce} laCapat={laCapat} laTrimis={laTrimis} onRec={onRec} inapoi={inapoi} />
        )}
      </Animated.View>
      <Menu open={menu} onClose={inchideMeniu} still={reduce} />
      <ScrieMail ascuns={blocat || !liber || !inFata} />
      {/* cât e blocat cu Face ID, nimic nu se deschide peste ecranul de blocare */}
      {!blocat && liber && (
        <>
          <CautaChat visible={cauta} onClose={inchideCauta} onPick={laMesaj} />
          <AcordAntrenare visible={!!cereAntrenare} onAlege={alegeAntrenare} onClose={() => setCereAntrenare(null)} />
          {foaie === "sus" && consum && varianta && (
            <AlegeVarianta
              d={consum}
              v={varianta}
              onGata={(spreConsum) => {
                setFoaie("abia");
                if (spreConsum) router.push("/consum");
              }}
            />
          )}
          <NivelNou
            leg={foaie ? null : nivelNou}
            onGata={() => {
              const n = nivelNou?.nivel ?? 0;
              setNivelNou(null);
              void trimiteLeg({ fac: "nivel", nivel: n }).then((d) => d && setLeg(d));
            }}
          />
          <RezumatDuminica
            r={rezumatDeschis && acord === true && !foaie ? (leg?.rezumat ?? null) : null}
            onClose={() => {
              setRezumatDeschis(false);
              setLeg((l) => (l ? { ...l, rezumat: null } : l));
              void trimiteLeg({ fac: "rezumat" });
            }}
          />
          {/* turul doar după acord: fără el, bara de scris (o țintă a turului) nici nu e pe ecran */}
          {tur && acord === true && <Tur direct={tur === "direct"} tinte={{ meniu: tMeniu, mesaj: tMesaj, suna: tSuna, fulger: tFulger }} onDone={turTerminat} />}
        </>
      )}
      {/* pașii probei, peste chat */}
      {proba && acord === true && !blocat && liber && !streaming ? (
        proba.pas === 0 ? (
          <ProbaStart
            onStart={() => {
              pasProba(1);
              setTimeout(() => campRef.current?.focus(), 200);
            }}
          />
        ) : proba.pas === 3 ? (
          <ProbaChogni onSuna={teSunaProba} />
        ) : finalProba ? (
          <ProbaFinal
            onPlata={() => {
              inchideFinal();
              spreAbonament();
            }}
            onLater={inchideFinal}
          />
        ) : null
      ) : null}
      {/* cu cronometrul pe rândul lui, anunțul coboară și el, ca să nu-l acopere */}
      <View pointerEvents="box-none" style={{ position: "absolute", top: cadouJos ? 40 : 0, left: 0, right: 0, bottom: 0, zIndex: 40 }}>
        <AnunturiCadou s={cadou} ascuns={blocat || !liber || !!foaie} sus={insets.top + 64} jos={insets.bottom + 76} />
      </View>
      {avert && !blocat && liber && <Avertizare a={avert} onGata={gataAvert} />}
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)} statusBarTranslucent>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide poza")} onPress={() => setZoom(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.92)", alignItems: "center", justifyContent: "center", padding: 16 }}>
          {zoom && <Image source={{ uri: zoom }} accessibilityLabel={tr("Poză")} resizeMode="contain" style={{ width: "100%", height: "100%", borderRadius: 16 }} />}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}
