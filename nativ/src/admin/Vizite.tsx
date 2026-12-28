// Vizitele de pe site, în adminul nativ (ca pe site): câți intră, de unde, ce deschid și până unde ajung.
import { memo, useCallback, useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { cereJson } from "@/lib/cont";
import { C, amesteca, useAccent } from "@/lib/theme";
import { Button, Segments, T } from "@/ui/kit";
import { CARD, LUNI, Mic, deCand } from "@/admin/parti";

type Nr = [string, number];
type Zi = { zi: string; n: number };
type Vizita = { cand: number; oras: string | null; tara: string | null; disp: string; sursa: string; camp: string | null; pagini: string[]; sec: number; acum: boolean };
type Date_ = {
  tot: number;
  acum: number;
  zile: Zi[];
  drum: Nr[];
  surse: Nr[];
  pagini: { nume: string; n: number; sec: number }[];
  disp: Nr[];
  orase: Nr[];
  tari: Nr[];
  ore: number[];
  viz: Vizita[];
  roboti: Nr[];
  dela: string | null;
  urma: { dela: string; pana: string; tot: number; zile: [string, number][]; drum: Nr[]; surse: Nr[]; pagini: Nr[]; disp: Nr[]; roboti: number };
};
type Per = "1" | "7" | "30" | "urma";

const nr = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const lung = (z: string) => `${Number(z.slice(8))} ${LUNI[Number(z.slice(5, 7)) - 1]}`;
const cat = (s: number) => (s < 1 ? "" : s < 60 ? `${s} sec` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`);

function Card({ titlu, children }: { titlu: string; children: ReactNode }) {
  return (
    <View style={[CARD, { gap: 12 }]}>
      <T weight="semibold" accessibilityRole="header" style={{ fontSize: 15.5 }}>
        {titlu}
      </T>
      {children}
    </View>
  );
}

const Rand = memo(function Rand({ l, dupa }: { l: Nr[]; dupa?: string[] }) {
  const acc = useAccent();
  const max = Math.max(1, ...l.map((x) => x[1]));
  if (!l.length) return <Mic>Nimic încă.</Mic>;
  return (
    <View style={{ gap: 11 }}>
      {l.map(([n, v], i) => (
        <View key={n} accessible accessibilityLabel={`${n}: ${v}${dupa?.[i] ? `, ${dupa[i]}` : ""}`} style={{ gap: 5 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <T numberOfLines={1} style={{ flex: 1, fontSize: 14.5 }}>
              {n}
            </T>
            {dupa?.[i] ? <Mic>{dupa[i]}</Mic> : null}
            <T weight="semibold" style={{ fontSize: 14.5, fontVariant: ["tabular-nums"] }}>
              {nr(v)}
            </T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: "#262624", overflow: "hidden" }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: acc, width: `${(v / max) * 100}%` }} />
          </View>
        </View>
      ))}
    </View>
  );
});

function Drum({ l }: { l: Nr[] }) {
  return (
    <Card titlu="Drumul până la plată">
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {l.map(([n, v]) => (
          <View key={n} accessible accessibilityLabel={`${n}: ${v}`} style={{ flexGrow: 1, flexBasis: "45%", borderRadius: 16, backgroundColor: "#1F1F1D", padding: 12 }}>
            <T weight="bold" style={{ fontSize: 26, lineHeight: 31, fontVariant: ["tabular-nums"] }}>
              {nr(v)}
            </T>
            <T style={{ fontSize: 12.5, lineHeight: 17, color: C.muted }}>{n}</T>
          </View>
        ))}
      </View>
      <Mic>Fiecare pas e numărat separat: cine are deja cont poate ajunge direct la plată.</Mic>
    </Card>
  );
}

const H = 110;
const Bare = memo(function Bare({ l, ales, onZi }: { l: Zi[]; ales?: string | null; onZi?: (z: string) => void }) {
  const acc = useAccent();
  const max = Math.max(1, ...l.map((x) => x.n));
  const des = l.length > 14;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: des ? 2 : 4 }}>
      {l.map(({ zi, n }, i) => (
        <Pressable key={zi} disabled={!onZi} onPress={() => onZi?.(zi)} accessibilityRole={onZi ? "button" : undefined} accessibilityLabel={`${lung(zi)}: ${n} vizitatori`} accessibilityState={onZi ? { selected: ales === zi } : undefined} style={{ flex: 1, alignItems: "center", gap: 4 }}>
          {des ? null : <T style={{ fontSize: 11.5, color: C.dim, fontVariant: ["tabular-nums"] }}>{nr(n)}</T>}
          <View style={{ height: H, width: "100%", justifyContent: "flex-end" }}>
            <View style={{ height: n ? Math.max(4, (n / max) * H) : 2, borderTopLeftRadius: des ? 2 : 4, borderTopRightRadius: des ? 2 : 4, backgroundColor: !n ? "#33332F" : ales && ales !== zi ? amesteca(acc, 0.4) : acc }} />
          </View>
          <View style={{ height: 16, width: 24, alignItems: "center" }}>{!des || i % 5 === 4 || i === 0 ? <T style={{ fontSize: 11.5, color: C.dim, fontVariant: ["tabular-nums"] }}>{Number(zi.slice(8))}</T> : null}</View>
        </Pressable>
      ))}
    </View>
  );
});

function Ore({ ore }: { ore: number[] }) {
  const acc = useAccent();
  const max = Math.max(1, ...ore);
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, height: 90 }}>
        {ore.map((n, h) => (
          <View key={h} style={{ flex: 1, height: n ? Math.max(4, (n / max) * 90) : 2, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: n ? acc : "#33332F" }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 5 }}>
        {[0, 6, 12, 18, 23].map((h) => (
          <Mic key={h}>{String(h)}</Mic>
        ))}
      </View>
    </View>
  );
}

const Mare = ({ n, sub }: { n: number; sub: string }) => (
  <View style={{ flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap", columnGap: 10 }}>
    <T weight="bold" style={{ fontSize: 44, lineHeight: 49, fontVariant: ["tabular-nums"] }}>
      {nr(n)}
    </T>
    <T style={{ flexShrink: 1, marginBottom: 7, fontSize: 13.5, color: C.muted }}>{sub}</T>
  </View>
);

export function Vizite() {
  const acc = useAccent();
  const [per, setPer] = useState<Per>("7");
  const [zi, setZi] = useState<string | null>(null);
  const [d, setD] = useState<Date_ | null>(null);
  const [zile, setZile] = useState<Zi[]>([]);
  const [err, setErr] = useState("");
  const [din, setDin] = useState(0);
  const [toate, setToate] = useState(false);

  useEffect(() => {
    let viu = true;
    const fa = async () => {
      const r = await cereJson<Date_>(`/api/cont/vizite?${zi ? `zi=${zi}` : `zile=${per === "urma" ? 7 : per}`}`);
      if (!viu) return;
      if (!r.ok) return setErr(r.error);
      setErr("");
      setD(r.d);
      if (!zi) setZile(r.d.zile);
    };
    void fa();
    const t = setInterval(() => {
      if (AppState.currentState === "active") void fa();
    }, 30_000);
    return () => {
      viu = false;
      clearInterval(t);
    };
  }, [per, zi, din]);
  const peZi = useCallback((z: string) => setZi((v) => (v === z ? null : z)), []);

  const u = d?.urma;
  const vechi = !!d && per !== "1" && (zi ?? zile[0]?.zi ?? "9999") < (d.dela ?? "9999");
  return (
    <View style={{ gap: 12 }}>
      <Segments
        label="Perioada"
        value={per}
        onChange={(p) => {
          setPer(p);
          setZi(null);
        }}
        options={[
          { v: "1", label: "Azi" },
          { v: "7", label: "7 zile" },
          { v: "30", label: "30 zile" },
          { v: "urma", label: "Din urmă" },
        ]}
      />
      {err ? <T style={{ fontSize: 13.5, color: "#FFB547" }}>{err}</T> : null}
      {!d || !u ? (
        err ? (
          <Button kind="ghost" onPress={() => setDin((x) => x + 1)}>
            Mai încearcă
          </Button>
        ) : (
          <ActivityIndicator color={acc} style={{ marginVertical: 30 }} />
        )
      ) : per === "urma" ? (
        <>
          <Card titlu={`${lung(u.dela)} – ${lung(u.pana)}, recuperat din urmă`}>
            <Mare n={u.tot} sub="telefoane și calculatoare diferite, din România" />
            <Bare l={u.zile.map(([z, n]) => ({ zi: z, n }))} />
            <Mic>Fără roboți și fără conexiunile din care deschizi adminul. Numărul e aproximativ: același om pe Wi-Fi și pe date apare de două ori.</Mic>
          </Card>
          <Drum l={u.drum} />
          <Card titlu="De unde vin"><Rand l={u.surse} /></Card>
          <Card titlu="Cu ce intră"><Rand l={u.disp} /></Card>
          <Card titlu="Ce deschid"><Rand l={u.pagini} /></Card>
          <Card titlu="Roboți">
            <Mic>{`Prima pagină a primit ${nr(u.roboti)} cereri, cele mai multe de la roboți. Nu sunt puse la vizitatori.`}</Mic>
          </Card>
        </>
      ) : (
        <>
          <View style={[CARD, { gap: 12 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: d.acum ? acc : "#4A4A46" }} />
              <T weight="semibold" style={{ fontSize: 13.5, color: d.acum ? acc : C.dim }}>
                {d.acum ? `${nr(d.acum)} pe site acum` : "Nimeni pe site acum"}
              </T>
            </View>
            <Mare n={d.tot} sub={`${d.tot === 1 ? "vizitator" : "vizitatori"} ${zi ? `pe ${lung(zi)}` : per === "1" ? "azi" : per === "7" ? "în 7 zile" : "în 30 de zile"}`} />
            {per !== "1" && zile.length > 1 ? <Bare l={zile} ales={zi} onZi={peZi} /> : null}
            {zi ? (
              <Button kind="ghost" onPress={() => setZi(null)}>
                Arată toată perioada
              </Button>
            ) : (
              <Mic>{`${per === "1" ? "" : "Apasă pe o zi ca să vezi doar vizitele de atunci. "}Un om care revine a doua zi se numără din nou.`}</Mic>
            )}
            {vechi ? <Mic>Pentru zilele de dinainte să pornim numărarea avem doar totalul. Restul e la „Din urmă”.</Mic> : null}
          </View>
          <Drum l={d.drum} />
          <Card titlu="Ultimele vizite">
            {d.viz.length ? null : <Mic>Nicio vizită încă.</Mic>}
            {(toate ? d.viz : d.viz.slice(0, 8)).map((v, i) => (
              <View key={`${v.cand}-${i}`} accessible style={{ gap: 3, paddingTop: i ? 12 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <T weight="semibold" style={{ flex: 1, fontSize: 14.5 }}>
                    {[v.oras ?? (v.tara ? null : "România"), v.tara, v.disp].filter(Boolean).join(", ")}
                  </T>
                  <T weight={v.acum ? "semibold" : "regular"} style={{ fontSize: 12.5, color: v.acum ? acc : C.dim }}>
                    {v.acum ? "pe site acum" : deCand(v.cand, Date.now())}
                  </T>
                </View>
                <T style={{ fontSize: 13.5, lineHeight: 19, color: C.muted }}>
                  {`${v.sursa === "Direct" ? "Direct" : `Din ${v.sursa}`}${v.camp ? ` (${v.camp})` : ""}. ${v.pagini.join(", apoi ")}.${v.sec ? ` A stat ${cat(v.sec)}.` : ""}`}
                </T>
              </View>
            ))}
            {d.viz.length > 8 ? (
              <Button kind="ghost" onPress={() => setToate((x) => !x)}>
                {toate ? "Arată mai puține" : `Vezi toate cele ${d.viz.length}`}
              </Button>
            ) : null}
          </Card>
          <Card titlu="De unde vin"><Rand l={d.surse} /></Card>
          <Card titlu="Cu ce intră"><Rand l={d.disp} /></Card>
          <Card titlu="Ce deschid și cât stau"><Rand l={d.pagini.map((p): Nr => [p.nume, p.n])} dupa={d.pagini.map((p) => cat(p.sec))} /></Card>
          <Card titlu="Din ce orașe"><Rand l={d.orase} /></Card>
          <Card titlu="Din ce țări"><Rand l={d.tari} /></Card>
          <Card titlu="La ce oră"><Ore ore={d.ore} /></Card>
          <Card titlu="Roboți">
            <Rand l={d.roboti} />
            <Mic>Câte pagini au cerut. Aici vezi și când trece Google. Nu sunt puși la vizitatori.</Mic>
          </Card>
        </>
      )}
    </View>
  );
}
