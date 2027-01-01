// Apelul vocal cu Fulger (ecranul din mockup „Apel-*”), prin ElevenLabs. La fel ca în A.O.:
// aceleași inele, aceeași respirație, barele din ce aude microfonul și uneltele (memento, mail, calendar).
// Tot ce se mișcă merge pe firul nativ; bucla de cadre doar mută valorile, fără să redeseneze ecranul.
// Apelul preluat din ecranul de apel al iPhone-ului (CallKit, `nativ=1`) pornește direct; închiderea și microfonul
// țin pasul în ambele părți, iar apelul din telefon nu rămâne niciodată deschis după ce se termină aici.
// Când te sună el (tot `nativ=1`), ecranul e aranjat ca un apel de telefon (ui/CaTelefon.tsx), cu buton de difuzor.
import { ConversationProvider, useConversation } from "@elevenlabs/react-native";
import { AudioSession, setupIOSAudioManagement, type AppleAudioConfiguration } from "@livekit/react-native";
import { getRecordingPermissionsAsync } from "expo-audio";
import { router, useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, AppState, Easing, Linking, PermissionsAndroid, Platform, Pressable, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { acordAjuns, acordRefuzat, asteaptaAcord } from "@/lib/acord";
import { cere, FARA_ACORD, startCall } from "@/lib/api";
import { apelProbaInapoi, incarcaProba, pasProba, probaAcum } from "@/lib/proba";
import { aSpus, REPLICI_DEMO, TEST_APEL, TEST_CHOGNI } from "@/lib/proba-cuvinte";
import { ProbaTest } from "@/ui/Proba";
import { ecranDeApel, lasaNota } from "@/lib/apel";
import * as Nativ from "../../modules/fulger-apel";
import { addCall, toHistory } from "@/lib/brain";
import { esteConv, get, type CallLine } from "@/lib/store";
import { C, alfa, useAccent } from "@/lib/theme";
import { Bolt, CALL_ICONS, Icon } from "@/ui/Bolt";
import { CaTelefon } from "@/ui/CaTelefon";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { vibreaza } from "@/lib/vibratii";
import { tr } from "@/lib/limba";

type Phase = "prep" | "connect" | "listen" | "think" | "speak" | "nomic" | "error";
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

// Curbele din A.O. (globals.css), făcute o singură dată: altfel fiecare redesenare ar reporni animațiile.
const PING = Easing.bezier(0.2, 0.6, 0.3, 1);
const EASE_OUT = Easing.bezier(0, 0, 0.58, 1);
const EASE_IN_OUT = Easing.bezier(0.42, 0, 0.58, 1);
const POP = Easing.bezier(0.2, 0.85, 0.2, 1);
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const NR_BARE = 26;
/** Sunetul unui apel de telefon: la ureche sau în căști, nu în difuzor. */
const LA_URECHE: AppleAudioConfiguration = { audioCategory: "playAndRecord", audioCategoryOptions: ["allowBluetooth", "allowBluetoothA2DP"], audioMode: "voiceChat" };

export default function Apel() {
  return (
    <ConversationProvider>
      <CallScreen />
    </ConversationProvider>
  );
}

/** O animație de la 0 la 1 care se repetă la nesfârșit; întârzierea e doar la început (ca `animation-delay`). */
function useLoop(ms: number, delay = 0, easing: (t: number) => number = Easing.linear, still = false) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    v.setValue(0);
    const l = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing, useNativeDriver: true }))]);
    l.start();
    return () => l.stop();
  }, [v, ms, delay, easing, still]);
  return v;
}

/** Du-te-întoarce (keyframes 0% → 50% → 100%, fiecare jumătate cu ease-in-out): 0 → 1 → 0. */
function useVaiet(ms: number, still = false) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    if (still) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms / 2, easing: EASE_IN_OUT, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: ms / 2, easing: EASE_IN_OUT, useNativeDriver: true }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [v, ms, still]);
  return v;
}

/** Apare de jos, ușor (`.fg-in` din A.O.). */
function PopIn({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(v, { toValue: 1, duration: 300, easing: POP, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, still]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

const Ring = memo(function Ring({ delay, kind, acc }: { delay: number; kind: "ping" | "wave"; acc: string }) {
  const v = useLoop(kind === "ping" ? 1800 : 1350, delay, kind === "ping" ? PING : EASE_OUT);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, kind === "ping" ? 2.1 : 1.75] });
  const opacity = v.interpolate({ inputRange: [0, 1], outputRange: [kind === "ping" ? 0.7 : 0.55, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: 132, height: 132, borderRadius: 66,
        borderWidth: kind === "ping" ? 1.5 : 0, borderColor: alfa(acc, 0.55),
        backgroundColor: kind === "wave" ? alfa(acc, 0.1) : "transparent",
        opacity, transform: [{ scale }],
      }}
    />
  );
});

