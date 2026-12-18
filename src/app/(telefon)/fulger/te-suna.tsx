"use client";

// „Fulger te sună”: ecranul de apel care intră (ca în mockup). Sună și vibrează până răspunzi, respingi sau trec 45 de secunde.

import { useEffect, useRef } from "react";
import { vibreaza } from "@/lib/vibratii";

const BOLT = "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z";
const PHONE = "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2";
const RING_MS = 45_000;

/** Un ton de apel simplu (două tonuri, ca la telefon). Dacă browserul nu-l lasă să pornească, rămâne vibrația. */
function ring(): () => void {
  let ctx: AudioContext | null = null;
  let stop = false;
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
  const burst = () => {
    if (stop || !ctx) return;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
    gain.gain.setValueAtTime(0.12, now + 1.3);
    gain.gain.linearRampToValueAtTime(0, now + 1.4);
    gain.connect(ctx.destination);
    for (const f of [440, 480]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      o.connect(gain);
      o.start(now);
      o.stop(now + 1.45);
    }
    t = setTimeout(burst, 3200);
  };
  void ctx?.resume().then(burst).catch(() => {});
  const vib = setInterval(() => navigator.vibrate?.([800, 600, 800]), 3200);
  navigator.vibrate?.([800, 600, 800]);
  return () => {
    stop = true;
    clearTimeout(t);
    clearInterval(vib);
    navigator.vibrate?.(0);
    void ctx?.close().catch(() => {});
  };
}

export function TeSuna(props: {
  motiv: string;
  onAnswer: () => void;
  onDecline: () => void;
  onLater: () => void;
  onText: () => void;
  /** N-a răspuns nimeni în 45 de secunde. */
  onMissed: () => void;
}) {
  const missed = useRef(props.onMissed);
  missed.current = props.onMissed;
  useEffect(() => {
    const stop = ring();
    const t = setTimeout(() => missed.current(), RING_MS);
    return () => {
      stop();
      clearTimeout(t);
    };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Fulger te sună" className="fg-up absolute inset-0 z-40 flex flex-col overflow-hidden bg-[#0E0E0D] text-center">
      <div className="flex min-h-0 flex-1 flex-col items-center px-7 pt-[max(64px,calc(env(safe-area-inset-top)+40px))] [@media(max-height:760px)]:pt-[max(22px,calc(env(safe-area-inset-top)+12px))]">
        <p className="text-[14px] font-medium tracking-wide text-[#A3A39C]">Apel vocal</p>
        <h1 className="mt-1.5 text-[40px] font-semibold tracking-tight [@media(max-height:760px)]:mt-0.5 [@media(max-height:760px)]:text-[32px]">Fulger</h1>
        <p className="mt-1 text-[16px] text-[#CFCFC8]">te sună…</p>
        <div className="relative mt-7 size-[250px] [@media(max-height:760px)]:mt-2 [@media(max-height:760px)]:size-[190px]">
          <span aria-hidden className="fg-ts-ping absolute top-1/2 left-1/2 -m-[66px] size-[132px] rounded-full border-[1.5px] border-[color:var(--fg-acc)]/55" />
          <span aria-hidden className="fg-ts-ping absolute top-1/2 left-1/2 -m-[66px] size-[132px] rounded-full border-[1.5px] border-[color:var(--fg-acc)]/55 [animation-delay:.5s]" />
          <div
            role="img"
            aria-label="Fulger"
            className="absolute top-1/2 left-1/2 -m-[66px] grid size-[132px] place-items-center rounded-full border border-[color:var(--fg-acc)]/45 bg-[#141413] text-[color:var(--fg-acc)] shadow-[0_0_46px_color-mix(in_srgb,var(--fg-acc)_25%,transparent)]"
          >
            <svg width="58" height="58" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="fg-shake">
              <path d={BOLT} />
            </svg>
          </div>
        </div>
        <div className="fg-in mt-4 [@media(max-height:760px)]:mt-1 max-w-[290px] rounded-[18px] border border-[#2A2A28] bg-[#1E1E1D]/85 px-4 py-3">
          <p className="text-[15px] leading-[1.45]">{props.motiv}</p>
        </div>
      </div>

      <div className="flex justify-center gap-3 px-6 pb-4">
        <button onClick={props.onText} className="flex min-h-11 items-center gap-1.5 rounded-[14px] bg-[#1E1E1D] px-3.5 text-[13px] font-medium text-[#CFCFC8]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          Răspunde cu mesaj
        </button>
        <button onClick={props.onLater} className="flex min-h-11 items-center gap-1.5 rounded-[14px] bg-[#1E1E1D] px-3.5 text-[13px] font-medium text-[#CFCFC8]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          Mai târziu
        </button>
      </div>
      <div className="flex justify-between px-14 pt-3.5 pb-[max(40px,calc(env(safe-area-inset-bottom)+24px))] [@media(max-height:760px)]:pb-[max(18px,calc(env(safe-area-inset-bottom)+10px))]">
        <div className="flex flex-col items-center gap-2">
          <button onClick={() => { void vibreaza("apelNu"); props.onDecline(); }} aria-label="Respinge" className="grid size-[72px] place-items-center rounded-full bg-[#E5484D] text-white">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="rotate-[135deg]">
              <path d={PHONE} />
            </svg>
          </button>
          <span className="text-[13px] text-[#A3A39C]">Respinge</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <button onClick={() => { void vibreaza("apelDa"); props.onAnswer(); }} aria-label="Răspunde" className="fg-nudge grid size-[72px] place-items-center rounded-full bg-[color:var(--fg-acc)] text-[#0E0E0D]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={PHONE} />
            </svg>
          </button>
          <span className="text-[13px] text-[#A3A39C]">Răspunde</span>
        </div>
      </div>
    </div>
  );
}
