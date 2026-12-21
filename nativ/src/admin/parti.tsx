// Bucățile comune ale panoului admin nativ: carduri, texte mici, câmpuri, butoane mici, date și sume.
import { memo, type ReactNode } from "react";
import { Pressable, TextInput, View } from "react-native";
import { C, F, amesteca, useAccent } from "@/lib/theme";
import { T } from "@/ui/kit";


export type Ton = "on" | "warn" | "off" | "free";
export const LUNI = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "nov", "dec"];
export const zi = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${LUNI[d.getMonth()]}`;
};
export const ora = (ms: number) => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
export function deCand(ms: number, acum: number) {
  if (!ms) return "niciodată";
  const m = Math.round((acum - ms) / 60_000);
  if (m < 2) return "acum";
  if (m < 60) return `acum ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `acum ${h} h`;
  const z = Math.round(h / 24);
  return z === 1 ? "ieri" : z < 30 ? `acum ${z} zile` : zi(ms);
}
export const lei = (bani: number) => `${(bani / 100).toLocaleString("ro-RO", { maximumFractionDigits: 2 })} lei`;
/** Dolari cu cenți, ca pe site și în consolă ($45.37, nu $45); sub un cent, cu 4 zecimale. */
export const usd = (v: number | null | undefined) =>
  v == null ? "–" : `$${v.toLocaleString("en-US", { minimumFractionDigits: v > 0 && v < 0.01 ? 4 : 2, maximumFractionDigits: v > 0 && v < 0.01 ? 4 : 2 })}`;
const TON: Record<Ton, { fg: string; bg: string }> = {
  on: { fg: "#0E0E0D", bg: "" },
  warn: { fg: "#FFB547", bg: "#3A2A10" },
  off: { fg: "#A3A39C", bg: "#242422" },
  free: { fg: "#CFCFC8", bg: "#1F1F1D" },
};
export const CARD = { borderRadius: 22, borderWidth: 1, borderColor: "#222220", backgroundColor: "#141413", padding: 16 } as const;

export function Insigna({ ton, children }: { ton: Ton; children: ReactNode }) {
  const acc = useAccent();
  const c = TON[ton];
  return (
    <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: ton === "on" ? acc : c.bg }}>
      <T weight="semibold" style={{ fontSize: 11.5, color: ton === "on" ? C.onLime : c.fg }}>
        {children}
      </T>
    </View>
  );
}

/** Barele pe 14 zile: simple, fără animație (se desenează o dată). */
export const Bare = memo(function Bare({ v, culoare, h = 44 }: { v: number[]; culoare: string; h?: number }) {
  const max = Math.max(1, ...v);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {v.map((n, i) => (
        <View key={i} style={{ flex: 1, height: Math.max(3, (n / max) * h), borderRadius: 3, backgroundColor: i === v.length - 1 ? culoare : amesteca(culoare, 0.4) }} />
      ))}
    </View>
  );
});

export function Placa({ titlu, valoare, sub, ton }: { titlu: string; valoare: string; sub?: string | null; ton?: "warn" }) {
  return (
    <View style={[CARD, { flex: 1, minWidth: 150, padding: 14 }]} accessible accessibilityLabel={`${titlu}: ${valoare}${sub ? `, ${sub}` : ""}`}>
      <T style={{ fontSize: 12.5, color: C.muted }}>{titlu}</T>
      <T weight="semibold" style={{ marginTop: 6, fontSize: 22, fontVariant: ["tabular-nums"], color: ton === "warn" ? "#FFB547" : C.text }}>
        {valoare}
      </T>
      {sub ? <T style={{ marginTop: 2, fontSize: 12, color: C.dim }}>{sub}</T> : null}
    </View>
  );
}

export function Mic({ children }: { children: ReactNode }) {
  return <T style={{ fontSize: 12.5, lineHeight: 17, color: C.dim }}>{children}</T>;
}

export function Camp(props: { value: string; onChangeText: (s: string) => void; placeholder: string; secure?: boolean; numeric?: boolean; label: string }) {
  return (
    <TextInput
      value={props.value}
      onChangeText={props.onChangeText}
      placeholder={props.placeholder}
      placeholderTextColor="#6E6E68"
      secureTextEntry={props.secure}
      keyboardType={props.numeric ? "decimal-pad" : "default"}
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={props.label}
      style={{ minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, color: C.text, paddingHorizontal: 14, fontSize: 15, fontFamily: F.regular }}
    />
  );
}

export function Mica({ children, onPress, disabled, danger, plin }: { children: string; onPress: () => void; disabled?: boolean; danger?: boolean; plin?: boolean }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 20,
        justifyContent: "center",
        borderWidth: plin ? 0 : 1,
        borderColor: danger ? "rgba(255,138,128,.45)" : C.edge,
        backgroundColor: plin ? acc : pressed ? "#1F1F1D" : "transparent",
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <T weight="semibold" style={{ fontSize: 13.5, color: plin ? C.onLime : danger ? C.red : C.text }}>
        {children}
      </T>
    </Pressable>
  );
}