const Spinner = memo(function Spinner({ size, ms, reverse, color, base }: { size: number; ms: number; reverse?: boolean; color: string; base?: string }) {
  const v = useLoop(ms);
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: reverse ? ["360deg", "0deg"] : ["0deg", "360deg"] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2,
        borderColor: base ?? "transparent",
        ...(base ? { borderTopColor: color } : { borderBottomColor: color }),
        transform: [{ rotate }],
      }}
    />
  );
});

/** Cele trei puncte de lângă „Stai puțin” (`.fg-typing`): clipesc pe rând. */
const Punct = memo(function Punct({ delay, acc }: { delay: number; acc: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.sequence([
      Animated.delay(delay),
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 440, easing: EASE_IN_OUT, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 440, easing: EASE_IN_OUT, useNativeDriver: true }),
          Animated.delay(220),
        ]),
      ),
    ]);
    l.start();
    return () => l.stop();
  }, [v, delay]);
  return <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: acc, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }} />;
});

/** Un cuvânt din replica lui: se aprinde lin (în 0,2 s, ca `transition: color .2s`) când ajunge vocea la el. */
const STINS = [0x4a, 0x4a, 0x46];
// Pe ecranul „ca la telefon” fundalul e mai deschis, iar lumina trece pe sub text.
const STINS_DESCHIS = [0x90, 0x90, 0x89];
const APRINS = [0xf4, 0xf4, 0xf1];
const Cuvant = memo(function Cuvant({ w, lit, stins = STINS }: { w: string; lit: boolean; stins?: number[] }) {
  const [k, setK] = useState(lit ? 1 : 0);
  const kRef = useRef(k);
  useEffect(() => {
    const tinta = lit ? 1 : 0;
    const de = kRef.current;
    if (de === tinta) return;
    const t0 = performance.now();
    let raf = 0;
    const pas = () => {
      const u = Math.min(1, (performance.now() - t0) / 200);
      const e = EASE(u);
      kRef.current = de + (tinta - de) * e;
      setK(kRef.current);
      if (u < 1) raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [lit]);
  const c = stins.map((x, i) => Math.round(x + (APRINS[i] - x) * k));
  return <Text style={{ color: `rgb(${c[0]},${c[1]},${c[2]})` }}>{w + " "}</Text>;
});

/** Cronometrul: își ține singur ceasul, ca restul ecranului să nu se redeseneze la fiecare jumătate de secundă. */
function Cronometru({ started, merge, caTelefon }: { started: React.RefObject<number | null>; merge: boolean; caTelefon?: boolean }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!merge) return;
    const iv = setInterval(() => started.current && setSecs(Math.round((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(iv);
  }, [merge, started]);
  const timp = started.current && merge ? mmss(secs) : "";
  if (caTelefon) return <T maxFontSizeMultiplier={1.5} style={{ fontSize: 18, lineHeight: 24, color: C.muted, fontVariant: ["tabular-nums"] }}>{timp ? `${tr("Apel vocal")} – ${timp}` : "Apel vocal"}</T>;
  return <T style={{ fontSize: 13, lineHeight: 18, color: C.muted, fontVariant: ["tabular-nums"] }}>{timp || "apel vocal"}</T>;
}

/** Valori care merg pe firul nativ; `setValue` le trimite direct acolo, fără animații pornite din JS. */
function valoriNative(n: number, start: number) {
  return Array.from({ length: n }, () => {
    const v = new Animated.Value(start);
    Animated.timing(v, { toValue: start, duration: 0, useNativeDriver: true }).start();
    return v;
  });
}

function CallScreen() {
  const insets = useSafeAreaInsets();
  const acc = useAccent();
  const still = useReduceMotion();
  const params = useLocalSearchParams<{ motiv?: string; conv?: string; nativ?: string; apelId?: string; demo?: string }>();
  // Apelul din probă: un test scurt de auz, trei replici libere, apoi se închide singur (ca pe site).
  const demo = params.demo === "om" || params.demo === "chogni" ? params.demo : !params.nativ && probaAcum() ? "om" : undefined;
  const cuvinte = demo === "chogni" ? TEST_CHOGNI : TEST_APEL;
  const [testOk, setTestOk] = useState(0);
  const [libere, setLibere] = useState(0);
  const [auzit, setAuzit] = useState("");
  const dRef = useRef({ ok: 0, incercari: 0, libere: 0, inchide: false, aRaspuns: false });
  /** Serverul a dat biletul: dacă vocea nu se leagă, apelul din probă se dă înapoi. */
  const areBilet = useRef(false);
  const esuat = useRef(false);
  // Pe telefoanele scunde, cardul probei ia din loc: cercul se micșorează și rămâne doar ce spune el acum.
  const stramt = useWindowDimensions().height < 760 && !!demo;
  const legare = useRef<ReturnType<typeof setTimeout> | null>(null);
  const motiv = typeof params.motiv === "string" && params.motiv.trim() ? params.motiv.trim().slice(0, 200) : undefined;
  // Apelul nativ al iPhone-ului (CallKit): se închide o singură dată, din aplicație sau din telefon.
  const nativ = params.nativ === "1";
  const apelId = typeof params.apelId === "string" ? params.apelId : "";
  const nativGata = useRef(false);
  const inchideNativ = useCallback(() => {
    if (!nativ || nativGata.current) return;
    nativGata.current = true;
    Nativ.incheieApelNativ(apelId);
  }, [nativ, apelId]);
  // Microfonul oprit din ecranul telefonului înainte să se lege vocea: îl aplicăm când se leagă.
  const mutDorit = useRef<boolean | null>(null);
  const convId = esteConv(params.conv) ? params.conv : get().conv;
  const [phase, setPhase] = useState<Phase>("prep");
  const [error, setError] = useState("");
  const [lines, setLines] = useState<CallLine[]>([]);
  // Ca la telefon, mijlocul ecranului e liber; textul apare când îl ceri.
  const [cc, setCc] = useState(!nativ);
  // Difuzorul, când te sună el: ce ai cerut înainte să se lege vocea se aplică la legare; pe urmă ecranul arată ce spune
  // telefonul (îl poți schimba și din ecranul de apel al telefonului sau din căști).
  const [difuzor, setDifuzor] = useState(false);
  const difuzorCerut = useRef(false);
  const sunetAsezat = useRef(false);
  const [cut, setCut] = useState(false);
  const [shown, setShown] = useState(0);
  const started = useRef<number | null>(null);
  const linesRef = useRef<CallLine[]>([]);
  const done = useRef(false);
  const mode = useRef<"speaking" | "listening">("listening");
  // Minutele de apel ale lunii: apelul se închide singur când se termină.
  const limita = useRef<number | null>(null);
  const ceas = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gataMinute = useRef(false);
  const [pulse] = useState(() => valoriNative(1, 1)[0]);
  const [bare] = useState(() => valoriNative(NR_BARE, 0.12));
  const [glow] = useState(() => new Animated.Value(0));

  const close = useCallback(() => {
    inchideNativ();
    if (done.current) return;
    done.current = true;
    const s = started.current ? Math.round((Date.now() - started.current) / 1000) : 0;
    if (linesRef.current.length || s > 2) addCall({ secs: s, lines: linesRef.current, at: started.current ?? Date.now() });
    if (demo) {
      // apelul n-a pornit deloc: rămâne la pasul 2 și poate încerca iar
      if (demo === "chogni") pasProba(4);
      else if (linesRef.current.length || s > 2) pasProba(3);
      void incarcaProba();
    }
    if (router.canGoBack()) router.back();
    else router.replace("/chat");
  }, [inchideNativ, demo]);

  /** Proba: apelul se închide singur. */
  const inchideDemo = () => {
    if (done.current) return;
    try {
      convRef.current.endSession();
    } catch {}
    close();
  };

  const push = (l: CallLine) => {
    linesRef.current = [...linesRef.current, l];
    setLines(linesRef.current);
  };

  // Uneltele din apel (memento, mailuri, calendar): vocea le cere, telefonul le trimite serverului și îi dă răspunsul.
  const unealta = (name: string) => async (input: unknown) => {
    try {
      const r = await cere("/api/fulger/unealta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, input, conv: convId }) });
      const d = (await r.json().catch(() => null)) as { text?: unknown } | null;
      return String(d?.text ?? "Nu a mers acum.");
    } catch {
      return "Nu a mers acum: fără conexiune.";
    }
  };

  const conv = useConversation({
    clientTools: {
      aminteste: unealta("aminteste"),
      gmail_cauta: unealta("gmail_cauta"),
      gmail_citeste: unealta("gmail_citeste"),
      calendar_vezi: unealta("calendar_vezi"),
      calendar_adauga: unealta("calendar_adauga"),
    },
    onConnect: () => {
      if (legare.current) clearTimeout(legare.current);
      started.current = Date.now();
      setPhase("listen");
      // proba: cel mult 4 minute, orice ar fi
      if (demo) ceas.current = setTimeout(inchideDemo, 240_000);
      void vibreaza("apelDa");
      // Ca un apel adevărat: sunetul în cască, nu în difuzor (biblioteca de voce pornește mereu pe difuzor).
      // Difuzorul rămâne la un buton distanță, în ecranul de apel al telefonului.
      if (nativ && Platform.OS === "ios")
        void (async () => {
          try {
            await AudioSession.configureAudio({ ios: { defaultOutput: "earpiece" } });
            await AudioSession.setAppleAudioConfiguration(LA_URECHE);
            if (difuzorCerut.current) await AudioSession.selectAudioOutput("force_speaker");
          } catch {}
          sunetAsezat.current = true;
          setDifuzor(await Nativ.peDifuzor());
        })();
      if (limita.current != null)
        ceas.current = setTimeout(() => {
          gataMinute.current = true;
          try {
            convRef.current.endSession();
          } catch {}
        }, limita.current * 1000);
    },
    onMessage: ({ message, role }) => {
      if (!message.trim()) return;
      if (role === "user") {
        push({ who: "tu", text: message });
        if (mode.current === "listening") setPhase("think");
        if (demo) {
          const d = dRef.current;
          if (d.ok < cuvinte.length) {
            d.incercari++;
            setAuzit(message);
            // trece mai departe și dacă n-a ieșit din a doua încercare, să nu rămână blocat
            if (aSpus(message, cuvinte[d.ok]) || d.incercari >= 2) {
              d.ok++;
              d.incercari = 0;
              const ok = d.ok;
              setTimeout(() => {
                setTestOk(ok);
                setAuzit("");
                void vibreaza("atingere");
              }, 700);
            }
          } else if (!d.inchide) {
            d.libere++;
            setLibere(d.libere);
            if (d.libere >= REPLICI_DEMO) {
              d.inchide = true;
              try {
                convRef.current.sendContextualUpdate("Aceasta a fost ultima replică liberă din demo. Răspunde-i scurt și apoi închei: fiind cont demo, apelul se oprește aici; cu abonament are minute de apel în fiecare lună.");
              } catch {}
            }
          }
        }
      } else {
        push({ who: "el", text: message });
        setShown(0);
        if (demo && dRef.current.inchide) dRef.current.aRaspuns = true;
      }
    },
    onModeChange: ({ mode: m }) => {
      mode.current = m;
      // Proba: după ce și-a spus ultima replică, închidem noi apelul.
      if (demo && m === "listening" && dRef.current.aRaspuns) setTimeout(inchideDemo, 700);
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
      // Nu s-a legat deloc: mesajul e deja pe ecran, cu „Înapoi în chat”.
      if (started.current == null && esuat.current) return;
      // Vorba s-a terminat: ecranul de apel al telefonului se închide imediat, nu după mesaj.
      inchideNativ();
      if (gataMinute.current) {
        setError("S-au terminat minutele de apel ale lunii. În chat vorbim în continuare.");
        setPhase("error");
        setTimeout(() => {
          if (!done.current) close();
        }, 2600);
      } else if (d.reason === "error") {
        setError("S-a întrerupt legătura.");
        setPhase("error");
        // ca în A.O.: după o clipă se întoarce singur în chat
        setTimeout(() => done.current || close(), 1800);
      } else close();
    },
    onError: (m) => {
      console.warn("Apel:", m);
      // Vocea n-a pornit deloc (microfon, legătură, sunet): nu rămâne „Se conectează…” la nesfârșit și nici
      // apelul din telefon deschis în tăcere. Erorile din timpul vorbei le tratează onDisconnect.
      if (started.current == null && !done.current) nuAPornit(/microphone|permission|NotAllowed/i.test(m) ? "nomic" : "error", "Nu pot porni apelul acum.");
    },
  });
  const convRef = useRef(conv);
  convRef.current = conv;

  /** Apelul nu s-a legat: închide și ecranul de apel al telefonului; la apelul nativ motivul rămâne în chat. */
  function nuAPornit(fel: "nomic" | "error", mesaj: string) {
    const primaData = !nativGata.current;
    if (legare.current) clearTimeout(legare.current);
    if (demo && areBilet.current) {
      areBilet.current = false;
      apelProbaInapoi();
    }
    inchideNativ();
    if (nativ && primaData && motiv) lasaNota(convId, `Te-am sunat: ${motiv}`);
    if (fel === "error") setError(mesaj);
    esuat.current = true;
    setPhase(fel);
  }

  // Microfonul cerut din telefon înainte de legătură: îl aplicăm acum.
  useEffect(() => {
    if (conv.status !== "connected" || mutDorit.current == null) return;
    const v = mutDorit.current;
    mutDorit.current = null;
    try {
      if (convRef.current.isMuted !== v) convRef.current.setMuted(v);
    } catch {}
  }, [conv.status]);
  // cât vorbiți, alt „Fulger te sună” nu întrerupe apelul
  useEffect(ecranDeApel, []);

  // Apelul nativ: închis sau microfon oprit din ecranul de apel al telefonului.
  useEffect(() => {
    if (!nativ) return;
    const opriri = [
      Nativ.asculta("inchis", (e) => {
        if (apelId && e.id !== apelId) return;
        // L-a închis aplicația (eroare, minute terminate): ecranul își arată mesajul și se închide singur.
        if (nativGata.current) return;
        nativGata.current = true;
        try {
          convRef.current.endSession();
        } catch {}
        close();
      }),
      Nativ.asculta("mut", (e) => {
        if (convRef.current.status !== "connected") {
          mutDorit.current = e.mut;
          return;
        }
        try {
          if (convRef.current.isMuted !== e.mut) convRef.current.setMuted(e.mut);
        } catch {}
      }),
      Nativ.asculta("difuzor", (e) => {
        if (sunetAsezat.current) setDifuzor(e.pornit);
      }),
    ];
    return () => opriri.forEach((f) => f());
  }, [nativ, apelId, close]);

  useEffect(() => {
    let off = false;
    (async () => {
      // Fără acordul pentru date nu pleacă nimic, nici când răspunzi la „Fulger te sună”: rămâne nota în chat, iar acolo e ecranul
      // de acord. Pornită chiar de apel, aplicația abia citește ce ai ales.
      if (!(await asteaptaAcord(3000))) {
        if (off || done.current) return;
        if (motiv) lasaNota(convId, `Te-am sunat: ${motiv}`);
        return close();
      }
      if (off || done.current) return;
      if (Platform.OS === "android") {
        const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO).catch(() => "denied");
        if (r !== PermissionsAndroid.RESULTS.GRANTED) {
          inchideNativ();
          return void (off || setPhase("nomic"));
        }
      }
      if (off) return;
      if (nativ) {
        // Apelul din telefon s-a închis deja (l-ai închis imediat după răspuns): vocea nu mai pornește.
        if (!(await Nativ.apelNativActiv(apelId))) return void (off || close());
        // Din ecranul blocat iPhone-ul nu poate cere voie la microfon: fără ea, nu pornim un apel mut.
        const mic = await getRecordingPermissionsAsync().catch(() => null);
        if (off) return;
        if (mic && !mic.granted && (!mic.canAskAgain || AppState.currentState !== "active")) return void nuAPornit("nomic", "");
      }
      setPhase("connect");
      try {
        await acordAjuns();
        const c = await startCall(toHistory(get().chat.messages), get().profile, motiv, demo);
        areBilet.current = true;
        // Între timp ai închis (aici sau din telefon): nu mai pornim vocea.
        if (off || done.current) return;
        if (nativ && !(await Nativ.apelNativActiv(apelId))) return void (off || close());
        if (off || done.current) return;
        limita.current = c.secunde ?? null;
        // Biblioteca de voce își pune la loc regula ei (pe difuzor) când repornește sunetul, de exemplu când pui căștile.
        // Când te sună el, regula ei e „la ureche”; la apelul pornit de tine rămâne cea obișnuită.
        if (nativ) setupIOSAudioManagement(false, { recording: LA_URECHE, playout: LA_URECHE });
        else setupIOSAudioManagement();
        // Vocea nu se leagă deloc (rețea care o blochează): după 20 de secunde spunem asta, nu rămâne „Se conectează…”.
        legare.current = setTimeout(() => {
          if (started.current != null || done.current) return;
          try {
            convRef.current.endSession();
          } catch {}
          nuAPornit("error", "Nu pot porni apelul acum.");
        }, 20_000);
        convRef.current.startSession({
          conversationToken: c.token,
          connectionType: "webrtc",
          ...(c.userId ? { userId: c.userId } : {}),
          overrides: {
            agent: { prompt: { prompt: c.prompt, ...(c.llm ? { llm: c.llm } : {}) }, firstMessage: c.firstMessage, language: c.limba === "en" ? "en" : "ro" },
            ...(c.voce ? { tts: { voiceId: c.voce } } : {}),
          },
        });
      } catch (e) {
        // N-a pornit vocea: nici ecranul de apel al telefonului nu rămâne deschis.
        if (off) return void inchideNativ();
        const m = e instanceof Error ? e.message : "";
        if (m === FARA_ACORD) acordRefuzat();
        nuAPornit(/microphone|permission|NotAllowed/i.test(m) ? "nomic" : "error", m || "Nu pot porni apelul acum.");
      }
    })();
    return () => {
      off = true;
      if (ceas.current) clearTimeout(ceas.current);
      if (legare.current) clearTimeout(legare.current);
      try {
        convRef.current.endSession();
      } catch {}
      inchideNativ();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Barele: ce aude microfonul, în timp real. Fulgerul pulsează după vocea lui. Fără stare React: doar valori native.
  const muted = conv.isMuted;
  useEffect(() => {
    const bars = phase === "listen" && !muted && !nativ;
    const speak = phase === "speak";
    if (!speak) pulse.setValue(1);
    if (!bars && !speak) return;
    const shown = bare.map(() => 0.12);
    let p = 1;
    let raf: number | ReturnType<typeof setTimeout> = 0;
    let last = 0;
    // Cu telefonul la ureche ecranul e stins, iar acolo cadrele n-au ritm și ar rula fără oprire: ceasul le ține la 60 pe secundă.
    const urmatorul = () => (nativ ? setTimeout(loop, 16) : requestAnimationFrame(loop));
    const loop = () => {
      raf = urmatorul();
      const now = performance.now();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;
      const c = convRef.current;
      if (bars) {
        const f = c.getInputByteFrequencyData();
        // ca `transition: transform 75ms` din A.O.: barele se apropie lin de valoarea nouă
        const k = 1 - Math.exp(-dt / 0.04);
        for (let i = 0; i < NR_BARE; i++) {
          const v = f.length ? f[Math.floor((i / NR_BARE) * Math.min(f.length, 64))] / 255 : 0;
          const tinta = 0.12 + v * 0.88;
          const nou = shown[i] + (tinta - shown[i]) * k;
          if (Math.abs(nou - shown[i]) > 0.002) {
            shown[i] = nou;
            bare[i].setValue(nou);
          }
        }
      }
      if (speak) {
        const tinta = 1 + Math.min(c.getOutputVolume(), 1) * 0.14;
        const nou = p + (tinta - p) * (1 - Math.exp(-dt / 0.03));
        if (Math.abs(nou - p) > 0.001) {
          p = nou;
          pulse.setValue(p);
        }
      }
    };
    raf = urmatorul();
    return () => (nativ ? clearTimeout(raf) : cancelAnimationFrame(raf as number));
  }, [phase, muted, bare, pulse, nativ]);

  // Lumina din jurul cercului cât vorbește el (trecerea de 300 ms din A.O.).
  useEffect(() => {
    const a = Animated.timing(glow, { toValue: phase === "speak" ? 1 : 0, duration: still ? 0 : 300, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [phase, glow, still]);

  // Ce spune el apare cuvânt cu cuvânt, cam în ritmul vorbirii.
  const cur = phase === "speak" && lines.at(-1)?.who === "el" ? lines.at(-1)! : null;
  const words = useMemo(() => (cur ? cur.text.split(/\s+/) : []), [cur]);
  useEffect(() => {
    if (!cur || shown >= words.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), 260);
    return () => clearTimeout(t);
  }, [cur, shown, words.length]);

  const stopBreathe = phase === "speak" || (muted && phase === "listen");
  const breathe = useVaiet(phase === "think" ? 1400 : phase === "listen" ? 3200 : 1800, stopBreathe);
  const breatheScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const boltGlow = useVaiet(1400, phase !== "think");
  const hintGlow = useVaiet(2400, phase !== "speak");

  const hangUp = () => {
    void vibreaza("apelNu");
    try {
      conv.endSession();
    } catch {}
    close();
  };

  const schimbaMicrofonul = () => {
    void vibreaza("gest");
    conv.setMuted(!muted);
    if (nativ) Nativ.mutApelNativ(!muted);
  };
  const schimbaDifuzorul = () => {
    void vibreaza("gest");
    const v = !difuzor;
    difuzorCerut.current = v;
    setDifuzor(v);
    // Vocea nu s-a legat încă: se aplică atunci, altfel l-ar suprascrie pornirea sunetului.
    if (!sunetAsezat.current) return;
    void (async () => {
      try {
        await AudioSession.selectAudioOutput(v ? "force_speaker" : "default");
        // A rămas pe difuzor (sunetul a fost repornit între timp): îl așezăm din nou la ureche.
        if (!v && (await Nativ.peDifuzor())) await AudioSession.setAppleAudioConfiguration(LA_URECHE);
      } catch {}
      setDifuzor(await Nativ.peDifuzor());
    })();
  };

  if (phase === "nomic") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Math.max(16, insets.top), paddingBottom: Math.max(30, insets.bottom), paddingHorizontal: 24 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Înapoi în chat")} onPress={close} style={{ width: 44, height: 44, marginLeft: -10, alignItems: "center", justifyContent: "center" }}>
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
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={{ minHeight: 52, borderRadius: 16, backgroundColor: acc, alignItems: "center", justifyContent: "center" }}>
          <T weight="semibold" style={{ fontSize: 16, color: C.onLime }}>
            Deschide setările
          </T>
        </Pressable>
      </View>
    );
  }

  const label =
    phase === "prep" || phase === "connect" ? "Se conectează…" : phase === "speak" ? "Vorbește" : phase === "think" ? "Stai puțin" : phase === "error" ? error : muted ? "Microfon oprit" : "Te ascult";
  const past = stramt ? [] : (cur ? lines.slice(0, -1) : lines).slice(-2);
  const busy = phase === "prep" || phase === "connect";
  const subtitrari = (
    <>
      {past.map((h, i) => (
        <PopIn key={lines.length - past.length + i}>
          <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.7, color: nativ ? C.muted : "#6E6E68", marginBottom: 2 }}>
            {h.who === "el" ? "FULGER" : "TU"}
          </T>
          <T brut style={{ fontSize: 15, lineHeight: 21, color: i === past.length - 1 && !cur ? C.soft : nativ ? C.muted : "#7A7A74" }}>
            {h.text}
          </T>
        </PopIn>
      ))}
      {cur && (
        <View>
          <T weight="semibold" style={{ fontSize: 11, letterSpacing: 0.7, color: acc, marginBottom: 3 }}>
            FULGER
          </T>
          <T brut weight="medium" style={{ fontSize: 21, lineHeight: 28, letterSpacing: -0.2 }}>
            {words.map((w, i) => (
              <Cuvant key={i} w={w} lit={i < shown} stins={nativ ? STINS_DESCHIS : STINS} />
            ))}
          </T>
        </View>
      )}
    </>
  );

  if (nativ)
    return (
      <CaTelefon
        stare={busy ? label : undefined}
        timp={<Cronometru started={started} merge={!busy && phase !== "error"} caTelefon />}
        eroare={phase === "error" ? error : undefined}
        difuzor={difuzor}
        mut={muted}
        text={cc}
        micInchis={busy || phase === "error"}
        glow={glow}
        pulse={pulse}
        onDifuzor={schimbaDifuzorul}
        onMut={schimbaMicrofonul}
        onText={() => {
          void vibreaza("gest");
          setCc(!cc);
        }}
        onInchide={hangUp}
        onInapoi={close}
      >
        <View accessibilityLiveRegion="polite" style={{ maxHeight: 220, flexShrink: 1, paddingHorizontal: 26, justifyContent: "flex-end", gap: 12, overflow: "hidden" }}>
          {past.length || cur ? subtitrari : <T style={{ textAlign: "center", fontSize: 15, lineHeight: 21, color: C.muted }}>Aici apare ce vorbiți.</T>}
        </View>
      </CaTelefon>
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Math.max(16, insets.top), paddingHorizontal: 12, paddingBottom: 8 }}>
        <View style={{ width: 44 }} />
        <View style={{ flex: 1, alignItems: "center" }}>
          <T weight="semibold" style={{ fontSize: 17, lineHeight: 21 }}>
            Fulger
          </T>
          <Cronometru started={started} merge={!busy && phase !== "error"} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Subtitrări")} accessibilityState={{ selected: cc }} onPress={() => setCc(!cc)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={CALL_ICONS.cc} color={cc ? acc : C.dim} />
        </Pressable>
      </View>

      {demo && phase !== "error" ? <ProbaTest cuvinte={cuvinte} ok={testOk} ramase={Math.max(0, REPLICI_DEMO - libere)} auzit={auzit} /> : null}
      <View style={{ flex: 1, alignItems: "center", paddingTop: demo ? 8 : 28 }}>
        <View style={{ width: 250, height: stramt ? 150 : 250, alignItems: "center", justifyContent: "center", transform: [{ scale: stramt ? 0.62 : 1 }] }}>
          {busy && [0, 600, 1200].map((d) => <Ring key={`p${d}`} delay={d} kind="ping" acc={acc} />)}
          {phase === "speak" && [0, 450, 900].map((d) => <Ring key={`w${d}`} delay={d} kind="wave" acc={acc} />)}
          {phase === "listen" && !muted && (
            <>
              <View style={{ position: "absolute", width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: C.edge, transform: [{ scale: 1.32 }] }} />
              <View style={{ position: "absolute", width: 132, height: 132, borderRadius: 66, borderWidth: 1, borderColor: "#1C1C1B", transform: [{ scale: 1.7 }] }} />
            </>
          )}
          {phase === "think" && (
            <>
              <Spinner size={156} ms={1000} color={acc} base={alfa(acc, 0.12)} />
              <Spinner size={176} ms={1700} reverse color={alfa(acc, 0.45)} />
            </>
          )}
          <Animated.View
            accessible
            accessibilityLabel={tr("Fulger")}
            style={{ width: 132, height: 132, opacity: busy ? 0.8 : 1, transform: [{ scale: phase === "speak" ? pulse : stopBreathe ? 1 : breatheScale }] }}
          >
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 66, borderWidth: 1, backgroundColor: "#141413", borderColor: muted ? C.line : C.edge }} />
            {/* cât vorbește el: marginea în culoarea temei și lumina din jur apar lin */}
            <Animated.View
              pointerEvents="none"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 66, borderWidth: 1, borderColor: alfa(acc, 0.45), backgroundColor: "#141413", shadowColor: acc, shadowOpacity: 0.28, shadowRadius: 23, shadowOffset: { width: 0, height: 0 }, opacity: glow }}
            />
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Animated.View
                style={{
                  opacity: phase === "think" ? boltGlow.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) : 1,
                  ...(phase === "speak" ? { shadowColor: acc, shadowOpacity: 0.7, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } } : {}),
                }}
              >
                <Bolt size={58} color={muted && phase === "listen" ? "#55554F" : acc} />
              </Animated.View>
            </View>
          </Animated.View>
        </View>

        <View accessibilityLiveRegion="polite" style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 32, ...(phase === "error" ? { maxWidth: 300 } : { height: 22 }) }}>
          <T weight="medium" style={{ fontSize: 15, lineHeight: 20, textAlign: "center", color: phase === "speak" ? acc : phase === "error" ? "#FF9C8F" : C.muted }}>
            {label}
          </T>
          {phase === "think" && (
            <View style={{ flexDirection: "row", gap: 4, marginLeft: 2 }}>
              {[0, 150, 300].map((d) => (
                <Punct key={d} delay={d} acc={acc} />
              ))}
            </View>
          )}
        </View>

        <View style={{ height: 44, marginTop: 12, flexDirection: "row", alignItems: "center", gap: 3 }}>
          {phase === "listen" &&
            !muted &&
            bare.map((v, i) => (
              <Animated.View key={i} style={{ width: 4, height: 44, borderRadius: 2, backgroundColor: i % 5 === 2 ? acc : C.text, opacity: 0.55 + ((i * 37) % 45) / 100, transform: [{ scaleY: v }] }} />
            ))}
        </View>

        {cut && (
          <PopIn style={{ marginTop: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: C.bubble, borderWidth: 1, borderColor: C.edge }}>
            <T weight="medium" style={{ fontSize: 12, color: C.soft }}>
              L-ai întrerupt. Zi, te ascultă.
            </T>
          </PopIn>
        )}
        {muted && phase !== "error" && (
          <PopIn style={{ marginTop: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.bubble, borderWidth: 1, borderColor: C.edge }}>
            <T style={{ fontSize: 13, lineHeight: 18, color: C.soft, textAlign: "center" }}>{"Fulger nu te aude acum.\nAtinge microfonul ca să vorbești."}</T>
          </PopIn>
        )}
        {phase === "error" && (
          <PopIn style={{ marginTop: 12 }}>
            <Pressable accessibilityRole="button" onPress={close} style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: C.bubble, alignItems: "center", justifyContent: "center" }}>
              <T weight="medium" style={{ fontSize: 14, color: acc }}>
                Înapoi în chat
              </T>
            </Pressable>
          </PopIn>
        )}

        {cc && (
          <View accessibilityLiveRegion="polite" style={{ position: "absolute", left: 0, right: 0, bottom: 10, height: 176, paddingHorizontal: 26, justifyContent: "flex-end", gap: 12, overflow: "hidden" }}>
            {subtitrari}
          </View>
        )}
      </View>

      {phase === "speak" && (
        <Animated.View style={{ alignItems: "center", marginBottom: 12, opacity: hintGlow.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }}>
          <T style={{ textAlign: "center", fontSize: 12, color: C.dim }}>Vorbește peste el ca să-l întrerupi</T>
        </Animated.View>
      )}

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 30, paddingHorizontal: 24, paddingTop: 8, paddingBottom: Math.max(30, insets.bottom) }}>
        <View style={{ alignItems: "center", gap: 7 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr("Microfon")}
            accessibilityState={{ selected: muted, disabled: busy || phase === "error" }}
            disabled={busy || phase === "error"}
            onPress={schimbaMicrofonul}
            style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: muted ? C.text : C.bubble, opacity: busy || phase === "error" ? 0.4 : 1 }}
          >
            <Icon d={muted ? CALL_ICONS.micoff : CALL_ICONS.mic} size={26} color={muted ? C.bg : C.text} />
          </Pressable>
          <T style={{ fontSize: 12, color: C.muted }}>{muted ? "Pornește" : "Microfon"}</T>
        </View>
        <View style={{ alignItems: "center", gap: 7 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide apelul")} onPress={hangUp} style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: "#E5484D" }}>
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
