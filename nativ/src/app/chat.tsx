import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { File } from "expo-file-system";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActionSheetIOS,
  Alert,
  Animated,
  AppState,
  Dimensions,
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
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { acordDat, cereDinNouAcord, incarcaAcord, useAcord } from "@/lib/acord";
import { useBlocat } from "@/lib/lacat";
import { logout, transcrie } from "@/lib/api";
import { isBusy, retry, send, stop, trimiteCoada, ui, type Poza } from "@/lib/brain";
import { chogniEticheta } from "@/lib/chogni";
import { antrenareCerut, setAntrenare } from "@/lib/cont";
import { incarcaLeg, trimiteLeg, trimiteNota, turGata, turVazut, type Leg, type Provocare } from "@/lib/legatura";
import { loadPozeInfo, newConv, removeConv, switchConv, syncServer, titleOf, watchNetwork } from "@/lib/conv";
import { POZE_PE_MESAJ, RECORDING, VOCAL_MAX_SEC, VOCAL_TIP, alegePoze, citeste, opresteCitirea, useCitire } from "@/lib/media";
import { FOCUS } from "@/lib/profil";
import { flushSaves, get, maxConv, set, useStore, type ConvId, type Msg } from "@/lib/store";
import { C, F, alfa, useAccent } from "@/lib/theme";
import { Bolt, CALL_ICONS, CHAT_ICONS, Icon, ICONS } from "@/ui/Bolt";
import { EcranAcord, FaraAcord } from "@/ui/Acord";
import { Actualizare } from "@/ui/Actualizare";
import { Cauta } from "@/ui/Cauta";
import { LegToast, NivelNou, ProvocareCard, RezumatDuminica } from "@/ui/Legatura";
import { AcordAntrenare, NotaBtn } from "@/ui/Nota";
import { TUR_KEY, Tur } from "@/ui/Tur";
import { Dust } from "@/ui/Dust";
import { T } from "@/ui/kit";
import { TextFulger, TextTau } from "@/ui/Mesaj";
import { sunetOcupat, sunetPocnet } from "@/lib/sunete";
import { ChatGol } from "@/ui/Trasnet";
import { AnunturiCadou, PastilaCadou, useCadou } from "@/ui/Cadou";
import { vibreaza } from "@/lib/vibratii";
import { limbaUi, tr } from "@/lib/limba";
import { smsCaText } from "@/lib/sms";

const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const durata = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const dayLabel = (ms: number) => {
  const d = new Date(ms), now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Azi";
  if (d.toDateString() === y.toDateString()) return "Ieri";
  return d.toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
};
const tap = () => void vibreaza("gest");

/** Pașii lui Fulger, cum îi vede omul: în timp ce lucrează și după (ca pe site). */
const PAS: Record<string, [string, string]> = {
  web_search: ["Caut pe internet", "Am căutat pe internet"],
  web_fetch: ["Citesc pagina", "Am citit pagina"],
  gmail_cauta: ["Mă uit în mail", "M-am uitat în mail"],
  gmail_citeste: ["Citesc mailul", "Am citit mailul"],
  calendar_vezi: ["Mă uit în calendar", "M-am uitat în calendar"],
  calendar_adauga: ["Pun în calendar", "Am pus în calendar"],
  aminteste: ["Pun mementoul", "Am pus mementoul"],
  mementouri: ["Mă uit la mementouri", "M-am uitat la mementouri"],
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

type Item =
  | { k: string; type: "day"; label: string }
  | { k: string; type: "new"; label: string }
  | { k: string; type: "msg"; m: Msg; i: number; first: boolean; last: boolean; next: boolean };

function build(messages: Msg[]): Item[] {
  const out: Item[] = [];
  // Bula goală (încă vine răspunsul) nu apare: în locul ei sunt pașii și punctele de jos.
  const vis = messages.map((m, i) => ({ m, i })).filter(({ m }) => m.role === "user" || m.content || m.error || m.call);
  vis.forEach(({ m, i }, j) => {
    const prev = vis[j - 1]?.m, next = vis[j + 1]?.m;
    if (!prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString()) out.push({ k: `d${i}`, type: "day", label: dayLabel(m.at) });
    if (m.nudge && !prev?.nudge) out.push({ k: `n${i}`, type: "new", label: `Mesaje noi · ${clock(m.at)}` });
    const first = !prev || prev.role !== m.role || !!prev.nudge !== !!m.nudge;
    const last = !next || next.role !== m.role || !!next.nudge !== !!m.nudge;
    out.push({ k: `m${i}`, type: "msg", m, i, first, last, next: !!next });
  });
  return out.reverse();
}

function Dots({ still }: { still: boolean }) {
  useAccent();
  const a = useRef([0, 1, 2].map(() => new Animated.Value(still ? 0.6 : 0.25))).current;
  useEffect(() => {
    if (still) return;
    const loops = a.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(v, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.25, duration: 300, useNativeDriver: true }),
          Animated.delay(450 - i * 150),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [a, still]);
  return (
    <View accessibilityLabel={tr("Fulger scrie")} style={{ alignSelf: "flex-start", flexDirection: "row", gap: 5, paddingVertical: 15, paddingHorizontal: 16, backgroundColor: C.bubble, borderRadius: 20, borderBottomLeftRadius: 6, marginTop: 6 }}>
      {a.map((v, i) => (
        <Animated.View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime, opacity: v }} />
      ))}
    </View>
  );
}

