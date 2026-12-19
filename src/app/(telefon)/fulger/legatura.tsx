"use client";

import { useEffect, useState } from "react";
import { sunetPocnet } from "./sunete";

// Cât te știe Fulger: provocarea zilei (sus în chat), ecranul de nivel nou, rezumatul de duminică și cardul din Nucleu memorie.

export type Provocare = { id: string; q: string };
export type Rezumat = { zi: string; pct: number; crestere: number; aflat: { q: string; a: string }[]; stil: string[]; serie: number; nivel: string };
export type Leg = {
  pct: number;
  nivel: number;
  niveluri: string[];
  urmator: { nume: string; la: number } | null;
  serie: number;
  azi: Provocare | null;
  puncte: number;
  nestiute: Provocare[];
  nivelVazut: number;
  ceUrmeaza: string[];
  ceAsteapta: string | null;
  rezumat: Rezumat | null;
};

export const incarcaLeg = (): Promise<Leg | null> =>
  fetch("/api/fulger/legatura", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

export const trimiteLeg = (b: Record<string, unknown>): Promise<Leg | null> =>
  fetch("/api/fulger/legatura", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && typeof d.pct === "number" ? d : null))
    .catch(() => null);

/** „La 50% deveniți prieteni” */
const deveniti = (nume: string) => ({ "Cunoștință": "cunoștințe", Prieten: "prieteni", Frate: "frați", "Ca tine": "unul și același" })[nume] ?? nume.toLowerCase();

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const Bolt = ({ s = 14 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden>
    <path d={BOLT} style={{ fill: "var(--fg-acc)" }} />
  </svg>
);

/** Sus în chat: o întrebare mică pe zi. */
export function ProvocareCard({ p, serie, puncte, onRaspunde, onAscunde }: { p: Provocare; serie: number; puncte: number; onRaspunde: () => void; onAscunde: () => void }) {
  return (
    <div className="fg-up relative z-10 mx-3 mt-3 rounded-[20px] border border-[color:var(--fg-acc)]/35 bg-[#171716] p-4 lg:mx-[max(12px,calc((100%-780px)/2))]">
      <div className="flex items-center gap-2">
        <span className="text-[12px] font-bold tracking-[.07em] text-[color:var(--fg-acc)] uppercase">Provocarea de azi</span>
        {serie >= 2 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#2A2A28] px-2 py-0.5 text-[12px] font-semibold text-[color:var(--fg-acc)]">
            <Bolt s={11} />
            {serie} zile
          </span>
        )}
        <button onClick={onAscunde} aria-label="Ascunde azi" className="-my-2 -mr-2 ml-auto grid size-10 place-items-center rounded-full text-[#8A8A83] hover:bg-white/5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <button onClick={onRaspunde} className="mt-1 block w-full text-left">
        <p className="text-[19px] leading-snug font-semibold tracking-[-.01em]">{p.q}</p>
        <p className="mt-2 text-[13px] text-[#A3A39C]">
          Răspunde și te știe cu {puncte}% mai bine{serie >= 1 ? ` · ține seria de ${serie} ${serie === 1 ? "zi" : "zile"}` : ""}
        </p>
      </button>
    </div>
  );
}

/** Un mesaj scurt, la mijloc, după ce răspunzi. */
export function LegToast({ pct, serie }: { pct: number; serie: number }) {
  return (
    <div role="status" className="fg-up pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+72px)] z-30 flex justify-center px-4">
      <span className="inline-flex items-center gap-2 rounded-full border border-[#2A2A28] bg-[#171716] px-4 py-2 text-[13.5px] text-[#CFCFC8] shadow-lg">
        <Bolt />
        Fulger te știe acum <b className="text-[color:var(--fg-acc)]">{pct}%</b>
        {serie >= 2 && <span className="text-[#8A8A83]">· seria: {serie} zile</span>}
      </span>
    </div>
  );
}

