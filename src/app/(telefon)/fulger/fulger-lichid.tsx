"use client";

// Fulgerul de la „Consumul tău”, ca o sticlă cu lichid care luminează: cât e plin, atât a mai rămas din lună.
// Mișcarea lichidului e în lichid.ts; aici e doar desenul (canvas), înclinarea telefonului și scânteile.

import { useEffect, useRef } from "react";
import { CX, CY, FULGER, PUNCTE, atinge, contur, lichidNou, pas, valul, type Lichid } from "./lichid";
import { hexTema, rgb } from "./tema";

type Rgb = [number, number, number];
/** Arcul electric: capetele, cât a trăit, cât ține, cât de frânt e și ultima formă. */
type Arc = { a: number[]; t: number; tine: number; frant: number; gros: number; p: number[]; ram: number[]; schimba: number };
/** Picătură (cade înapoi) sau scânteie mică (urcă și se stinge). */
type Strop = { x: number; y: number; vx: number; vy: number; r: number; t: number; tine: number; cade: boolean };

const COLTURI = [15.6, 1, 4.4, 13.6, 11.3, 13.6, 8.6, 23, 19.7, 10.3, 12.8, 10.3];
/** Cât loc ocupă sticla (cu tot cu perete) în desenul de 24 × 24. */
const LAT = 17.7, INALT = 24, STANGA = 3.2;
/** Cât iese lumina în afara sticlei și cât de mare e un pătrățel din ea: e neclară oricum, deci se desenează mic. */
const HALOU = 6.5, PIXEL = 1.6;
const PERETE = 0.72;
const FUNDAL: Rgb = [14, 14, 13], ALB: Rgb = [255, 255, 255];

const intre = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cul = (v: Rgb, a = 1) => `rgba(${v[0] | 0},${v[1] | 0},${v[2] | 0},${a})`;
const la = (a: number, b: number) => a + Math.random() * (b - a);

/** Trecerile de culoare, făcute o dată pe temă, în locul lichidului: y = 0 la suprafață, y crește spre fund. */
function culori(ctx: CanvasRenderingContext2D, hex: string) {
  const acc = rgb(hex);
  // aceeași culoare, mai adâncă și mai saturată, ca lichidul să aibă fund
  const adanc = acc.map((x) => 225 * (x / 255) ** 1.5) as Rgb;
  const linie = (y: number, stop: [number, string][]) => {
    const g = ctx.createLinearGradient(0, 0, 0, y);
    stop.forEach(([p, c]) => g.addColorStop(p, c));
    return g;
  };
  const pata = (r: number, a: number, c: Rgb) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, cul(c, a));
    g.addColorStop(0.45, cul(c, a * 0.36));
    g.addColorStop(1, cul(c, 0));
    return g;
  };
  return {
    acc,
    fierbinte: intre(acc, ALB, 0.8),
    umbra: intre(adanc, [0, 0, 0], 0.45),
    fata: linie(18, [[0, cul(intre(acc, ALB, 0.42))], [0.04, cul(intre(acc, ALB, 0.2))], [0.13, cul(acc)], [0.45, cul(intre(acc, adanc, 0.3))], [0.8, cul(intre(acc, adanc, 0.85))], [1, cul(intre(adanc, FUNDAL, 0.12))]]),
    spate: linie(4, [[0, cul(intre(adanc, FUNDAL, 0.22))], [1, cul(intre(adanc, FUNDAL, 0.55))]]),
    perete: [[0, cul(acc, 0)], [0.2, cul(acc, 0.08)], [0.27, cul(acc, 0.3)], [1, cul(adanc, 0.26)]] as [number, string][],
    buza: [[0, cul(acc, 0)], [0.16, cul(acc, 0.12)], [0.27, cul(intre(acc, ALB, 0.3), 0.95)], [0.6, cul(acc, 0.7)], [1, cul(acc, 0.55)]] as [number, string][],
    miez: pata(6, 0.75, intre(acc, ALB, 0.62)),
    pata: pata(4.6, 0.42, intre(acc, ALB, 0.4)),
  };
}

