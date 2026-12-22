"use client";

// Demo-ul gratuit: turul în 3 pași (îmi scrii, mă suni, te sun eu) peste aplicația adevărată.
// Mesajele și apelurile sunt pe bune; serverul le numără.

import { useEffect, useState } from "react";
import { sunet, type Sunet } from "./sunete";

export type DemoInfo = { mesaje: number; apeluri: number; pas: number; max: { mesaje: number; apeluri: number } };

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const Bolt = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ fill: "var(--fg-acc)" }} aria-hidden>
    <path d={BOLT} />
  </svg>
);
const Ico = ({ d, size = 18 }: { d: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const CHAT = <path d="M4 5h16v11H8l-4 4z" />;
const PHONE = <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />;
const CLOCK = (
  <>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </>
);
const CHECK = <path d="M5 12.5 10 17 19 7" />;

/** Fundalul comun: ecran plin peste aplicație, cu intrare lină. */
function Ecran({ children, label, ton }: { children: React.ReactNode; label: string; ton?: Sunet }) {
  useEffect(() => {
    if (ton) sunet(ton);
  }, [ton]);
  return (
    <div className="fg-app visible fixed inset-0 z-40 flex justify-center bg-[#0B0B0A]/70 backdrop-blur-sm" role="dialog" aria-label={label}>
      <div className="fg-in relative flex h-full w-full max-w-[480px] flex-col overflow-y-auto bg-[#0E0E0D] px-6 pt-[max(48px,env(safe-area-inset-top))] pb-[max(26px,env(safe-area-inset-bottom))] text-[#F4F4F1]">
        {children}
      </div>
    </div>
  );
}

/** Apare pe rând, cu o mică întârziere (ca în mockup). */
function Pe({ i, children, className = "" }: { i: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`fg-up ${className}`} style={{ animationDelay: `${0.12 + i * 0.16}s` }}>
      {children}
    </div>
  );
}

function Semn() {
  return (
    <div className="mx-auto mb-1.5 grid size-[76px] place-items-center rounded-3xl border border-[color:color-mix(in_srgb,var(--fg-acc)_18%,#0E0E0D)] bg-[color:color-mix(in_srgb,var(--fg-acc)_5%,#0E0E0D)]" style={{ animation: "fg-demo-glow 2.4s ease-in-out infinite" }}>
      <Bolt />
    </div>
  );
}

function Pas({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] border border-[#2A2A28] bg-[#141413] px-3.5 py-3">
      <span className="grid size-[34px] shrink-0 place-items-center rounded-xl bg-[color:color-mix(in_srgb,var(--fg-acc)_10%,#0E0E0D)] text-[color:var(--fg-acc)]">
        <Ico d={icon} />
      </span>
      <span>
        <b className="block text-[15px] font-semibold">{title}</b>
        <span className="text-[12.5px] text-[#A3A39C]">{text}</span>
      </span>
    </div>
  );
}

const Buton = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button
    onClick={() => {
      sunet("pas");
      onClick();
    }}
    className="min-h-[52px] w-full rounded-full bg-[color:var(--fg-acc)] text-base font-bold text-[#0E0E0D]">
    {children}
  </button>
);

/** Începutul turului: „Îți arăt ce pot”. */
export function DemoStart({ onStart }: { onStart: () => void }) {
  return (
    <Ecran label="Demo Fulger" ton="intra">
      <div className="flex flex-1 flex-col gap-3.5 pt-6">
        <Pe i={0}>
          <Semn />
        </Pe>
        <Pe i={1}>
          <h1 className="text-center text-2xl font-bold tracking-tight">Îți arăt ce pot</h1>
        </Pe>
        <Pe i={2}>
          <p className="-mt-1 text-center text-[14.5px] leading-snug text-[#A3A39C]">Trei pași scurți, gratis. Durează cam 3 minute.</p>
        </Pe>
        <Pe i={3}>
          <Pas icon={CHAT} title="Scrie-mi" text="3 mesaje, vezi cum răspund" />
        </Pe>
        <Pe i={4}>
          <Pas icon={PHONE} title="Sună-mă" text="Vorbim pe bune, cu vocea mea" />
        </Pe>
        <Pe i={5}>
          <Pas icon={CLOCK} title="Te sun eu" text="Chogni: mă trezesc singur și te caut" />
        </Pe>
        <Pe i={6} className="mt-auto pt-4">
          <Buton onClick={onStart}>Începem</Buton>
        </Pe>
      </div>
    </Ecran>
  );
}

