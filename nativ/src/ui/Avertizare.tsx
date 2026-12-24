// Avertizarea de limită, în 3D, peste ecran: un obiect cade în mijloc și îl arunci cu degetul.
// Desenul (avertizare/scena.js) merge pe placa grafică, într-o vedere transparentă, din telefon, fără internet. Aici sunt vibrațiile,
// senzorul (stelele și lichidul se mișcă după cum ții telefonul) și închiderea.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, BackHandler, Keyboard, StyleSheet, View } from "react-native";
import { SensorType, useAnimatedReaction, useAnimatedSensor, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { scheduleOnRN } from "react-native-worklets";
import type { Avertizare as Date3D } from "@/lib/avertizari";
import { hexTema } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";

/** Trimite înclinarea la desen, de vreo 30 de ori pe secundă, față de cum țineai telefonul (se obișnuiește încet cu poziția nouă). */
function Senzor({ spune }: { spune: (x: number, y: number) => void }) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  const st = useSharedValue({ x: 0, y: 0, pornit: false, sx: 9, sy: 9 });
  useAnimatedReaction(
    () => sensor.value,
    (g) => {
      const s = st.value;
      if (g.x === 0 && g.y === 0 && g.z === 0) return;
      const x = g.x / 9.81, y = g.y / 9.81;
      if (!s.pornit) {
        s.pornit = true;
        s.x = x * 0.5;
        s.y = y;
      }
      s.x += (x * 0.5 - s.x) * 0.006;
      s.y += (y - s.y) * 0.012;
      const dx = Math.max(-1, Math.min(1, (x - s.x) * 2.2)), dy = Math.max(-1, Math.min(1, (y - s.y) * 2.2));
      if (Math.abs(dx - s.sx) < 0.006 && Math.abs(dy - s.sy) < 0.006) return;
      s.sx = dx;
      s.sy = dy;
      scheduleOnRN(spune, dx, dy);
    },
  );
  return null;
}

export function Avertizare({ a, onGata }: { a: Date3D; onGata: () => void }) {
  const insets = useSafeAreaInsets();
  const web = useRef<WebView<object>>(null);
  const [stare, setStare] = useState<"vine" | "pe ecran" | "zboara">("vine");
  const gata = useRef(false);
  const inchide = useCallback(() => {
    if (gata.current) return;
    gata.current = true;
    onGata();
  }, [onGata]);

  // Pagina, cu tot cu ce are de scris. JSON-ul nu poate închide scriptul: „<” e scris altfel.
  const sursa = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AVERTIZARE_HTML } = require("@/lib/avertizare-html") as typeof import("@/lib/avertizare-html");
    const cfg = JSON.stringify({ ...a, acc: hexTema(), jos: insets.bottom }).replace(/</g, "\\u003c");
    return { html: AVERTIZARE_HTML.replace("<body>", () => `<body><script>window.AVERTIZARE_CFG=${cfg}</script>`), baseUrl: "https://localhost/" };
  }, [a, insets.bottom]);

  useEffect(() => {
    Keyboard.dismiss();
    AccessibilityInfo.announceForAccessibility(`${a.titlu}. ${a.sub}`);
  }, [a]);
  // Dacă desenul nu pornește (telefon vechi, fără memorie), nu rămâne nimic peste chat.
  useEffect(() => {
    if (stare === "pe ecran") return;
    const t = setTimeout(inchide, stare === "vine" ? 7000 : 3000);
    return () => clearTimeout(t);
  }, [stare, inchide]);
  const arunca = useCallback(() => web.current?.injectJavaScript("window.AVERTIZARE&&window.AVERTIZARE.arunca(9,11);true;"), []);
  useEffect(() => {
    const s = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stare !== "pe ecran") return false;
      arunca();
      return true;
    });
    return () => s.remove();
  }, [stare, arunca]);

  const mesaj = useCallback(
    (e: WebViewMessageEvent) => {
      let av = "";
      try {
        av = (JSON.parse(e.nativeEvent.data) as { av?: string }).av ?? "";
      } catch {}
      if (av === "gata") {
        setStare("pe ecran");
        void vibreaza("pocnet");
      } else if (av === "prins") void vibreaza("atingere");
      else if (av === "aruncat") {
        setStare("zboara");
        void vibreaza("gest");
      } else if (av === "iesit") void vibreaza("bubuit");
      else if (av === "disparut") inchide();
    },
    [inchide],
  );
  const inclina = useCallback((x: number, y: number) => web.current?.injectJavaScript(`window.AVERTIZARE&&window.AVERTIZARE.inclina(${x.toFixed(3)},${y.toFixed(3)});true;`), []);

  return (
    // Cât se încarcă și după ce l-ai aruncat, atingerile ajung la ecranul de dedesubt.
    <View pointerEvents={stare === "pe ecran" ? "auto" : "none"} accessibilityViewIsModal={stare === "pe ecran"} style={[StyleSheet.absoluteFill, { zIndex: 90, elevation: 90 }]}>
      <WebView<object>
        ref={web}
        source={sursa}
        originWhitelist={["*"]}
        onMessage={mesaj}
        onError={inchide}
        onContentProcessDidTerminate={inchide}
        onRenderProcessGone={inchide}
        onShouldStartLoadWithRequest={(r) => r.url.startsWith("https://localhost") || r.url.startsWith("about:")}
        style={{ flex: 1, backgroundColor: "transparent" }}
        containerStyle={{ backgroundColor: "transparent" }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        hideKeyboardAccessoryView
        textInteractionEnabled={false}
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
      />
      {stare === "pe ecran" && <Senzor spune={inclina} />}
    </View>
  );
}