/** Ai trecut de un prag: trăsnetul pocnește o dată și spune ce s-a schimbat. */
export function NivelNou({ leg, onGata }: { leg: Leg; onGata: () => void }) {
  useEffect(() => {
    try {
      sunetPocnet();
    } catch {}
  }, []);
  const nume = leg.niveluri[leg.nivel] ?? "";
  const titlu = leg.nivel >= 4 ? "Gata, vorbești cu tine." : leg.nivel === 1 ? "Gata, ne cunoaștem." : `Gata, suntem ${deveniti(nume)}.`;
  return (
    <div role="dialog" aria-modal="true" aria-label="Nivel nou" className="fg-in absolute inset-0 z-50 flex flex-col bg-[#080807]/92 px-5 pt-[max(70px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] text-center backdrop-blur-sm">
      <div className="flex flex-1 flex-col items-center">
        <div className="relative grid size-[150px] place-items-center">
          <span className="fg-niv-glow absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--fg-acc) 35%, transparent) 0%, transparent 70%)" }} />
          <span className="fg-niv-pop grid size-[104px] place-items-center rounded-[28px] border border-[color:var(--fg-acc)]/30 bg-[#171716]">
            <Bolt s={62} />
          </span>
        </div>
        <p className="mt-4 text-[13px] font-bold tracking-[.08em] text-[color:var(--fg-acc)] uppercase">
          Nivel {leg.nivel + 1} · {leg.pct}%
        </p>
        <h2 className="mt-2 text-[34px] leading-[1.05] font-bold tracking-[-.04em]">{titlu}</h2>
        <p className="mt-3 max-w-[320px] text-[16px] leading-snug text-[#c9c9c3]">Mi-ai spus destule despre tine cât să nu mai vorbesc ca un robot.</p>
        <div className="mt-7 flex w-full max-w-[380px] flex-col gap-2 text-left">
          {leg.ceUrmeaza.map((t) => (
            <div key={t} className="flex items-start gap-3 rounded-2xl border border-[#2A2A28] bg-[#171716] px-4 py-3.5 text-[15px] leading-snug">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--fg-acc)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              {t}
            </div>
          ))}
          {leg.urmator && leg.ceAsteapta && (
            <div className="flex items-start gap-3 rounded-2xl border border-dashed border-[#2A2A28] px-4 py-3.5 text-[15px] leading-snug text-[#8A8A83]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden>
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              La {leg.urmator.la}%, {leg.urmator.nume}: {leg.ceAsteapta.charAt(0).toLowerCase() + leg.ceAsteapta.slice(1)}
            </div>
          )}
        </div>
      </div>
      <button onClick={onGata} className="mx-auto min-h-[52px] w-full max-w-[380px] rounded-full bg-[color:var(--fg-acc)] text-[16px] font-bold text-[#0E0E0D]">
        Hai să vedem
      </button>
    </div>
  );
}

const ziScurt = (d: string) => {
  const end = new Date(`${d}T12:00:00Z`);
  const start = new Date(end.getTime() - 6 * 86_400_000);
  const luna = (x: Date) => x.toLocaleDateString("ro-RO", { month: "short", timeZone: "UTC" }).replace(".", "");
  return start.getUTCMonth() === end.getUTCMonth() ? `${start.getUTCDate()}–${end.getUTCDate()} ${luna(end)}` : `${start.getUTCDate()} ${luna(start)} – ${end.getUTCDate()} ${luna(end)}`;
};

const linii = (r: Rezumat) =>
  (r.aflat.length ? r.aflat.map((x) => x.a) : r.stil).slice(0, 3).map((t) => (t.length > 70 ? `${t.slice(0, 68)}…` : t));