/** Bara de sus din demo: la ce pas e și ce mai are. */
export function DemoBar({ demo, onPlata }: { demo: DemoInfo; onPlata: () => void }) {
  const ramase = Math.max(0, demo.max.mesaje - demo.mesaje);
  const pas = Math.min(3, Math.max(1, demo.pas));
  const text =
    demo.pas >= 4
      ? "Demo terminat"
      : pas === 1
        ? ramase
          ? `Pasul 1 · ${ramase} ${ramase === 1 ? "mesaj rămas" : "mesaje rămase"}`
          : "Pasul 1 · gata"
        : pas === 2
          ? "Pasul 2 · sună-l pe Fulger"
          : "Pasul 3 · Chogni te sună";
  return (
    <div className="fg-in relative z-10 mx-3 mt-2 flex shrink-0 items-center gap-2.5 rounded-2xl border border-[color:color-mix(in_srgb,var(--fg-acc)_18%,#0E0E0D)] bg-[color:color-mix(in_srgb,var(--fg-acc)_5%,#0E0E0D)] px-3 py-2">
      <div className="flex flex-1 flex-col gap-1.5">
        <p className="text-[13px] leading-tight">
          <b className="text-[color:var(--fg-acc)]">Demo</b> · {text.replace(/^Demo /, "")}
        </p>
        <div aria-hidden className="flex gap-1">
          {[1, 2, 3].map((n) => (
            <i key={n} className="relative h-1 flex-1 overflow-hidden rounded-full bg-[color:color-mix(in_srgb,var(--fg-acc)_12%,#0E0E0D)]">
              <b className="absolute inset-0 origin-left bg-[color:var(--fg-acc)] transition-transform duration-500" style={{ transform: `scaleX(${demo.pas > n || demo.pas >= 4 ? 1 : demo.pas === n ? 0.5 : 0})` }} />
            </i>
          ))}
        </div>
      </div>
      <button onClick={onPlata} className="shrink-0 rounded-full bg-[color:var(--fg-acc)] px-3 py-1.5 text-[12.5px] font-bold whitespace-nowrap text-[#0E0E0D]">
        Ia Fulger
      </button>
    </div>
  );
}

/** Sugestia din pasul 1, deasupra căsuței de scris. */
export const DEMO_SUGESTII = ["Ce poți face pentru mine?", "Mâine am o întâlnire importantă", "Ține minte ceva despre mine"];

export function DemoSugestie({ text, onPick }: { text: string; onPick: () => void }) {
  return (
    <button onClick={onPick} className="fg-in mx-auto mb-2 block rounded-full border border-dashed border-[color:color-mix(in_srgb,var(--fg-acc)_25%,#0E0E0D)] px-3 py-1.5 text-[12.5px] text-[color:var(--fg-acc)]">
      Încearcă: «{text}»
    </button>
  );
}

