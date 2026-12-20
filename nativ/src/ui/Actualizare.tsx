// „E o versiune nouă a aplicației”: întreabă serverul ce aplicație e publicată acum și, dacă e mai nouă
// decât cea instalată, arată un card (pe Android cu Descarcă), ca pe site. Fără explicații despre instalare.
// Plus pastila „Fulger s-a actualizat la v…”, o singură dată, după ce s-a pus o versiune nouă.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Application from "expo-application";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Linking, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { API } from "@/lib/api";
import { C, alfa, useAccent } from "@/lib/theme";
import { BOLT, Icon, ICONS } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { tr } from "@/lib/limba";

type Noua = { ver: string; build: number; url: string; obligatoriu: boolean };

/** Ascuns din X: ține cât e deschisă aplicația (ca sessionStorage pe site). */
let ascunsSesiune = false;
/** Pastila „s-a actualizat” se arată o singură dată pe pornire. */
let verificatBuild = false;
const BUILD_KEY = "fulger-build";

/** Intră de jos (12 px), în 500 ms, ca „fg-up” de pe site. */
function useUrca(activ: boolean) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!activ) return v.setValue(0);
    if (still) return v.setValue(1);
    Animated.timing(v, { toValue: 1, duration: 500, easing: Easing.ease, useNativeDriver: true }).start();
  }, [activ, still, v]);
  return { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };
}

/** „Fulger s-a actualizat la v…”: 4,5 s, sus, după ce s-a instalat un build nou peste cel vechi. */
function Actualizat() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [ver, setVer] = useState<string | null>(null);
  useEffect(() => {
    if (verificatBuild) return;
    verificatBuild = true;
    const build = String(Application.nativeBuildVersion ?? "");
    if (!build) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    void AsyncStorage.getItem(BUILD_KEY).then((vechi) => {
      void AsyncStorage.setItem(BUILD_KEY, build).catch(() => {});
      // Prima instalare: nu e o actualizare.
      if (!vechi || vechi === build) return;
      const v = Application.nativeApplicationVersion ?? "";
      setVer(v);
      AccessibilityInfo.announceForAccessibility(v ? `Fulger s-a actualizat la v${v}` : "Fulger s-a actualizat");
      t = setTimeout(() => setVer(null), 4500);
    });
    return () => t && clearTimeout(t);
  }, []);
  const urca = useUrca(ver !== null);
  if (ver === null) return null;
  return (
    <Animated.View pointerEvents="none" accessibilityRole="text" style={[{ position: "absolute", left: 0, right: 0, top: insets.top + 72, alignItems: "center", zIndex: 30 }, urca]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: alfa(acc, 0.35),
          backgroundColor: C.card,
          paddingHorizontal: 14,
          paddingVertical: 8,
          shadowColor: "#000",
          shadowOpacity: 0.1,
          shadowRadius: 7,
          shadowOffset: { width: 0, height: 10 },
        }}
      >
        <Svg width={12} height={12} viewBox="0 0 24 24" style={{ marginTop: -1 }}>
          <Path d={BOLT} fill={acc} />
        </Svg>
        <T weight="medium" style={{ fontSize: 13 }}>
          {ver ? `Fulger s-a actualizat la v${ver}` : "Fulger s-a actualizat"}
        </T>
      </View>
    </Animated.View>
  );
}

export function Actualizare() {
  useAccent();
  const [noua, setNoua] = useState<Noua | null>(null);
  const [ascuns, setAscuns] = useState(ascunsSesiune);

  useEffect(() => {
    const mine = Number(Application.nativeBuildVersion) || 0;
    const look = async () => {
      const v = await fetch(`${API}/api/fulger/versiune`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (!v) return;
      const key = Platform.OS === "ios" ? "nativIos" : "nativAndroid";
      const rel = v?.aplicatii?.[key];
      // Cea mai veche aplicație nativă care mai merge (dacă serverul o spune). „minApp” e pentru aplicația A.O., cu alte numere.
      const min = typeof v?.minNativ === "number" ? v.minNativ : 0;
      const obligatoriu = mine > 0 && min > mine;
      if (rel && typeof rel.build === "number" && mine > 0 && (rel.build > mine || obligatoriu)) setNoua({ ver: String(rel.ver), build: rel.build, url: String(v?.descarca?.[key] ?? ""), obligatoriu });
      else if (obligatoriu) setNoua({ ver: "", build: 0, url: String(v?.descarca?.[key] ?? ""), obligatoriu });
      else setNoua(null);
    };
    void look();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void look());
    const id = setInterval(look, 15 * 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);

  const arata = !!noua && (noua.obligatoriu || !ascuns);
  const urca = useUrca(arata);
  const android = Platform.OS === "android";
  return (
    <>
      <Actualizat />
      {arata && noua ? (
        <Animated.View accessibilityRole="alert" style={[{ marginHorizontal: 12, marginTop: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: alfa(C.lime, 0.35), backgroundColor: C.card, zIndex: 10 }, urca]}>
          {noua.obligatoriu ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Ascunde")}
              onPress={() => {
                ascunsSesiune = true;
                setAscuns(true);
              }}
              style={{ position: "absolute", top: 6, right: 6, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", zIndex: 1 }}
            >
              <Icon d={ICONS.close} size={18} color={C.muted} width={2.4} />
            </Pressable>
          )}
          <T weight="semibold" style={{ fontSize: 15, paddingRight: 40 }}>
            E o versiune nouă a aplicației
          </T>
          {android && noua.url ? (
            <Pressable
              accessibilityRole="link"
              onPress={() => void Linking.openURL(noua.url)}
              style={{ alignSelf: "flex-start", marginTop: 10, minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.lime, justifyContent: "center" }}
            >
              <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                Descarcă
              </T>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </>
  );
}