/** Linia frântă a unui arc: se rupe la jumătate, de cinci ori. */
function frange(x1: number, y1: number, x2: number, y2: number, cat: number): number[] {
  let p = [x1, y1, x2, y2];
  for (let n = 0, a = cat; n < 5; n++, a *= 0.52) {
    const q: number[] = [];
    for (let i = 0; i < p.length - 2; i += 2) {
      const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy) || 1, m = la(-a, a);
      q.push(p[i], p[i + 1], p[i] + dx / 2 - (dy / l) * m, p[i + 1] + dy / 2 + (dx / l) * m);
    }
    p = [...q, x2, y2];
  }
  return p;
}

/** De la un perete la altul, prin (x, y), pe direcția (ux, uy). */
function coarda(x: number, y: number, ux: number, uy: number): number[] | null {
  const t: number[] = [];
  for (let i = 0; i < 12; i += 2) {
    const j = (i + 2) % 12, ex = COLTURI[j] - COLTURI[i], ey = COLTURI[j + 1] - COLTURI[i + 1];
    const det = ux * ey - uy * ex;
    if (Math.abs(det) < 1e-6) continue;
    const s = ((COLTURI[i] - x) * uy - (COLTURI[i + 1] - y) * ux) / det;
    if (s < 0 || s >= 1) continue;
    t.push(((COLTURI[i] - x) * ey - (COLTURI[i + 1] - y) * ex) / det);
  }
  t.sort((a, b) => a - b);
  let bun: number[] | null = null, dist = Infinity;
  for (let i = 0; i + 1 < t.length; i += 2) {
    const d = Math.max(0, t[i], -t[i + 1]);
    if (d < dist) [dist, bun] = [d, [x + ux * t[i], y + uy * t[i], x + ux * t[i + 1], y + uy * t[i + 1]]];
  }
  return bun;
}

