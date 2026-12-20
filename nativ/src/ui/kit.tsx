// Bucăți refolosite: text cu fontul Geist, butoane, comutatoare, segmente.
import type { ReactNode } from "react";
import { Pressable, Text as RNText, View, type TextProps, type ViewStyle } from "react-native";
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

export function Segments<V extends string | number>({ options, value, onChange, label }: { options: { v: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  useAccent();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={tr(label)} style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 16, backgroundColor: C.bg }}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={String(o.v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.v)}
            style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.lime : "transparent" }}
          >
            <T weight="medium" style={{ fontSize: 13, color: on ? C.onLime : C.soft }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  useAccent();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={tr(label)}
      accessibilityState={{ checked: on }}
      onPress={onChange}
      hitSlop={8}
      style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: on ? C.lime : "#2E2E2C", justifyContent: "center" }}
    >
      <View style={{ position: "absolute", left: on ? 23 : 3, width: 26, height: 26, borderRadius: 13, backgroundColor: on ? C.bg : C.dim }} />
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