/** Pasul de acum: trăsnetul pulsează. */
function Pulse({ still }: { still: boolean }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.3, duration: 450, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [v, still]);
  return (
    <Animated.View style={{ opacity: v }}>
      <Bolt size={13} />
    </Animated.View>
  );
}

/** Pașii, unul sub altul: cel de acum se mișcă, cei făcuți au bifă. */
function Pasi({ pasi, lucreaza, still }: { pasi: string[]; lucreaza: boolean; still: boolean }) {
  useAccent();
  return (
    <View accessibilityLiveRegion="polite" style={{ alignSelf: "flex-start", gap: 4, marginBottom: 4, marginTop: 6 }}>
      {pasi.map((u, k) => {
        const acum = lucreaza && k === pasi.length - 1;
        return (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {acum ? <Pulse still={still} /> : <Icon d={CHAT_ICONS.check} size={13} color={C.lime} width={3} />}
            <T style={{ fontSize: 12.5, color: acum ? C.soft : C.dim }}>{`${pas(u, !acum)}${acum ? "…" : ""}`}</T>
          </View>
        );
      })}
    </View>
  );
}

/** Bulele noi intră ușor de jos (fără, dacă telefonul cere mai puțină mișcare). */
function Intrare({ on, children }: { on: boolean; children: ReactNode }) {
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (on) Animated.timing(v, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [on, v]);
  if (!on) return <>{children}</>;
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>;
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
          <T style={{ fontSize: 13, color: C.muted }}>{`${clock(call.at)} · ${m ? `${m} min ` : ""}${s} s`}</T>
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

// Lățimea maximă a unei bule: 80% din lista de mesaje (ecranul fără marginile ei).
const BUBBLE_W = Math.floor((Dimensions.get("window").width - 28) * 0.8);

type BubbleProps = {
  m: Msg;
  i: number;
  first: boolean;
  last: boolean;
  next: boolean;
  live: boolean;
  anim: boolean;
  still: boolean;
  /** Găsit din căutare: se aprinde o clipă. */
  aprins: boolean;
  onZoom: (src: string) => void;
  onCopy: (t: string) => void;
  onNota: (i: number, nota: 1 | -1) => void;
};

const Bubble = memo(function Bubble({ m, i, first, last, next, live, anim, still, aprins, onZoom, onCopy, onNota }: BubbleProps) {
  useAccent();
  if (m.call) return <CallCard call={m.call} />;
  const mine = m.role === "user";
  const r = 20, s = 6;
  const copy = m.content.trim() ? () => onCopy(m.content) : undefined;
  const imgs = m.images ?? [];
  const inner = BUBBLE_W - 28;
  return (
    <Intrare on={anim}>
      <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginTop: first ? 8 : 3 }}>
        {!mine && !!m.pasi?.length && !m.error && <Pasi pasi={m.pasi} lucreaza={false} still={still} />}
        <Pressable
          onLongPress={copy}
          delayLongPress={350}
          accessibilityHint={copy ? "Ține apăsat ca să copiezi" : undefined}
          style={{
            maxWidth: "80%",
            paddingVertical: 10,
            paddingHorizontal: 14,
            backgroundColor: mine ? C.lime : C.bubble,
            borderWidth: aprins ? 2 : m.error || m.nudge ? 1 : 0,
            borderColor: aprins ? (mine ? C.text : C.lime) : m.error ? "#4A2A25" : alfa(C.lime, 0.35),
            borderTopLeftRadius: !mine && !first ? s : r,
            borderTopRightRadius: mine && !first ? s : r,
            borderBottomLeftRadius: !mine ? s : r,
            borderBottomRightRadius: mine ? s : r,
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
              {!!m.content && <TextTau text={m.content} onLongPress={copy} />}
            </>
          ) : m.error ? (
            <T style={{ fontSize: 16, lineHeight: 23, color: "#FF9C8F" }}>{m.content}</T>
          ) : (
            <TextFulger text={m.content} color={C.text} maxW={inner} onLongPress={copy} />
          )}
        </Pressable>
        {m.error && (
          <Pressable accessibilityRole="button" onPress={() => retry(i)} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: 8 }}>
            <Icon d={CHAT_ICONS.retry} size={14} color={C.lime} />
            <T weight="medium" style={{ fontSize: 13, color: C.lime }}>
              Reîncearcă
            </T>
          </Pressable>
        )}
        {mine && m.asteapta ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginHorizontal: 6 }}>
            <Icon d={CHAT_ICONS.clock} size={12} color={C.dim} />
            <T style={{ fontSize: 11, color: C.dim }}>Așteaptă internetul</T>
          </View>
        ) : (last || m.nudge) && !m.error && m.content ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginTop: 4, marginHorizontal: 6 }}>
            <T style={{ fontSize: 11, color: C.dim }}>{mine && next ? `Văzut ${clock(m.at)}` : clock(m.at)}</T>
            {!mine && !live && (
              <>
                <NotaBtn sus on={m.nota === 1} onPress={() => onNota(i, 1)} />
                <NotaBtn on={m.nota === -1} onPress={() => onNota(i, -1)} />
                <Asculta k={`${m.at}:${i}`} text={m.content} />
              </>
            )}
          </View>
        ) : null}
      </View>
    </Intrare>
  );
});

