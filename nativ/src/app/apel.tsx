// Apelul vocal cu Fulger (ecranul din mockup „Apel-*”), prin ElevenLabs.
import { ConversationProvider, useConversation } from "@elevenlabs/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Linking, PermissionsAndroid, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { startCall } from "@/lib/api";
import { addCall, toHistory } from "@/lib/brain";
import { get, type CallLine } from "@/lib/store";
import { C } from "@/lib/theme";
import { Bolt, CALL_ICONS, Icon } from "@/ui/Bolt";
import { T } from "@/ui/kit";


type Phase = "prep" | "connect" | "listen" | "think" | "speak" | "nomic" | "error";
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Apel() {
  return (
    <ConversationProvider>
      <CallScreen />
    </ConversationProvider>
  );
}

/** O animație care se repetă la nesfârșit, de la 0 la 1. */
function useLoop(ms: number, delay = 0, easing = Easing.linear) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: ms, easing, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [v, ms, delay, easing]);
  return v;
}

function Ring({ delay, kind }: { delay: number; kind: "ping" | "wave" }) {
  const v = useLoop(kind === "ping" ? 1800 : 1350, delay, Easing.out(Easing.cubic));
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, kind === "ping" ? 2.1 : 1.75] });
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [kind === "ping" ? 0.7 : 0.55, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: 132, height: 132, borderRadius: 66,
        borderWidth: kind === "ping" ? 1.5 : 0, borderColor: "rgba(198,255,74,.55)",
        backgroundColor: kind === "wave" ? "rgba(198,255,74,.10)" : "transparent",
        opacity, transform: [{ scale }],
      }}
    />
  );
}

function Spinner({ size, ms, reverse, color, side }: { size: number; ms: number; reverse?: boolean; color: string; side: "top" | "bottom" }) {
  const v = useLoop(ms);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: reverse ? ["360deg", "0deg"] : ["0deg", "360deg"] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2,
        borderColor: side === "top" ? "rgba(198,255,74,.12)" : "transparent",
        ...(side === "top" ? { borderTopColor: color } : { borderBottomColor: color }),
        transform: [{ rotate }],
      }}
    />
  );
}

