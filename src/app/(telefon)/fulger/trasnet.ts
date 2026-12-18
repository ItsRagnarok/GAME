"use client";

// Intrarea cu trăsnet: la „Continuă cu Google” / „Intră”, un trăsnet lovește butonul, se face scurtcircuit pe tot ecranul,
// pagina se stinge, iar în chat ecranul se deschide prin fum. Dacă intrarea durează, rămâne un fulger care pulsează (ecran de încărcare).
// Se poate scoate: din Setări (pe telefon) sau de tot, cu PORNIT = false aici. Cine are „mișcare redusă” în telefon n-o vede.

import { sunetFum, sunetIntrareIncarca, sunetIntrareTrasnet, sunetPocnituri, sunetScurtcircuit, zumzet } from "./sunete";
import { vibreaza } from "@/lib/vibratii";
import { FUM } from "./trasnet-script";

/** Întrerupătorul general: false = nimeni nu mai vede animația. */
const PORNIT = true;
const CHEIE = "fulger-trasnet";

/** Setarea din telefon (pornită dacă n-a oprit-o omul). */
export function trasnetSetare(): boolean {
  try {
    return localStorage.getItem(CHEIE) !== "0";
  } catch {
    return true;
  }
}
export function setTrasnet(on: boolean) {
  try {
    localStorage.setItem(CHEIE, on ? "1" : "0");
  } catch {}
}
/** Rulează animația acum? */
export function trasnetPornit(): boolean {
  if (!PORNIT || typeof window === "undefined") return false;
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  } catch {}
  return trasnetSetare();
}


// ---------- desenul ----------
type Pct = [number, number];
type Bolt = { arr: { p: Pct[]; w: number }[]; t: number };
type Scanteie = { x: number; y: number; vx: number; vy: number; t: number; max: number };
type Puf = { x: number; y: number; vx: number; vy: number; r: number; cr: number; rot: number; vr: number; a: number; verde: boolean; k: number };

function culori() {
  let h = "#C6FF4A";
  try {
    h = getComputedStyle(document.documentElement).getPropertyValue("--fg-acc").trim() || h;
  } catch {}
  const m = /^#?([0-9a-f]{6})$/i.exec(h);
  const n = m ? parseInt(m[1], 16) : 0xc6ff4a;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const pal = (x: number) => Math.round(x + (255 - x) * 0.72);
  return { acc: `rgb(${r},${g},${b})`, rgb: `${r},${g},${b}`, pal: `${pal(r)},${pal(g)},${pal(b)}` };
}