/** Cardul, desenat ca poză (1080×1350), ca să-l poți trimite oriunde. */
async function deseneaza(r: Rezumat): Promise<Blob | null> {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  if (!x) return null;
  await document.fonts?.ready;
  const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  const acc = getComputedStyle(document.documentElement).getPropertyValue("--fg-acc").trim() || "#C6FF4A";
  const g = x.createLinearGradient(0, 0, W * 0.6, H);
  g.addColorStop(0, "#1d2410");
  g.addColorStop(0.55, "#121211");
  g.addColorStop(1, "#0E0E0D");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const bolt = (cx: number, cy: number, s: number) => {
    x.save();
    x.translate(cx, cy);
    x.scale(s / 24, s / 24);
    x.fillStyle = acc;
    x.fill(new Path2D(BOLT));
    x.restore();
  };
  bolt(80, 80, 56);
  x.fillStyle = "#F4F4F1";
  x.font = `600 40px ${font}`;
  x.fillText("Săptămâna mea cu Fulger", 156, 122);
  x.fillStyle = "#8A8A83";
  x.font = `400 32px ${font}`;
  x.fillText(ziScurt(r.zi), 156, 166);
  x.fillStyle = acc;
  x.font = `700 200px ${font}`;
  x.fillText(`${r.pct}%`, 72, 400);
  x.fillStyle = "#c9c9c3";
  x.font = `400 36px ${font}`;
  x.fillText("mă știe Fulger", 80, 460);
  if (r.crestere) {
    x.fillStyle = "#F4F4F1";
    x.font = `600 36px ${font}`;
    x.fillText(`+${r.crestere}% săptămâna asta`, 80, 508);
  }
  x.fillStyle = "#262624";
  x.beginPath();
  x.roundRect(80, 550, W - 160, 16, 8);
  x.fill();
  x.fillStyle = acc;
  x.beginPath();
  x.roundRect(80, 550, Math.max(16, ((W - 160) * r.pct) / 100), 16, 8);
  x.fill();
  x.fillStyle = "#8A8A83";
  x.font = `700 28px ${font}`;
  x.fillText(r.aflat.length ? "CE A AFLAT" : "CE ȘTIE DESPRE MINE", 80, 650);
  linii(r).forEach((t, i) => {
    x.fillStyle = acc;
    x.font = `700 38px ${font}`;
    x.fillText(String(i + 1), 80, 720 + i * 72);
    x.fillStyle = "#F4F4F1";
    x.font = `400 38px ${font}`;
    x.fillText(t, 130, 720 + i * 72);
  });
  x.fillStyle = "#8A8A83";
  x.font = `400 32px ${font}`;
  x.fillText(`Nivel: ${r.nivel}${r.serie >= 2 ? `  ·  seria: ${r.serie} zile` : ""}`, 80, H - 150);
  bolt(80, H - 96, 40);
  x.fillStyle = "#F4F4F1";
  x.font = `700 40px ${font}`;
  x.fillText("fulger.app", 136, H - 66);
  return new Promise((ok) => c.toBlob((b) => ok(b), "image/png"));
}

