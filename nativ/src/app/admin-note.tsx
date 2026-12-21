// Ecranul „Note” din admin (doar proprietarul): se deschide din Examen, cu router.push("/admin-note").
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { Icon, ICONS } from "@/ui/Bolt";
import { T } from "@/ui/kit";
import { Note } from "@/admin/Note";

export default function AdminNote() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Math.max(12, insets.top), paddingBottom: 12, paddingLeft: 8, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Înapoi"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/admin"))}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
        >
          <Icon d={ICONS.back} size={22} width={2} color={C.soft} />
        </Pressable>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 20, flex: 1 }}>
          Note
        </T>
      </View>
      <Note />
    </View>
  );
}
