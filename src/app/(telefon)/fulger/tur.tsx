"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { sunetTrasnet } from "./sunete";

/** Turul se arată o singură dată pe cont nou; `?tur` în adresă îl pornește oricând. */
export const TUR_KEY = "fulger-tur-vazut";

type Rect = { x: number; y: number; w: number; h: number; r: number };
type Canal = { main: string; A: string[]; B: string[]; x0: number };
type Lovitura = { id: number; canal: Canal; x: number; y: number };

type Pas = {
  /** Unde cade trăsnetul. */
  find: () => HTMLElement | null;
  text: string;
  /** Când ținta lipsește (de ex. Chogni e oprit și rândurile nu se văd). */
  alt?: { find: () => HTMLElement | null; text: string };
  /** Omul apasă chiar pe țintă ca să meargă mai departe. */
  apasa?: boolean;
  /** Ce se deschide înainte (meniul, panoul); întoarce cât să aștepte, în ms. */
  before?: () => number;
};

const vizibil = (el: Element): el is HTMLElement => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
/** Ultimul element vizibil (meniul din stânga stă după cel fix din pagină). */
const gaseste = (sel: string) => Array.from(document.querySelectorAll(sel)).filter(vizibil).at(-1) ?? null;

const masoara = (el: HTMLElement): Rect => {
  const b = el.getBoundingClientRect();
  const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12, Math.min(b.width, b.height) / 2);
  return { x: b.left - 4, y: b.top - 4, w: b.width + 8, h: b.height + 8, r: r + 4 };
};

// ---------- trăsnetul: canal natural (deplasarea mijlocului) ----------
type Pt = [number, number];
function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function md(a: Pt, b: Pt, d: number, depth: number, r: () => number): Pt[] {
  if (!depth) return [a, b];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const off = (r() * 2 - 1) * d, along = (r() * 2 - 1) * d * 0.25;
  const m: Pt = [(a[0] + b[0]) / 2 - (dy / len) * off + (dx / len) * along, (a[1] + b[1]) / 2 + (dx / len) * off + (dy / len) * along];
  return md(a, m, d * 0.56, depth - 1, r).concat(md(m, b, d * 0.56, depth - 1, r).slice(1));
}
const pth = (pts: Pt[]) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");

function canal(x1: number, y1: number, vw: number): Canal {
  const r = rnd((Math.random() * 1e9) | 0);
  const side = r() < 0.5 ? -1 : 1;
  // sus, lângă antet, vine aproape drept; mai jos vine din lateral
  const dev = y1 < 120 ? 20 + r() * 40 : 60 + r() * 110;
  const x0 = Math.max(16, Math.min(vw - 16, x1 + side * dev));
  const y0 = -40;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const main = md([x0, y0], [x1, y1], len * 0.2, 7, r);
  const br = (k: number) => {
    const out: Pt[][] = [];
    for (let i = 0; i < k; i++) {
      const idx = 2 + Math.floor(r() * (main.length * 0.72));
      const p = main[idx], q = main[Math.min(idx + 6, main.length - 1)];
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.6);
      const bl = len * (0.1 + r() * 0.22);
      const pts = md(p, [p[0] + Math.cos(ang) * bl, p[1] + Math.sin(ang) * bl], bl * 0.28, 5, r);
      out.push(pts);
      if (r() < 0.45) {
        const pp = pts[Math.floor(pts.length * (0.3 + r() * 0.4))];
        const a2 = ang + (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.5), l2 = bl * (0.3 + r() * 0.3);
        out.push(md(pp, [pp[0] + Math.cos(a2) * l2, pp[1] + Math.sin(a2) * l2], l2 * 0.3, 4, r));
      }
    }
    return out.map(pth);
  };
  return { main: pth(main), A: br(3), B: br(3), x0 };
}

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
/** Cât durează „liderul” (canalul slab) până lovește. */
const LIDER = 200;

