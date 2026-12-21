import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alfa, C, useAccent } from "@/lib/theme";
import { LEGAL_INCLUS } from "@/lib/legal-inclus";
import { legalProaspat, legalStiut, type Bloc, type Bucata, type Pagina } from "@/lib/legal";
import { Icon, ICONS } from "./Bolt";
import { T } from "./kit";

export type { Pagina } from "@/lib/legal";

const TITLU: Record<Pagina, string> = { termeni: "Termeni", confidentialitate: "Confidențialitate" };

/** Termenii și confidențialitatea, citite direct în aplicație (nu în browser).
 *  Textul apare pe loc (din telefon sau cel pus în aplicație), iar varianta nouă de pe server vine pe urmă, fără să aștepți. */
export function FoaieLegala({ pag, onClose }: { pag: Pagina | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const acc = useAccent();
  // Pagina de acum: un link din text poate trece de la Termeni la Confidențialitate fără să închidă foaia.
  const [acum, setAcum] = useState<Pagina | null>(pag);
  const [blocuri, setBlocuri] = useState<Bloc[]>(pag ? LEGAL_INCLUS[pag] : []);

  useEffect(() => {
    setAcum(pag);
  }, [pag]);

  useEffect(() => {
    if (!acum) return;
    let viu = true;
    setBlocuri(LEGAL_INCLUS[acum]);
    void legalStiut(acum).then((b) => viu && setBlocuri(b));
    void legalProaspat(acum).then((b) => viu && b && setBlocuri(b));
    return () => {
      viu = false;
    };
  }, [acum]);

  const deschide = (href: string) => {
    if (href === "/confidentialitate" || href === "/termeni") return setAcum(href.slice(1) as Pagina);
    if (href.startsWith("mailto:")) return void Linking.openURL(href).catch(() => {});
    void WebBrowser.openBrowserAsync(href, { controlsColor: acc, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {});
  };

  const rand = (s: Bucata[]) =>
    s.map((x, i) =>
      x.href ? (
        <T key={i} accessibilityRole="link" weight={x.b ? "semibold" : undefined} onPress={() => deschide(x.href!)} style={{ color: acc, textDecorationLine: "underline" }}>
          {x.text}
        </T>
      ) : x.b ? (
        <T key={i} weight="semibold" style={{ color: C.text }}>
          {x.text}
        </T>
      ) : (
        x.text
      ),
    );

  return (
    <Modal visible={!!pag} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 14, paddingBottom: 10, paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <T weight="semibold" accessibilityRole="header" style={{ fontSize: 17 }}>
            {acum ? TITLU[acum] : ""}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Închide"
            onPress={onClose}
            hitSlop={8}
            style={({ pressed }) => ({ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "rgba(255,255,255,0.08)" : C.card })}
          >
            <Icon d={ICONS.close} size={18} width={2} color={C.soft} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: Math.max(32, insets.bottom + 20) }}>
          {blocuri.map((b, i) => {
            switch (b.fel) {
              case "h1":
                return (
                  <T key={i} weight="bold" accessibilityRole="header" style={{ fontSize: 26, lineHeight: 32, letterSpacing: -0.5 }}>
                    {rand(b.s)}
                  </T>
                );
              case "upd":
                return (
                  <T key={i} style={{ fontSize: 13, color: C.dim, marginTop: 6, marginBottom: 8 }}>
                    {rand(b.s)}
                  </T>
                );
              case "h2":
                return (
                  <T key={i} weight="semibold" accessibilityRole="header" style={{ fontSize: 18, lineHeight: 24, marginTop: 26, marginBottom: 6 }}>
                    {rand(b.s)}
                  </T>
                );
              case "li":
                return (
                  <View key={i} style={{ flexDirection: "row", gap: 10, marginTop: 8, paddingRight: 4 }}>
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: acc, marginTop: 9 }} />
                    <T style={{ flex: 1, fontSize: 15, lineHeight: 22, color: C.soft }}>{rand(b.s)}</T>
                  </View>
                );
              case "box":
                return (
                  <View key={i} style={{ marginTop: 14, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: alfa(acc, 0.25), backgroundColor: alfa(acc, 0.05) }}>
                    <T style={{ fontSize: 14.5, lineHeight: 21, color: C.soft }}>{rand(b.s)}</T>
                  </View>
                );
              default:
                return (
                  <T key={i} style={{ fontSize: 15, lineHeight: 22, color: C.soft, marginTop: 10 }}>
                    {rand(b.s)}
                  </T>
                );
            }
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
