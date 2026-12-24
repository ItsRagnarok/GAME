// Postarea de Instagram scrisă de Fulger: se vede cum va arăta, o schimbi pe loc și pleacă doar după ce apeși Aprob.
import { router } from "expo-router";
import { memo, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, TextInput, View } from "react-native";
import { CandPleaca, MiniPost, cand } from "@/admin/Postari";
import { aproba, incarcaInsta, opreste, pozaMare, raportBun, rescrie, schimbaCard, useInsta } from "@/lib/insta";
import { alegePoze } from "@/lib/media";
import { idPostare, oraPostarii, type BlocPostare } from "@/lib/postare-bloc";
import { useStore } from "@/lib/store";
import { C, F, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon } from "@/ui/Bolt";
import { Chip, lin } from "@/ui/Grup";
import { ICON_INSTA } from "@/ui/InstaConex";
import { T } from "@/ui/kit";

const ROSU = "#FF9C8F";
const FARA: string[] = [];

function Btn({ text, onPress, plin, disabled }: { text: string; onPress: () => void; plin?: boolean; disabled?: boolean }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ flex: plin ? 1 : undefined, minHeight: 48, paddingHorizontal: 18, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: plin ? acc : "transparent", borderWidth: plin ? 0 : 1, borderColor: C.edge, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 })}
    >
      <T weight={plin ? "bold" : "semibold"} style={{ fontSize: 15.5, color: plin ? C.onLime : C.text }}>
        {text}
      </T>
    </Pressable>
  );
}

