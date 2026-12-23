// Pozele (alese din galerie sau făcute acum), mesajele vocale și „Ascultă”.
import { AudioQuality, IOSOutputFormat, createAudioPlayer, setAudioModeAsync, type AudioPlayer, type RecordingOptions } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useSyncExternalStore } from "react";
import { acordRefuzat } from "./acord";
import { citesteCuVoce, FARA_ACORD } from "./api";
import type { Poza } from "./brain";
import { sunetOcupat } from "./sunete";

export const POZE_PE_MESAJ = 4;
export const pozeText = (n: number) => (n === 1 ? "o poză" : `${n} poze`);

/** Micșorează o poză (JPEG), ca pe site: ~1568 px pentru trimis, 560 px pentru chat. */
async function shrink(uri: string): Promise<Poza> {
  const ref0 = await ImageManipulator.manipulate(uri).renderAsync();
  const out = async (max: number, compress: number) => {
    const k = Math.min(1, max / Math.max(ref0.width, ref0.height));
    const ctx = ImageManipulator.manipulate(ref0);
    if (k < 1) ctx.resize({ width: Math.max(1, Math.round(ref0.width * k)), height: Math.max(1, Math.round(ref0.height * k)) });
    const ref = await ctx.renderAsync();
    const r = await ref.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    if (!r.base64) throw new Error("fără poză");
    return `data:image/jpeg;base64,${r.base64.replace(/\s+/g, "")}`;
  };
  return { full: await out(1568, 0.82), thumb: await out(560, 0.72) };
}

export type Alese = { pozeNoi: Poza[]; note: string };

/** Galeria (mai multe deodată) sau camera. null = a renunțat. */
export async function alegePoze(de: "galerie" | "camera", loc: number): Promise<Alese | null> {
  let r: ImagePicker.ImagePickerResult;
  if (de === "camera") {
    const p = await ImagePicker.requestCameraPermissionsAsync().catch(() => null);
    if (!p?.granted) return { pozeNoi: [], note: "Ca să faci o poză, lasă-mă să folosesc camera, din setările telefonului." };
    r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
  } else {
    r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: loc > 1, selectionLimit: loc, orderedSelection: true, quality: 1 });
  }
  if (r.canceled || !r.assets?.length) return null;
  const take = r.assets.slice(0, loc);
  let note = r.assets.length > take.length ? `Am luat doar ${pozeText(take.length)}.` : "";
  const pozeNoi: Poza[] = [];
  for (const a of take) {
    try {
      pozeNoi.push(await shrink(a.uri));
    } catch {
      note = "N-am putut deschide poza. Încearcă alta.";
    }
  }
  return { pozeNoi, note };
}

/** Mesajul vocal: AAC în .m4a (pe iPhone și pe Android), mono, cât să încapă 3 minute ușor sub limita serverului. */
export const VOCAL_TIP = "audio/mp4";
export const VOCAL_MAX_SEC = 180;
export const RECORDING: RecordingOptions = {
  extension: ".m4a",
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  android: { outputFormat: "mpeg4", audioEncoder: "aac" },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: { mimeType: "audio/webm", bitsPerSecond: 64000 },
};

// ---- Ascultă: un singur răspuns citit odată ----
export type CitireStare = "" | "incarc" | "canta" | "eroare";
let cine: string | null = null;
let stare: CitireStare = "";
let player: AudioPlayer | null = null;
let ctrl: AbortController | null = null;
let fisier: File | null = null;
const asculta = new Set<() => void>();
const anunta = () => asculta.forEach((l) => l());

function curata() {
  ctrl?.abort();
  ctrl = null;
  try {
    player?.pause();
    player?.remove();
  } catch {}
  player = null;
  try {
    if (fisier?.exists) fisier.delete();
  } catch {}
  fisier = null;
  sunetOcupat("voce", false);
}

/** Oprește ce citește acum (sau nimic). */
export function opresteCitirea() {
  if (!cine) return;
  curata();
  cine = null;
  stare = "";
  anunta();
}

function eroare(k: string) {
  curata();
  if (cine !== k) return;
  stare = "eroare";
  anunta();
  setTimeout(() => {
    if (cine === k && stare === "eroare") {
      cine = null;
      stare = "";
      anunta();
    }
  }, 2500);
}

/** Apeși „Ascultă”: pornește; apeși iar: se oprește. */
export function citeste(k: string, text: string) {
  if (cine === k && (stare === "incarc" || stare === "canta")) return opresteCitirea();
  opresteCitirea();
  cine = k;
  stare = "incarc";
  anunta();
  const c = new AbortController();
  ctrl = c;
  void (async () => {
    try {
      const mp3 = await citesteCuVoce(text, c.signal);
      if (c.signal.aborted || cine !== k) return;
      sunetOcupat("voce", true);
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, interruptionMode: "doNotMix", shouldPlayInBackground: false }).catch(() => {});
      const f = new File(Paths.cache, `fulger-voce-${Date.now()}.mp3`);
      if (!f.exists) f.create();
      await f.write(new Uint8Array(mp3));
      fisier = f;
      const p = createAudioPlayer({ uri: f.uri });
      player = p;
      p.addListener("playbackStatusUpdate", (s) => {
        if (player !== p) return;
        if (s.playing && stare !== "canta") {
          stare = "canta";
          anunta();
        }
        if (s.didJustFinish) opresteCitirea();
      });
      p.play();
      // Dacă nu pornește deloc (fișier stricat, sunet ocupat), nu rămâne la „Se încarcă”.
      setTimeout(() => {
        if (player === p && cine === k && stare === "incarc") eroare(k);
      }, 15_000);
    } catch (e) {
      if (e instanceof Error && e.message === FARA_ACORD) acordRefuzat();
      if (!c.signal.aborted) eroare(k);
    }
  })();
}

/** Starea butonului „Ascultă” pentru un mesaj. */
export function useCitire(k: string): CitireStare {
  return useSyncExternalStore(
    (l) => {
      asculta.add(l);
      return () => asculta.delete(l);
    },
    () => (cine === k ? stare : ""),
  );
}