function scena() {
  const cv = document.createElement("canvas");
  cv.className = "tr-fx";
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483001;pointer-events:none";
  // pe <html>, nu în <body>: așa nu tremură și nu se stinge odată cu pagina
  document.documentElement.appendChild(cv);
  const cx = cv.getContext("2d")!;
  const masca = document.createElement("canvas");
  const mx = masca.getContext("2d")!;
  const s = { cv, cx, masca, mx, W: 0, H: 0 };
  const size = () => {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    s.W = innerWidth;
    s.H = innerHeight;
    for (const c of [cv, masca]) {
      c.width = s.W * dpr;
      c.height = s.H * dpr;
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener("resize", size);
  return { ...s, get W() { return s.W; }, get H() { return s.H; }, scoate: () => { removeEventListener("resize", size); cv.remove(); } };
}
type Scena = ReturnType<typeof scena>;

function ramura(x1: number, y1: number, x2: number, y2: number, adanc: number, arr: Bolt["arr"], latime: number) {
  const L = Math.hypot(x2 - x1, y2 - y1), segs = Math.max(8, Math.round(L / 28)), p: Pct[] = [[x1, y1]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs, sp = L * 0.09;
    p.push([x1 + (x2 - x1) * t + (Math.random() - 0.5) * sp * (1 - t * 0.4), y1 + (y2 - y1) * t + (Math.random() - 0.5) * sp * 0.35]);
  }
  p.push([x2, y2]);
  arr.push({ p, w: latime });
  if (adanc < 3)
    for (let k = 0; k < 3 - adanc; k++) {
      const s = p[2 + Math.floor(Math.random() * (p.length - 4))];
      const a = Math.atan2(y2 - y1, x2 - x1) + (Math.random() - 0.5) * 1.6, l = 60 + (Math.random() * 200) / (adanc + 1);
      ramura(s[0], s[1], s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l, adanc + 1, arr, latime * 0.45);
    }
}
function arc(x1: number, y1: number, x2: number, y2: number): Pct[] {
  const n = 10, p: Pct[] = [[x1, y1]], d = Math.hypot(x2 - x1, y2 - y1);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    p.push([x1 + (x2 - x1) * t + (Math.random() - 0.5) * d * 0.18, y1 + (y2 - y1) * t + (Math.random() - 0.5) * d * 0.18]);
  }
  p.push([x2, y2]);
  return p;
}
function linie(cx: CanvasRenderingContext2D, pal: string, p: Pct[], w: number, a: number) {
  cx.lineWidth = w;
  cx.strokeStyle = `rgba(${pal},${a})`;
  cx.beginPath();
  p.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
  cx.stroke();
}
function lovitura(st: { bolts: Bolt[]; sparks: Scanteie[] }, x: number, y: number, mare: boolean) {
  const arr: Bolt["arr"] = [];
  ramura(x + (Math.random() - 0.5) * 220, -20, x, y, 0, arr, mare ? 5 : 2.5);
  st.bolts.push({ arr, t: 0 });
  for (let i = 0; i < (mare ? 70 : 24); i++) {
    const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * (mare ? 9 : 5);
    st.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.5, t: 0, max: 40 + Math.random() * 30 });
  }
}
function deseneazaBolts(cx: CanvasRenderingContext2D, c: ReturnType<typeof culori>, st: { bolts: Bolt[]; sparks: Scanteie[] }) {
  st.bolts = st.bolts.filter((b) => (b.t += 1) < 24);
  for (const b of st.bolts) {
    const a = b.t < 3 ? 1 : Math.max(0, 1 - b.t / 24) * (b.t % 4 < 2 ? 1 : 0.5);
    cx.save();
    cx.shadowColor = c.acc;
    cx.shadowBlur = 30;
    cx.lineCap = "round";
    cx.lineJoin = "round";
    for (const s of b.arr) linie(cx, c.pal, s.p, s.w, a);
    cx.restore();
  }
  st.sparks = st.sparks.filter((s) => (s.t += 1) < s.max);
  for (const s of st.sparks) {
    s.vy += 0.22;
    s.vx *= 0.99;
    s.x += s.vx;
    s.y += s.vy;
    cx.fillStyle = `rgba(${c.pal},${1 - s.t / s.max})`;
    cx.fillRect(s.x, s.y, 2.4, 2.4);
  }
}
const FULGER = "M13 2 4 14h7l-1 8 9-12h-7z";
function fulgerMic(cx: CanvasRenderingContext2D, c: ReturnType<typeof culori>, W: number, H: number, ms: number) {
  const k = 0.6 + 0.4 * Math.sin(ms / 180);
  cx.save();
  cx.translate(W / 2 - 36, H / 2 - 36);
  cx.scale(3, 3);
  cx.shadowColor = c.acc;
  cx.shadowBlur = 18 * k;
  cx.globalAlpha = 0.55 + 0.45 * k;
  cx.fillStyle = c.acc;
  cx.fill(new Path2D(FULGER));
  cx.restore();
}

const html = () => document.documentElement;
function scoateClase() {
  html().classList.remove("tr-shake", "tr-glitch", "tr-stinge");
}

let activ: { opreste: () => void } | null = null;
if (typeof window !== "undefined") {
  // Înapoi din Google (pagina vine din memorie): ștergem tot.
  addEventListener("pageshow", (e) => {
    if (e.persisted) activ?.opreste();
  });
}

export type Intrare = {
  /** Intrarea a reușit: după trăsnet, pleacă la `url` (pagina se stinge, iar chatul se deschide prin fum). */
  du: (url: string, cuIstoric?: boolean) => void;
  /** N-a mers: totul înapoi cum era. */
  opreste: () => void;
};

