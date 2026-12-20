// Praful care plutește în spate: puncte mici, albe și în culoarea temei, care urcă încet (ca pe site: 40 de particule).
// Totul merge pe firul nativ: o buclă nativă pe particulă, interpolările făcute o singură dată.
import { memo, useEffect, useMemo } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from "react-native";
import { useAccent } from "@/lib/theme";

function rng(seed: number) {
  let t = seed;
  return () => ((t = (t * 16807) % 2147483647), (t - 1) / 2147483646);
}

/** `ascuns`: telefonul cere mai puțină mișcare (pe site praful dispare atunci). */
export const Dust = memo(function Dust({ count = 40, ascuns = false }: { count?: number; ascuns?: boolean }) {
  const { width, height } = useWindowDimensions();
  const acc = useAccent();
  const dots = useMemo(() => {
    const n = rng(3);
    return Array.from({ length: count }, () => {
      const x = n() * width, y = n() * height, s = 1 + n() * 2.5, c = n() > 0.7 ? acc : "#FFFFFF";
      const o = 0.15 + n() * 0.45, mx = (n() - 0.5) * 90, my = -40 - n() * 140, t = 6000 + n() * 8000, d = n();
      const v = new Animated.Value(0);
      // Faza fiecăruia (ca întârzierea negativă de pe site): progresul = (v + d) mod 1.
      const p = Animated.modulo(Animated.add(v, d), 1);
      return {
        v,
        t,
        style: {
          position: "absolute" as const,
          left: x,
          top: y,
          width: s,
          height: s,
          borderRadius: s,
          backgroundColor: c,
          opacity: p.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, o, o, 0] }),
          transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, mx] }) }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, my] }) }],
        },
      };
    });
  }, [count, width, height, acc]);

  useEffect(() => {
    if (ascuns) return;
    const loops = dots.map((p) => Animated.loop(Animated.timing(p.v, { toValue: 1, duration: p.t, easing: Easing.linear, useNativeDriver: true })));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots, ascuns]);

  if (ascuns) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {dots.map((p, i) => (
        <Animated.View key={i} style={p.style} />
      ))}
    </View>
  );
});
