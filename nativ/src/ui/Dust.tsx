// Praful care plutește în spate: puncte mici, albe și verzi, care urcă încet.
import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from "react-native";
import { useAccent } from "@/lib/theme";

function rng(seed: number) {
  let t = seed;
  return () => ((t = (t * 16807) % 2147483647), (t - 1) / 2147483646);
}

export function Dust({ count = 26 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const acc = useAccent();
  const dots = useMemo(() => {
    const n = rng(3);
    return Array.from({ length: count }, () => ({
      x: n() * width,
      y: n() * height,
      s: 1 + n() * 2.4,
      c: n() > 0.7 ? acc : "#FFFFFF",
      o: 0.15 + n() * 0.45,
      mx: (n() - 0.5) * 90,
      my: -40 - n() * 140,
      t: 6000 + n() * 8000,
      d: n(),
    }));
  }, [count, width, height, acc]);
  const anims = useRef(dots.map((p) => new Animated.Value(p.d))).current;

  useEffect(() => {
    const loops = anims.map((a, i) => {
      const run = () => {
        a.setValue(0);
        Animated.timing(a, { toValue: 1, duration: dots[i].t, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && run());
      };
      Animated.timing(a, { toValue: 1, duration: dots[i].t * (1 - dots[i].d), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && run());
      return a;
    });
    return () => loops.forEach((a) => a.stopAnimation());
  }, [anims, dots]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {dots.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            left: p.x,
            top: p.y,
            width: p.s,
            height: p.s,
            borderRadius: p.s,
            backgroundColor: p.c,
            opacity: anims[i].interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, p.o, p.o, 0] }),
            transform: [
              { translateX: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.mx] }) },
              { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, p.my] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
