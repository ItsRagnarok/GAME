// Bucăți refolosite: text cu fontul Geist, butoane, comutatoare, segmente.
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Pressable, Text as RNText, View, type TextProps, type ViewStyle } from "react-native";
import { trCopii, tr, useLimbaUi } from "@/lib/limba";
import { C, F, useAccent } from "@/lib/theme";

/** Text cu fontul Geist. Pe engleză se traduce singur; „brut” = text scris de om sau de Fulger (mesajele), care nu se atinge. */
export function T({ style, weight = "regular", brut, children, accessibilityLabel, ...p }: TextProps & { weight?: keyof typeof F; brut?: boolean }) {
  const en = useLimbaUi() === "en" && !brut;
  return (
    <RNText {...p} accessibilityLabel={en ? tr(accessibilityLabel) : accessibilityLabel} style={[{ fontFamily: F[weight], color: C.text, fontSize: 15 }, style]}>
      {en ? trCopii(children) : children}
    </RNText>
  );
}

/** Alegerea dintre câteva variante (ca pe site).
 *  Implicit: cea din Personalizează (fond #171716, butoane de 44, 14px).
 *  `size="lg"`: cea din Setări (Limbă, Vibrații): fond #0E0E0D, butoane de 46, 15px, cea aleasă îngroșată. */
export function Segments<V extends string | number>({ options, value, onChange, label, size, disabled }: { options: { v: V; label: string }[]; value: V; onChange: (v: V) => void; label: string; size?: "lg"; disabled?: boolean }) {
  useAccent();
  const lg = size === "lg";
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={tr(label)} style={{ flexDirection: "row", gap: lg ? 6 : 4, padding: lg ? 6 : 4, borderRadius: 16, backgroundColor: lg ? C.bg : C.card }}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={String(o.v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.v)}
            style={({ pressed }) => ({ flex: 1, minHeight: lg ? 46 : 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.lime : pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
          >
            <T weight={lg && on ? "semibold" : "medium"} style={{ fontSize: lg ? 15 : 14, color: on ? C.onLime : lg ? "#B5B5AE" : C.soft }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const ARC = Easing.bezier(0.4, 0, 0.2, 1);

/** Comutatorul (ca pe site): bila alunecă, fondul trece lin din gri în culoarea temei. Totul pe firul nativ. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  useAccent();
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: on ? 1 : 0, duration: 200, easing: ARC, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [on, v]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={tr(label)}
      accessibilityState={{ checked: on }}
      onPress={onChange}
      hitSlop={8}
      style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: "#3A3A38", overflow: "hidden" }}
    >
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: 52, height: 32, borderRadius: 16, backgroundColor: C.lime, opacity: v }} />
      <Animated.View
        pointerEvents="none"
        style={{ position: "absolute", top: 3, left: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: on ? C.bg : C.soft, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }}
      />
    </Pressable>
  );
}

export function Button({ children, onPress, kind = "lime", style, disabled }: { children: ReactNode; onPress: () => void; kind?: "lime" | "ghost"; style?: ViewStyle; disabled?: boolean }) {
  useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          minHeight: 48,
          paddingHorizontal: 20,
          borderRadius: 24,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: kind === "lime" ? C.lime : "transparent",
          borderWidth: kind === "ghost" ? 1 : 0,
          borderColor: C.edge,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {typeof children === "string" || typeof children === "number" ? (
        <T weight="semibold" style={{ fontSize: 15, color: kind === "lime" ? C.onLime : C.text }}>
          {children}
        </T>
      ) : (
        children
      )}
    </Pressable>
  );
}

export function Row({ title, sub, right }: { title: string; sub?: string | null; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}>
        <T weight="medium">{title}</T>
        {sub ? <T style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: C.muted }}>{sub}</T> : null}
      </View>
      {right}
    </View>
  );
}
