// Bucățile paginilor din meniu (Setări, Chogni, Conexiuni, Teme): grupuri de rânduri, ca pe site.
import { Children, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, LayoutAnimation, Pressable, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { C, amesteca, useAccent } from "@/lib/theme";
import { Icon } from "./Bolt";
import { T } from "./kit";
import { tr, useLimbaUi } from "@/lib/limba";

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

/** Titlul mic al unei secțiuni. `mic`: eticheta din Conexiuni (fără majuscule, ca pe site). */
export function Sectiune({ children, style, mic }: { children: ReactNode; style?: ViewStyle; mic?: boolean }) {
  useLimbaUi(); // tradus înainte de majuscule: în dicționar cheia e textul scris normal
  return (
    <View style={[{ marginTop: mic ? 18 : 26, marginBottom: 8, paddingHorizontal: mic ? 6 : 4 }, style]}>
      <T weight="semibold" accessibilityRole="header" style={mic ? { fontSize: 13, lineHeight: 18, color: C.muted } : { fontSize: 12, letterSpacing: 0.72, color: "#6E6E68" }}>
        {typeof children === "string" && !mic ? tr(children).toUpperCase() : children}
      </T>
    </View>
  );
}

/** Un grup de rânduri, cu linii între ele. `lineColor`: culoarea liniilor dintre rânduri. */
export function Grup({ children, style, lineColor = C.line }: { children: ReactNode; style?: ViewStyle; lineColor?: string }) {
  const items = Children.toArray(children).filter((c) => isValidElement(c)) as ReactElement[];
  return (
    <View style={[{ borderRadius: 20, borderWidth: 1, borderColor: "#1F1F1E", backgroundColor: "#141413", overflow: "hidden" }, style]}>
      {items.map((c, i) => (
        // Cheia rândului rămâne a lui (nu poziția), ca un rând care apare sau dispare să nu le refacă pe celelalte.
        <View key={c.key ?? i} style={i ? { borderTopWidth: 1, borderTopColor: lineColor } : undefined}>
          {c}
        </View>
      ))}
    </View>
  );
}

/** Săgeata unui rând care se deschide: se rotește lin (ca pe site), pe firul nativ. Fără mișcare dacă telefonul cere asta. */
export function Chevron({ open, size = 18, color = "#4A4A46", width = 2, closed = 0, opened = 90, d = CHEV }: { open: boolean; size?: number; color?: string; width?: number; closed?: number; opened?: number; d?: string }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    if (still) {
      v.setValue(open ? 1 : 0);
      return;
    }
    const a = Animated.timing(v, { toValue: open ? 1 : 0, duration: 160, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [open, still, v]);
  return (
    <Animated.View style={{ transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${closed}deg`, `${opened}deg`] }) }] }}>
      <Icon d={d} size={size} color={color} width={width} />
    </Animated.View>
  );
}

/** Iconița din stânga unui rând.
 *  Setări (ca pe site): cutie 36, mereu pe #1E1E1D; „on” schimbă doar culoarea iconiței.
 *  Conexiuni (`conn`): cutie 34, colorată slab în culoarea temei când e conectat.
 *  `plin`: o formă plină în culoarea iconiței (fulgerul plin, jumătatea cercului de la Temă). */
export function RowIcon({ d, plin, on, conn, danger }: { d?: string; plin?: string; on?: boolean; conn?: boolean; danger?: boolean }) {
  const acc = useAccent();
  const box = conn ? 34 : 36;
  const cul = danger ? C.red : on ? acc : C.soft;
  return (
    <View style={{ width: box, height: box, borderRadius: conn ? 10 : 11, alignItems: "center", justifyContent: "center", backgroundColor: danger ? "#2A1512" : conn && on ? amesteca(acc, 0.14) : "#1E1E1D" }}>
      <Svg width={conn ? 18 : 19} height={conn ? 18 : 19} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
        {d ? <Path d={d} stroke={cul} strokeWidth={conn ? 2 : 1.8} strokeLinecap="round" strokeLinejoin="round" /> : null}
        {plin ? <Path d={plin} fill={cul} /> : null}
      </Svg>
    </View>
  );
}

/** Un rând: iconiță, titlu, o linie mică și ce e în dreapta. Dacă are onPress, se atinge tot.
 *  Implicit e rândul din Setări; `conn` = rândul din Conexiuni (titlu mai apăsat, o singură linie dedesubt). */
export function Rand(props: {
  icon?: string;
  /** Formă plină în culoarea iconiței. */
  iconPlin?: string;
  on?: boolean;
  title: string;
  sub?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  /** true = săgeata spre dreapta; "down" = deschis (săgeata se rotește în jos). */
  chevron?: boolean | "down";
  danger?: boolean;
  label?: string;
  expanded?: boolean;
  disabled?: boolean;
  conn?: boolean;
  /** Culoarea titlului (rândurile „adaugă” sunt în culoarea temei). */
  culoare?: string;
  /** Linia mică în roșu: ceva nu mai merge. */
  subRosu?: boolean;
}) {
  const { conn } = props;
  const inner = (
    <>
      {props.icon || props.iconPlin ? <RowIcon d={props.icon} plin={props.iconPlin} on={props.on} conn={conn} danger={props.danger} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight={conn ? "semibold" : "medium"} numberOfLines={conn ? 1 : undefined} style={{ fontSize: conn ? 15 : 15.5, lineHeight: conn ? 20 : undefined, color: props.danger ? C.red : (props.culoare ?? C.text) }}>
          {props.title}
        </T>
        {props.sub ? (
          conn ? (
            <T numberOfLines={1} style={{ fontSize: 12.5, lineHeight: 17, color: props.subRosu ? "#FF9C8F" : C.muted }}>
              {props.sub}
            </T>
          ) : (
            <T style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: C.dim }}>{props.sub}</T>
          )
        ) : null}
      </View>
      {props.right}
      {props.chevron ? <Chevron open={props.chevron === "down"} size={conn ? 16 : 18} color={conn ? "#8A8A83" : "#4A4A46"} width={2} /> : null}
    </>
  );
  const style = conn
    ? { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, minHeight: 58, paddingHorizontal: 14, paddingVertical: 10 }
    : { flexDirection: "row" as const, alignItems: "center" as const, gap: 14, minHeight: 58, paddingHorizontal: 16, paddingVertical: 12 };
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

/** Un mesaj scurt deasupra paginii (ce s-a întâmplat), ca pe site. */
export function Nota({ children, eroare, style }: { children: ReactNode; eroare?: boolean; style?: ViewStyle }) {
  return (
    <View accessibilityRole={eroare ? "alert" : undefined} accessibilityLiveRegion="polite" style={[{ marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: eroare ? "#4A2A25" : C.edge, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 12 }, style]}>
      <T style={{ fontSize: 13, lineHeight: 18, color: eroare ? "#FF9C8F" : C.soft }}>{children}</T>
    </View>
  );
}
