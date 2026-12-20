// „E o versiune nouă”: întreabă serverul ce aplicație e publicată acum și, dacă e mai nouă
// decât cea instalată, arată un card cu Descarcă (Android) sau cum o pui (iPhone).
import * as Application from "expo-application";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, Pressable, View } from "react-native";
import { API } from "@/lib/api";
import { C, alfa, useAccent } from "@/lib/theme";
import { Icon, ICONS } from "@/ui/Bolt";
import { T } from "@/ui/kit";
import { tr } from "@/lib/limba";

type Noua = { ver: string; build: number; url: string };

export function Actualizare() {
  useAccent();
  const [noua, setNoua] = useState<Noua | null>(null);
  const [ascuns, setAscuns] = useState<number | null>(null);

  useEffect(() => {
    const mine = Number(Application.nativeBuildVersion) || 0;
    const look = async () => {
      const v = await fetch(`${API}/api/fulger/versiune`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      const key = Platform.OS === "ios" ? "nativIos" : "nativAndroid";
      const rel = v?.aplicatii?.[key];
      if (rel && typeof rel.build === "number" && mine > 0 && rel.build > mine) setNoua({ ver: String(rel.ver), build: rel.build, url: String(v?.descarca?.[key] ?? "") });
      else setNoua(null);
    };
    void look();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void look());
    const id = setInterval(look, 15 * 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);

  if (!noua || ascuns === noua.build) return null;
  const android = Platform.OS === "android";
  return (
    <View accessibilityRole="alert" style={{ marginHorizontal: 12, marginTop: 10, padding: 14, paddingRight: 48, borderRadius: 18, borderWidth: 1, borderColor: alfa(C.lime, 0.35), backgroundColor: C.card }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Ascunde")}
        onPress={() => setAscuns(noua.build)}
        style={{ position: "absolute", top: 4, right: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
      >
        <Icon d={ICONS.close} size={18} color={C.muted} />
      </Pressable>
      <T weight="semibold" style={{ fontSize: 15 }}>{`E o versiune nouă: v${noua.ver}`}</T>
      <T style={{ fontSize: 13, lineHeight: 18, color: C.muted, marginTop: 2 }}>
        {android ? "Descarc-o și instaleaz-o peste cea de acum. Chatul rămâne." : "Descarc-o pe calculator și pune-o cu Sideloadly peste cea de acum. Chatul rămâne."}
      </T>
      {android && noua.url ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(noua.url)}
          style={{ alignSelf: "flex-start", marginTop: 10, minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.lime, justifyContent: "center" }}
        >
          <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
            Descarcă
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}
