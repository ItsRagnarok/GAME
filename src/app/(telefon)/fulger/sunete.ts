"use client";

// Efecte sonore mici, făcute din tonuri (fără fișiere): scurte, încete, doar la momentele care contează.
// Fiecare sunet vine cu vibrația lui, în același moment (dacă vibrațiile sunt pornite în Setări).

import { vibreaza, type FelVibratie } from "@/lib/vibratii";

export type Sunet = "intra" | "pas" | "bifat" | "gata" | "final";

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** Telefonul (mai ales iPhone) dă voie la sunet doar după o atingere: la fiecare atingere pornim sunetul dacă e oprit,
 *  cu o clipă de liniște, ca fulgerele care vin imediat după (de ex. la alegerea temei) să se audă. */
function deblocheaza() {
  const c = audio();
  if (!c || c.state === "running") return;
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, c.sampleRate);
    src.connect(c.destination);
    src.start();
  } catch {}
}
if (typeof window !== "undefined") {
  for (const e of ["pointerdown", "touchend", "keydown"]) window.addEventListener(e, deblocheaza, { capture: true, passive: true });
}

/** Un ton cu intrare și ieșire lină. */
function ton(c: AudioContext, f: number, start: number, dur: number, vol: number, tip: OscillatorType = "sine", f2?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tip;
  o.frequency.setValueAtTime(f, start);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** Un „fâș” scurt din zgomot filtrat (pentru intrări). */
function fas(c: AudioContext, start: number, dur: number, vol: number) {
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(400, start);
  f.frequency.exponentialRampToValueAtTime(3200, start + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(start);
}

const VIB_SUNET: Record<Sunet, FelVibratie> = { intra: "atingere", pas: "tick", bifat: "atingere", gata: "succes", final: "succes" };

export function sunet(s: Sunet) {
  void vibreaza(VIB_SUNET[s]);
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  switch (s) {
    case "intra":
      fas(c, t, 0.45, 0.05);
      ton(c, 330, t + 0.25, 0.5, 0.05, "sine", 660);
      ton(c, 990, t + 0.42, 0.45, 0.025);
      break;
    case "pas":
      ton(c, 1320, t, 0.06, 0.035, "triangle");
      break;
    case "bifat":
      ton(c, 880, t, 0.14, 0.06, "triangle");
      ton(c, 1320, t + 0.09, 0.22, 0.05, "triangle");
      break;
    case "gata":
      [523, 659, 784].forEach((f, i) => ton(c, f, t + i * 0.09, 0.32, 0.05, "triangle"));
      break;
    case "final":
      [523, 659, 784, 1047].forEach((f, i) => ton(c, f, t + i * 0.11, 0.55, 0.05, "triangle"));
      ton(c, 1568, t + 0.5, 0.8, 0.02);
      break;
  }
}

// Fulgerul (varianta „Scântei fine”): un pârâit de scântei când lovește și câteva pocnituri mici la fiecare scânteie.
let alb: AudioBuffer | null = null;
function zgomot(c: AudioContext): AudioBuffer {
  if (alb && alb.sampleRate === c.sampleRate) return alb;
  const n = c.sampleRate * 2;
  alb = c.createBuffer(1, n, c.sampleRate);
  const d = alb.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return alb;
}

/** O pocnitură: zgomot foarte scurt, filtrat. */
function pocnet(c: AudioContext, t: number, dur: number, tip: BiquadFilterType, f: number, q: number, vol: number, intrare = 0.003) {
  const src = c.createBufferSource();
  src.buffer = zgomot(c);
  const fl = c.createBiquadFilter();
  fl.type = tip;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + intrare);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl).connect(g).connect(c.destination);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
}

function pocnituri(c: AudioContext, t: number, n: number, interval: number, vol: number, jos: number, sus: number) {
  for (let i = 0; i < n; i++) {
    pocnet(c, t + Math.random() * interval, 0.006 + Math.random() * 0.018, "bandpass", jos + Math.random() * (sus - jos), 2, vol * (0.4 + Math.random() * 0.6));
  }
}

const VOL_FULGER = 0.3;

