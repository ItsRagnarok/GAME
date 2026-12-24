"use client";

// Avertizarea de limită, în 3D, peste chat: un obiect cade în mijloc și îl arunci cu degetul (sau cu mouse-ul).
// Desenul e o pagină a noastră (public/avertizare.html, făcută din avertizare/), pusă transparentă peste ecran; aici sunt neclaritatea din spate, vibrațiile și închiderea.

import { useCallback, useEffect, useRef, useState } from "react";
import { deAratat, type Avertizare as Date3D, type Vazute } from "./avertizari";
import type { ConsumScurt } from "./consum-stare";
import { limbaCookie } from "./limba";
import { hexTema } from "./tema";
import { dataText } from "@/lib/retragere-text";
import { vibreaza } from "@/lib/vibratii";

export const AVERTIZARI_KEY = "fulger-avertizari";

const vazute = (): Vazute | null => {
  try {
    return (JSON.parse(localStorage.getItem(AVERTIZARI_KEY) || "{}") as Vazute) ?? {};
  } catch {
    return null;
  }
};
/** Doar se uită: e ceva de arătat? */
export const areAvertizare = (d: ConsumScurt | null) => {
  const v = d && vazute();
  return !!v && !!deAratat(d, v, false, () => "");
};
/** Avertizarea de arătat acum; din clipa asta e ținută minte ca arătată. */
export function iaAvertizarea(d: ConsumScurt | null): Date3D | null {
  const v = vazute();
  const r = v && deAratat(d, v, limbaCookie() === "en", (ms, en) => dataText(ms, en, false));
  if (!r) return null;
  try {
    localStorage.setItem(AVERTIZARI_KEY, JSON.stringify(r.vazute));
  } catch {
    return null; // nu putem ține minte: mai bine deloc decât la fiecare mesaj
  }
  return r.a;
}

export function Avertizare({ a, onGata }: { a: Date3D; onGata: () => void }) {
  const cadru = useRef<HTMLIFrameElement>(null);
  const [stare, setStare] = useState<"vine" | "pe ecran" | "zboara">("vine");
  const gata = useRef(false);
  const inchide = useCallback(() => {
    if (gata.current) return;
    gata.current = true;
    onGata();
  }, [onGata]);

  useEffect(() => {
    const asculta = (e: MessageEvent) => {
      const w = cadru.current?.contentWindow;
      if (!w || e.source !== w || e.origin !== location.origin || typeof e.data !== "string") return;
      let av = "";
      try {
        av = (JSON.parse(e.data) as { av?: string }).av ?? "";
      } catch {}
      if (av === "incarcat") w.postMessage({ porneste: { ...a, acc: hexTema(), jos: 0 } }, location.origin);
      else if (av === "gata") {
        setStare("pe ecran");
        cadru.current?.focus();
      } else if (av === "prins") void vibreaza("gest");
      else if (av === "aruncat") {
        setStare("zboara");
        void vibreaza("gest");
      } else if (av === "disparut") inchide();
    };
    window.addEventListener("message", asculta);
    return () => window.removeEventListener("message", asculta);
  }, [a, inchide]);
  // Dacă desenul nu pornește (fără placă grafică, fără internet), nu rămâne nimic peste chat.
  useEffect(() => {
    if (stare === "pe ecran") return;
    const t = setTimeout(inchide, stare === "vine" ? 9000 : 3000);
    return () => clearTimeout(t);
  }, [stare, inchide]);

  return (
    <div role="dialog" aria-label={a.titlu} className={`fixed inset-0 z-[70] ${stare === "pe ecran" ? "" : "pointer-events-none"}`}>
      <div aria-hidden className={`absolute inset-0 transition-[backdrop-filter,opacity] duration-300 ${stare === "pe ecran" ? "opacity-100 backdrop-blur-[10px]" : "opacity-0"}`} />
      <iframe ref={cadru} src="/avertizare.html" title={a.titlu} className="absolute inset-0 h-full w-full border-0 bg-transparent" style={{ colorScheme: "normal" }} />
    </div>
  );
}