/** După cele 3 mesaje: mergi la apel. */
export function DemoSpreApel({ onCall }: { onCall: () => void }) {
  return (
    <div className="fg-in mx-3 mb-2 rounded-[22px] border border-[color:color-mix(in_srgb,var(--fg-acc)_18%,#0E0E0D)] bg-[color:color-mix(in_srgb,var(--fg-acc)_4%,#0E0E0D)] p-4 text-center">
      <h3 className="text-base font-semibold">Ai văzut cum scriu</h3>
      <p className="mt-1 mb-3 text-[13px] leading-snug text-[#A3A39C]">Acum ascultă-mă. Pasul 2: mă suni și vorbim.</p>
      <button onClick={onCall} className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[color:var(--fg-acc)] text-[15px] font-bold text-[#0E0E0D]">
        <Ico d={PHONE} />
        Sună-l pe Fulger
      </button>
    </div>
  );
}

/** Pasul 3: ce face Chogni, cu ceasul care merge noaptea și „creierul” care citește. */
export function DemoChogni({ onCallMe }: { onCallMe: () => void }) {
  const [min, setMin] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setMin((m) => (m + 7) % 300), 400);
    return () => clearInterval(t);
  }, []);
  const ora = `${String(3 + Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  const puncte = Array.from({ length: 18 }, (_, i) => {
    const a = (i * 137.5 * Math.PI) / 180;
    const r = 8 + ((i * 53) % 30);
    return { left: 40 + Math.cos(a) * r, top: 40 + Math.sin(a) * r, delay: (i * 0.37) % 3, op: 0.4 + ((i * 29) % 60) / 100 };
  });
  return (
    <Ecran label="Chogni" ton="intra">
      <div className="flex flex-1 flex-col gap-3">
        <Pe i={0}>
          <p className="text-[11.5px] font-semibold tracking-[.04em] text-[#8A8A83] uppercase">Pasul 3 · Chogni</p>
        </Pe>
        <Pe i={1}>
          <div className="relative h-[200px] overflow-hidden rounded-3xl border border-[#2A2A28]" style={{ background: "radial-gradient(120% 90% at 50% 0%,#1A1F10,#0F0F0E 70%)" }}>
            <p className="absolute top-4 left-[18px] text-[30px] leading-none font-bold tracking-tight tabular-nums">
              {ora}
              <span className="mt-1.5 block text-xs font-medium tracking-normal text-[#A3A39C]">tu dormi, eu mă trezesc</span>
            </p>
            <div aria-hidden className="absolute top-6 right-[22px] size-[86px]">
              {puncte.map((p, i) => (
                <i key={i} className="absolute size-1.5 rounded-full bg-[color:var(--fg-acc)]" style={{ left: p.left, top: p.top, opacity: p.op, animation: `fg-demo-float 3s ease-in-out ${p.delay}s infinite` }} />
              ))}
            </div>
            <div aria-hidden className="absolute inset-x-[18px] bottom-4 flex flex-col gap-1.5">
              {["100%", "80%", "60%"].map((w, i) => (
                <span key={w} className="relative block h-2 overflow-hidden rounded-md bg-[#242422]" style={{ width: w }}>
                  <span className="absolute inset-0" style={{ background: "linear-gradient(90deg,transparent,color-mix(in srgb,var(--fg-acc) 60%,transparent),transparent)", animation: `fg-demo-scan 1.6s ${i * 0.3}s infinite` }} />
                </span>
              ))}
            </div>
          </div>
        </Pe>
        {["Mă trezesc singur, la ora aleasă de tine", "Citesc ce am vorbit și ce ai de făcut", "Dacă e ceva important, îți scriu sau te sun"].map((t, i) => (
          <Pe key={t} i={2 + i}>
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#2A2A28] bg-[#141413] px-3 py-2.5 text-[13.5px]">
              <b className="grid size-5 shrink-0 place-items-center rounded-md bg-[color:color-mix(in_srgb,var(--fg-acc)_10%,#0E0E0D)] text-xs text-[color:var(--fg-acc)]">{i + 1}</b>
              {t}
            </div>
          </Pe>
        ))}
        <Pe i={5} className="mt-auto pt-3">
          <Buton onClick={onCallMe}>Hai să încercăm</Buton>
        </Pe>
      </div>
    </Ecran>
  );
}

/** Finalul turului. */
export function DemoFinal({ onPlata, onLater }: { onPlata: () => void; onLater: () => void }) {
  return (
    <Ecran label="Demo terminat" ton="final">
      <div className="flex flex-1 flex-col gap-3.5 pt-8">
        <Pe i={0}>
          <Semn />
        </Pe>
        <Pe i={1}>
          <h1 className="text-center text-2xl font-bold tracking-tight">Asta a fost demo-ul</h1>
        </Pe>
        <Pe i={2}>
          <p className="-mt-1 text-center text-[14.5px] leading-snug text-[#A3A39C]">Ai văzut tot ce pot. Cu abonament le ai pe toate, fără limită.</p>
        </Pe>
        <Pe i={3}>
          <div className="flex flex-col gap-2 pt-1">
            {["Îmi scrii oricând, țin minte ce contează", "Mă suni oricând", "Chogni: te caut eu când contează", "Gmail, Calendar, mementouri"].map((t) => (
              <p key={t} className="flex items-center gap-2.5 text-[14.5px]">
                <span className="text-[color:var(--fg-acc)]">
                  <Ico d={CHECK} />
                </span>
                {t}
              </p>
            ))}
          </div>
        </Pe>
        <Pe i={4} className="mt-auto pt-4">
          <Buton onClick={onPlata}>Alege abonamentul</Buton>
        </Pe>
        <Pe i={5}>
          <button onClick={onLater} className="min-h-11 w-full text-[13px] text-[#8A8A83]">
            Mai târziu
          </button>
        </Pe>
      </div>
    </Ecran>
  );
}
