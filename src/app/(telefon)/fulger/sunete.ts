"use client";

// Efecte sonore mici, făcute din tonuri (fără fișiere): scurte, încete, doar la momentele care contează.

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

export function sunet(s: Sunet) {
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