function CallScreen() {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>("prep");
  const [error, setError] = useState("");
  const [lines, setLines] = useState<CallLine[]>([]);
  const [secs, setSecs] = useState(0);
  const [cc, setCc] = useState(true);
  const [cut, setCut] = useState(false);
  const [shown, setShown] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(22).fill(0.12));
  const started = useRef<number | null>(null);
  const linesRef = useRef<CallLine[]>([]);
  const done = useRef(false);
  const mode = useRef<"speaking" | "listening">("listening");
  const pulse = useRef(new Animated.Value(1)).current;

  const close = useCallback(() => {
    if (done.current) return;
    done.current = true;
    const s = started.current ? Math.round((Date.now() - started.current) / 1000) : 0;
    if (linesRef.current.length || s > 2) addCall({ secs: s, lines: linesRef.current, at: started.current ?? Date.now() });
    if (router.canGoBack()) router.back();
    else router.replace("/chat");
  }, []);

  const push = (l: CallLine) => {
    linesRef.current = [...linesRef.current, l];
    setLines(linesRef.current);
  };

  const conv = useConversation({
    onConnect: () => {
      started.current = Date.now();
      setPhase("listen");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    },
    onMessage: ({ message, role }) => {
      if (!message.trim()) return;
      if (role === "user") {
        push({ who: "tu", text: message });
        if (mode.current === "listening") setPhase("think");
      } else {
        push({ who: "el", text: message });
        setShown(0);
      }
    },
    onModeChange: ({ mode: m }) => {
      mode.current = m;
      if (m === "speaking") setPhase("speak");
      else setPhase(linesRef.current.at(-1)?.who === "tu" ? "think" : "listen");
    },
    onInterruption: () => {
      setCut(true);
      setTimeout(() => setCut(false), 2200);
      const last = linesRef.current.at(-1);
      if (last?.who === "el") {
        linesRef.current = [...linesRef.current.slice(0, -1), { ...last, text: last.text + " —" }];
        setLines(linesRef.current);
      }
    },
    onDisconnect: (d) => {
      if (d.reason === "error") {
        setError("S-a întrerupt legătura.");
        setPhase("error");
      } else close();
    },
    onError: (m) => console.warn("Apel:", m),
  });
  const convRef = useRef(conv);
  convRef.current = conv;

  useEffect(() => {
    let off = false;
    (async () => {
      if (Platform.OS === "android") {
        const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO).catch(() => "denied");
        if (r !== PermissionsAndroid.RESULTS.GRANTED) return void (off || setPhase("nomic"));
      }
      if (off) return;
      setPhase("connect");
      try {
        const c = await startCall(toHistory(get().chat.messages), get().profile);
        if (off) return;
        convRef.current.startSession({
          conversationToken: c.token,
          connectionType: "webrtc",
          overrides: { agent: { prompt: { prompt: c.prompt }, firstMessage: c.firstMessage, language: "ro" } },
        });
      } catch (e) {
        if (off) return;
        const m = e instanceof Error ? e.message : "";
        if (/microphone|permission|NotAllowed/i.test(m)) setPhase("nomic");
        else {
          setError(m || "Nu pot porni apelul acum.");
          setPhase("error");
        }
      }
    })();
    return () => {
      off = true;
      try {
        convRef.current.endSession();
      } catch {}
    };
  }, []);

  // Cronometrul, barele microfonului și pulsul fulgerului după vocea lui.
  const muted = conv.isMuted;
  useEffect(() => {
    if (phase === "prep" || phase === "connect" || phase === "nomic" || phase === "error") return;
    const iv = setInterval(() => {
      if (started.current) setSecs(Math.round((Date.now() - started.current) / 1000));
      const c = convRef.current;
      if (phase === "listen" && !muted) {
        const v = Math.min(1, c.getInputVolume() * 2.2);
        setLevels((old) => old.map((_, i) => 0.12 + v * (0.35 + 0.65 * Math.abs(Math.sin(Date.now() / 140 + i * 1.7)))));
      }
      Animated.timing(pulse, { toValue: phase === "speak" ? 1 + Math.min(1, c.getOutputVolume() * 2) * 0.12 : 1, duration: 90, useNativeDriver: true }).start();
    }, 90);
    return () => clearInterval(iv);
  }, [phase, muted, pulse]);

  // Ce spune el apare cuvânt cu cuvânt, cam în ritmul vorbirii.
  const cur = phase === "speak" && lines.at(-1)?.who === "el" ? lines.at(-1)! : null;
  const words = useMemo(() => (cur ? cur.text.split(/\s+/) : []), [cur]);
  useEffect(() => {
    if (!cur || shown >= words.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), 260);
    return () => clearTimeout(t);
  }, [cur, shown, words.length]);

  const breathe = useLoop(phase === "think" ? 1400 : phase === "listen" ? 3200 : 1800, 0, Easing.inOut(Easing.sin));
  const breatheScale = breathe.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.045, 1] });

  const hangUp = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      conv.endSession();
    } catch {}
    close();
  };

  if (phase === "nomic") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Înapoi în chat" onPress={close} style={{ width: 44, height: 44, marginLeft: -10, alignItems: "center", justifyContent: "center" }}>
          <Icon d={CALL_ICONS.back} size={24} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center", paddingTop: 40 }}>
          <View style={{ width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", alignItems: "center", justifyContent: "center" }}>
            <Icon d={CALL_ICONS.micoff} size={54} color="#6E6E68" width={1.8} />
          </View>
          <T weight="semibold" style={{ fontSize: 22, marginTop: 28 }}>
            Fulger nu te poate auzi
          </T>
          <T style={{ fontSize: 15, lineHeight: 22, color: C.muted, marginTop: 10, textAlign: "center" }}>Pornește microfonul pentru Fulger din setările telefonului. Apoi sună din nou.</T>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={{ minHeight: 52, borderRadius: 16, backgroundColor: C.lime, alignItems: "center", justifyContent: "center" }}>
          <T weight="semibold" style={{ fontSize: 16, color: C.bg }}>
            Deschide setările
          </T>
        </Pressable>
      </View>
    );
  }

  const label =
    phase === "prep" || phase === "connect" ? "Se conectează…" : phase === "speak" ? "Vorbește" : phase === "think" ? "Stai puțin…" : phase === "error" ? error : muted ? "Microfon oprit" : "Te ascult";
  const past = (cur ? lines.slice(0, -1) : lines).slice(-2);
  const busy = phase === "prep" || phase === "connect";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingTop: insets.top + 8, paddingHorizontal: 12, paddingBottom: 8 }}>
        <View style={{ width: 44 }} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <T weight="semibold" style={{ fontSize: 17 }}>
            Fulger
          </T>
          <T style={{ fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>{started.current && phase !== "error" ? mmss(secs) : "apel vocal"}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Subtitrări" accessibilityState={{ selected: cc }} onPress={() => setCc(!cc)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={CALL_ICONS.cc} color={cc ? C.lime : C.dim} />
        </Pressable>
      </View>

      <View style={{ flex: 1, alignItems: "center", paddingTop: 28 }}>
        <View style={{ width: 250, height: 250, alignItems: "center", justifyContent: "center" }}>
          {busy && [0, 600, 1200].map((d) => <Ring key={d} delay={d} kind="ping" />)}
          {phase === "speak" && [0, 450, 900].map((d) => <Ring key={d} delay={d} kind="wave" />)}
          {phase === "listen" && !muted && (
            <>
              <View style={{ position: "absolute", width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: C.edge, transform: [{ scale: 1.32 }] }} />
              <View style={{ position: "absolute", width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: "#1C1C1B", transform: [{ scale: 1.7 }] }} />
            </>
          )}
          {phase === "think" && (
            <>
              <Spinner size={156} ms={1000} color={C.lime} side="top" />
              <Spinner size={176} ms={1700} reverse color="rgba(198,255,74,.45)" side="bottom" />
            </>
          )}
          <Animated.View
            accessible
            accessibilityLabel="Fulger"
            style={{
              width: 132, height: 132, borderRadius: 66, borderWidth: 1, backgroundColor: "#141413", alignItems: "center", justifyContent: "center",
              borderColor: phase === "speak" ? "rgba(198,255,74,.45)" : muted ? C.line : C.edge,
              opacity: busy ? 0.8 : 1,
              shadowColor: C.lime, shadowOpacity: phase === "speak" ? 0.45 : 0, shadowRadius: 26, elevation: phase === "speak" ? 12 : 0,
              transform: [{ scale: phase === "speak" ? pulse : muted ? 1 : breatheScale }],
            }}
          >
            <Bolt size={58} color={muted && phase === "listen" ? "#55554F" : C.lime} />
          </Animated.View>
        </View>

        <T weight="medium" accessibilityLiveRegion="polite" style={{ marginTop: 6, fontSize: 15, textAlign: "center", paddingHorizontal: 32, color: phase === "speak" ? C.lime : phase === "error" ? C.red : C.muted }}>
          {label}
        </T>

        <View style={{ height: 44, marginTop: 12, flexDirection: "row", alignItems: "center", gap: 3 }}>
          {phase === "listen" && !muted &&
            levels.map((l, i) => <View key={i} style={{ width: 4, height: 44 * l, borderRadius: 2, backgroundColor: i % 5 === 2 ? C.lime : C.text, opacity: 0.55 + ((i * 37) % 45) / 100 }} />)}
        </View>

        {cut && (
          <View style={{ marginTop: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: C.bubble, borderWidth: 1, borderColor: C.edge }}>
            <T weight="medium" style={{ fontSize: 12, color: C.soft }}>
              L-ai întrerupt. Zi, te ascultă.
            </T>
          </View>
        )}
        {muted && phase !== "error" && (
          <View style={{ marginTop: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.bubble, borderWidth: 1, borderColor: C.edge }}>
            <T style={{ fontSize: 13, lineHeight: 19, color: C.soft, textAlign: "center" }}>{"Fulger nu te aude acum.\nAtinge microfonul ca să vorbești."}</T>
          </View>
        )}
        {phase === "error" && (
          <Pressable accessibilityRole="button" onPress={close} style={{ marginTop: 14, minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: C.bubble, alignItems: "center", justifyContent: "center" }}>
            <T weight="medium" style={{ color: C.lime }}>
              Înapoi în chat
            </T>
          </Pressable>
        )}

        {cc && (
          <View accessibilityLiveRegion="polite" style={{ position: "absolute", left: 0, right: 0, bottom: 10, height: 176, paddingHorizontal: 26, justifyContent: "flex-end", gap: 12, overflow: "hidden" }}>
            {past.map((h, i) => (
              <T key={lines.length - past.length + i} style={{ fontSize: 15, lineHeight: 21, color: i === past.length - 1 && !cur ? C.soft : "#7A7A74" }}>
                <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.7, color: "#6E6E68" }}>
                  {(h.who === "el" ? "FULGER" : "TU") + "\n"}
                </T>
                {h.text}
              </T>
            ))}
            {cur && (
              <T weight="medium" style={{ fontSize: 21, lineHeight: 28 }}>
                <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.7, color: C.lime }}>
                  {"FULGER\n"}
                </T>
                {words.map((w, i) => (
                  <T key={i} weight="medium" style={{ fontSize: 21, color: i < shown ? C.text : "#4A4A46" }}>
                    {w + " "}
                  </T>
                ))}
              </T>
            )}
          </View>
        )}
      </View>

      {phase === "speak" && <T style={{ textAlign: "center", fontSize: 12, color: C.dim, marginBottom: 12 }}>Vorbește peste el ca să-l întrerupi</T>}

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 30, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) + 18 }}>
        <View style={{ alignItems: "center", gap: 7 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Microfon"
            accessibilityState={{ selected: muted, disabled: busy || phase === "error" }}
            disabled={busy || phase === "error"}
            onPress={() => {
              void Haptics.selectionAsync().catch(() => {});
              conv.setMuted(!muted);
            }}
            style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: muted ? C.text : C.bubble, opacity: busy || phase === "error" ? 0.4 : 1 }}
          >
            <Icon d={muted ? CALL_ICONS.micoff : CALL_ICONS.mic} size={26} color={muted ? C.bg : C.text} />
          </Pressable>
          <T style={{ fontSize: 12, color: C.muted }}>{muted ? "Pornește" : "Microfon"}</T>
        </View>
        <View style={{ alignItems: "center", gap: 7 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Închide apelul" onPress={hangUp} style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: "#E5484D" }}>
            <View style={{ transform: [{ rotate: "135deg" }] }}>
              <Icon d={CALL_ICONS.phone} size={28} color="#FFFFFF" />
            </View>
          </Pressable>
          <T style={{ fontSize: 12, color: C.muted }}>Închide</T>
        </View>
      </View>
    </View>
  );
}
