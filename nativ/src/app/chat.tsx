import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, FlatList, KeyboardAvoidingView, Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { logout } from "@/lib/api";
import { clearChat, send, stop, ui } from "@/lib/brain";
import { FOCUS } from "@/lib/profil";
import { set, useStore, type Msg } from "@/lib/store";
import { C, F } from "@/lib/theme";
import { Bolt, CALL_ICONS, Icon, ICONS } from "@/ui/Bolt";
import { Actualizare } from "@/ui/Actualizare";
import { Dust } from "@/ui/Dust";
import { T } from "@/ui/kit";

const clock = (ms: number) => new Date(ms).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (ms: number) => {
  const d = new Date(ms), now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Azi";
  if (d.toDateString() === y.toDateString()) return "Ieri";
  return d.toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
};

type Item =
  | { k: string; type: "day"; label: string }
  | { k: string; type: "new"; label: string }
  | { k: string; type: "msg"; m: Msg; first: boolean; last: boolean };

function build(messages: Msg[]): Item[] {
  const out: Item[] = [];
  messages.forEach((m, i) => {
    const prev = messages[i - 1], next = messages[i + 1];
    if (!prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString()) out.push({ k: `d${i}`, type: "day", label: dayLabel(m.at) });
    if (m.nudge && !prev?.nudge) out.push({ k: `n${i}`, type: "new", label: `Mesaje noi · ${clock(m.at)}` });
    const first = !prev || prev.role !== m.role || !!prev.nudge !== !!m.nudge;
    const last = !next || next.role !== m.role || !!next.nudge !== !!m.nudge;
    out.push({ k: `m${i}`, type: "msg", m, first, last });
  });
  return out.reverse();
}

function Dots() {
  const a = useRef([0, 1, 2].map(() => new Animated.Value(0.25))).current;
  useEffect(() => {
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
  }, [a]);
  return (
    <View accessibilityLabel="Fulger scrie" style={{ alignSelf: "flex-start", flexDirection: "row", gap: 5, paddingVertical: 15, paddingHorizontal: 16, backgroundColor: C.bubble, borderRadius: 20, borderBottomLeftRadius: 6, marginTop: 6 }}>
      {a.map((v, i) => (
        <Animated.View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime, opacity: v }} />
      ))}
    </View>
  );
}

/** Apelul, în chat: cât a durat și, la cerere, tot ce v-ați spus. */
function CallCard({ call }: { call: NonNullable<Msg["call"]> }) {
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
        <Pressable accessibilityRole="button" accessibilityLabel="Sună din nou" onPress={() => router.push("/apel")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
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

function Bubble({ m, first, last }: { m: Msg; first: boolean; last: boolean }) {
  if (m.call) return <CallCard call={m.call} />;
  const mine = m.role === "user";
  const r = 20, s = 6;
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", marginTop: first ? 8 : 3 }}>
      <View
        style={{
          maxWidth: "80%",
          paddingVertical: 10,
          paddingHorizontal: 14,
          backgroundColor: mine ? C.lime : C.bubble,
          borderWidth: m.nudge ? 1 : 0,
          borderColor: "rgba(198,255,74,.35)",
          borderTopLeftRadius: !mine && !first ? s : r,
          borderTopRightRadius: mine && !first ? s : r,
          borderBottomLeftRadius: !mine ? s : r,
          borderBottomRightRadius: mine ? s : r,
        }}
      >
        <T selectable weight={mine ? "medium" : "regular"} style={{ fontSize: 16, lineHeight: 23, color: mine ? C.bg : m.error ? C.red : C.text }}>
          {m.content}
        </T>
      </View>
      {last && m.content ? (
        <T style={{ fontSize: 11, color: C.dim, marginTop: 4, marginHorizontal: 6 }}>{mine ? `Văzut ${clock(m.at)}` : clock(m.at)}</T>
      ) : null}
    </View>
  );
}

function Menu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const x = useRef(new Animated.Value(-320)).current;
  const [confirm, setConfirm] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const focus = useStore((a) => a.profile.focus);
  useEffect(() => {
    Animated.timing(x, { toValue: open ? 0 : -320, duration: open ? 260 : 200, useNativeDriver: true }).start();
    if (!open) {
      setConfirm(false);
      setConfirmOut(false);
    }
  }, [open, x]);
  const go = (path: "/setari" | "/personalizare") => {
    onClose();
    router.push(path);
  };
  const item = (label: string, icon: string, onPress: () => void, active = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: active ? "#1E1E1D" : pressed ? "#1A1A19" : "transparent" })}
    >
      <Icon d={icon} color={active ? C.lime : C.soft} />
      <T weight="medium" style={{ fontSize: 16 }}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Închide meniul" onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)" }} />
      <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 304, backgroundColor: C.card, borderRightWidth: 1, borderRightColor: C.edge, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 18, paddingHorizontal: 14, transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 6, marginBottom: 22 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#141413", borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>
            <Bolt size={24} />
          </View>
          <View>
            <T weight="semibold" style={{ fontSize: 18 }}>
              Fulger
            </T>
            <T style={{ fontSize: 13, color: C.muted }}>{FOCUS.find((f) => f.id === focus)?.label ?? "General"}</T>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (!confirm) return setConfirm(true);
            clearChat();
            onClose();
          }}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: confirm ? C.red : C.edge, marginBottom: 18 }}
        >
          <Icon d={ICONS.plus} color={confirm ? C.red : C.lime} size={20} />
          <T weight="medium" style={{ color: confirm ? C.red : C.text }}>
            {confirm ? "Atinge iar ca să ștergi chatul" : "Conversație nouă"}
          </T>
        </Pressable>
        {item("Chat", ICONS.chat, onClose, true)}
        {item("Personalizează", ICONS.sliders, () => go("/personalizare"))}
        {item("Setări", ICONS.gear, () => go("/setari"))}
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            if (!confirmOut) return setConfirmOut(true);
            onClose();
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
          Fulger v{Constants.expoConfig?.version} · aplicație nativă
        </T>
      </Animated.View>
    </Modal>
  );
}