/** Fulgerele se aud doar dacă sunetul e deja pornit sau telefonul a fost atins în pagina asta (altfel s-ar aduna și ar
 *  suna toate deodată la prima atingere). Dacă e doar adormit (după altă pagină sau din fundal), îl trezim și apoi cântăm. */
function cuSunet(cant: (c: AudioContext) => void) {
  const c = audio();
  if (!c) return;
  if (c.state === "running") return cant(c);
  const atins = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
  if (!atins) return;
  const t = performance.now();
  void c.resume().then(() => {
    if (c.state === "running" && performance.now() - t < 400) cant(c);
  }).catch(() => {});
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
  });
}

/** Când lovește fulgerul. */
export function sunetTrasnet() {
  void vibreaza("trasnet");
  cuSunet((c) => {
    const t = c.currentTime + 0.01;
    pocnituri(c, t, 26, 0.34, 0.5 * VOL_FULGER, 2000, 8000);
    pocnet(c, t, 0.22, "highpass", 4000, 0.5, 0.18 * VOL_FULGER, 0.01);
  });
}

/** La fiecare scânteie din jurul fulgerului; `k` de la 0 (mică) la 1 (mare); `peste` = peste câte secunde. */
export function sunetScanteie(k: number, peste = 0) {
  if (peste > 0) setTimeout(() => void vibreaza("scanteie"), peste * 1000);
  else void vibreaza("scanteie");
  cuSunet((c) => pocnituri(c, c.currentTime + 0.01 + peste, 3 + Math.round(5 * k), 0.06 + 0.1 * k, 0.3 * VOL_FULGER, 3000, 9000));
}

// Atingerile pe fulger, în chatul gol
/** Arcul spre deget: pârâit mai lung cu cât e mai departe (`k` 0–1). */
export function sunetSpreDeget(k: number) {
  void vibreaza("tick");
  cuSunet((c) => pocnituri(c, c.currentTime + 0.01, 3 + Math.round(9 * k), 0.06 + 0.16 * k, 0.4 * VOL_FULGER, 2500, 9000));
}

/** Încărcarea (1, 2, 3): un ton care urcă la fiecare atingere, cu pocnituri. */
export function sunetIncarca(nivel: number) {
  void vibreaza(nivel >= 3 ? "pocnet" : "incarca");
  cuSunet((c) => {
    const t = c.currentTime + 0.01, f = 160 * Math.pow(1.5, nivel - 1);
    ton(c, f, t, 0.4, 0.12 * VOL_FULGER, "triangle", f * 1.6);
    ton(c, f * 2, t, 0.3, 0.05 * VOL_FULGER, "sine", f * 3.2);
    pocnituri(c, t, 4 + nivel * 4, 0.15, 0.3 * VOL_FULGER, 3000, 9000);
  });
}

/** Bubuitul de sub trăsnetul care deblochează fulgerul. */
export function sunetBubuit() {
  void vibreaza("bubuit");
  cuSunet((c) => {
    const t = c.currentTime + 0.01;
    ton(c, 70, t, 0.7, 0.8 * VOL_FULGER, "sine", 30);
    pocnet(c, t, 0.5, "lowpass", 260, 0.7, 0.6 * VOL_FULGER, 0.01);
  });
}

/** Supraîncărcarea: pârâit des și puternic, cu un bubuit mic dedesubt. */
export function sunetSupra() {
  void vibreaza("supra");
  cuSunet((c) => {
    const t = c.currentTime + 0.01;
    pocnituri(c, t, 60, 0.5, 0.6 * VOL_FULGER, 1500, 9000);
    pocnet(c, t, 0.35, "highpass", 3000, 0.5, 0.3 * VOL_FULGER, 0.005);
    ton(c, 80, t, 0.45, 0.6 * VOL_FULGER, "sine", 34);
  });
}

/** „Pocnet scurt”: trăsnet sec cu o lovitură joasă (la conversație nouă). */
export function sunetPocnet() {
  void vibreaza("pocnet");
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.02;
  pocnet(c, t, 0.16, "highpass", 1800, 0.7, 0.9 * VOL_FULGER);
  pocnet(c, t + 0.005, 0.09, "bandpass", 700, 1, 0.5 * VOL_FULGER);
  ton(c, 90, t, 0.32, 0.7 * VOL_FULGER, "sine", 38);
  pocnituri(c, t + 0.04, 8, 0.2, 0.25 * VOL_FULGER, 2500, 7000);
}