function porneste(cutie: HTMLElement, sticla: HTMLCanvasElement, halou: HTMLCanvasElement, linistit: boolean, plin0: number, laProcent?: (n: number) => void) {
  const ctx = sticla.getContext("2d")!;
  const lum = halou.getContext("2d")!;
  const mic = document.createElement("canvas");
  const mctx = mic.getContext("2d")!;
  const drum = new Path2D(FULGER);
  // straturile care nu se schimbă: peretele, sticla goală, umbra lichidului pe margini, luciul, miezul de neon
  const straturi = [0, 1, 2, 3, 4].map(() => document.createElement("canvas"));
  const bob = document.createElement("canvas");
  let c = culori(ctx, hexTema());
  let k = 1, dpr = 1, ox = 0, oy = 0;

  const l: Lichid = lichidNou(linistit ? plin0 : 1);
  let plin = plin0, t = 0, procent = -1, fulger = 0, clipa = 3, abur = 0;
  let arce: Arc[] = [];
  let stropi: Strop[] = [];
  // înclinarea: de la telefon, altfel de la mouse, altfel se leagănă singur
  let gx = 0, gy = 1, senzor = -Infinity, sx = 0, sy = 1, mouse = 0;

  const deseneazaStraturi = () => {
    // picăturile și scânteile mici: un punct care luminează
    bob.width = bob.height = 64;
    const b = bob.getContext("2d")!;
    const lumina = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    lumina.addColorStop(0, cul(c.fierbinte));
    lumina.addColorStop(0.2, cul(intre(c.acc, ALB, 0.45)));
    lumina.addColorStop(0.3, cul(c.acc, 0.4));
    lumina.addColorStop(1, cul(c.acc, 0));
    b.fillStyle = lumina;
    b.fillRect(0, 0, 64, 64);
    const pe = (i: number) => {
      const s = straturi[i];
      s.width = sticla.width;
      s.height = sticla.height;
      const x = s.getContext("2d")!;
      x.setTransform(k * dpr, 0, 0, k * dpr, ox, oy);
      x.lineJoin = x.lineCap = "round";
      return x;
    };
    const oblic = (x: CanvasRenderingContext2D, a: string, b: string, d: string) => {
      const g = x.createLinearGradient(5, 4, 17, 21);
      g.addColorStop(0, a);
      g.addColorStop(0.5, b);
      g.addColorStop(1, d);
      return g;
    };
    // sticla goală: marginea luminată și peretele
    const s = pe(0);
    s.lineWidth = PERETE + 0.16;
    s.strokeStyle = oblic(s, "#8E8E88", "#4A4A46", "#6A6A64");
    s.stroke(drum);
    s.lineWidth = PERETE - 0.06;
    s.strokeStyle = oblic(s, "#2E2E2B", "#1C1C1A", "#242422");
    s.stroke(drum);
    // umbra de pe margini: sticla e rotundă, nu tăiată din hârtie; în lichid are culoarea lui
    const afara = new Path2D();
    afara.rect(-9, -9, 42, 42);
    afara.addPath(drum);
    const margini = (x: CanvasRenderingContext2D, culoare: string, a1: number, a2: number) => {
      x.clip(drum);
      x.shadowColor = culoare;
      for (const [b, a] of [[2.6, a1], [0.9, a2]]) {
        x.shadowBlur = b * k * dpr;
        x.globalAlpha = a;
        x.fill(afara, "evenodd");
      }
    };
    const g = pe(1);
    g.fillStyle = oblic(g, "#20201E", "#131312", "#191918");
    g.fill(drum);
    margini(g, "#000", 0.45, 0.4);
    margini(pe(2), cul(c.umbra), 0.6, 0.5);
    // luciul: dungi moi de-a lungul pereților din stânga
    const f = pe(3);
    const dunga = (x1: number, y1: number, x2: number, y2: number, w: number, a: number) => {
      const z = f.createLinearGradient(x1, y1, x2, y2);
      z.addColorStop(0, "rgba(255,255,255,0)");
      z.addColorStop(0.18, `rgba(255,255,255,${a})`);
      z.addColorStop(0.6, `rgba(255,255,255,${a * 0.45})`);
      z.addColorStop(1, "rgba(255,255,255,0)");
      f.strokeStyle = z;
      f.lineWidth = w;
      f.beginPath();
      f.moveTo(x1, y1);
      f.lineTo(x2, y2);
      f.stroke();
    };
    dunga(14.2, 3.9, 7.0, 12.0, 0.62, 0.42);
    dunga(13.9, 5.3, 9.4, 10.4, 0.16, 0.34);
    dunga(12.2, 13.4, 10.0, 21.0, 0.36, 0.34);
    dunga(13.4, 10.85, 18.6, 10.85, 0.2, 0.4);
    dunga(17.6, 12.2, 11.4, 19.3, 0.16, 0.2);
    // miezul: mai aprins pe mijloc, ca un tub de neon
    const m = pe(4);
    m.shadowColor = cul(intre(c.acc, ALB, 0.45));
    m.shadowOffsetX = 2 * sticla.width;
    m.setTransform(k * dpr, 0, 0, k * dpr, ox - 2 * sticla.width, oy);
    for (const [w, b, a] of [[1.4, 2.6, 0.75], [0.5, 1.1, 0.5]]) {
      m.shadowBlur = b * k * dpr;
      m.globalAlpha = a;
      m.lineWidth = w;
      m.beginPath();
      m.moveTo(14.3, 4.4);
      m.lineTo(10.2, 11.7);
      m.lineTo(13.8, 12.2);
      m.lineTo(9.7, 20.4);
      m.stroke();
    }
  };

  const masoara = () => {
    const w = cutie.clientWidth, h = cutie.clientHeight;
    if (!w || !h) return;
    k = Math.min(w / LAT, h / INALT);
    dpr = Math.min(3, window.devicePixelRatio || 1);
    sticla.width = Math.round(w * dpr);
    sticla.height = Math.round(h * dpr);
    ox = ((w - LAT * k) / 2 - STANGA * k) * dpr;
    oy = ((h - INALT * k) / 2) * dpr;
    const m = HALOU * k;
    Object.assign(halou.style, { left: `${-m}px`, top: `${-m}px`, width: `${w + 2 * m}px`, height: `${h + 2 * m}px` });
    halou.width = mic.width = Math.round(((w + 2 * m) / k) * PIXEL);
    halou.height = mic.height = Math.round(((h + 2 * m) / k) * PIXEL);
    deseneazaStraturi();
    if (!merge) cadru(0);
  };

  /** Drumul lichidului, cu suprafața rotunjită între puncte. */
  const traseaza = (x: CanvasRenderingContext2D, p: number[], doarSus = false) => {
    x.beginPath();
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < PUNCTE * 2 - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    x.lineTo(p[PUNCTE * 2 - 2], p[PUNCTE * 2 - 1]);
    if (doarSus) return;
    for (let i = PUNCTE * 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.closePath();
  };

  const linia = (p: number[]) => {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  };

  const arc = (a: number[], tine: number, frant: number, gros: number) => arce.push({ a, t: 0, tine, frant, gros, p: [], ram: [], schimba: 0 });

  /** Un pas de timp: înclinarea, lichidul, scânteile. */
  const misca = (dt: number) => {
    t += dt;
    const lin = (x: number, spre: number, viteza: number) => x + (spre - x) * Math.min(1, dt * viteza);
    // telefonul nemișcat nu mai trimite nimic: ținem ultima înclinare
    if (senzor >= 0) {
      gx = lin(gx, sx, 14);
      gy = lin(gy, sy, 14);
    } else {
      const u = mouse * 0.42 + 0.05 * Math.sin(t * 0.83) + 0.028 * Math.sin(t * 1.9 + 1);
      gx = lin(gx, Math.sin(u), 5);
      gy = lin(gy, Math.cos(u), 5);
    }
    // la intrare: o clipă plin, apoi se golește până unde a ajuns luna, clătinându-se
    const p = Math.min(1, Math.max(0, (t - 0.45) / 1.1));
    const tinta = p < 1 ? 1 - (1 - plin) * p * p * (3 - 2 * p) : plin;
    const curge = Math.min(1, Math.abs(l.nivel - tinta) * 9);
    if (curge > 0.05) l.val = Math.max(l.val, 0.3 + 0.55 * curge);
    pas(l, dt, gx + 0.16 * curge * Math.sin(t * 4.6), gy, tinta);

    const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
    fulger *= Math.exp(-dt * 4.5);
    for (const a of arce) {
      a.t += dt;
      a.schimba -= dt;
      if (a.schimba > 0) continue;
      a.schimba = 0.045;
      const [x1, y1, x2, y2] = a.a;
      a.p = frange(x1, y1, x2, y2, a.frant);
      const i = 2 * Math.floor(la(8, 22)), lung = Math.hypot(x2 - x1, y2 - y1) * la(0.15, 0.3), un = Math.atan2(y2 - y1, x2 - x1) + (Math.random() < 0.5 ? -1 : 1) * la(0.5, 1);
      a.ram = a.gros > 0.7 ? frange(a.p[i], a.p[i + 1], a.p[i] + Math.cos(un) * lung, a.p[i + 1] + Math.sin(un) * lung, a.frant * 0.4) : [];
    }
    arce = arce.filter((a) => a.t < a.tine);

    // din când în când, o scânteie mică deasupra lichidului
    clipa -= dt * (1 + curge * 5);
    if (clipa < 0) {
      clipa = la(1.6, 4.2);
      const sus = l.h - la(0.7, 1.7), q = la(-3, 3);
      const cr = coarda(CX + dx * sus + dy * q, CY + dy * sus - dx * q, dy, -dx);
      if (cr && l.nivel < 0.95) {
        const inv = Math.random() < 0.5, [ax, ay, bx, by] = inv ? [cr[2], cr[3], cr[0], cr[1]] : cr;
        const lungime = Math.hypot(bx - ax, by - ay), r = Math.min(1, la(1.6, 3) / (lungime || 1));
        const jos = l.h - sus;
        arc([ax, ay, ax + (bx - ax) * r + dx * jos, ay + (by - ay) * r + dy * jos], la(0.16, 0.3), 0.55, 0.5);
      }
    }
    abur -= dt * (1 + 6 * curge + 4 * fulger);
    if (abur < 0 && l.nivel > 0.01 && l.nivel < 0.97) {
      abur = la(0.25, 0.7);
      const q = la(-5, 5), v = la(0.9, 2.4);
      stropi.push({ x: CX + dx * l.h + dy * q, y: CY + dy * l.h - dx * q, vx: -dx * v, vy: -dy * v, r: la(0.045, 0.1), t: 0, tine: la(0.8, 1.7), cade: false });
    }
    for (const s of stropi) {
      s.t += dt;
      const g = s.cade ? 34 : 0, leg = s.cade ? 0 : Math.sin(s.t * 6 + s.r * 90) * 0.5;
      s.vx += dx * g * dt;
      s.vy += dy * g * dt;
      s.x += (s.vx + dy * leg) * dt;
      s.y += (s.vy - dx * leg) * dt;
    }
    stropi = stropi.filter((s) => s.t < s.tine && !(s.cade && s.t > 0.12 && (s.x - CX) * dx + (s.y - CY) * dy > l.h + 0.4));
  };

  const deseneaza = () => {
    const { nivel, unghi, h } = l;
    const dx = Math.sin(unghi), dy = Math.cos(unghi);
    const fata = contur(l, 0), spate = contur(l, 1);
    // aproape gol sau plin de tot nu mai e suprafață de văzut
    const muchie = Math.max(0, Math.min(1, nivel / 0.02, (1 - nivel) / 0.025));
    const W = sticla.width, H = sticla.height, z = k * dpr;
    const inSticla = () => ctx.setTransform(z, 0, 0, z, ox, oy);
    /** Locul lichidului: 0,0 la mijlocul suprafeței, y spre fund. */
    const inLichid = (q = 0, y = 0) => {
      inSticla();
      ctx.translate(CX + dx * (h + y) + dy * q, CY + dy * (h + y) - dx * q);
      ctx.rotate(-unghi);
    };
    const strat = (i: number, x = 0, y = 0) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(straturi[i], x, y);
    };

    // lumina de pe pagină: lichidul, desenat mic și întins neclar în spatele sticlei
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, mic.width, mic.height);
    lum.setTransform(1, 0, 0, 1, 0, 0);
    lum.clearRect(0, 0, mic.width, mic.height);
    if (nivel > 0.002) {
      mctx.setTransform(PIXEL, 0, 0, PIXEL, mic.width / 2 - (STANGA + LAT / 2) * PIXEL, mic.height / 2 - (INALT / 2) * PIXEL);
      mctx.save();
      mctx.clip(drum);
      traseaza(mctx, fata);
      mctx.fillStyle = "#fff";
      mctx.fill();
      mctx.restore();
      lum.shadowOffsetX = 2 * mic.width;
      const rasuflare = linistit ? 0 : 0.05 * Math.sin(t * 1.4);
      for (const [b, a] of [[6.5 * PIXEL, 0.72], [2.2 * PIXEL, 0.5]]) {
        lum.shadowBlur = b;
        lum.shadowColor = cul(c.acc, Math.min(1, a * (1 + rasuflare + fulger * 0.9)));
        lum.drawImage(mic, -2 * mic.width, 0);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = ctx.lineCap = "round";
    strat(0);
    // peretele prinde lumină de la lichid: tare la suprafață, tot mai puțin în sus
    if (nivel > 0.002) {
      inSticla();
      for (const [w, stop] of [[PERETE + 0.16, c.buza], [PERETE - 0.04, null], [PERETE, c.perete]] as const) {
        ctx.lineWidth = w;
        if (stop) {
          const g = ctx.createLinearGradient(CX + dx * (h - 6), CY + dy * (h - 6), CX + dx * (h + 16), CY + dy * (h + 16));
          stop.forEach(([p, x]) => g.addColorStop(p, x));
          ctx.strokeStyle = g;
        } else ctx.strokeStyle = "#1B1B19";
        ctx.stroke(drum);
      }
    }

    strat(1);
    inSticla();
    ctx.save();
    ctx.clip(drum);
    if (nivel > 0.002) {
      // aerul de deasupra, luminat de lichid: aceeași lumină ca pe pagină
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.95;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(halou, W / 2 - (mic.width / 2 / PIXEL) * z, H / 2 - (mic.height / 2 / PIXEL) * z, (mic.width / PIXEL) * z, (mic.height / PIXEL) * z);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      // valul din spate, apoi cel din față
      inSticla();
      traseaza(ctx, spate);
      inLichid();
      ctx.fillStyle = c.spate;
      ctx.fill();
      inSticla();
      traseaza(ctx, fata);
      inLichid();
      ctx.fillStyle = c.fata;
      ctx.fill();
      // lumina dinăuntru: un miez sub suprafață și două pete care plutesc
      inSticla();
      ctx.save();
      traseaza(ctx, fata);
      ctx.clip();
      ctx.globalAlpha = 0.8 + (linistit ? 0 : 0.12 * Math.sin(t * 1.4));
      strat(4);
      const pata = (q: number, y: number, r: number, g: CanvasGradient, a: number, turtit = 1) => {
        inLichid(q, y);
        ctx.scale(1, turtit);
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.fillRect(-r, -r, 2 * r, 2 * r);
      };
      pata(Math.sin(t * 0.5) * 1.5, 0.4, 6, c.miez, 0.55 + 0.45 * fulger, 0.5);
      pata(Math.sin(t * 0.37 + 1) * 4, 4 + Math.sin(t * 0.6), 4.2, c.pata, 0.9);
      pata(Math.sin(t * 0.29 + 4) * 3.4, 8 + 1.5 * Math.sin(t * 0.41 + 2), 4.2, c.pata, 0.7);
      ctx.globalAlpha = 1;
      strat(2);
      ctx.restore();
      inSticla();
      // bulele
      for (let i = 0; i < l.bule.length; i += 5) {
        const x = l.bule[i], y = l.bule[i + 1], r = l.bule[i + 2];
        const s = (x - CX) * dy - (y - CY) * dx;
        const sub = (x - CX) * dx + (y - CY) * dy - (h - valul(l, s, 0));
        const a = Math.min(1, sub / 0.5);
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.283);
        ctx.fillStyle = cul(c.fierbinte, 0.16);
        ctx.fill();
        ctx.lineWidth = 0.07;
        ctx.strokeStyle = cul(c.fierbinte, 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.24, 0, 6.283);
        ctx.fillStyle = "rgba(255,255,255,.95)";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // muchia fierbinte
    if (muchie > 0) {
      traseaza(ctx, fata, true);
      ctx.strokeStyle = cul(intre(c.acc, ALB, 0.3), 0.085 * muchie * (1 + fulger));
      for (const w of [1.15, 0.92, 0.72, 0.54, 0.38, 0.26]) {
        ctx.lineWidth = w;
        ctx.stroke();
      }
      ctx.lineWidth = 0.15;
      ctx.strokeStyle = cul(c.fierbinte, muchie);
      ctx.stroke();
    }
    for (const s of stropi) {
      ctx.globalAlpha = s.cade ? 1 : Math.sin((Math.PI * s.t) / s.tine);
      ctx.drawImage(bob, s.x - s.r * 4, s.y - s.r * 4, s.r * 8, s.r * 8);
    }
    ctx.globalAlpha = 1;
    // când trece curentul, lichidul se stinge o clipă, ca un neon, și arcul se vede alb
    const mare = arce.find((a) => a.gros > 0.7);
    if (mare && mare.t < 0.3 && nivel > 0.002) {
      ctx.fillStyle = cul(intre(c.umbra, [0, 0, 0], 0.35), 0.72 * (1 - mare.t / 0.3));
      traseaza(ctx, fata);
      ctx.fill();
    }
    for (const a of arce) {
      const viu = Math.min(1, 1.6 * (1 - a.t / a.tine));
      linia(a.p);
      ctx.shadowColor = cul(intre(c.acc, ALB, 0.15), viu);
      ctx.strokeStyle = cul(ALB, viu);
      ctx.lineWidth = 0.17 * a.gros + 0.04;
      for (const b of [1.5, 0.5]) {
        ctx.shadowBlur = b * (0.4 + 0.6 * a.gros) * z;
        ctx.stroke();
      }
      if (a.ram.length) {
        linia(a.ram);
        ctx.lineWidth = 0.09;
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    // luciul alunecă puțin când înclini
    ctx.globalAlpha = 0.85;
    strat(3, gx * 0.55 * z, gx * 0.4 * z);
    ctx.restore();
    ctx.globalAlpha = 1;
    inSticla();
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = "rgba(255,255,255,.26)";
    ctx.stroke(drum);
  };

  const cadru = (dt: number) => {
    if (dt) misca(dt);
    else if (linistit) {
      l.nivel = plin;
      pas(l, 0, 0, 1, plin);
    }
    deseneaza();
    const n = Math.round((linistit ? plin : Math.abs(l.nivel - plin) < 0.004 ? plin : l.nivel) * 100);
    if (n !== procent) laProcent?.((procent = n));
  };

  // ---- când merge: doar cât se vede ----
  let raf = 0, ultim = 0, merge = false, vazut = false, pauza = false;
  const ruleaza = (acum: number) => {
    raf = requestAnimationFrame(ruleaza);
    const dt = ultim ? Math.min(0.05, (acum - ultim) / 1000) : 1 / 60;
    ultim = acum;
    cadru(dt);
  };
  const verifica = () => {
    const da = !linistit && vazut && !pauza && document.visibilityState === "visible";
    if (da === merge) return;
    merge = da;
    ultim = 0;
    if (da) raf = requestAnimationFrame(ruleaza);
    else cancelAnimationFrame(raf);
  };
  const io = new IntersectionObserver(([e]) => {
    vazut = e.isIntersecting;
    verifica();
  });
  const ro = new ResizeObserver(masoara);
  const tema = () => {
    c = culori(ctx, hexTema());
    deseneazaStraturi();
    if (!merge) cadru(0);
  };

  // ---- înclinarea ----
  const inclina = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null) return;
    const b = (e.beta * Math.PI) / 180, g = (e.gamma * Math.PI) / 180;
    // încotro e josul pe telefonul ținut drept, apoi rotit dacă ecranul s-a întors
    const x = Math.sin(g) * Math.cos(b), y = Math.sin(b);
    const u = ((screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0) * Math.PI) / 180;
    sx = x * Math.cos(u) + y * Math.sin(u);
    sy = y * Math.cos(u) - x * Math.sin(u);
    senzor = performance.now();
  };
  const misaMouse = (e: PointerEvent) => {
    if (e.pointerType === "mouse") mouse = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
  };
  const cere = typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;

  let cerut = false, oprit = false;
  const atins = (e: MouseEvent) => {
    if (linistit) return;
    // iPhone dă înclinarea doar dacă o ceri dintr-o atingere
    if (cere && senzor < 0 && !cerut) {
      cerut = true;
      void cere.call(DeviceOrientationEvent).then(
        (r) => {
          if (r !== "granted" || oprit) return;
          window.removeEventListener("deviceorientation", inclina);
          window.addEventListener("deviceorientation", inclina);
        },
        () => {},
      );
    }
    const r = sticla.getBoundingClientRect();
    const x = ((e.clientX - r.left) * dpr - ox) / (k * dpr), y = ((e.clientY - r.top) * dpr - oy) / (k * dpr);
    const dx = Math.sin(l.unghi), dy = Math.cos(l.unghi);
    const q = (x - CX) * dy - (y - CY) * dx;
    atinge(l, q < 0 ? 1 : -1);
    fulger = 1;
    const un = la(-0.4, 0.4), a = coarda(x, y, dy * Math.cos(un) - dx * Math.sin(un), -dx * Math.cos(un) - dy * Math.sin(un));
    if (a) arc(a, 0.42, Math.min(1.5, 0.25 * Math.hypot(a[2] - a[0], a[3] - a[1])), 1);
    if (l.nivel > 0.02 && l.nivel < 0.97)
      for (let i = 0; i < 7; i++) {
        const s = Math.max(-5, Math.min(5, q)) + la(-1.8, 1.8), v = la(7, 13), lat = la(-3.5, 3.5);
        stropi.push({ x: CX + dx * l.h + dy * s, y: CY + dy * l.h - dx * s, vx: -dx * v + dy * lat, vy: -dy * v - dx * lat, r: la(0.1, 0.26), t: 0, tine: 1.4, cade: true });
      }
  };

  masoara();
  io.observe(cutie);
  ro.observe(cutie);
  window.addEventListener("fulger-tema", tema);
  if (!linistit) {
    document.addEventListener("visibilitychange", verifica);
    window.addEventListener("pointermove", misaMouse);
    cutie.addEventListener("click", atins);
    window.addEventListener("deviceorientation", inclina);
  }
  return {
    plin: (n: number) => {
      plin = n;
      if (linistit) cadru(0);
    },
    pauza: (p: boolean) => {
      pauza = p;
      verifica();
    },
    opreste: () => {
      oprit = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("fulger-tema", tema);
      document.removeEventListener("visibilitychange", verifica);
      window.removeEventListener("pointermove", misaMouse);
      window.removeEventListener("deviceorientation", inclina);
      cutie.removeEventListener("click", atins);
    },
  };
}

/** `plin`: cât a mai rămas (0–1). `laProcent`: numărul de lângă sticlă, cât se golește. `pauza`: nu desenează (e ceva deasupra). */
export function FulgerLichid({ plin, className, laProcent, pauza = false }: { plin: number; className?: string; laProcent?: (n: number) => void; pauza?: boolean }) {
  const cutie = useRef<HTMLDivElement>(null);
  const sticla = useRef<HTMLCanvasElement>(null);
  const halou = useRef<HTMLCanvasElement>(null);
  const acum = useRef({ plin, laProcent });
  const motor = useRef<ReturnType<typeof porneste> | null>(null);
  useEffect(() => {
    acum.current = { plin, laProcent };
    motor.current?.plin(plin);
  }, [plin, laProcent]);
  useEffect(() => {
    if (!cutie.current || !sticla.current || !halou.current) return;
    const linistit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = porneste(cutie.current, sticla.current, halou.current, linistit, acum.current.plin, (n) => acum.current.laProcent?.(n));
    motor.current = m;
    return () => {
      motor.current = null;
      m.opreste();
    };
  }, []);
  useEffect(() => motor.current?.pauza(pauza), [pauza]);
  return (
    <div ref={cutie} aria-hidden className={`relative cursor-pointer ${className ?? ""}`} style={{ aspectRatio: `${LAT} / ${INALT}` }}>
      <canvas ref={halou} className="pointer-events-none absolute max-w-none mix-blend-screen" />
      <canvas ref={sticla} className="absolute inset-0 size-full" />
    </div>
  );
}
