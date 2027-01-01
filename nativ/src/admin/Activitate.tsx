// Fișa clientului din panoul admin: online acum, când a intrat, cât a stat și ce emailuri i-au plecat (ca pe site).
import { useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Mic } from "@/admin/parti";
import { durata, oraRo, ziua } from "@/lib/activitate-text";
import { cereJson } from "@/lib/cont";
import { C, useAccent } from "@/lib/theme";
import { T } from "@/ui/kit";

type Date_ = {
  acum: { deLa: number; unde: string } | null;
  ultima: number;
  azi: number;
  sapt: { ms: number; intrari: number };
  intrari: { de: number; pana: number; unde: string; viu: boolean }[];
  mailuri: { cand: number; titlu: string; ok: boolean }[];
};
const CATE = 5;

function Rand({ a, b, prim, rau }: { a: string; b: string; prim: boolean; rau?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10, paddingVertical: 8, borderTopWidth: prim ? 0 : 1, borderTopColor: C.line }}>
      <T style={{ flex: 1, fontSize: 13.5, lineHeight: 18, fontVariant: ["tabular-nums"] }}>{a}</T>
      <T style={{ fontSize: 13, lineHeight: 18, color: rau ? "#FFB547" : C.muted, fontVariant: ["tabular-nums"] }}>{b}</T>
    </View>
  );
}

function Toate({ n, on, onPress }: { n: number; on: boolean; onPress: () => void }) {
  const acc = useAccent();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
      <T weight="medium" style={{ fontSize: 13.5, color: acc }}>
        {on ? "Arată mai puține" : `Vezi toate (${n})`}
      </T>
    </Pressable>
  );
}

export function Activitate({ email }: { email: string }) {
  const acc = useAccent();
  const [d, setD] = useState<Date_ | null>(null);
  const [acum, setAcum] = useState(0);
  const [err, setErr] = useState("");
  const [toate, setToate] = useState(false);
  const [toateM, setToateM] = useState(false);
  useEffect(() => {
    let viu = true;
    const ia = async () => {
      if (AppState.currentState !== "active") return;
      const r = await cereJson<Date_>(`/api/cont/activitate?email=${encodeURIComponent(email)}`);
      if (!viu) return;
      if (!r.ok) return setErr(r.error);
      setErr("");
      setD(r.d);
      setAcum(Date.now());
    };
    void ia();
    const t = setInterval(() => void ia(), 60_000);
    return () => {
      viu = false;
      clearInterval(t);
    };
  }, [email]);

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12, gap: 10 }}>
      {!d ? (
        <Mic>{err || "Se încarcă activitatea…"}</Mic>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: d.acum ? acc : "#4A4A46" }} />
            <T weight="semibold" style={{ flex: 1, fontSize: 14.5, lineHeight: 19 }}>
              {d.acum ? `Online acum, de ${durata(acum - d.acum.deLa)} · ${d.acum.unde}` : d.ultima ? `Nu e online · ultima dată ${ziua(d.ultima, acum).toLowerCase()} la ${oraRo(d.ultima)}` : "Nu a intrat încă"}
            </T>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[
              ["Azi", d.azi || d.acum ? durata(d.azi) : "nimic"],
              ["Ultimele 7 zile", d.sapt.ms || d.sapt.intrari ? durata(d.sapt.ms) : "nimic"],
              ["Intrări în 7 zile", String(d.sapt.intrari)],
            ].map(([k, v]) => (
              <View key={k} style={{ flex: 1, gap: 2 }}>
                <Mic>{k}</Mic>
                <T weight="semibold" style={{ fontSize: 15, fontVariant: ["tabular-nums"] }}>
                  {v}
                </T>
              </View>
            ))}
          </View>
          <View>
            <T weight="semibold" style={{ fontSize: 13.5, color: C.soft }}>
              Când a intrat
            </T>
            {d.intrari.length ? null : <Mic>Nicio intrare notată încă.</Mic>}
            {d.intrari.slice(0, toate ? 60 : CATE).map((x, i) => (
              <Rand key={`${x.de}${x.unde}`} prim={!i} a={`${ziua(x.de, acum)}, ${oraRo(x.de)} – ${x.viu ? "acum" : oraRo(x.pana)}`} b={`${durata((x.viu ? acum : x.pana) - x.de)} · ${x.unde}`} />
            ))}
            {d.intrari.length > CATE ? <Toate n={d.intrari.length} on={toate} onPress={() => setToate(!toate)} /> : null}
          </View>
          <View>
            <T weight="semibold" style={{ fontSize: 13.5, color: C.soft }}>
              Emailuri trimise lui
            </T>
            {d.mailuri.length ? null : <Mic>Niciun email notat încă.</Mic>}
            {d.mailuri.slice(0, toateM ? 100 : CATE).map((x, i) => (
              <Rand key={`${x.cand}${x.titlu}`} prim={!i} a={x.titlu} b={x.ok ? `${ziua(x.cand, acum)}, ${oraRo(x.cand)}` : "nu a plecat"} rau={!x.ok} />
            ))}
            {d.mailuri.length > CATE ? <Toate n={d.mailuri.length} on={toateM} onPress={() => setToateM(!toateM)} /> : null}
          </View>
          {err ? <Mic>{err}</Mic> : null}
        </>
      )}
    </View>
  );
}
