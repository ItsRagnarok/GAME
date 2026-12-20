// Setări › Temă: alegi culoarea lui Fulger. Se schimbă toată aplicația (bulele, butoanele, fulgerul, apelul).
// Ca pe site: pe dala aleasă, un trăsnet lovește dintr-un colț și fulgerul rămâne să scânteieze.
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { TEME, amesteca, aplicaTema, useAccent, type TemaId } from "@/lib/theme";
import { Bolt } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { TrasnetInline } from "@/ui/Trasnet";
import { T } from "@/ui/kit";
import { vibreaza } from "@/lib/vibratii";
import { tr } from "@/lib/limba";

function Dala({ id, nume, hex, on, reduce }: { id: TemaId; nume: string; hex: string; on: boolean; reduce: boolean }) {
  // Fulgerul desenat simplu se stinge pe dala aleasă: acolo îl desenează trăsnetul (cu lumina și scânteile lui).
  const static_ = useRef(new Animated.Value(on ? 0 : 1)).current;
  const [centru, setCentru] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const a = Animated.timing(static_, { toValue: on ? 0 : 1, duration: 150, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [on, static_]);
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
        paddingBottom: 10,
        paddingHorizontal: 6,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: on ? hex : "#222220",
        backgroundColor: on ? amesteca(hex, 0.07, "#121211") : "#121211",
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View
        onLayout={(e) => {
          // Pânza trăsnetului stă în interiorul chenarului de 2 al dalei; poziția semnului se măsoară de la marginea lui.
          const { x, y, width, height } = e.nativeEvent.layout;
          setCentru({ x: x - 2 + width / 2, y: y - 2 + height / 2 });
        }}
        style={{ width: 64, height: 64, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(hex, on ? 0.14 : 0.09), borderColor: amesteca(hex, 0.25) }}
      >
        {/* lumina din jurul fulgerului, ca pe site (drop-shadow 8px, 45%) */}
        <Animated.View style={{ opacity: static_, shadowColor: hex, shadowOpacity: 0.45, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }}>
          <Bolt size={34} color={hex} />
        </Animated.View>
      </View>
      <T weight="semibold" style={{ fontSize: 13, lineHeight: 16, textAlign: "center" }}>
        {nume}
      </T>
      {on ? <TrasnetInline key={hex} color={hex} centru={centru} still={reduce} /> : null}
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
      <T style={{ fontSize: 14, lineHeight: 20, color: "#A3A39C" }}>Alege culoarea lui Fulger. Se schimbă toată aplicația: bulele, butoanele, fulgerul și apelul.</T>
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