/** Pornește trăsnetul pe buton. Întoarce null dacă animația e oprită (atunci intră direct). */
export function lovesteIntrarea(btn: HTMLElement | null): Intrare | null {
  if (!btn || !trasnetPornit()) return null;
  activ?.opreste();
  const sc = scena();
  const { cx } = sc;
  const c = culori();
  const r = btn.getBoundingClientRect(), bx = r.left + r.width / 2, by = r.top + r.height / 2;
  const st = { bolts: [] as Bolt[], sparks: [] as Scanteie[] };
  const facut: Record<string, boolean> = {};
  let dest: { url: string; cuIstoric: boolean } | null = null;
  let tStins = -1, plecat = false, oprit = false, urmMic = 0;
  const t0 = performance.now();
  sc.cv.style.pointerEvents = "auto"; // nimic nu se mai apasă cât lovește

  btn.classList.add("tr-charge");
  sunetIntrareIncarca();

  const opreste = () => {
    if (oprit) return;
    oprit = true;
    zumzet(false);
    btn.classList.remove("tr-charge");
    scoateClase();
    sc.scoate();
    if (activ === ctrl) activ = null;
  };

  const pas = (now: number) => {
    if (oprit) return;
    const t = now - t0, { W, H } = sc;
    cx.clearRect(0, 0, W, H);

    // 0–150 ms: butonul se încarcă, arcuri mici în jurul lui
    if (t < 150) {
      cx.save();
      cx.shadowColor = c.acc;
      cx.shadowBlur = 12;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2;
        linie(cx, c.pal, arc(bx + Math.cos(a) * 60, by + Math.sin(a) * 18, bx + Math.cos(a) * 140, by + Math.sin(a) * 50), 1.2, 0.8);
      }
      cx.restore();
    }
    // 150 ms: trăsnetul mare în buton, flash, ecranul tremură
    if (t >= 150 && !facut.trasnet) {
      facut.trasnet = true;
      btn.classList.remove("tr-charge");
      lovitura(st, bx, by, true);
      sunetIntrareTrasnet();
      html().classList.remove("tr-shake");
      void html().offsetWidth;
      html().classList.add("tr-shake");
    }
    if (t >= 330 && !facut.doi) {
      facut.doi = true;
      lovitura(st, bx + (Math.random() - 0.5) * 300, by - 60 - Math.random() * 120, false);
    }
    // 300–1080 ms: scurtcircuit pe tot ecranul
    if (t >= 300 && !facut.scurt) {
      facut.scurt = true;
      html().classList.add("tr-glitch");
      sunetScurtcircuit(0.8);
    }
    if (t >= 300 && t < 1080) {
      const k = (t - 300) / 780;
      cx.save();
      cx.shadowColor = c.acc;
      cx.shadowBlur = 18;
      cx.lineCap = "round";
      const n = Math.round(4 + 6 * Math.sin(k * Math.PI));
      const margine = (): Pct => {
        const q = (Math.random() * 4) | 0, u = Math.random();
        return q === 0 ? [u * W, 0] : q === 1 ? [W, u * H] : q === 2 ? [u * W, H] : [0, u * H];
      };
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.35) continue;
        const [x1, y1] = Math.random() < 0.6 ? margine() : [bx + (Math.random() - 0.5) * 200, by + (Math.random() - 0.5) * 60];
        const [x2, y2] = margine();
        linie(cx, c.pal, arc(x1, y1, x2, y2), 1 + Math.random() * 1.6, (Math.random() * 0.6 + 0.3) * (1 - k * 0.5));
        if (Math.random() < 0.25)
          for (let j = 0; j < 8; j++) st.sparks.push({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.7) * 6, t: 0, max: 30 });
      }
      cx.restore();
    }
    // ~880 ms: pagina se stinge, ecranul rămâne în întuneric
    if (t >= 880 && tStins < 0) {
      tStins = t;
      html().classList.remove("tr-glitch");
      html().classList.add("tr-stinge");
    }
    if (tStins >= 0) {
      cx.fillStyle = `rgba(9,9,8,${Math.min(1, (t - tStins) / 200)})`;
      cx.fillRect(0, 0, W, H);
    }
    // întunericul e complet: plecăm (sau, dacă încă așteptăm răspunsul, pulsează un fulger mic)
    if (tStins >= 0 && t - tStins >= 200) {
      if (dest && !plecat) {
        plecat = true;
        zumzet(false);
        try {
          sessionStorage.setItem(FUM, String(Date.now()));
        } catch {}
        if (dest.cuIstoric) location.href = dest.url;
        else location.replace(dest.url);
      }
      if (!dest && t - tStins > 600) {
        if (!facut.zum) {
          facut.zum = true;
          zumzet(true);
        }
        if (now > urmMic) {
          urmMic = now + 900 + Math.random() * 1400;
          lovitura(st, W / 2 + (Math.random() - 0.5) * 40, H / 2 + (Math.random() - 0.5) * 30, false);
          sunetPocnituri();
        }
      }
      if (!dest || plecat) fulgerMic(cx, c, W, H, t);
    }

    deseneazaBolts(cx, c, st);
    // flash-ul de la trăsnet
    if (t >= 150 && t < 420) {
      const k = (t - 150) / 270;
      cx.fillStyle = `rgba(${k < 0.15 ? "255,255,255" : c.rgb},${(1 - k) * 0.75})`;
      cx.fillRect(0, 0, W, H);
    }
    requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);

  const ctrl: Intrare = {
    du: (url, cuIstoric = false) => {
      if (!oprit) dest = { url, cuIstoric };
      else if (cuIstoric) location.href = url;
      else location.replace(url);
    },
    opreste,
  };
  activ = ctrl;
  return ctrl;
}

