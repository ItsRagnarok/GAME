// Postările tale: săptămâna, cu pozele puse pe zile, ce urmează și ce s-a postat.
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { Editeaza, MiniPost, Stampila, cand } from "@/admin/Postari";
import { incarcaInsta, punePostari, useInsta, type Post } from "@/lib/insta";
import { limbaUi } from "@/lib/limba";
import { C, useAccent } from "@/lib/theme";
import { Page } from "@/ui/Page";
import { T } from "@/ui/kit";

const zero = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const ZILE = { ro: ["dum", "lun", "mar", "mie", "joi", "vin", "sâm"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };

function Zi({ t, p, azi, onPress }: { t: number; p: Post[]; azi: boolean; onPress: (p: Post) => void }) {
  const acc = useAccent();
  const c = azi ? acc : C.muted;
  return (
    <Pressable accessibilityRole={p.length ? "button" : undefined} accessibilityLabel={p.length ? `${p[0].titlu}, ${cand(p[0].la)}` : undefined} disabled={!p.length} onPress={() => onPress(p[0])} style={{ flex: 1, alignItems: "center", gap: 5 }}>
      <T brut weight={azi ? "semibold" : "regular"} style={{ fontSize: 12.5, lineHeight: 17, color: c, textAlign: "center" }}>
        {`${ZILE[limbaUi()][new Date(t).getDay()]}\n${new Date(t).getDate()}`}
      </T>
      <View style={{ width: "100%", height: 74, borderRadius: 12, overflow: "hidden", backgroundColor: C.card, alignItems: "center", opacity: p[0]?.stare === "ciorna" ? 0.5 : 1 }}>
        {p.length ? <MiniPost p={p[0]} w={60} h={74} /> : null}
        {p.length > 1 ? (
          <View style={{ position: "absolute", right: 3, bottom: 3, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: acc, alignItems: "center", justifyContent: "center" }}>
            <T weight="bold" style={{ fontSize: 12, color: C.onLime }}>
              {String(p.length)}
            </T>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function Postari() {
  const acc = useAccent();
  const postari = useInsta((t) => t.postari);
  const insta = useInsta((t) => t.insta);
  const [edit, setEdit] = useState<string | null>(null);
  useEffect(() => {
    void incarcaInsta();
    const s = AppState.addEventListener("change", (x) => x === "active" && void incarcaInsta());
    return () => s.remove();
  }, []);
  const l = postari ?? [];
  const pleaca = l.some((p) => p.stare === "urca" || p.stare === "publica" || (p.stare === "aprobat" && p.la - Date.now() < 60_000));
  useEffect(() => {
    if (!pleaca) return;
    const t = setInterval(() => void incarcaInsta(), 12_000);
    return () => clearInterval(t);
  }, [pleaca]);
  const zile = useMemo(() => {
    const azi = zero(Date.now());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(azi);
      d.setDate(d.getDate() + i - 1);
      return { t: d.getTime(), azi: i === 1, p: l.filter((p) => zero(p.la) === d.getTime()) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postari]);
  const urmeaza = l.filter((p) => p.stare !== "postat");
  const gata = l.filter((p) => p.stare === "postat").reverse().slice(0, 20);
  const e = l.find((p) => p.id === edit);
  const lista = (titlu: string, x: Post[]) =>
    x.length ? (
      <View style={{ marginTop: 24 }}>
        <T weight="semibold" accessibilityRole="header" style={{ marginBottom: 4, fontSize: 16 }}>
          {titlu}
        </T>
        {x.map((p, i) => (
          <Pressable key={p.id} accessibilityRole="button" onPress={() => setEdit(p.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, minHeight: 80, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
            <MiniPost p={p} w={52} h={60} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="medium" brut numberOfLines={1} style={{ fontSize: 16 }}>
                {p.titlu}
              </T>
              <T style={{ marginTop: 2, fontSize: 13.5, color: C.muted, fontVariant: ["tabular-nums"] }}>{cand(p.la)}</T>
            </View>
            <Stampila stare={p.stare} />
          </Pressable>
        ))}
      </View>
    ) : null;
  return (
    <Page title="Postări">
      <T brut={!!insta?.nume} style={{ fontSize: 14, color: C.muted }}>
        {insta?.nume ? `@${insta.nume}` : "Instagramul nu e legat încă. Îl legi din Conexiuni."}
      </T>
      <View style={{ flexDirection: "row", gap: 5, marginTop: 16 }}>
        {zile.map((z) => (
          <Zi key={z.t} {...z} onPress={(p) => setEdit(p.id)} />
        ))}
      </View>
      {postari === null ? <ActivityIndicator color={acc} style={{ marginTop: 36 }} /> : null}
      {postari && !l.length ? <T style={{ marginTop: 30, fontSize: 15.5, lineHeight: 22, color: C.soft }}>Încă nimic aici. Trimite-i lui Fulger o poză în chat și zi-i: „pune asta pe Instagram mâine la 18”.</T> : null}
      {lista("Urmează", urmeaza)}
      {lista("Postate", gata)}
      {e ? (
        <Editeaza
          key={e.id}
          p={e}
          legat={!!insta?.legat}
          onInchide={() => setEdit(null)}
          onGata={(x) => {
            setEdit(null);
            punePostari(x);
          }}
        />
      ) : null}
    </Page>
  );
}