const CSS = `
@keyframes tur-lider{0%{stroke-dashoffset:1;opacity:.6}95%{stroke-dashoffset:0;opacity:.6}100%{stroke-dashoffset:0;opacity:0}}
@keyframes tur-canal{0%{opacity:1}8%{opacity:.22}15%{opacity:1}23%{opacity:.12}37%{opacity:.85}50%{opacity:.45}100%{opacity:0}}
@keyframes tur-ramA{0%{opacity:1}60%{opacity:.15}100%{opacity:0}}
@keyframes tur-ramB{0%{opacity:0}2%{opacity:.95}13%{opacity:.1}31%{opacity:.75}100%{opacity:0}}
@keyframes tur-cer{0%{opacity:.5}12%{opacity:.06}21%{opacity:.36}33%{opacity:.04}52%{opacity:.22}100%{opacity:0}}
@keyframes tur-bloom{0%{opacity:1;transform:scale(1)}21%{opacity:.55;transform:scale(1.15)}100%{opacity:0;transform:scale(1.3)}}
@keyframes tur-cald{0%{opacity:0;transform:scale(1.5)}4%{opacity:1;transform:scale(1.35)}35%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.9)}}
@keyframes tur-in{from{opacity:0;transform:translateY(6px) scale(.98)}to{opacity:1;transform:none}}
@keyframes tur-fade{from{opacity:0}to{opacity:1}}
@keyframes tur-cuv{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
@keyframes tur-puls{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--fg-acc) 55%,transparent)}70%,100%{box-shadow:0 0 0 12px color-mix(in srgb,var(--fg-acc) 0%,transparent)}}
@keyframes tur-insigna{0%{opacity:0;transform:scale(.4)}100%{opacity:1;transform:none}}
.tur-a{animation-fill-mode:both;animation-timing-function:linear}
@media (prefers-reduced-motion: reduce){.tur-a{animation:none!important}.tur-fulg{display:none}}
`;

/** Bucăți de text: <b>…</b> = cuvinte aprinse. */
function Cuvinte({ text, delay }: { text: string; delay: number }) {
  const out: ReactNode[] = [];
  let i = 0;
  text.split(/(<b>.*?<\/b>)/).forEach((seg) => {
    if (!seg) return;
    const b = seg.startsWith("<b>");
    seg
      .replace(/<\/?b>/g, "")
      .split(/(\s+)/)
      .forEach((w) => {
        if (!w) return;
        if (/^\s+$/.test(w)) return void out.push(w);
        out.push(
          <span key={i} className="tur-a inline-block" style={{ animation: `tur-cuv .16s ${delay + i * 70}ms both`, ...(b ? { color: "var(--fg-acc)", fontWeight: 600 } : {}) }}>
            {w}
          </span>,
        );
        i++;
      });
  });
  return <>{out}</>;
}

/** Trăsnetul care cade pe o țintă, cu fulgerul care se naște din el. */
function Trasnet({ l, vw, vh }: { l: Lovitura; vw: number; vh: number }) {
  const g = (d: string, w: number, col: string, op: number, blur: number, k: string) => (
    <path key={k} d={d} stroke={col} strokeWidth={w} opacity={op} style={blur ? { filter: `blur(${blur}px)` } : undefined} />
  );
  const strat = (ds: string[], wg: number, wm: number, wc: number) =>
    ds.flatMap((d, i) => [g(d, wg, "var(--fg-acc)", 0.55, wg * 0.6, `g${i}`), g(d, wm, "var(--fg-acc)", 0.9, 0.6, `m${i}`), g(d, wc, "#FBFFF0", 1, 0, `c${i}`)]);
  const t = (name: string, ms: number, delay = LIDER): CSSProperties => ({ animation: `${name} ${ms}ms ${delay}ms both`, opacity: 0 });
  return (
    <div key={l.id} className="tur-fulg pointer-events-none absolute inset-0">
      <div
        className="tur-a absolute inset-0"
        style={{ ...t("tur-cer", 420), background: `radial-gradient(ellipse 120% 70% at ${((l.canal.x0 / vw) * 100).toFixed(0)}% 0%, rgba(244,255,222,.85), color-mix(in srgb,var(--fg-acc) 18%,transparent) 50%, transparent 85%)` }}
      />
      <svg width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} className="absolute inset-0 overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path pathLength={1} d={l.canal.main} stroke="var(--fg-acc)" strokeWidth={1.1} strokeDasharray="1 1" className="tur-a" style={{ animation: `tur-lider ${LIDER}ms both` }} />
        <g className="tur-a" style={t("tur-canal", 600)}>{strat([l.canal.main], 12, 3.4, 1.5)}</g>
        <g className="tur-a" style={t("tur-ramA", 80)}>{strat(l.canal.A, 6, 1.8, 0.8)}</g>
        <g className="tur-a" style={t("tur-ramB", 450, LIDER + 80)}>{strat(l.canal.B, 6, 1.8, 0.8)}</g>
      </svg>
      <div
        className="tur-a absolute size-[120px] rounded-full"
        style={{ ...t("tur-bloom", 1400), left: l.x - 60, top: l.y - 60, background: "radial-gradient(circle, rgba(250,255,236,.95) 0, color-mix(in srgb,var(--fg-acc) 45%,transparent) 22%, transparent 62%)" }}
      />
      <svg width="30" height="30" viewBox="0 0 24 24" className="tur-a absolute" style={{ ...t("tur-cald", 900), left: l.x - 15, top: l.y - 15, filter: "drop-shadow(0 0 6px #fff) drop-shadow(0 0 16px var(--fg-acc))" }} aria-hidden>
        <path d={BOLT} fill="#FDFFF5" />
      </svg>
    </div>
  );
}

