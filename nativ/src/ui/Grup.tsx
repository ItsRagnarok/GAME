// Bucățile paginilor din meniu (Setări, Chogni, Conexiuni, Teme): grupuri de rânduri, ca pe site.
import { Children, isValidElement, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, LayoutAnimation, Pressable, View, type ViewStyle } from "react-native";
import { C, amesteca, useAccent } from "@/lib/theme";
import { Icon } from "./Bolt";
import { T } from "./kit";
import { tr } from "@/lib/limba";

export const CHEV = "M9 6l6 6-6 6";

let reduce = false;
void AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (reduce = v))
  .catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => (reduce = v));

/** „Reduce mișcarea” din setările telefonului. */
export function useReduceMotion() {
  const [on, setOn] = useState(reduce);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOn);
    return () => sub.remove();
  }, []);
  return on;
}

/** Următoarea schimbare de așezare (un rând se deschide) se face lin, scurt. Fără, dacă telefonul cere mai puțină mișcare. */
export function lin() {
  if (reduce) return;
  LayoutAnimation.configureNext({ duration: 200, create: { type: "easeInEaseOut", property: "opacity" }, update: { type: "easeInEaseOut" }, delete: { type: "easeInEaseOut", property: "opacity" } });
}

/** Titlul mic al unei secțiuni. */
export function Sectiune({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ marginTop: 26, marginBottom: 8, paddingHorizontal: 4 }, style]}>
      <T weight="semibold" accessibilityRole="header" style={{ fontSize: 12, letterSpacing: 0.8, color: "#6E6E68" }}>
        {typeof children === "string" ? children.toUpperCase() : children}
      </T>
    </View>
  );
}

/** Un grup de rânduri, cu linii între ele. */
export function Grup({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const items = Children.toArray(children).filter((c) => isValidElement(c));
  return (
    <View style={[{ borderRadius: 20, borderWidth: 1, borderColor: "#1F1F1E", backgroundColor: "#141413", overflow: "hidden" }, style]}>
      {items.map((c, i) => (
        <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: C.line } : undefined}>
          {c}
        </View>
      ))}
    </View>
  );
}

/** Iconița din stânga unui rând: aprinsă (în culoarea temei) sau stinsă. */
export function RowIcon({ d, on }: { d: string; on?: boolean }) {
  const acc = useAccent();
  return (
    <View style={{ width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? amesteca(acc, 0.14) : "#1E1E1D" }}>
      <Icon d={d} size={18} color={on ? acc : C.soft} width={2} />
    </View>
  );
}

/** Un rând: iconiță, titlu, o linie mică și ce e în dreapta. Dacă are onPress, se atinge tot. */
export function Rand(props: {
  icon?: string;
  on?: boolean;
  title: string;
  sub?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean | "down";
  danger?: boolean;
  label?: string;
  expanded?: boolean;
  disabled?: boolean;
}) {
  const inner = (
    <>
      {props.icon ? <RowIcon d={props.icon} on={props.on} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="medium" style={{ fontSize: 15.5, color: props.danger ? C.red : C.text }}>
          {props.title}
        </T>
        {props.sub ? <T style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: C.dim }}>{props.sub}</T> : null}
      </View>
      {props.right}
      {props.chevron ? (
        <View style={{ transform: [{ rotate: props.chevron === "down" ? "90deg" : "0deg" }] }}>
          <Icon d={CHEV} size={17} color="#5A5A56" />
        </View>
      ) : null}
    </>
  );
  const style = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10 };
  if (!props.onPress) return <View style={style}>{inner}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(props.label)}
      accessibilityState={props.expanded === undefined ? { disabled: props.disabled } : { expanded: props.expanded, disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [style, { backgroundColor: pressed ? "#1A1A19" : "transparent", opacity: props.disabled ? 0.5 : 1 }]}
    >
      {inner}
    </Pressable>
  );
}

/** O alegere rotunjită (ore, subiect, fel). */
export function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  useAccent();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 2 }}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 15,
        borderRadius: 22,
        justifyContent: "center",
        borderWidth: 1,
        borderColor: on ? C.lime : C.edge,
        backgroundColor: on ? C.lime : pressed ? "#242422" : "#1C1C1B",
      })}
    >
      <T weight="medium" style={{ fontSize: 14, color: on ? C.onLime : C.soft }}>
        {label}
      </T>
    </Pressable>
  );
}

/** Un mesaj scurt deasupra paginii (ce s-a întâmplat). */
export function Nota({ children, eroare }: { children: ReactNode; eroare?: boolean }) {
  return (
    <View accessibilityRole={eroare ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: eroare ? "#4A2A25" : C.edge, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 12 }}>
      <T style={{ fontSize: 13.5, lineHeight: 19, color: eroare ? "#FF9C8F" : C.soft }}>{children}</T>
    </View>
  );
}
