import { router } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { Icon, ICONS } from "./Bolt";
import { T } from "./kit";
import { tr } from "@/lib/limba";

/** Pagină din meniu (ca pe site): titlu cu „înapoi”, conținut care derulează și, dacă are, butonul de jos.
 *  Implicit e pagina din Setări (Personalizează, Conexiuni, Temă, Chogni): antet cu linie dedesubt, conținut la 18 de margini, 20 sus.
 *  `setari`: ecranul Setări însuși (antet fără linie, titlu strâns, conținut la 16 de margini, 4 sus, blocurile la 20 unul de altul). */
export function Page({ title, children, footer, setari }: { title: string; children: ReactNode; footer?: ReactNode; setari?: boolean }) {
  const insets = useSafeAreaInsets();
  const continut = (
    <ScrollView
      contentContainerStyle={
        setari
          ? // Setări: blocurile la 20 unul de altul, iar versiunea stă jos de tot (ca pe site).
            { flexGrow: 1, gap: 20, paddingHorizontal: 16, paddingTop: 4, paddingBottom: Math.max(24, insets.bottom) }
          : { paddingHorizontal: 18, paddingTop: 20, paddingBottom: footer ? 24 : Math.max(24, insets.bottom + 12) }
      }
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets={!footer}
    >
      {children}
    </ScrollView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View
        style={
          setari
            ? { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: Math.max(14, insets.top), paddingBottom: 8, paddingHorizontal: 12 }
            : { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Math.max(12, insets.top), paddingBottom: 12, paddingLeft: 8, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: C.line }
        }
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Înapoi")}
          onPress={() => router.back()}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
        >
          <Icon d={ICONS.back} size={22} width={2} color={C.soft} />
        </Pressable>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 20, letterSpacing: setari ? -0.5 : 0 }}>
          {title}
        </T>
      </View>
      {footer ? (
        // Cu butonul jos: tastatura îl împinge în sus, nu-l acoperă.
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {continut}
          <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: Math.max(20, insets.bottom), borderTopWidth: 1, borderTopColor: C.line }}>{footer}</View>
        </KeyboardAvoidingView>
      ) : (
        continut
      )}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <T weight="semibold" style={{ fontSize: 12, letterSpacing: 1, color: C.dim, marginTop: 24, marginBottom: 10 }}>
      {children}
    </T>
  );
}

/** Titlul unei secțiuni din Personalizează (ca pe site): titlu de 16, dedesubt o linie care explică. */
export function Titlu({ title, hint }: { title: string; hint?: string | null }) {
  return (
    <>
      <T weight="semibold" accessibilityRole="header" style={{ fontSize: 16, lineHeight: 22, marginBottom: 4 }}>
        {title}
      </T>
      {hint ? <T style={{ fontSize: 13, lineHeight: 18, color: C.muted, marginBottom: 12 }}>{hint}</T> : null}
    </>
  );
}