/** În chat, la intrare: dacă am venit cu trăsnet, ecranul se deschide prin fum, din mijloc spre margini. */
export function fumLaIntrare() {
  const d = html();
  if (!d.dataset.fum) return;
  const sc = scena();
  const { cx, mx, masca } = sc;
  const c = culori();
  mx.fillStyle = "#090908";
  mx.fillRect(0, 0, sc.W, sc.H);
  cx.drawImage(masca, 0, 0, sc.W, sc.H);
  delete d.dataset.fum;

  // pufuri de fum cu textură (multe bucăți mici, nu o bilă netedă)
  const faPuf = (cul: string) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const x = cv.getContext("2d")!;
    for (let i = 0; i < 70; i++) {
      const u = Math.random() * Math.PI * 2, dd = Math.abs((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2 * 95;
      const px = 128 + Math.cos(u) * dd, py = 128 + Math.sin(u) * dd * 0.8, r = 14 + Math.random() * 34;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${cul},.16)`);
      g.addColorStop(1, `rgba(${cul},0)`);
      x.fillStyle = g;
      x.beginPath();
      x.arc(px, py, r, 0, 7);
      x.fill();
    }
    return cv;
  };
  const GRI = [0, 1, 2].map(() => faPuf("118,118,110"));
  const VERDE = [0, 1].map(() => faPuf(c.rgb));
  const gaura = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const x = cv.getContext("2d")!;
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    const alb = faPuf("255,255,255");
    for (let i = 0; i < 3; i++) x.drawImage(alb, 0, 0);
    return cv;
  })();

  const W0 = sc.W, H0 = sc.H, ox = W0 / 2, oy = H0 * 0.55;
  const puf: Puf[] = [];
  const nou = (x: number, y: number, v: number) => {
    const a = Math.atan2(y - oy, x - ox) + (Math.random() - 0.5) * 0.8;
    puf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 0.4, r: 110 + Math.random() * 150, cr: 0.4 + Math.random() * 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.006, a: 0.5 + Math.random() * 0.35, verde: Math.random() < 0.06, k: (Math.random() * 3) | 0 });
  };
  for (let i = 0; i < 60; i++) {
    const u = Math.random() * Math.PI * 2, dd = Math.random() * 120;
    nou(ox + Math.cos(u) * dd, oy + Math.sin(u) * dd, 3 + Math.random() * 7);
  }
  for (let i = 0; i < 50; i++) nou(Math.random() * W0, Math.random() * H0, 0.5 + Math.random());
  sunetFum(1.6);
  void vibreaza("bubuit");

  const t0 = performance.now();
  let gata = false;
  const termina = () => {
    if (gata) return;
    gata = true;
    sc.scoate();
  };
  const pas = (now: number) => {
    if (gata) return;
    const td = now - t0, { W, H } = sc;
    cx.clearRect(0, 0, W, H);
    // găuri în întuneric: din mijloc spre margini
    if (td < 1300) {
      const R = Math.hypot(W, H) * 0.6 * (td / 1100);
      mx.globalCompositeOperation = "destination-out";
      mx.globalAlpha = 0.22;
      for (let i = 0; i < 6; i++) {
        const x = W / 2 + (Math.random() - 0.5) * R * 1.6, y = H / 2 + (Math.random() - 0.5) * R * 1.1, r = 120 + Math.random() * 160 + R * 0.35;
        mx.drawImage(gaura, x - r, y - r, r * 2, r * 2);
      }
      mx.globalAlpha = 1;
      mx.globalCompositeOperation = "source-over";
    }
    const m = td > 1100 ? Math.min(1, (td - 1100) / 500) : 0;
    cx.globalAlpha = 1 - m;
    cx.drawImage(masca, 0, 0, W, H);
    cx.globalAlpha = 1;
    // fumul se ridică, se învârte și se rărește
    for (const p of puf) {
      p.vx *= 0.965;
      p.vy *= 0.965;
      p.vx += Math.sin(p.y * 0.012 + td * 0.0016) * 0.05;
      p.vy += -0.018 + Math.cos(p.x * 0.01 + td * 0.0013) * 0.03;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.cr;
      p.rot += p.vr;
      if (td > 180) p.a *= 0.962;
      cx.save();
      cx.globalAlpha = Math.min(1, p.a) * (p.verde ? 0.3 : 0.8);
      cx.translate(p.x, p.y);
      cx.rotate(p.rot);
      cx.drawImage(p.verde ? VERDE[p.k % 2] : GRI[p.k], -p.r, -p.r, p.r * 2, p.r * 2);
      cx.restore();
    }
    for (let i = puf.length - 1; i >= 0; i--) if (puf[i].a <= 0.01) puf.splice(i, 1);
    if ((td > 1700 && !puf.length) || td > 2600) return termina();
    requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