function Menu({ open, onClose }: { open: boolean; onClose: () => void }) {
  useAccent();
  const insets = useSafeAreaInsets();
  const x = useRef(new Animated.Value(-320)).current;
  const [confirm, setConfirm] = useState<ConvId | null>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  const focus = useStore((a) => a.profile.focus);
  const convs = useStore((a) => a.convs);
  const conv = useStore((a) => a.conv);
  const others = useStore((a) => a.others);
  const unread = useStore((a) => a.unread);
  const pro = useStore((a) => a.pro);
  const streaming = useStore((a) => a.streaming);
  const activeTitle = useStore((a) => (open ? titleOf(a.chat.messages) : ""));
  const poateNoua = useStore((a) => a.convs.length < maxConv(a.pro) && !a.streaming);
  const chogni = useStore((a) => chogniEticheta(a.chogni));
  useEffect(() => {
    Animated.timing(x, { toValue: open ? 0 : -320, duration: open ? 260 : 200, useNativeDriver: true }).start();
    if (!open) {
      setConfirm(null);
      setConfirmOut(false);
    }
  }, [open, x]);
  const go = (path: "/setari" | "/personalizare" | "/chogni" | "/conexiuni" | "/nucleu") => {
    onClose();
    router.push(path);
  };
  const item = (label: string, icon: string, onPress: () => void, right?: string | null, lime = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(right ? `${label}, ${right}` : label)}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
    >
      <Icon d={icon} color={lime ? C.lime : C.soft} />
      <T weight="medium" style={{ flex: 1, fontSize: 16 }}>
        {label}
      </T>
      {right ? <T style={{ fontSize: 12.5, color: lime ? C.lime : "#6E6E68" }}>{right}</T> : null}
    </Pressable>
  );
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel={tr("Închide meniul")} onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)" }} />
      <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 304, backgroundColor: C.card, borderRightWidth: 1, borderRightColor: C.edge, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18, paddingHorizontal: 14, transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 6, marginBottom: 20 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#141413", borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
            <Bolt size={24} />
          </View>
          <View style={{ flex: 1 }}>
            <T weight="semibold" style={{ fontSize: 18 }}>
              Fulger
            </T>
            <T style={{ fontSize: 13, color: C.muted }}>{FOCUS.find((f) => f.id === focus)?.label ?? "General"}</T>
          </View>
          {pro && (
            <View style={{ borderWidth: 1, borderColor: alfa(C.lime, 0.4), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
              <T weight="bold" style={{ fontSize: 12, color: C.lime }}>
                PRO
              </T>
            </View>
          )}
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, marginBottom: 6 }}>
            <T weight="semibold" style={{ fontSize: 12, letterSpacing: 0.7, color: "#6E6E68" }}>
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
                style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36, paddingHorizontal: 4 }}
              >
                <Icon d={ICONS.plus} size={16} color={C.lime} width={2.6} />
                <T weight="semibold" style={{ fontSize: 14, color: C.lime }}>
                  Nouă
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
                  <View key={c} style={{ gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#1C1C1B" }}>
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
                <View key={c} style={{ flexDirection: "row", alignItems: "center", borderRadius: 14, backgroundColor: active ? "#1E1E1D" : "transparent" }}>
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
                    style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, paddingLeft: 14, opacity: streaming && !active ? 0.5 : 1 }}
                  >
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: active ? C.lime : "#3A3A37" }} />
                    <T numberOfLines={1} weight={active ? "medium" : "regular"} style={{ flex: 1, fontSize: 15, color: active ? C.text : C.muted }}>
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
                    <Icon d={CHAT_ICONS.trash} size={17} color="#6E6E68" />
                  </Pressable>
                </View>
              );
            })}
          </View>
          {!poateNoua && convs.length >= maxConv(pro) && (
            <T style={{ fontSize: 12, lineHeight: 17, color: "#6E6E68", marginTop: 8, paddingHorizontal: 6 }}>
              {pro ? "Cel mult 5 conversații. Șterge una ca să începi alta." : "Cel mult 2 conversații. Șterge una ca să începi alta."}
            </T>
          )}
          <View style={{ height: 1, backgroundColor: C.line, marginVertical: 16 }} />
          {item("Chogni", ICONS.chogni, () => go("/chogni"), chogni, !!chogni && chogni !== "oprit")}
          {item("Stilul tău", ICONS.sliders, () => go("/personalizare"))}
          {item("Nucleu memorie", ICONS.nucleu, () => go("/nucleu"))}
          {item("Conexiuni", ICONS.link, () => go("/conexiuni"))}
          {item("Setări", ICONS.gear, () => go("/setari"))}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            if (!confirmOut) return setConfirmOut(true);
            onClose();
            stop();
            opresteCitirea();
            await logout();
            set({ authed: false });
            router.replace("/login");
          }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, marginBottom: 12, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
        >
          <Icon d={ICONS.out} color={confirmOut ? C.red : C.soft} />
          <T weight="medium" style={{ fontSize: 16, color: confirmOut ? C.red : C.text }}>
            {confirmOut ? "Atinge iar ca să ieși" : "Ieși din cont"}
          </T>
        </Pressable>
        <T style={{ fontSize: 12, color: "#6E6E68", paddingHorizontal: 8 }}>
          Fulger AN v{Constants.expoConfig?.version}
        </T>
      </Animated.View>
    </Modal>
  );
}