export const CardPostare = memo(function CardPostare({ bloc, at }: { bloc: BlocPostare; /** Ora mesajului: pozele sunt cele trimise de om înaintea lui. */ at: number }) {
  const acc = useAccent();
  const id = useMemo(() => idPostare(bloc), [bloc]);
  const insta = useInsta((t) => t.insta);
  const post = useInsta((t) => t.postari?.find((p) => p.id === id));
  const ales = useInsta((t) => t.ales[id]);
  const mesaj = useStore((a) => a.chat.messages.findLast((m) => m.role === "user" && !!m.images?.length && m.at <= at));
  const dinChat = useMemo(() => (mesaj ? mesaj.images!.slice(0, 4).map((x, k) => pozaMare(mesaj.at, k, x)) : FARA), [mesaj]);
  const poze = ales?.poze ?? dinChat;
  const text = ales?.text ?? bloc.text;
  const propus = useMemo(() => oraPostarii(bloc.la), [bloc.la]);
  const la = ales?.la ?? propus;
  const [raport, setRaport] = useState(1);
  const [w, setW] = useState(0);
  const [scriu, setScriu] = useState(false);
  const [lucrez, setLucrez] = useState<"" | "aprob" | "scurt" | "vesel" | "opresc">("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (bloc.gata) void incarcaInsta();
  }, [bloc.gata]);
  useEffect(() => {
    let viu = true;
    if (poze[0]) Image.getSize(poze[0], (x, y) => viu && setRaport(raportBun(x, y)), () => {});
    return () => {
      viu = false;
    };
  }, [poze]);

  const schimba = (x: Parameters<typeof schimbaCard>[1]) => schimbaCard(id, x);
  const alt = async (cum: "scurt" | "vesel") => {
    setLucrez(cum);
    setErr("");
    setScriu(false);
    const r = await rescrie(text, cum);
    setLucrez("");
    if (!r.ok) return setErr(r.error);
    lin();
    schimba({ text: r.d.text });
  };
  const pozeNoi = async () => {
    const r = await alegePoze("galerie", 4).catch(() => null);
    if (r?.pozeNoi.length) schimba({ poze: r.pozeNoi.map((p) => p.full) });
    else if (r?.note) setErr(r.note);
  };
  const da = async () => {
    if (!insta?.legat) return router.push("/conexiuni");
    if (!poze.length) return void pozeNoi();
    // Ora de pe card a trecut între timp: nu pleacă pe neașteptate, alege omul.
    if (la && la < Date.now()) return setErr("Ora asta a trecut. Alege alta.");
    setLucrez("aprob");
    setErr("");
    const e = await aproba(id, { text: text.trim(), la, poze, raport });
    setLucrez("");
    if (e) return setErr(e);
    void vibreaza("trimite");
    lin();
    setScriu(false);
  };
  const stai = async () => {
    setLucrez("opresc");
    const e = await opreste(id);
    setLucrez("");
    lin();
    setErr(e);
  };
  const cadru = { alignSelf: "stretch", marginVertical: 6, borderRadius: 22, borderCurve: "continuous", borderWidth: 1, borderColor: C.edge, backgroundColor: "#161615", overflow: "hidden" } as const;
  const spune = err ? <T accessibilityRole="alert" style={{ paddingHorizontal: 14, paddingTop: 10, fontSize: 14, lineHeight: 19, color: ROSU }}>{err}</T> : null;

  if (ales?.renuntat && !post)
    return (
      <View style={{ ...cadru, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 6, minHeight: 56 }}>
        <T style={{ flex: 1, fontSize: 15, color: C.muted }}>N-am pus-o pe Instagram.</T>
        <Pressable accessibilityRole="button" onPress={() => (lin(), schimba({ renuntat: false }))} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12 }}>
          <T weight="semibold" style={{ fontSize: 15, color: acc }}>
            Înapoi
          </T>
        </Pressable>
      </View>
    );

  // La rând, pleacă, postată sau n-a mers: un rând scurt, cu poza ei.
  if (post && post.stare !== "ciorna") {
    const s = post.stare;
    const titlu = s === "aprobat" ? "Pleacă singură" : s === "postat" ? "Postată pe Instagram" : s === "eroare" ? "N-a plecat" : "Pleacă acum";
    return (
      <View style={cadru}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }}>
          <MiniPost p={post} w={56} h={56} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T weight="semibold" accessibilityLiveRegion="polite" style={{ fontSize: 16, color: s === "eroare" ? ROSU : C.text }}>
              {titlu}
            </T>
            <T style={{ marginTop: 1, fontSize: 13.5, lineHeight: 18, color: C.muted }}>{s === "eroare" ? post.eroare : cand(post.la)}</T>
          </View>
          {s === "urca" || s === "publica" ? (
            <ActivityIndicator color={acc} />
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={!!lucrez}
              onPress={() => (s === "aprobat" ? void stai() : s === "postat" && post.link ? void Linking.openURL(post.link) : router.push("/postari"))}
              style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 8, opacity: lucrez ? 0.5 : 1 }}
            >
              <T weight="semibold" style={{ fontSize: 15, color: acc }}>
                {s === "aprobat" ? "Oprește" : "Vezi"}
              </T>
            </Pressable>
          )}
        </View>
        {spune ? <View style={{ paddingBottom: 12, marginTop: -8 }}>{spune}</View> : null}
      </View>
    );
  }

  return (
    <View style={cadru} onLayout={(e) => setW(e.nativeEvent.layout.width - 2)}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 50 }}>
        <Icon d={ICON_INSTA} size={20} width={1.8} color={acc} />
        <T weight="semibold" brut numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
          {insta?.nume ? `@${insta.nume}` : "Instagram"}
        </T>
        {poze.length > 1 ? <T style={{ fontSize: 13, color: C.muted }}>{`${poze.length} poze`}</T> : null}
      </View>
      {poze.length && w > 0 ? (
        <ScrollView horizontal pagingEnabled scrollEnabled={poze.length > 1} showsHorizontalScrollIndicator={false}>
          {poze.map((x, k) => (
            <Image key={k} source={{ uri: x }} accessibilityLabel={`Poza ${k + 1}`} resizeMode="cover" style={{ width: w, height: Math.round(w / raport), backgroundColor: "#000" }} accessibilityIgnoresInvertColors />
          ))}
        </ScrollView>
      ) : !poze.length ? (
        <Pressable accessibilityRole="button" onPress={() => void pozeNoi()} style={{ height: 150, alignItems: "center", justifyContent: "center", backgroundColor: C.bg }}>
          <T weight="semibold" style={{ fontSize: 15.5, color: acc }}>
            Alege pozele
          </T>
        </Pressable>
      ) : null}
      {scriu ? (
        <TextInput value={text} onChangeText={(t) => schimba({ text: t })} multiline autoFocus scrollEnabled={false} maxLength={2200} accessibilityLabel="Textul postării" style={{ margin: 10, minHeight: 110, borderRadius: 14, backgroundColor: C.bg, color: C.text, padding: 12, fontSize: 16, lineHeight: 22, fontFamily: F.regular, textAlignVertical: "top" }} />
      ) : (
        <T brut style={{ paddingHorizontal: 14, paddingTop: 12, fontSize: 15, lineHeight: 21, opacity: lucrez === "scurt" || lucrez === "vesel" ? 0.45 : 1 }}>
          {text}
        </T>
      )}
      {bloc.gata ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7, paddingHorizontal: 14, paddingTop: 12 }}>
            {(["scurt", "vesel"] as const).map((c) => (
              <Chip key={c} on={false} label={lucrez === c ? "Rescriu…" : c === "scurt" ? "Mai scurt" : "Mai vesel"} onPress={() => !lucrez && void alt(c)} />
            ))}
            <Chip on={scriu} label={scriu ? "Gata" : "Scriu eu"} onPress={() => (lin(), setScriu(!scriu))} />
            {poze.length ? <Chip on={false} label="Alte poze" onPress={() => void pozeNoi()} /> : null}
          </View>
          <View style={{ paddingHorizontal: 14, paddingTop: 10 }}>
            <CandPleaca la={la} onSchimba={(t) => schimba({ la: t })} />
          </View>
          {spune}
          <View style={{ flexDirection: "row", gap: 8, padding: 14, paddingTop: 12 }}>
            <Btn text="Renunț" disabled={!!lucrez} onPress={() => (lin(), schimba({ renuntat: true }))} />
            <Btn plin disabled={!!lucrez} text={lucrez === "aprob" ? "Un moment…" : insta && !insta.legat ? "Leagă Instagram" : "Aprob"} onPress={() => void da()} />
          </View>
        </>
      ) : (
        <View style={{ height: 14 }} />
      )}
    </View>
  );
});