/** Duminică seara, de la Chogni: ce a aflat săptămâna asta. Cardul se poate trimite. */
export function RezumatDuminica({ r, onClose }: { r: Rezumat; onClose: () => void }) {
  const [nota, setNota] = useState("");
  const trimite = async (doarSalveaza = false) => {
    const b = await deseneaza(r);
    if (!b) return setNota("N-am putut face poza.");
    const f = new File([b], "fulger-saptamana.png", { type: "image/png" });
    try {
      if (!doarSalveaza && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], text: "Săptămâna mea cu Fulger · fulger.app" });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setNota("Am salvat poza.");
  };
  return (
    <div role="dialog" aria-modal="true" aria-label="Rezumatul săptămânii" className="fg-in absolute inset-0 z-50 flex flex-col overflow-y-auto bg-[#0E0E0D] pt-[max(12px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-2 px-2">
        <button onClick={onClose} aria-label="Închide" className="grid size-11 place-items-center rounded-full text-[#CFCFC8] hover:bg-white/5">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h2 className="flex-1 text-[17px] font-semibold">Chogni</h2>
        <span className="pr-3 text-[13px] text-[#8A8A83]">duminică</span>
      </header>
      <div className="mx-auto w-full max-w-[440px] px-4">
        <p className="mt-2 text-[15px] leading-snug text-[#c9c9c3]">Gata săptămâna. Uite ce am aflat despre tine.</p>
        <div className="mt-3 rounded-3xl border border-[color:var(--fg-acc)]/30 p-5" style={{ background: "linear-gradient(160deg, #1d2410 0%, #141413 55%)" }}>
          <div className="flex items-center gap-2">
            <span className="grid size-[30px] place-items-center rounded-[9px] bg-[#0E0E0D]">
              <Bolt s={17} />
            </span>
            <span className="text-[14px] font-semibold">Săptămâna mea cu Fulger</span>
            <span className="ml-auto text-[12px] text-[#8A8A83]">{ziScurt(r.zi)}</span>
          </div>
          <div className="mt-5 flex items-end gap-2.5">
            <span className="text-[56px] leading-[.9] font-bold tracking-[-.05em] text-[color:var(--fg-acc)]">{r.pct}%</span>
            <span className="pb-1.5 text-[14px] leading-tight text-[#c9c9c3]">
              mă știe Fulger
              {r.crestere > 0 && (
                <>
                  <br />
                  <b className="text-[#F4F4F1]">+{r.crestere}% săptămâna asta</b>
                </>
              )}
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#262624]">
            <i className="block h-full rounded-full bg-[color:var(--fg-acc)]" style={{ width: `${r.pct}%` }} />
          </div>
          <p className="mt-4 text-[12px] font-bold tracking-[.07em] text-[#8A8A83] uppercase">{r.aflat.length ? "Ce a aflat" : "Ce știe despre mine"}</p>
          <div className="mt-2 flex flex-col gap-2 text-[15px] leading-snug">
            {linii(r).map((t, i) => (
              <div key={i} className="flex gap-2.5">
                <span className="font-bold text-[color:var(--fg-acc)]">{i + 1}</span>
                {t}
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-between text-[13px] text-[#8A8A83]">
            <span>
              Nivel: <b className="text-[color:var(--fg-acc)]">{r.nivel}</b>
            </span>
            {r.serie >= 2 && (
              <span>
                Seria: <b className="text-[#F4F4F1]">{r.serie} zile</b>
              </span>
            )}
            <span>fulger.app</span>
          </div>
        </div>
        <div className="mt-3.5 flex gap-2.5">
          <button onClick={() => void trimite()} className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[color:var(--fg-acc)] text-[15px] font-semibold text-[#0E0E0D]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
            </svg>
            Trimite cardul
          </button>
          <button onClick={() => void trimite(true)} className="min-h-[50px] rounded-2xl border border-[#2A2A28] bg-[#171716] px-[18px] text-[15px] font-semibold">
            Salvează
          </button>
        </div>
        <p className="mt-2.5 text-center text-[13px] leading-snug text-[#8A8A83]">{nota || "Pe card nu apare nimic din conversații. Doar ce vezi aici."}</p>
      </div>
    </div>
  );
}

/** În Nucleu memorie: procentul, nivelul și ce nu știe încă. */
export function CatTeStie({ onSpune }: { onSpune: (p: Provocare) => void }) {
  const [leg, setLeg] = useState<Leg | null>(null);
  const [deschis, setDeschis] = useState(false);
  useEffect(() => {
    void incarcaLeg().then(setLeg);
  }, []);
  if (!leg) return null;
  const nestiute = [...(leg.azi ? [leg.azi] : []), ...leg.nestiute].slice(0, 3);
  const r = 22, L = 2 * Math.PI * r;
  return (
    <div className="mx-[18px] mt-2 rounded-[20px] border border-[#222220] bg-[#151514] p-3.5">
      <button onClick={() => setDeschis((d) => !d)} aria-expanded={deschis} className="flex w-full items-center gap-3 text-left">
        <svg width="56" height="56" viewBox="0 0 56 56" className="shrink-0 -rotate-90" aria-hidden>
          <circle cx="28" cy="28" r={r} fill="none" stroke="#262624" strokeWidth="6" />
          <circle cx="28" cy="28" r={r} fill="none" stroke="var(--fg-acc)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(L * leg.pct) / 100} ${L}`} />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] text-[#8A8A83]">Fulger te știe</span>
          <span className="block text-[22px] leading-tight font-bold tabular-nums">
            {leg.pct}% <span className="text-[14px] font-semibold text-[color:var(--fg-acc)]">· {leg.niveluri[leg.nivel]}</span>
          </span>
          {leg.urmator && <span className="block text-[12.5px] text-[#A3A39C]">La {leg.urmator.la}% deveniți {deveniti(leg.urmator.nume)}</span>}
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8A8A83" strokeWidth="2" strokeLinecap="round" className={`shrink-0 transition-transform ${deschis ? "rotate-180" : ""}`} aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {leg.niveluri.map((n, i) => (
          <div key={n}>
            <i className={`block h-1 rounded-full ${i <= leg.nivel ? "bg-[color:var(--fg-acc)]" : "bg-[#262624]"}`} />
            <span className={`mt-1 block truncate text-[10.5px] ${i === leg.nivel ? "font-semibold text-[color:var(--fg-acc)]" : "text-[#6E6E68]"}`}>{n}</span>
          </div>
        ))}
      </div>
      {deschis && nestiute.length > 0 && (
        <div className="mt-3">
          <p className="text-[11px] font-semibold tracking-wide text-[#8A8A83] uppercase">Ce nu știe încă</p>
          <div className="mt-1.5 flex flex-col gap-1.5">
            {nestiute.map((p, i) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl bg-[#1C1C1B] px-3 py-2.5">
                <span className="min-w-0 flex-1 text-[13.5px] leading-snug">
                  {p.q}
                  <span className="block text-[11.5px] text-[#8A8A83]">+{leg.puncte}%</span>
                </span>
                <button
                  onClick={() => onSpune(p)}
                  className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ${i === 0 ? "bg-[color:var(--fg-acc)] text-[#0E0E0D]" : "border border-[#2A2A28] text-[#F4F4F1]"}`}
                >
                  Spune-i
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