export default function Chat() {
  const insets = useSafeAreaInsets();
  const messages = useStore((a) => a.chat.messages);
  const streaming = useStore((a) => a.streaming);
  const thinking = useStore((a) => a.thinking);
  const [input, setInput] = useState("");
  const [menu, setMenu] = useState(false);
  const items = useMemo(() => build(messages), [messages]);
  const last = messages.at(-1);
  const waiting = thinking || (streaming && last?.role === "assistant" && !last.content);
  const shown = waiting && streaming ? items.slice(1) : items; // bula goală devine „scrie…”

  useEffect(() => {
    ui.typing = !!input.trim();
  }, [input]);

  const submit = () => {
    if (streaming) return stop();
    if (!input.trim()) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const text = input;
    setInput("");
    void send(text);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <Dust />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingTop: insets.top + 8, paddingBottom: 12, paddingLeft: 8, paddingRight: 16, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: "rgba(14,14,13,.9)" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Meniu" onPress={() => setMenu(true)} hitSlop={6} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICONS.menu} />
        </Pressable>
        <View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
          <Bolt size={23} />
        </View>
        <View style={{ flex: 1 }}>
          <T weight="semibold" style={{ fontSize: 17 }}>
            Fulger
          </T>
          <T style={{ fontSize: 13, color: C.muted }}>{waiting || streaming ? "scrie…" : "activ acum"}</T>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sună-l pe Fulger"
          disabled={streaming}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            router.push("/apel");
          }}
          hitSlop={6}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: streaming ? 0.4 : 1 }}
        >
          <Icon d={CALL_ICONS.phone} size={21} />
        </Pressable>
      </View>
      <Actualizare />

      <FlatList
        inverted
        data={shown}
        keyExtractor={(it) => it.k}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12 }}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={waiting ? <Dots /> : undefined}
        ListEmptyComponent={
          <View style={{ transform: [{ scaleY: -1 }], alignItems: "center", paddingTop: 140 }}>
            <View style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
              <Bolt size={46} />
            </View>
            <T weight="semibold" style={{ fontSize: 22, marginTop: 20 }}>
              Salut. Zi orice.
            </T>
            <T style={{ color: C.muted, marginTop: 6, textAlign: "center" }}>Răspunde repede. Și dacă taci, poate îți scrie el.</T>
          </View>
        }
        renderItem={({ item }) =>
          item.type === "msg" ? (
            <Bubble m={item.m} first={item.first} last={item.last} />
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

      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: C.line, backgroundColor: "rgba(14,14,13,.94)" }}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Mesaj"
          placeholderTextColor={C.dim}
          multiline
          accessibilityLabel="Mesaj"
          style={{ flex: 1, minHeight: 46, maxHeight: 132, borderRadius: 23, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, color: C.text, fontFamily: F.regular, fontSize: 16 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={streaming ? "Oprește" : "Trimite"}
          onPress={submit}
          style={{ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: streaming || input.trim() ? C.lime : "#242422" }}
        >
          {streaming ? <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: C.bg }} /> : <Icon d={ICONS.up} size={20} width={2.6} color={input.trim() ? C.bg : C.dim} />}
        </Pressable>
      </View>
      <Menu open={menu} onClose={() => setMenu(false)} />
    </KeyboardAvoidingView>
  );
}
