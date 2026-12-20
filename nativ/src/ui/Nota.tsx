// Notele pentru răspunsuri (bun / slab) și întrebarea de la prima notă: „Ne ajuți să-l facem mai bun?” (ca pe site).
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, useAccent } from "@/lib/theme";
import { ICONS, Icon } from "./Bolt";
import { useReduceMotion } from "./Grup";
import { Button, T } from "./kit";
import { tr } from "@/lib/limba";

export function NotaBtn({ sus, on, onPress }: { sus?: boolean; on: boolean; onPress: () => void }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(sus ? "Răspuns bun" : "Răspuns slab")}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
      style={{ width: 32, height: 28, alignItems: "center", justifyContent: "center", transform: sus ? undefined : [{ rotate: "180deg" }] }}
    >
      <Icon d={ICONS.thumb} size={15} width={2} color={on ? acc : "#6E6E68"} fill={on ? acc : undefined} />
    </Pressable>
  );
}

export function AcordAntrenare({ visible, onAlege, onClose }: { visible: boolean; onAlege: (da: boolean) => void; onClose: () => void }) {
  useAccent();
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  return (
    <Modal visible={visible} transparent animationType={still ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr("Închide")} onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,.55)" }} />
        <View accessibilityViewIsModal style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: C.edge, backgroundColor: "#141413", paddingHorizontal: 20, paddingTop: 24, paddingBottom: insets.bottom + 20 }}>
          <T weight="semibold" accessibilityRole="header" style={{ fontSize: 20 }}>
            Ne ajuți să-l facem mai bun?
          </T>
          <T style={{ marginTop: 8, fontSize: 15, lineHeight: 22, color: C.soft }}>
            Când dai o notă, păstrăm mesajul tău și răspunsul lui Fulger, ca să învețe ce merge și ce nu. Fără numele sau contul tău. Mailurile, telefoanele și alte numere le scoatem înainte.
          </T>
          <T style={{ marginTop: 8, fontSize: 13, lineHeight: 18, color: C.dim }}>Poți opri oricând din Setări.</T>
          <View style={{ marginTop: 20, gap: 8 }}>
            <Button onPress={() => onAlege(true)}>Da, ajut</Button>
            <Button kind="ghost" onPress={() => onAlege(false)}>
              Doar nota, fără mesaje
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