// Intrarea cu trăsnet (vezi trasnet.ts): încărcare, trăsnet, scurtcircuit, fum și zumzetul de așteptare.
/** Butonul se încarcă: un ton care urcă, cu scântei. */
export function sunetIntrareIncarca() {
  void vibreaza("incarca");
  cuSunet((c) => {
    const t = c.currentTime + 0.01;
    ton(c, 160, t, 0.22, 0.12 * VOL_FULGER, "triangle", 420);
    pocnituri(c, t, 14, 0.18, 0.3 * VOL_FULGER, 3000, 9000);
  });
}

/** Trăsnetul în buton: pocnet sec, pârâit și bubuit jos. */
export function sunetIntrareTrasnet() {
  void vibreaza("trasnet");
  cuSunet((c) => {
    const t = c.currentTime + 0.005;
    pocnet(c, t, 0.25, "highpass", 1800, 0.7, VOL_FULGER);
    pocnet(c, t + 0.005, 0.12, "bandpass", 700, 1, 0.6 * VOL_FULGER);
    pocnituri(c, t, 30, 0.3, 0.55 * VOL_FULGER, 2000, 8000);
    ton(c, 72, t, 1.1, 0.9 * VOL_FULGER, "sine", 28);
    pocnet(c, t + 0.02, 1.1, "lowpass", 220, 0.7, 0.7 * VOL_FULGER, 0.03);
  });
}

/** Scurtcircuitul: bâzâit de curent care tremură și pârâituri dese, `dur` secunde. */
export function sunetScurtcircuit(dur: number) {
  void vibreaza("supra");
  cuSunet((c) => {
    const t = c.currentTime + 0.005;
    const o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = "sawtooth";
    o.frequency.value = 100;
    fl.type = "bandpass";
    fl.frequency.value = 900;
    fl.Q.value = 2.5;
    lfo.type = "square";
    lfo.frequency.value = 23;
    lg.gain.value = 0.5 * 0.09 * VOL_FULGER;
    lfo.connect(lg).connect(g.gain);
    g.gain.setValueAtTime(0.09 * VOL_FULGER, t);
    g.gain.setValueAtTime(0.09 * VOL_FULGER, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl).connect(g).connect(c.destination);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
    for (let k = 0; k < dur; k += 0.07) pocnituri(c, t + k, 6, 0.07, (0.5 - (k / dur) * 0.3) * VOL_FULGER, 1500, 9000);
    pocnet(c, t + dur * 0.85, 0.3, "highpass", 2500, 0.5, 0.35 * VOL_FULGER, 0.005);
  });
}

/** Fumul: un fâș lung care coboară. */
export function sunetFum(dur: number) {
  cuSunet((c) => {
    const t = c.currentTime + 0.01;
    const s = c.createBufferSource();
    s.buffer = zgomot(c);
    s.loop = true;
    const fl = c.createBiquadFilter();
    fl.type = "bandpass";
    fl.Q.value = 0.9;
    fl.frequency.setValueAtTime(2400, t);
    fl.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * VOL_FULGER, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(c.destination);
    s.start(t);
    s.stop(t + dur + 0.05);
  });
}

/** Câteva pocnituri mici (scânteile din așteptare). */
export function sunetPocnituri() {
  void vibreaza("scanteie");
  cuSunet((c) => pocnituri(c, c.currentTime + 0.01, 10, 0.15, 0.35 * VOL_FULGER, 2500, 9000));
}

/** Zumzetul de curent cât timp așteptăm (încărcare lungă). */
let zum: { o: OscillatorNode; g: GainNode } | null = null;
export function zumzet(pornit: boolean) {
  const c = audio();
  if (!c) return;
  if (pornit && !zum) {
    if (c.state !== "running") return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine";
    o.frequency.value = 55;
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12 * VOL_FULGER, c.currentTime + 0.4);
    o.connect(g).connect(c.destination);
    o.start();
    zum = { o, g };
  } else if (!pornit && zum) {
    const { o, g } = zum;
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
    o.stop(c.currentTime + 0.35);
    zum = null;
  }
}
