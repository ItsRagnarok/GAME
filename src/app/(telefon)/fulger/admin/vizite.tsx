"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Nr, Vizite as Date_ } from "@/lib/vizite";

type Per = "1" | "7" | "30" | "urma";
const PER: { v: Per; nume: string }[] = [
  { v: "1", nume: "Azi" },
  { v: "7", nume: "7 zile" },
  { v: "30", nume: "30 de zile" },
  { v: "urma", nume: "Din urmă" },
];
const nr = (n: number) => n.toLocaleString("ro-RO");
const ziua = (z: string, f: Intl.DateTimeFormatOptions) => new Date(`${z}T12:00:00Z`).toLocaleDateString("ro-RO", { timeZone: "UTC", ...f });
const lung = (z: string) => ziua(z, { day: "numeric", month: "long" });
const cat = (s: number) => (s < 1 ? "" : s < 60 ? `${s} sec` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);
function deCand(ms: number) {
  const m = Math.round((Date.now() - ms) / 60_000);
  if (m < 1) return "acum";
  if (m < 60) return `acum ${m} min`;
  if (m < 1440) return `acum ${Math.round(m / 60)} h`;
  return new Date(ms).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const Card = ({ titlu, children, lat }: { titlu: string; children: ReactNode; lat?: boolean }) => (
  <section className={`rounded-[18px] border border-[#222220] bg-[#141413] p-4 ${lat ? "sm:col-span-2" : ""}`}>
    <h3 className="mb-3 text-[15px] font-semibold">{titlu}</h3>
    {children}
  </section>
);
const Rand = ({ l, gol = "Nimic încă.", dupa }: { l: Nr[]; gol?: string; dupa?: (i: number) => string }) => {
  const max = Math.max(1, ...l.map((x) => x[1]));
  if (!l.length) return <p className="text-[14px] text-[#8C8C85]">{gol}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {l.map(([n, v], i) => (
        <li key={n}>
          <div className="flex items-baseline gap-2 text-[14px]">
            <span className="min-w-0 flex-1 truncate">{n}</span>
            {dupa && <span className="shrink-0 text-[12.5px] text-[#8C8C85]">{dupa(i)}</span>}
            <b className="shrink-0 tabular-nums">{nr(v)}</b>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#262624]">
            <i className="block h-full rounded-full bg-[#C6FF4A]" style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
};
const Drum = ({ l, nota }: { l: Nr[]; nota: string }) => (
  <Card titlu="Drumul până la plată" lat>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {l.map(([n, v]) => (
        <div key={n} className="rounded-2xl bg-[#1F1F1D] p-3">
          <b className="block text-[26px] leading-tight tabular-nums">{nr(v)}</b>
          <span className="text-[12.5px] leading-tight text-[#A3A39C]">{n}</span>
        </div>
      ))}
    </div>
    <p className="mt-3 text-[12.5px] text-[#8C8C85]">{nota}</p>
  </Card>
);
function Bare({ l, ales, onZi }: { l: { zi: string; n: number }[]; ales?: string | null; onZi?: (z: string) => void }) {
  const max = Math.max(1, ...l.map((x) => x.n));
  const des = l.length > 14;
  return (
    <div className={`mt-4 flex items-end ${des ? "gap-[2px]" : "gap-1"}`}>
      {l.map(({ zi, n }, i) => (
        <button
          key={zi}
          type="button"
          disabled={!onZi}
          onClick={() => onZi?.(zi)}
          title={`${lung(zi)}: ${nr(n)}`}
          aria-label={`${lung(zi)}: ${nr(n)} vizitatori`}
          aria-pressed={onZi ? ales === zi : undefined}
          className="group flex min-w-0 flex-1 flex-col items-center gap-1 text-[11.5px] text-[#8C8C85] tabular-nums"
        >
          {!des && <span>{nr(n)}</span>}
          <span className="flex h-[110px] w-full items-end">
            <i className={`mx-auto block w-full max-w-[44px] rounded-t-[4px] ${ales && ales !== zi ? "bg-[#C6FF4A]/40" : n ? "bg-[#C6FF4A] group-hover:brightness-110" : "bg-[#33332F]"}`} style={{ height: n ? Math.max(4, (n / max) * 110) : 2 }} />
          </span>
          <span className="whitespace-nowrap">{!des || i % 5 === 4 || i === 0 ? ziua(zi, { day: "numeric" }) : "\u00a0"}</span>
        </button>
      ))}
    </div>
  );
}

/** Cine intră pe site: câți, de unde, ce deschid și până unde ajung. Anonim pentru cine n-are cont. */
export function Vizite() {
  const [per, setPer] = useState<Per>("7");
  const [zi, setZi] = useState<string | null>(null);
  const [d, setD] = useState<Date_ | null>(null);
  const [zile, setZile] = useState<Date_["zile"]>([]);
  const [err, setErr] = useState("");
  const [toate, setToate] = useState(false);

  const ia = useCallback(async (p: Per, z: string | null) => {
    try {
      const r = await fetch(`/api/cont/vizite?${z ? `zi=${z}` : `zile=${p === "urma" ? 7 : p}`}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      return j as Date_;
    } catch (e) {
      return e instanceof Error && e.message ? e.message : "Nu am putut citi vizitele.";
    }
  }, []);

  // Browserul în care se deschide adminul nu se mai numără, nici când nu ești intrat în cont.
  useEffect(() => {
    document.cookie = "fulger_al_meu=1; path=/; max-age=31536000; samesite=lax; secure";
  }, []);
  useEffect(() => {
    let viu = true;
    const fa = async () => {
      if (document.visibilityState === "hidden") return;
      const r = await ia(per, zi);
      if (!viu) return;
      if (typeof r === "string") return setErr(r);
      setErr("");
      setD(r);
      if (!zi) setZile(r.zile);
    };
    void fa();
    const t = setInterval(fa, 30_000);
    return () => {
      viu = false;
      clearInterval(t);
    };
  }, [per, zi, ia]);

  const u = d?.urma;
  const urma = per === "urma";
  return (
    <section>
      <div role="group" aria-label="Perioada" className="flex gap-1 rounded-2xl border border-[#222220] bg-[#141413] p-1">
        {PER.map((p) => (
          <button
            key={p.v}
            type="button"
            aria-pressed={per === p.v}
            onClick={() => {
              setPer(p.v);
              setZi(null);
            }}
            className={`min-h-10 flex-1 rounded-xl px-1 text-[13px] font-semibold ${per === p.v ? "bg-[#2C2C29] text-[#F4F4F1]" : "text-[#A3A39C]"}`}
          >
            {p.nume}
          </button>
        ))}
      </div>
      {err && <p className="mt-3 text-[14px] text-[#FFB547]">{err}</p>}
      {!d ? (
        !err && <p className="p-5 text-center text-[14px] text-[#8C8C85]">Se încarcă…</p>
      ) : urma && u ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Card titlu={`${lung(u.dela)} – ${lung(u.pana)}, recuperat din urmă`} lat>
            <p className="flex flex-wrap items-end gap-x-3">
              <b className="text-[44px] leading-none tabular-nums">{nr(u.tot)}</b>
              <span className="text-[13.5px] text-[#A3A39C]">telefoane și calculatoare diferite, din România</span>
            </p>
            <Bare l={u.zile.map(([z, n]) => ({ zi: String(z), n: Number(n) }))} />
            <p className="mt-3 text-[12.5px] text-[#8C8C85]">Fără roboți și fără conexiunile din care deschizi adminul. Numărul e aproximativ: același om pe Wi-Fi și pe date apare de două ori.</p>
          </Card>
          <Drum l={u.drum as Nr[]} nota="Fiecare pas e numărat separat, deci cine avea deja cont poate apărea direct la plată." />
          <Card titlu="De unde vin"><Rand l={u.surse as Nr[]} /></Card>
          <Card titlu="Cu ce intră"><Rand l={u.disp as Nr[]} /></Card>
          <Card titlu="Ce deschid" lat><Rand l={u.pagini as Nr[]} /></Card>
          <Card titlu="Roboți" lat>
            <p className="text-[14px] text-[#A3A39C]">Prima pagină a primit {nr(u.roboti)} cereri, cele mai multe de la roboți. Nu sunt puse la vizitatori.</p>
          </Card>
        </div>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <section className="rounded-[18px] border border-[#222220] bg-[#141413] p-4 sm:col-span-2">
            <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
              <b className="text-[44px] leading-none tabular-nums">{nr(d.tot)}</b>
              <span className="text-[13.5px] text-[#A3A39C]">
                {d.tot === 1 ? "vizitator" : "vizitatori"} {zi ? `pe ${lung(zi)}` : per === "1" ? "azi" : `în ${per === "7" ? "7 zile" : "30 de zile"}`}
              </span>
              <span className={`ml-auto flex items-center gap-2 text-[13.5px] font-semibold ${d.acum ? "text-[#C6FF4A]" : "text-[#8C8C85]"}`}>
                <i className={`size-2 rounded-full ${d.acum ? "bg-[#C6FF4A]" : "bg-[#4A4A46]"}`} />
                {d.acum ? `${nr(d.acum)} pe site acum` : "Nimeni pe site acum"}
              </span>
            </div>
            {per !== "1" && zile.length > 1 && <Bare l={zile} ales={zi} onZi={(z) => setZi((v) => (v === z ? null : z))} />}
            <p className="mt-3 text-[12.5px] text-[#8C8C85]">
              {zi ? (
                <button type="button" onClick={() => setZi(null)} className="min-h-10 font-semibold text-[#C6FF4A]">
                  Arată toată perioada
                </button>
              ) : (
                `${per === "1" ? "" : "Apasă pe o zi ca să vezi doar vizitele de atunci. "}Un om care revine a doua zi se numără din nou.`
              )}
            </p>
            {u && per !== "1" && (zi ? zi < (d.dela ?? "9999") : zile[0]?.zi < (d.dela ?? "9999")) && <p className="mt-1 text-[12.5px] text-[#8C8C85]">Pentru zilele de dinainte să pornim numărarea avem doar totalul. Restul e la „Din urmă”.</p>}
          </section>
          <Drum l={d.drum} nota="Fiecare pas e numărat separat: cine are deja cont poate ajunge direct la plată." />
          <Card titlu="Ultimele vizite" lat>
            {!d.viz.length && <p className="text-[14px] text-[#8C8C85]">Nicio vizită încă.</p>}
            {(toate ? d.viz : d.viz.slice(0, 8)).map((v, i) => (
              <div key={`${v.cand}-${i}`} className="border-[#222220] py-3 first:pt-0 last:pb-0 [&+&]:border-t">
                <div className="flex items-baseline gap-2">
                  <b className="min-w-0 flex-1 text-[14.5px] font-semibold">{[v.oras ?? (v.tara ? null : "România"), v.tara, v.disp].filter(Boolean).join(", ")}</b>
                  <span className={`shrink-0 text-[12.5px] ${v.acum ? "font-semibold text-[#C6FF4A]" : "text-[#8C8C85]"}`}>{v.acum ? "pe site acum" : deCand(v.cand)}</span>
                </div>
                <p className="mt-0.5 text-[13.5px] leading-snug text-[#A3A39C]">
                  {v.sursa === "Direct" ? "Direct" : `Din ${v.sursa}`}
                  {v.camp ? ` (${v.camp})` : ""}. {v.pagini.join(", apoi ")}.{v.sec ? ` A stat ${cat(v.sec)}.` : ""}
                </p>
              </div>
            ))}
            {d.viz.length > 8 && (
              <button type="button" onClick={() => setToate((x) => !x)} className="mt-3 min-h-10 text-[13.5px] font-semibold text-[#C6FF4A]">
                {toate ? "Arată mai puține" : `Vezi toate cele ${d.viz.length}`}
              </button>
            )}
          </Card>
          <Card titlu="De unde vin"><Rand l={d.surse} /></Card>
          <Card titlu="Cu ce intră"><Rand l={d.disp} /></Card>
          <Card titlu="Ce deschid și cât stau" lat><Rand l={d.pagini.map((p) => [p.nume, p.n] as Nr)} dupa={(i) => cat(d.pagini[i].sec)} /></Card>
          <Card titlu="Din ce orașe"><Rand l={d.orase} /></Card>
          <Card titlu="Din ce țări"><Rand l={d.tari} /></Card>
          <Card titlu="La ce oră" lat>
            <div className="flex h-[90px] items-end gap-[2px]">
              {d.ore.map((n, h) => (
                <i key={h} title={`Ora ${h}: ${nr(n)}`} className={`flex-1 rounded-t-[3px] ${n ? "bg-[#C6FF4A]" : "bg-[#33332F]"}`} style={{ height: n ? Math.max(4, (n / Math.max(1, ...d.ore)) * 90) : 2 }} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11.5px] text-[#8C8C85] tabular-nums">
              {[0, 6, 12, 18, 23].map((h) => <span key={h}>{h}</span>)}
            </div>
          </Card>
          <Card titlu="Roboți" lat>
            <Rand l={d.roboti} />
            <p className="mt-3 text-[12.5px] text-[#8C8C85]">Câte pagini au cerut. Aici vezi și când trece Google. Nu sunt puși la vizitatori.</p>
          </Card>
        </div>
      )}
    </section>
  );
}
