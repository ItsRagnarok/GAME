// Un cadru dintr-un clip din Fișiere, făcut pe telefon (o singură dată, apoi stă în cache).
import { createVideoPlayer } from "expo-video";
import { Directory, File as FsFile, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { memo, useEffect, useState } from "react";
import { Image, View } from "react-native";
import { cuSesiune } from "@/lib/api";
import { useAccent } from "@/lib/theme";
import { Icon } from "@/ui/Bolt";
import { ICON, leg } from "@/admin/FisiereDate";

const dir = new Directory(Paths.cache, "fulger-cadre");
const stiute = new Map<string, string | null>();
let rand: Promise<unknown> = Promise.resolve();

async function fa(id: string): Promise<string | null> {
  const dest = new FsFile(dir, `${id}.jpg`);
  if (dest.exists) return dest.uri;
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const p = createVideoPlayer(null);
  try {
    await p.replaceAsync(cuSesiune(leg({ id })));
    // Un cadru din primele secunde, unde s-a întâmplat deja ceva.
    const [t] = await p.generateThumbnailsAsync(3, { maxWidth: 360, maxHeight: 640 });
    if (!t) return null;
    const img = await ImageManipulator.manipulate(t).renderAsync();
    const s = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    await new FsFile(s.uri).move(dest);
    return dest.uri;
  } catch (e) {
    console.warn("Cadru:", e);
    return null;
  } finally {
    p.release();
  }
}
/** Pe rând, ca zece clipuri deodată să nu încarce telefonul. */
function cadru(id: string): Promise<string | null> {
  if (stiute.get(id)) return Promise.resolve(stiute.get(id)!);
  const r = rand.then(() => stiute.get(id) ?? Promise.race([fa(id), new Promise<null>((g) => setTimeout(g, 20_000, null))]));
  rand = r.catch(() => null);
  return r.then((u) => (stiute.set(id, u), u)).catch(() => null);
}

export const Miniatura = memo(function Miniatura({ id, w, h, raza = 10, plin }: { id: string; w?: number; h?: number; raza?: number; /** Umple locul părintelui. */ plin?: boolean }) {
  const acc = useAccent();
  const [uri, setUri] = useState<string | null>(stiute.get(id) ?? null);
  useEffect(() => {
    let viu = true;
    setUri(stiute.get(id) ?? null);
    void cadru(id).then((u) => viu && setUri(u));
    return () => {
      viu = false;
    };
  }, [id]);
  return (
    <View style={{ width: plin ? "100%" : w, height: plin ? "100%" : h, borderRadius: raza, overflow: "hidden", backgroundColor: "#1E1E1D", alignItems: "center", justifyContent: "center" }}>
      {uri ? <Image source={{ uri }} resizeMode="cover" fadeDuration={150} style={{ width: "100%", height: "100%" }} accessibilityIgnoresInvertColors /> : <Icon d={ICON.video} size={20} width={1.8} color={acc} />}
    </View>
  );
});