/** Banda de sus când nu e internet (sau tocmai a revenit și pleacă ce ai scris). */
function FaraInternet() {
  const online = useStore((a) => a.online);
  const coada = useStore((a) => a.chat.messages.some((m) => m.asteapta));
  if (online && !coada) return null;
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 12, marginTop: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: "#4A3A1C", backgroundColor: "#241C10" }}>
      <Icon d={CHAT_ICONS.wifiOff} size={18} color="#F2D9A8" width={2} />
      <T style={{ flex: 1, fontSize: 13.5, lineHeight: 18, color: "#F2D9A8" }}>{online ? "Revine internetul. Trimit ce ai scris." : "Fără internet. Ce scrii pleacă singur când revine."}</T>
    </View>
  );
}

export default function Chat() {
  useAccent();
  const insets = useSafeAreaInsets();
  const cadou = useCadou();
  const reduce = useReduceMotion();
  const messages = useStore((a) => a.chat.messages);
  const conv = useStore((a) => a.conv);
  const streaming = useStore((a) => a.streaming);
  const thinking = useStore((a) => a.thinking);
  const unread = useStore((a) => a.unread);
  const pozeInfo = useStore((a) => a.pozeInfo);
  const [input, setInput] = useState("");
  const [menu, setMenu] = useState(false);
  const [attach, setAttach] = useState<Poza[]>([]);
  const [pozeNote, setPozeNote] = useState("");
  const [pregatesc, setPregatesc] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const [copiat, setCopiat] = useState(false);
  const [jos, setJos] = useState(true);
  const [kb, setKb] = useState(false);
  // Mesajul vocal: când a pornit înregistrarea, câte secunde, și dacă scrie ce ai zis.
  const recorder = useAudioRecorder(RECORDING);
  const [rec, setRec] = useState<number | null>(null);
  const [recSec, setRecSec] = useState(0);
  const [ascult, setAscult] = useState(false);
  const recStart = useRef<number | null>(null);
  const tinut = useRef(false);
  const list = useRef<FlatList<Item>>(null);
  const campRef = useRef<ComponentRef<typeof TextInput>>(null);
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
  const { acord, amanat } = useAcord();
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
  // Doar bulele care apar de acum încolo intră animat (nu tot istoricul la deschidere sau la schimbarea conversației).
  const deschis = useRef({ conv, at: Date.now() });
  if (deschis.current.conv !== conv) deschis.current = { conv, at: Date.now() };

  const items = useMemo(() => build(messages), [messages]);
  const empty = loaded && messages.length === 0;

  // Acordul pentru furnizorii externi: pe contul ăsta (la intrare și când se schimbă contul).
  useEffect(() => {
    if (authed) void incarcaAcord(email);
  }, [authed, email]);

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
    if (tur || !loaded || !authed || acord !== true || menu || turVazutCont !== false || !empty) return;
    const t = setTimeout(() => set({ tur: "intreaba" }), 2600);
    return () => clearTimeout(t);
  }, [tur, loaded, authed, acord, menu, turVazutCont, empty]);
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
    set({ spune: null });
    const t = setTimeout(() => startProvocare(spune), 400);
    return () => clearTimeout(t);
  }, [spune, startProvocare]);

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
    void trimiteNota({ nota, intrebare, raspuns: m.content, context: before.slice(-6).map((x) => ({ role: x.role, content: x.content })) });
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

  // ---- Căutarea: sare la mesaj și îl aprinde o clipă ----
  const laMesaj = (i: number) => {
    setCauta(false);
    const idx = items.findIndex((it) => it.type === "msg" && it.i === i);
    if (idx < 0) return;
    setTimeout(() => {
      list.current?.scrollToIndex({ index: idx, animated: !reduce, viewPosition: 0.5 });
      setAprins(i);
      setTimeout(() => setAprins((x) => (x === i ? null : x)), 1800);
    }, 300);
  };
  const last = messages.at(-1);
  const waiting = thinking || (streaming && last?.role === "assistant" && !last.content && !last.error);
  const pasiAcum = streaming && last?.role === "assistant" && !last.content ? (last.pasi ?? []) : [];

  useEffect(() => {
    ui.typing = !!input.trim();
  }, [input]);

  // Internetul, conversațiile de pe server (la pornire și când revii în aplicație), salvarea pe disc când pleci.
  useEffect(() => {
    const unwatch = watchNetwork();
    void syncServer(true);
    trimiteCoada();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void syncServer();
        trimiteCoada();
      } else {
        flushSaves();
        if (recStart.current != null) void opresteVocal(true);
        opresteCitirea();
      }
    });
    return () => {
      unwatch();
      sub.remove();
      flushSaves();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tastatura: compozitorul stă lipit de ea (fără spațiul de jos al ecranului cât e deschisă).
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKb(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const laCapat = useCallback(
    (animat = true) => {
      list.current?.scrollToOffset({ offset: 0, animated: animat && !reduce });
    },
    [reduce],
  );
  // Conversație schimbată: începe de jos, fără pozele alese pentru cealaltă.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    setAttach([]);
    setPozeNote("");
  }, [conv]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setJos((v) => (v === y < 300 ? v : y < 300));
  }, []);

  const onCopy = useCallback((t: string) => {
    void Clipboard.setStringAsync(smsCaText(t, limbaUi() === "en"))
      .then(() => {
        void vibreaza("copiat");
        setCopiat(true);
        setTimeout(() => setCopiat(false), 1400);
      })
      .catch(() => {});
  }, []);
  const onZoom = useCallback((src: string) => setZoom(src), []);

  const submit = () => {
    if (streaming) return stop();
    if (isBusy() || thinking || pregatesc || (!input.trim() && !attach.length)) return;
    if (!acordDat()) return acord === false ? cereDinNouAcord() : undefined;
    void vibreaza("trimite");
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
    const text = input;
    setAttach([]);
    setPozeNote("");
    setInput("");
    void send(text, { imgs: a });
    laCapat();
  };

  // ---- Pozele ----
  const ataseaza = () => {
    if (streaming || attach.length >= POZE_PE_MESAJ || pregatesc) return;
    const info = loadPozeInfo().catch(() => get().pozeInfo);
    const alege = (de: "galerie" | "camera") =>
      void (async () => {
        setPozeNote("");
        const p = await info;
        let loc = POZE_PE_MESAJ - attach.length;
        if (p?.limita != null) {
          const ramase = p.limita - p.folosite - attach.length;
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
    if (anuleaza) return sterge();
    const sec = Math.max(1, Math.round((Date.now() - start) / 1000));
    if (Date.now() - start < 700 || !uri) {
      sterge();
      return setPozeNote("Prea scurt. Apasă pe microfon, vorbește, apoi trimite.");
    }
    setAscult(true);
    try {
      const sunet = await new File(uri).bytes();
      sterge();
      const text = await transcrie(sunet, VOCAL_TIP, sec);
      setAscult(false);
      tap();
      void send(text, { voce: sec });
      laCapat();
    } catch (e) {
      setAscult(false);
      sterge();
      setPozeNote(e instanceof Error ? e.message : "Nu a mers. Mai încearcă.");
    }
  };
  const incepeVocal = async () => {
    if (recStart.current != null || ascult || streaming || isBusy()) return;
    if (!acordDat()) return acord === false ? cereDinNouAcord() : undefined;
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
    setRecSec(0);
    setRec(now);
    void vibreaza("atingere");
  };
  useEffect(() => {
    if (rec == null) return;
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - rec) / 1000);
      setRecSec(s);
      if (s >= VOCAL_MAX_SEC) void opresteVocal(false); // cel mult 3 minute
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec]);
  useEffect(
    () => () => {
      if (recStart.current != null) {
        recStart.current = null;
        void recorder.stop().catch(() => {});
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const recording = rec != null;
  // Ținut apăsat pe microfon: când ridici degetul, pleacă (doar dacă înregistrarea chiar a pornit).
  // Butonul de trimis care îi ia locul cât înregistrezi primește același semn, ca să nu se piardă ridicarea degetului.
  const onMicOut = () => {
    if (tinut.current && recStart.current != null) void opresteVocal(false);
    else tinut.current = false;
  };
  const gol = !input.trim() && !attach.length;
  const sus = input.trim() || attach.length;
  const chatGol = items.length === 0 && !waiting;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Dust />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: insets.top + 8, paddingBottom: 12, paddingLeft: 8, paddingRight: 10, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: "rgba(14,14,13,.9)" }}>
        <Pressable ref={tMeniu} accessibilityRole="button" accessibilityLabel={tr(unread ? "Meniu, ai un mesaj nou" : "Meniu")} onPress={() => setMenu(true)} hitSlop={6} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICONS.menu} />
          {unread && <View style={{ position: "absolute", top: 9, right: 7, width: 9, height: 9, borderRadius: 5, backgroundColor: C.lime, borderWidth: 2, borderColor: C.bg }} />}
        </Pressable>
        {/* Ca în A.O.: cu chatul gol, sus rămân doar meniul și apelul; fulgerul mare e în mijloc. */}
        {chatGol ? (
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
              <T style={{ fontSize: 13, color: C.muted }}>{waiting || streaming ? "scrie…" : "activ acum"}</T>
            </View>
          </>
        )}
        <PastilaCadou s={cadou} />
        {messages.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Caută în conversație")} onPress={() => setCauta(true)} hitSlop={4} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon d={ICONS.search} size={21} />
          </Pressable>
        )}
        <Pressable
          ref={tSuna}
          accessibilityRole="button"
          accessibilityLabel={tr("Sună-l pe Fulger")}
          disabled={streaming || recording}
          onPress={() => {
            if (!acordDat()) return cereDinNouAcord();
            tap();
            opresteCitirea();
            router.push("/apel");
          }}
          hitSlop={6}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: streaming || recording ? 0.4 : 1 }}
        >
          <Icon d={CALL_ICONS.phone} size={21} />
        </Pressable>
      </View>
      <FaraInternet />
      <Actualizare />
      {leg?.azi && !provActiva && !tur && loaded && acord === true && (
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
        <FlatList
          ref={list}
          inverted
          data={items}
          keyExtractor={(it) => it.k}
          extraData={`${streaming}:${reduce}:${aprins}`}
          onScrollToIndexFailed={(e) => {
            list.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: false });
            setTimeout(() => list.current?.scrollToIndex({ index: e.index, animated: false, viewPosition: 0.5 }), 120);
          }}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={64}
          initialNumToRender={16}
          maxToRenderPerBatch={12}
          windowSize={15}
          ListHeaderComponent={
            waiting ? (
              <View>
                {pasiAcum.length > 0 && <Pasi pasi={pasiAcum} lucreaza still={reduce} />}
                <Dots still={reduce} />
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) =>
            item.type === "msg" ? (
              <Bubble
                m={item.m}
                i={item.i}
                first={item.first}
                last={item.last}
                next={item.next}
                live={streaming && index === 0 && item.m.role === "assistant"}
                anim={!reduce && item.m.at >= deschis.current.at}
                still={reduce}
                aprins={aprins === item.i}
                onZoom={onZoom}
                onCopy={onCopy}
                onNota={onNota}
              />
            ) : item.type === "day" ? (
              <View style={{ alignSelf: "center", marginVertical: 10, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: C.bubble }}>
                <T weight="medium" style={{ fontSize: 12, color: C.muted }}>
                  {item.label}
                </T>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 12 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: C.edge }} />
                <T weight="semibold" style={{ fontSize: 12, color: C.lime }}>
                  {item.label}
                </T>
                <View style={{ flex: 1, height: 1, backgroundColor: C.edge }} />
              </View>
            )
          }
        />
        {chatGol && (
          <ChatGol still={reduce} tinta={tFulger}>
            <T weight="bold" style={{ fontSize: 30, letterSpacing: -0.6 }}>
              Fulger
            </T>
            <T style={{ color: C.muted, fontSize: 16, marginTop: 8, textAlign: "center" }}>Scrie-i ceva.</T>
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

      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: kb ? 10 : Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: C.line, backgroundColor: "rgba(14,14,13,.94)" }}>
        {(attach.length > 0 || pozeNote || pregatesc) && (
          <View style={{ gap: 8, paddingBottom: 10 }}>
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
                    <Pulse still={reduce} />
                  </View>
                )}
                {pozeInfo?.limita != null && attach.length > 0 && <T style={{ fontSize: 11.5, color: C.dim, paddingBottom: 4 }}>{`${pozeInfo.folosite + attach.length} din ${pozeInfo.limita} azi`}</T>}
              </ScrollView>
            )}
            {attach.length > 0 && !input.trim() && !streaming && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (isBusy()) return;
                  if (!acordDat()) return acord === false ? cereDinNouAcord() : undefined;
                  tap();
                  const a = attach;
                  setAttach([]);
                  setPozeNote("");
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
          <View ref={tMesaj} collapsable={false} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            {recording || ascult ? (
              <View accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 46, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 23, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingLeft: 4, paddingRight: 16 }}>
                {recording ? (
                  <>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr("Anulează mesajul vocal")} onPress={() => void opresteVocal(true)} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}>
                      <Icon d={CHAT_ICONS.trash} size={18} color={C.muted} width={2} />
                    </Pressable>
                    <RecDot still={reduce} />
                    <T style={{ fontSize: 15, fontVariant: ["tabular-nums"] }}>{durata(recSec)}</T>
                    <T numberOfLines={1} style={{ flex: 1, fontSize: 14, color: C.dim }}>
                      {tinut.current ? "Ridică degetul ca să trimiți" : "Te ascult…"}
                    </T>
                  </>
                ) : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12 }}>
                    <Pulse still={reduce} />
                    <T style={{ fontSize: 14, color: C.muted }}>Scriu ce ai zis</T>
                  </View>
                )}
              </View>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr("Trimite o poză")}
                  disabled={streaming || attach.length >= POZE_PE_MESAJ || pregatesc}
                  onPress={ataseaza}
                  style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", opacity: streaming || attach.length >= POZE_PE_MESAJ || pregatesc ? 0.4 : 1 }}
                >
                  <Icon d={CHAT_ICONS.photo} size={23} color={C.muted} width={2} />
                </Pressable>
                <TextInput
                  ref={campRef}
                  value={input}
                  onChangeText={setInput}
                  placeholder={tr("Mesaj")}
                  placeholderTextColor={C.dim}
                  multiline
                  accessibilityLabel={tr("Mesaj")}
                  onFocus={() => setTimeout(() => laCapat(), 120)}
                  style={{ flex: 1, minHeight: 46, maxHeight: 132, borderRadius: 23, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, color: C.text, fontFamily: F.regular, fontSize: 16 }}
                />
              </>
            )}
            {streaming ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr("Oprește")} onPress={() => stop()} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, borderColor: C.lime, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: C.lime }} />
              </Pressable>
            ) : recording ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr("Trimite mesajul vocal")} onPress={() => void opresteVocal(false)} onPressOut={onMicOut} style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: C.lime }}>
                <Icon d={ICONS.up} size={20} width={2.6} color={C.onLime} />
              </Pressable>
            ) : gol ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Trimite un mesaj vocal")}
                accessibilityHint="Atinge ca să înregistrezi, sau ține apăsat și ridică degetul ca să trimiți"
                disabled={thinking || ascult || pregatesc}
                onPress={() => void incepeVocal()}
                onLongPress={() => {
                  tinut.current = true;
                  void incepeVocal();
                }}
                delayLongPress={250}
                onPressOut={onMicOut}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: thinking || ascult || pregatesc ? "#242422" : C.lime }}
              >
                <Icon d={CHAT_ICONS.mic} size={21} width={2.3} color={thinking || ascult || pregatesc ? C.dim : C.onLime} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Trimite")}
                disabled={thinking || pregatesc}
                onPress={submit}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: sus && !thinking && !pregatesc ? C.lime : "#242422" }}
              >
                <Icon d={ICONS.up} size={20} width={2.6} color={sus && !thinking && !pregatesc ? C.onLime : C.dim} />
              </Pressable>
            )}
          </View>
        )}
      </View>
      <Menu open={menu} onClose={() => setMenu(false)} />
      {/* cât e blocat cu Face ID, nimic nu se deschide peste ecranul de blocare */}
      {!blocat && (
        <>
          <Cauta visible={cauta} messages={messages} onClose={() => setCauta(false)} onPick={laMesaj} />
          <AcordAntrenare visible={!!cereAntrenare} onAlege={alegeAntrenare} onClose={() => setCereAntrenare(null)} />
          <NivelNou
            leg={nivelNou}
            onGata={() => {
              const n = nivelNou?.nivel ?? 0;
              setNivelNou(null);
              void trimiteLeg({ fac: "nivel", nivel: n }).then((d) => d && setLeg(d));
            }}
          />
          <RezumatDuminica
            r={rezumatDeschis ? (leg?.rezumat ?? null) : null}
            onClose={() => {
              setRezumatDeschis(false);
              setLeg((l) => (l ? { ...l, rezumat: null } : l));
              void trimiteLeg({ fac: "rezumat" });
            }}
          />
          {tur && <Tur direct={tur === "direct"} tinte={{ meniu: tMeniu, mesaj: tMesaj, suna: tSuna, fulger: tFulger }} onDone={turTerminat} />}
          <EcranAcord visible={authed && acord === false && !amanat} />
        </>
      )}
      <AnunturiCadou s={cadou} sus={insets.top + 64} jos={insets.bottom + 76} />
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)} statusBarTranslucent>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide poza")} onPress={() => setZoom(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.92)", alignItems: "center", justifyContent: "center", padding: 16 }}>
          {zoom && <Image source={{ uri: zoom }} accessibilityLabel={tr("Poză")} resizeMode="contain" style={{ width: "100%", height: "100%", borderRadius: 16 }} />}
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

/** Punctul roșu care pulsează cât înregistrezi. */
function RecDot({ still }: { still: boolean }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.35, duration: 600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [v, still]);
  return <Animated.View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FF5A4E", opacity: v }} />;
}
