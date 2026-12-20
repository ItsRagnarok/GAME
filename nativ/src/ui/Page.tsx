import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { Icon, ICONS } from "./Bolt";
import { T } from "./kit";
import { tr } from "@/lib/limba";

/** Pagină din meniu: titlu cu „înapoi” și conținut care derulează. */
export function Page({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Înapoi")} onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICONS.back} size={24} />
        </Pressable>
        <T weight="semibold" style={{ fontSize: 20 }}>
          {title}
        </T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 28 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 14, borderTopWidth: 1, borderTopColor: C.line }}>{footer}</View> : null}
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
