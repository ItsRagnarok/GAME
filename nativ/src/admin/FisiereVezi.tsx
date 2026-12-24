// Vizionarea din fila „Fișiere”: pozele, clipurile și sunetele se văd pe tot ecranul, direct de pe server (clipul pornește
// fără să-l descarci întreg). Tragi în lateral pentru următorul; jos îl pui în galerie, îl trimiți sau îl ștergi.
import { useVideoPlayer, VideoView } from "expo-video";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cuSesiune } from "@/lib/api";
import { C, useAccent } from "@/lib/theme";
import { Icon } from "@/ui/Bolt";
import { T } from "@/ui/kit";
import { DOWN, ICON, cand, fel, inGalerie, leg, marime, peTelefon, setNota, useFisiere, type Fisier } from "@/admin/FisiereDate";

const X = "M6 6l12 12M18 6L6 18";
const TRIMITE = "M12 15V4M8 8l4-4 4 4M6 12v8h12v-8";
const PUNCTE = "M5 12h.01M12 12h.01M19 12h.01";

const Eroare = () => (
  <T style={{ position: "absolute", alignSelf: "center", top: "46%", paddingHorizontal: 30, textAlign: "center", fontSize: 15, color: C.soft }}>Nu se poate vedea aici. Salvează-l sau trimite-l în altă aplicație.</T>
);

function Poza({ f, w, h }: { f: Fisier; w: number; h: number }) {
  const sursa = useMemo(() => cuSesiune(leg(f)), [f]);
  const [st, setSt] = useState<"vine" | "gata" | "rau">("vine");
  return (
    <ScrollView maximumZoomScale={4} minimumZoomScale={1} centerContent showsHorizontalScrollIndicator={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ width: w, height: h }}>
      <Image source={sursa} onLoad={() => setSt("gata")} onError={() => setSt("rau")} resizeMode="contain" accessibilityLabel={f.nume} style={{ width: w, height: h }} accessibilityIgnoresInvertColors />
      {st === "vine" ? <ActivityIndicator color={C.soft} style={{ position: "absolute", alignSelf: "center", top: h / 2 - 10 }} /> : st === "rau" ? <Eroare /> : null}
    </ScrollView>
  );
}

function Clip({ f, w, h, activ }: { f: Fisier; w: number; h: number; activ: boolean }) {
  const acc = useAccent();
  const sursa = useMemo(() => cuSesiune(leg(f)), [f]);
  const p = useVideoPlayer(sursa, (x) => {
    x.loop = false;
  });
  const [st, setSt] = useState(p.status);
  useEffect(() => {
    const s = p.addListener("statusChange", (e) => setSt(e.status));
    return () => s.remove();
  }, [p]);
  useEffect(() => {
    if (activ) p.play();
    else p.pause();
  }, [activ, p]);
  return (
    <View style={{ width: w, height: h, justifyContent: "center" }}>
      {fel(f) === "audio" ? (
        <View pointerEvents="none" style={{ position: "absolute", alignSelf: "center", top: h * 0.3, width: 120, height: 120, borderRadius: 32, backgroundColor: "#1E1E1D", alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICON.audio} size={54} width={1.6} color={acc} />
        </View>
      ) : null}
      <VideoView player={p} contentFit="contain" nativeControls allowsPictureInPicture={false} style={{ width: w, height: h, backgroundColor: "transparent" }} />
      {st === "loading" ? <ActivityIndicator pointerEvents="none" color={C.soft} style={{ position: "absolute", alignSelf: "center" }} /> : st === "error" ? <Eroare /> : null}
    </View>
  );
}

const Pagina = memo(function Pagina(o: { f: Fisier; w: number; h: number; activ: boolean; aproape: boolean }) {
  if (!o.aproape) return <View style={{ width: o.w, height: o.h }} />;
  return fel(o.f) === "poza" ? <Poza f={o.f} w={o.w} h={o.h} /> : <Clip f={o.f} w={o.w} h={o.h} activ={o.activ} />;
});

const Rotund = ({ d, eticheta, onPress }: { d: string; eticheta: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={eticheta} onPress={onPress} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "#3A3A37" : "#262624" })}>
    <Icon d={d} size={21} width={2} color={C.text} />
  </Pressable>
);

export function Vezi({ lista, id, onId, onMaiMulte }: { lista: Fisier[]; id: string; onId: (id: string | null) => void; onMaiMulte: (f: Fisier) => void }) {
  const { width: w, height: hEcran } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const acc = useAccent();
  const { nota } = useFisiere();
  const sus = Math.max(ins.top, 12) + 56;
  const jos = Math.max(ins.bottom, 14) + 98;
  const h = hEcran - sus - jos;
  const gasit = lista.findIndex((x) => x.id === id);
  const inceput = useRef(Math.max(0, gasit)).current;
  const loc = useRef(inceput);
  if (gasit >= 0) loc.current = gasit;
  const f = lista[gasit] ?? lista[Math.min(loc.current, lista.length - 1)];
  // Ai șters ce vedeai: trece la vecinul lui sau, dacă nu mai e nimic, se închide.
  useEffect(() => {
    if (gasit < 0) onId(f?.id ?? null);
  }, [gasit, f, onId]);
  useEffect(() => {
    setNota("");
    return () => setNota("");
  }, []);
  if (!f) return null;
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onId(null)}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <View style={{ height: sus, paddingTop: sus - 56, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Rotund d={X} eticheta="Închide" onPress={() => onId(null)} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semibold" numberOfLines={1} brut style={{ fontSize: 15 }}>
              {f.nume}
            </T>
            <T numberOfLines={1} brut style={{ fontSize: 12.5, color: C.muted, fontVariant: ["tabular-nums"] }}>
              {`${marime(f.marime)} · ${cand(f.creat)}${lista.length > 1 ? ` · ${loc.current + 1} din ${lista.length}` : ""}`}
            </T>
          </View>
          <Rotund d={PUNCTE} eticheta="Mai multe" onPress={() => onMaiMulte(f)} />
        </View>
        <FlatList
          data={lista}
          keyExtractor={(x) => x.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={inceput}
          getItemLayout={(_, i) => ({ length: w, offset: w * i, index: i })}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews={Platform.OS === "android"}
          extraData={f.id}
          onMomentumScrollEnd={(e) => {
            const x = lista[Math.round(e.nativeEvent.contentOffset.x / w)];
            if (x && x.id !== f.id) {
              setNota("");
              onId(x.id);
            }
          }}
          style={{ height: h, flexGrow: 0 }}
          renderItem={({ item, index }) => <Pagina f={item} w={w} h={h} activ={item.id === f.id} aproape={Math.abs(index - loc.current) <= 1} />}
        />
        <View style={{ height: jos, paddingHorizontal: 16, paddingTop: 6, gap: 6 }}>
          <T numberOfLines={1} accessibilityLiveRegion="polite" style={{ height: 20, textAlign: "center", fontSize: 13, color: C.soft }}>
            {nota}
          </T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void peTelefon(f)}
              style={({ pressed }) => ({ flex: 1, minHeight: 50, borderRadius: 25, flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "center", backgroundColor: acc, opacity: pressed ? 0.85 : 1 })}
            >
              <Icon d={DOWN} size={19} width={2} color={C.onLime} />
              <T weight="bold" style={{ fontSize: 16, color: C.onLime }}>
                {inGalerie(f) ? "Pune în galerie" : "Salvează"}
              </T>
            </Pressable>
            {inGalerie(f) ? <Rotund d={TRIMITE} eticheta="Trimite" onPress={() => void peTelefon(f, true)} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