export function Tur(props: {
  /** Deschide sau închide meniul din stânga (pe telefon). */
  onMenu: (open: boolean) => void;
  /** Deschide sau închide panoul Chogni. Turul nu schimbă nicio setare. */
  onChogni: (open: boolean) => void;
  onDone: () => void;
  /** Pornit din Setări: fără întrebarea de la început. */
  direct?: boolean;
}) {
  const { onMenu, onChogni, onDone } = props;
  const [vp, setVp] = useState({ w: 0, h: 0 });
  /** -1 = întrebarea de la început; PASI.length = finalul. */
  const [pas, setPas] = useState(props.direct ? 0 : -1);
  const [rect, setRect] = useState<Rect | null>(null);
  const [text, setText] = useState("");
  const [lov, setLov] = useState<Lovitura | null>(null);
  /** Bula apare după ce lovește trăsnetul. */
  const [gata, setGata] = useState(false);
  const tinta = useRef<HTMLElement | null>(null);
  const nr = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const calm = useRef(false);

  const butonMeniu = () => gaseste('button[aria-label="Meniu"]');
  const PASI: Pas[] = [
    { find: () => butonMeniu() ?? gaseste('nav[aria-label="Meniu"]'), text: "De aici îți deschizi o <b>conversație nouă</b> și le găsești pe cele vechi." },
    { find: () => gaseste('textarea[aria-label="Mesaj"]'), text: "Aici îmi <b>scrii.</b> Cu butonul din stânga îmi trimiți și o poză." },
    { find: () => gaseste('button[aria-label="Sună-l pe Fulger"]'), text: "Aici mă <b>suni.</b> Vorbim ca la telefon, cu vocea." },
    {
      before: () => {
        if (!butonMeniu()) return 0;
        onMenu(true);
        return 450;
      },
      find: () => gaseste('[data-tur="chogni"]'),
      text: "Acum e rândul tău: <b>apasă pe Chogni.</b>",
      apasa: true,
    },
    {
      before: () => {
        onChogni(true);
        return 550;
      },
      find: () => gaseste('button[aria-label="Chogni pornit"]'),
      text: "Ăsta e întrerupătorul. <b>Pornit,</b> Chogni e treaz și îți scrie singur când are ceva util. <b>Oprit,</b> doarme.",
    },
    {
      find: () => gaseste('[data-tur="suna"]'),
      text: "Dacă vrei, <b>te sună el.</b> Doar când contează, între 9 și 21, cel mult o dată pe zi.",
      alt: { find: () => gaseste('[data-tur="chogni-card"]'), text: "Tot de aici îi dai voie să <b>te sune.</b> Doar când contează, între 9 și 21, cel mult o dată pe zi." },
    },
    {
      find: () => gaseste('[data-tur="cand"]'),
      text: "Alegi <b>când se trezește:</b> la o oră fixă sau din câte în câte ore. Noaptea doarme.",
      alt: { find: () => gaseste('[data-tur="chogni-card"]'), text: "Când îl pornești, alegi <b>când se trezește:</b> la o oră fixă sau din câte în câte ore. Noaptea doarme." },
    },
  ];
  const N = PASI.length;

  const lovește = useCallback((el: HTMLElement) => {
    const r = masoara(el);
    const vw = window.innerWidth;
    const x = r.x + r.w / 2, y = r.y + Math.min(r.h / 2, 60);
    setGata(false);
    if (calm.current) {
      setRect(r);
      setGata(true);
      return;
    }
    setLov({ id: ++nr.current, canal: canal(x, y, vw), x, y });
    later(() => {
      sunetTrasnet();
      setRect(r);
    }, LIDER);
    later(() => setGata(true), LIDER + 420);
  }, []);

  // pornește pasul: deschide ce trebuie, găsește ținta, aduce-o în ecran, apoi trăsnește
  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setGata(false);
    const p: Pas | null = pas >= 0 && pas < N ? PASI[pas] : null;
    const wait = p?.before?.() ?? (pas === N ? (onChogni(false), onMenu(false), 450) : 0);
    later(() => {
      let el: HTMLElement | null;
      let t = "";
      if (p) {
        el = p.find();
        t = p.text;
        if (!el && p.alt) {
          el = p.alt.find();
          t = p.alt.text;
        }
        // ținta nu e (meniul nu s-a deschis, panoul lipsește): sari peste pas
        if (!el) return setPas((x) => x + 1);
      } else el = gaseste('[data-tur="fulger"]');
      tinta.current = el;
      setText(t);
      if (!el) {
        setRect(null);
        setGata(true);
        return;
      }
      const b = el.getBoundingClientRect();
      const afara = b.top < 60 || b.bottom > window.innerHeight - 20;
      if (afara) el.scrollIntoView({ block: "center", behavior: calm.current ? "auto" : "smooth" });
      later(() => (pas === -1 ? (setRect(masoara(el)), setGata(true)) : lovește(el)), afara ? 380 : 0);
    }, wait);
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pas]);

  useEffect(() => {
    calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      if (tinta.current && vizibil(tinta.current)) setRect(masoara(tinta.current));
    };
    size();
    window.addEventListener("resize", size);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && inchide();
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("resize", size);
      window.removeEventListener("keydown", esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inchide = () => {
    timers.current.forEach(clearTimeout);
    onMenu(false);
    onChogni(false);
    onDone();
  };
  const next = () => setPas((x) => x + 1);

  const { w: vw, h: vh } = vp;
  if (!vw) return null;

  // ---------- bula: sub țintă dacă încape, altfel deasupra; lângă ținte foarte înalte ----------
  const bw = Math.min(340, vw - 24);
  let pos: CSSProperties = { left: (vw - bw) / 2, bottom: 24 };
  let sageata: { side: "top" | "bottom"; x: number } | null = null;
  if (rect) {
    const cx = rect.x + rect.w / 2;
    const left = Math.max(12, Math.min(vw - bw - 12, cx - bw / 2));
    const ax = Math.max(18, Math.min(bw - 30, cx - left - 6));
    if (rect.h > vh * 0.45) {
      pos = rect.x + rect.w + 14 + bw < vw ? { left: rect.x + rect.w + 14, top: Math.max(16, rect.y + 40) } : { left, bottom: 24 };
    } else if (rect.y + rect.h + 14 + 190 < vh) {
      pos = { left, top: rect.y + rect.h + 14 };
      sageata = { side: "top", x: ax };
    } else {
      pos = { left, bottom: vh - rect.y + 14 };
      sageata = { side: "bottom", x: ax };
    }
  }

  const cardCls = "absolute rounded-[20px] border border-[color:var(--fg-acc)]/35 bg-[#171716] text-[#F4F4F1] shadow-[0_18px_40px_rgba(0,0,0,.5)]";
  const btnCls = "tur-a min-h-10 rounded-full bg-[color:var(--fg-acc)] px-4 text-[14px] font-semibold whitespace-nowrap text-[#0E0E0D]";
  const pasCurent = pas >= 0 && pas < N ? PASI[pas] : null;
  const cuvinte = text.replace(/<\/?b>/g, "").split(/\s+/).filter(Boolean).length;
  const dupaText = 300 + cuvinte * 70;

  return (
    <div className="fixed inset-0 z-[70] font-sans" role="dialog" aria-modal="true" aria-label="Turul Fulger">
      <style>{CSS}</style>
      {/* gaura luminată: tot restul ecranului e întunecat */}
      <div
        className="pointer-events-none absolute transition-[left,top,width,height,border-radius] duration-300 ease-out"
        style={
          rect
            ? { left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r, boxShadow: "0 0 0 200vmax rgba(6,6,5,.74)" }
            : { left: vw / 2, top: vh / 2, width: 0, height: 0, boxShadow: "0 0 0 200vmax rgba(6,6,5,.74)" }
        }
      />
      {rect && gata && pas >= 0 && pas < N && (
        <div
          key={`inel${pas}`}
          className="tur-a pointer-events-none absolute border-2 border-[color:var(--fg-acc)]"
          style={{ left: rect.x - 4, top: rect.y - 4, width: rect.w + 8, height: rect.h + 8, borderRadius: rect.r + 4, boxShadow: "0 0 24px color-mix(in srgb,var(--fg-acc) 45%,transparent)", animation: "tur-fade .25s both" }}
        >
          {/* fulgerul născut din trăsnet rămâne pe colțul țintei */}
          <svg width="18" height="18" viewBox="0 0 24 24" className="tur-a absolute -top-[11px] -right-[11px]" style={{ animation: "tur-insigna .3s both", filter: "drop-shadow(0 0 6px var(--fg-acc))" }} aria-hidden>
            <path d={BOLT} fill="var(--fg-acc)" />
          </svg>
        </div>
      )}
      {lov && <Trasnet l={lov} vw={vw} vh={vh} />}

      {/* pe Chogni apasă omul */}
      {pasCurent?.apasa && rect && gata && <button type="button" aria-label="Chogni" onClick={next} className="absolute" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r }} />}

      {pas === -1 && gata && (
        <div className={`${cardCls} tur-a p-4 pb-3.5 text-center`} style={{ ...pos, width: Math.min(260, vw - 24), left: (vw - Math.min(260, vw - 24)) / 2, animation: "tur-in .35s both" }}>
          <p className="text-[16px] leading-snug">Vrei să vezi ce pot să fac?</p>
          <div className="mt-3 flex gap-2">
            <button type="button" autoFocus onClick={next} className={`${btnCls} flex-1`} style={{ animation: "tur-puls 1.6s 1s infinite" }}>
              Da, arată-mi
            </button>
            <button type="button" onClick={inchide} className="min-h-10 flex-1 rounded-full border border-[#2A2A28] text-[14px] text-[#CFCFC8]">
              Nu acum
            </button>
          </div>
        </div>
      )}

      {pasCurent && gata && (
        <div key={`bula${pas}`} className={`${cardCls} tur-a p-4 pb-3.5`} style={{ ...pos, width: bw, animation: "tur-in .3s both" }} aria-live="polite">
          {sageata && (
            <span
              className="absolute size-3 rotate-45 bg-[#171716]"
              style={{
                left: sageata.x,
                ...(sageata.side === "top" ? { top: -7 } : { bottom: -7 }),
                borderColor: "color-mix(in srgb,var(--fg-acc) 35%,transparent)",
                borderStyle: "solid",
                borderWidth: sageata.side === "top" ? "1px 0 0 1px" : "0 1px 1px 0",
              }}
            />
          )}
          <p className="text-[16px] leading-[1.42]">
            <Cuvinte text={text} delay={300} />
          </p>
          <div className="tur-a mt-3.5 flex items-center justify-between gap-3" style={{ animation: `tur-fade .3s ${dupaText}ms both` }}>
            <span className="flex gap-1.5" aria-label={`Pasul ${pas + 1} din ${N}`}>
              {PASI.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full ${i === pas ? "w-4 bg-[color:var(--fg-acc)]" : "w-1.5 bg-[#3A3A37]"}`} />
              ))}
            </span>
            <span className="flex items-center gap-3.5">
              <button type="button" onClick={inchide} className="min-h-10 text-[14px] whitespace-nowrap text-[#8A8A83]">
                Sari peste
              </button>
              {pasCurent.apasa ? (
                <span className="text-[13px] font-medium text-[color:var(--fg-acc)]">Apasă pe Chogni</span>
              ) : (
                <button type="button" autoFocus onClick={next} className={btnCls} style={{ animation: `tur-puls 1.6s ${dupaText + 900}ms infinite` }}>
                  {pas === N - 1 ? "Gata" : "Mai departe"}
                </button>
              )}
            </span>
          </div>
        </div>
      )}

      {pas === N && gata && (
        <div className={`${cardCls} tur-a p-4 text-center`} style={{ width: Math.min(300, vw - 24), left: (vw - Math.min(300, vw - 24)) / 2, ...(rect && rect.y + rect.h + 200 < vh ? { top: rect.y + rect.h + 24 } : { bottom: 32 }), animation: "tur-in .4s both" }}>
          <p className="text-[16px] leading-[1.38]">
            <Cuvinte text="Asta e tot. Le găsești oricând în <b>meniu.</b>" delay={250} />
          </p>
          <button type="button" autoFocus onClick={inchide} className={`${btnCls} mx-auto mt-3.5 block w-[140px]`} style={{ animation: "tur-puls 1.6s 1.4s infinite" }}>
            Încep
          </button>
        </div>
      )}
    </div>
  );
}
