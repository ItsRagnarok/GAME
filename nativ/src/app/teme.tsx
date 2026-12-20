// Setări › Temă: alegi culoarea lui Fulger. Se schimbă toată aplicația (bulele, butoanele, fulgerul, apelul).
import { useEffect, useRef } from "react";
import { Animated, Pressable, View } from "react-native";
import { TEME, alfa, amesteca, aplicaTema, useAccent, type TemaId } from "@/lib/theme";
import { Bolt } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { T } from "@/ui/kit";
import { vibreaza } from "@/lib/vibratii";
import { tr } from "@/lib/limba";

function Dala({ id, nume, hex, on, reduce }: { id: TemaId; nume: string; hex: string; on: boolean; reduce: boolean }) {
  // Pe dala aleasă, fulgerul „lovește”: crește scurt și se așază (doar transform și opacitate, pe firul nativ).
  const v = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) {
      glow.setValue(on ? 1 : 0);
      return;
    }
    Animated.timing(glow, { toValue: on ? 1 : 0, duration: 220, useNativeDriver: true }).start();
    if (!on) return;
    v.setValue(0.8);
    Animated.spring(v, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [on, reduce, v, glow]);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={tr(`Tema ${nume}`)}
      onPress={() => {
        if (on) return;
        void vibreaza("gest");
        aplicaTema(id);
      }}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: "center",
        gap: 10,
        paddingTop: 12,
        paddingBottom: 12,
        paddingHorizontal: 6,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: on ? hex : "#222220",
        backgroundColor: on ? amesteca(hex, 0.07, "#121211") : "#121211",
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ width: 64, height: 64, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(hex, on ? 0.14 : 0.09), borderColor: amesteca(hex, 0.25) }}>
        <Animated.View pointerEvents="none" style={{ position: "absolute", width: 64, height: 64, borderRadius: 18, backgroundColor: alfa(hex, 0.12), opacity: glow }} />
        <Animated.View style={{ transform: [{ scale: v }] }}>
          <Bolt size={34} color={hex} />
        </Animated.View>
      </View>
      <T weight="semibold" style={{ fontSize: 13, lineHeight: 16, textAlign: "center" }}>
        {nume}
      </T>
    </Pressable>
  );
}

export default function Teme() {
  const acc = useAccent();
  const reduce = useReduceMotion();
  const ales = TEME.find((t) => t.c === acc)?.id ?? "verde";
  const randuri = [TEME.slice(0, 3), TEME.slice(3, 6)];
  return (
    <Page title="Temă">
      <T style={{ marginTop: 8, fontSize: 14, lineHeight: 20, color: "#A3A39C" }}>Alege culoarea lui Fulger. Se schimbă toată aplicația: bulele, butoanele, fulgerul și apelul.</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={tr("Temă")} style={{ marginTop: 20, gap: 12 }}>
        {randuri.map((r, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 12 }}>
            {r.map((t) => (
              <Dala key={t.id} id={t.id} nume={t.nume} hex={t.c} on={ales === t.id} reduce={reduce} />
            ))}
          </View>
        ))}
      </View>
    </Page>
  );
}
