// Ecranul de după ce răspunzi când te sună Fulger pe iPhone, cu telefonul deblocat: aranjat ca un apel de telefon
// (rândul cu durata, numele mare, mijlocul liber, butoanele rotunde jos), în culorile lui Fulger.
// Apelul pornit de tine din chat rămâne pe ecranul lui, cu inele și bare (app/apel.tsx).
// Lumina e un desen fix, căruia firul nativ îi schimbă doar opacitatea și mărimea: aplicația pornită de un apel
// cu telefonul blocat rulează în fundal, unde iOS nu lasă desenul pe placa grafică.
import { memo, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { tr } from "@/lib/limba";
import { C, useAccent } from "@/lib/theme";
import { Bolt, CALL_ICONS, Icon } from "@/ui/Bolt";
import { T } from "@/ui/kit";

const FUNDAL = "#1A1A19";
const BUTON = "rgba(255,255,255,0.14)";
const DIFUZOR = "M11 5 6.5 9H3v6h3.5L11 19zM15 9a4.2 4.2 0 0 1 0 6M17.8 6.2a8.2 8.2 0 0 1 0 11.6";
const TEXT = "M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7.5 9.5h9M7.5 12.8h5.5";

const Lumina = memo(function Lumina({ id, acc, tarie }: { id: string; acc: string; tarie: number }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <RadialGradient id={id} cx="50" cy="62" rx="85" ry="42" fx="50" fy="62" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={acc} stopOpacity={tarie} />
          <Stop offset="0.55" stopColor={acc} stopOpacity={tarie * 0.35} />
          <Stop offset="1" stopColor={acc} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
});

function Buton({ d, nume, eticheta, pornit, inchis, rosu, latura, coloana, onPress }: { d: string; nume: string; eticheta?: string; pornit?: boolean; inchis?: boolean; rosu?: boolean; latura: number; coloana: number; onPress: () => void }) {
  return (
    <View style={{ width: coloana, alignItems: "center", gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr(eticheta ?? nume)}
        accessibilityState={{ selected: pornit, disabled: inchis }}
        disabled={inchis}
        onPress={onPress}
        style={({ pressed }) => ({
          width: latura, height: latura, borderRadius: latura / 2, alignItems: "center", justifyContent: "center",
          backgroundColor: rosu ? "#E5484D" : pornit ? C.text : BUTON,
          opacity: inchis ? 0.4 : pressed ? 0.7 : 1,
        })}
      >
        <View style={rosu ? { transform: [{ rotate: "135deg" }] } : undefined}>
          <Icon d={d} size={rosu ? 34 : 31} color={rosu ? "#FFFFFF" : pornit ? C.bg : C.text} width={1.9} />
        </View>
      </Pressable>
      <T numberOfLines={1} maxFontSizeMultiplier={1.25} style={{ textAlign: "center", fontSize: 15, lineHeight: 20, color: C.soft }}>
        {nume}
      </T>
    </View>
  );
}

export function CaTelefon({ stare, timp, eroare, difuzor, mut, text, micInchis, glow, pulse, onDifuzor, onMut, onText, onInchide, onInapoi, children }: {
  /** Ce scrie sus în locul duratei („Se conectează…”); fără ea, durata. */
  stare?: string;
  timp: ReactNode;
  eroare?: string;
  difuzor: boolean;
  mut: boolean;
  text: boolean;
  micInchis: boolean;
  /** 0 → 1 cât vorbește el. */
  glow: Animated.Value;
  /** 1 → 1,14 după vocea lui. */
  pulse: Animated.Value;
  onDifuzor: () => void;
  onMut: () => void;
  onText: () => void;
  onInchide: () => void;
  onInapoi: () => void;
  /** Ce v-ați spus (cu „Text” pornit). */
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const acc = useAccent();
  const mic = height < 700;
  // ca la telefon: trei coloane, butoane de 78 pe un ecran obișnuit
  const latura = Math.min(mic ? 68 : 78, Math.floor((width - 88) / 3));
  // coloana e mai lată decât butonul: „Taie sunetul” încape pe un rând
  const coloana = Math.min(latura + 40, Math.floor((width - 16) / 3));
  return (
    <View style={{ flex: 1, backgroundColor: FUNDAL, overflow: "hidden" }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Lumina id="apelFix" acc={acc} tarie={0.08} />
      </View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: glow, transform: [{ scale: pulse }] }]}>
        <Lumina id="apelViu" acc={acc} tarie={0.13} />
      </Animated.View>

      <View style={{ alignItems: "center", paddingTop: Math.max(20, insets.top) + (mic ? 16 : 48), paddingHorizontal: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 5, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
            <Bolt size={13} color={acc} />
          </View>
          {stare ? <T maxFontSizeMultiplier={1.5} style={{ fontSize: 18, lineHeight: 24, color: C.muted }}>{stare}</T> : timp}
        </View>
        <T brut weight="bold" accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ fontSize: 36, lineHeight: 44, letterSpacing: -0.6, marginTop: 4 }}>
          Fulger
        </T>
      </View>

      <View style={{ flex: 1, justifyContent: "center" }}>
        {eroare ? (
          <View accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: 14, paddingHorizontal: 36 }}>
            <T style={{ fontSize: 17, lineHeight: 24, textAlign: "center", color: C.soft }}>{eroare}</T>
            <Pressable accessibilityRole="button" onPress={onInapoi} style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: BUTON, alignItems: "center", justifyContent: "center" }}>
              <T weight="medium" style={{ fontSize: 15 }}>
                Înapoi în chat
              </T>
            </Pressable>
          </View>
        ) : (
          text && children
        )}
      </View>

      <View style={{ alignItems: "center", gap: mic ? 14 : 24, paddingTop: 12, paddingBottom: Math.max(24, insets.bottom + 14) }}>
        <View style={{ flexDirection: "row" }}>
          <Buton d={DIFUZOR} nume="Difuzor" pornit={difuzor} inchis={!!eroare} latura={latura} coloana={coloana} onPress={onDifuzor} />
          <Buton d={TEXT} nume="Text" eticheta="Text: ce vorbiți" pornit={text} inchis={!!eroare} latura={latura} coloana={coloana} onPress={onText} />
          <Buton d={CALL_ICONS.micoff} nume="Taie sunetul" pornit={mut} inchis={micInchis} latura={latura} coloana={coloana} onPress={onMut} />
        </View>
        <Buton d={CALL_ICONS.phone} nume="Încheie" eticheta="Încheie apelul" rosu latura={latura} coloana={coloana} onPress={onInchide} />
      </View>
    </View>
  );
}
