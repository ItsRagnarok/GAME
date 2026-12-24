// Conexiuni › Instagram: legi contul cu un buton, fără coduri. Nu apare deloc unde nu e pornit.
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, View } from "react-native";
import { deconecteazaInsta, incarcaInsta, leagaInsta, schimbaPoate, useInsta } from "@/lib/insta";
import { tr } from "@/lib/limba";
import { C, useAccent } from "@/lib/theme";
import { Grup, Nota, Rand, Sectiune, lin } from "@/ui/Grup";
import { T, Toggle } from "@/ui/kit";

export const ICON_INSTA = "M5 7.5h3L9.500 5h5L16 7.500h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM12 9.700a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z";
const MSG: Record<string, string> = {
  ok: "Gata, Instagram e legat. Trimite-i lui Fulger o poză și zi-i când s-o pună.",
  nebifat: "N-ai bifat voia de a posta. Mai încearcă și las-o bifată.",
  eroare: "N-a mers legarea. Verifică să fie cont profesional și mai încearcă.",
  anulat: "",
};

export function InstaConex() {
  const acc = useAccent();
  const i = useInsta((t) => t.insta);
  const n = useInsta((t) => t.postari?.filter((p) => p.stare === "ciorna" || p.stare === "aprobat").length ?? 0);
  const [astept, setAstept] = useState(false);
  const [ajutor, setAjutor] = useState(false);
  const [msg, setMsg] = useState("");
  const viu = useRef(true);
  useEffect(() => {
    viu.current = true;
    void incarcaInsta();
    return () => void (viu.current = false);
  }, []);
  if (!i?.permis) return null;
  const spune = (m: string) => {
    lin();
    setMsg(m);
  };
  const leaga = async () => {
    if (astept) return;
    if (!i.buton) return spune("Mai lipsește ceva de pus la Meta ca butonul să meargă.");
    setAstept(true);
    setMsg("");
    const r = await leagaInsta(acc, () => viu.current);
    if (r === null || !viu.current) return;
    setAstept(false);
    spune(MSG[r] ?? MSG.eroare);
  };
  const scoate = () =>
    Alert.alert(tr("Deconectezi Instagramul?"), tr("Postările de la rând nu mai pleacă."), [
      { text: tr("Nu"), style: "cancel" },
      { text: tr("Deconectează"), style: "destructive", onPress: () => void (lin(), deconecteazaInsta().then((ok) => !ok && spune("N-a mers. Mai încearcă."))) },
    ]);
  return (
    <View style={{ marginBottom: 18 }}>
      <Sectiune mic style={{ marginTop: 0 }}>
        Instagram
      </Sectiune>
      <Grup style={{ borderRadius: 18, borderColor: C.line }} lineColor={C.line}>
        {i.legat ? (
          <Rand key="cont" conn on icon={ICON_INSTA} title={`@${i.nume}`} sub="Conectat" />
        ) : (
          <Rand key="leaga" conn icon={ICON_INSTA} title={astept ? "Aștept…" : "Leagă Instagram"} sub={i.eroare ?? "Fulger scrie postarea, tu aprobi"} subRosu={!!i.eroare} culoare={acc} onPress={() => void leaga()} />
        )}
        {i.legat ? (
          <View key="poate" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, minHeight: 58 }}>
            <View style={{ flex: 1 }}>
              <T weight="medium" style={{ fontSize: 15 }}>
                Poate posta
              </T>
              <T style={{ fontSize: 12.5, color: C.muted }}>Doar ce aprobi tu</T>
            </View>
            <Toggle on={!!i.poate} onChange={() => void schimbaPoate(!i.poate).then((ok) => !ok && spune("N-a mers. Mai încearcă."))} label="Poate posta" />
          </View>
        ) : (
          <View key="ajutor">
            <Rand
              title="Ai cont personal?"
              sub="Instagram cere cont profesional"
              chevron={ajutor ? "down" : true}
              expanded={ajutor}
              onPress={() => {
                lin();
                setAjutor(!ajutor);
              }}
            />
            {ajutor ? (
              <View style={{ gap: 6, paddingHorizontal: 14, paddingBottom: 14 }}>
                {["Îl schimbi în două minute, în aplicația Instagram:", "1. Setări, apoi „Tip de cont și instrumente”", "2. „Treci la cont profesional”", "3. Alegi Creator sau Business"].map((x) => (
                  <T key={x} style={{ fontSize: 14, lineHeight: 20, color: C.soft }}>
                    {x}
                  </T>
                ))}
              </View>
            ) : null}
          </View>
        )}
        {i.legat || n ? <Rand key="postari" title="Postările tale" sub={n ? `${n} la rând` : null} chevron onPress={() => router.push("/postari")} /> : null}
        {i.legat ? <Rand key="scoate" title="Deconectează" danger onPress={scoate} /> : null}
      </Grup>
      {msg ? <Nota>{msg}</Nota> : null}
    </View>
  );
}
