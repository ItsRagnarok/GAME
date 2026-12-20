// Sunetele mici ale lui Fulger, aceleași ca pe site (acolo sunt făcute din tonuri; aici sunt fișiere scurte, înregistrate din ele).
// Nu opresc muzica pornită pe telefon și tac când telefonul e pe silențios.
// Cât vorbește Fulger („Ascultă”) sau cât înregistrezi un vocal, nu se aud: nu încurcă sunetul care contează.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { Platform, Vibration } from "react-native";
import { vibreaza } from "./vibratii";

const FISIERE = {
  pocnet: require("../../assets/sunete/pocnet.wav"),
  trasnet: require("../../assets/sunete/trasnet.wav"),
  bubuit: require("../../assets/sunete/bubuit.wav"),
  supra: require("../../assets/sunete/supra.wav"),
  incarca1: require("../../assets/sunete/incarca1.wav"),
  incarca2: require("../../assets/sunete/incarca2.wav"),
  incarca3: require("../../assets/sunete/incarca3.wav"),
  scanteieMica: require("../../assets/sunete/scanteie-mica.wav"),
  scanteieMare: require("../../assets/sunete/scanteie-mare.wav"),
  degetScurt: require("../../assets/sunete/deget-scurt.wav"),
  degetLung: require("../../assets/sunete/deget-lung.wav"),
} as const;
type Nume = keyof typeof FISIERE;

// Câte voci are fiecare sunet: cele care vin des (scântei, atingeri, încărcare) au mai multe, ca la atingeri
// repezi să nu se taie unul pe altul și să nu rămână în urmă.
const VOCI: Partial<Record<Nume, number>> = { scanteieMica: 4, scanteieMare: 4, degetScurt: 4, degetLung: 4, incarca1: 2, incarca2: 2, incarca3: 2, trasnet: 2, supra: 2 };
const playere: Partial<Record<Nume, AudioPlayer[]>> = {};
const urmatorul: Partial<Record<Nume, number>> = {};
const ultimul: Partial<Record<Nume, number>> = {};
const ocupat = new Set<string>();
let modEfecte = false;

/** Fulger vorbește („voce”) sau înregistrezi („vocal”): sunetele mici tac, iar după aceea modul lor se pune din nou. */
export function sunetOcupat(cine: string, da: boolean) {
  if (da) ocupat.add(cine);
  else ocupat.delete(cine);
  modEfecte = false;
}

function voci(n: Nume): AudioPlayer[] {
  let v = playere[n];
  if (!v) {
    v = Array.from({ length: VOCI[n] ?? 1 }, () => createAudioPlayer(FISIERE[n]));
    playere[n] = v;
  }
  return v;
}

function canta(n: Nume) {
  if (ocupat.size > 0) return;
  // același sunet de două ori în 40 ms se aude ca unul singur: nu-l mai pornim
  const acum = Date.now();
  if (acum - (ultimul[n] ?? 0) < 40) return;
  ultimul[n] = acum;
  try {
    if (!modEfecte) {
      modEfecte = true;
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", allowsRecording: false, shouldPlayInBackground: false }).catch(() => {
        modEfecte = false;
      });
    }
    const v = voci(n);
    const i = (urmatorul[n] ?? 0) % v.length;
    urmatorul[n] = i + 1;
    const p = v[i];
    // vocea următoare pornește de la început; celelalte își termină sunetul liniștite
    void p
      .seekTo(0)
      .then(() => p.play())
      .catch(() => {});
  } catch {
    // Un sunet ratat nu strică nimic.
  }
}

/** Ca să nu întârzie primul sunet: le pregătim la pornire. */
export function pregatesteSunete() {
  for (const n of Object.keys(FISIERE) as Nume[]) {
    try {
      voci(n);
    } catch {}
  }
}

/** „Pocnet scurt”: la conversație nouă și la nivel nou. */
export function sunetPocnet() {
  void vibreaza("pocnet");
  canta("pocnet");
}

/** Când lovește fulgerul. */
export function sunetTrasnet() {
  void vibreaza("trasnet");
  canta("trasnet");
}

/** La scânteile din jurul fulgerului; `k` de la 0 (mică) la 1 (mare); `peste` = peste câte secunde. */
export function sunetScanteie(k: number, peste = 0) {
  const fa = () => {
    void vibreaza("scanteie");
    canta(k > 0.5 ? "scanteieMare" : "scanteieMica");
  };
  if (peste > 0) setTimeout(fa, peste * 1000);
  else fa();
}

/** Arcul spre deget: mai lung cu cât e mai departe (`k` 0–1). */
export function sunetSpreDeget(k: number) {
  void vibreaza("tick");
  canta(k > 0.5 ? "degetLung" : "degetScurt");
}

/** Încărcarea fulgerului (1, 2, 3). */
export function sunetIncarca(nivel: number) {
  void vibreaza(nivel >= 3 ? "pocnet" : "incarca");
  canta(nivel >= 3 ? "incarca3" : nivel === 2 ? "incarca2" : "incarca1");
}

/** Bubuitul de sub trăsnetul care deblochează fulgerul. */
export function sunetBubuit() {
  void vibreaza("bubuit");
  canta("bubuit");
}

/** Supraîncărcarea. */
export function sunetSupra() {
  void vibreaza("supra");
  canta("supra");
}

/** „Fulger te sună”: tonul de apel (440 + 480 Hz, 1,4 s, o dată la 3,2 s, ca în A.O.) și vibrația, până se oprește.
 *  Respectă butonul de silențios (atunci rămâne doar vibrația). Întoarce funcția care le oprește. */
export function sunaApel(): () => void {
  sunetOcupat("teSuna", true);
  let player: AudioPlayer | null = null;
  let gata = false;
  void (async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "duckOthers", allowsRecording: false, shouldPlayInBackground: false });
      if (gata) return;
      player = createAudioPlayer(require("../../assets/sunete/apel.wav"));
      player.loop = true;
      player.play();
    } catch {
      // fără ton rămâne vibrația
    }
  })();
  // ca `navigator.vibrate([800, 600, 800])` la fiecare 3,2 s; pe iPhone vibrația are lungimea ei, deci doar pauza contează
  const vibra = () => Vibration.vibrate(Platform.OS === "android" ? [0, 800, 600, 800] : [0, 1000]);
  vibra();
  const iv = setInterval(vibra, 3200);
  return () => {
    gata = true;
    clearInterval(iv);
    Vibration.cancel();
    try {
      player?.pause();
      player?.remove();
    } catch {}
    player = null;
    sunetOcupat("teSuna", false);
  };
}
