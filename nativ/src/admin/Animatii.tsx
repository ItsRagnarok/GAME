// În admin: toate animațiile lui Fulger, de probat fără să aștepți momentul lor. Nimic de aici nu se ține minte și nu ajunge la oameni.
// Avertizările 3D se deschid peste tot ecranul, deci le arată admin.tsx (onAvert); restul se deschid aici.
import { router } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { Animated, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { avertizare, type Avertizare, type Pragul } from "@/lib/avertizari";
import type { Leg } from "@/lib/legatura";
import { limbaUi } from "@/lib/limba";
import { dataText } from "@/lib/retragere";
import { C, useAccent } from "@/lib/theme";
import { ICONS, Icon } from "@/ui/Bolt";
import { AnunturiCadou, type StareCadou } from "@/ui/Cadou";
import { CaTelefon } from "@/ui/CaTelefon";
import { FulgerLichid } from "@/ui/FulgerLichid";
import { Grup, useReduceMotion } from "@/ui/Grup";
import { NivelNou } from "@/ui/Legatura";
import { Scanteie } from "@/ui/Scanteie";
import { ChatGol } from "@/ui/Trasnet";
import { Segments, T } from "@/ui/kit";
import { CARD, Mic } from "@/admin/parti";

const PRAGURI: { t: string; d: string; b: [string, Pragul, number][] }[] = [
  { t: "Pe zi", d: "Sticla, neonul, patul", b: [["50%", "zi50", 52], ["90%", "zi90", 91], ["Gata", "zi100", 100]] },
  { t: "Pe lună", d: "Luna care scade, hamacul", b: [["50%", "luna50", 50], ["90%", "luna90", 90], ["Gata", "luna100", 100]] },
];
type Alta = "trasnet" | "lichid" | "pro" | "apel";
const LEG = (nivel: number): Leg => ({ pct: [0, 18, 45, 70, 96][nivel], nivel, niveluri: ["Străin", "Cunoștință", "Prieten", "Frate", "Ca tine"], urmator: null, serie: 3, azi: null, puncte: 0, nestiute: [], nivelVazut: nivel - 1, ceUrmeaza: [], ceAsteapta: null, rezumat: null });
const FARA_CADOU: StareCadou = { pana: 0, ramas: 0, activ: false, scade: false, gata: false };

function Buton({ l, eticheta, onPress }: { l: string; eticheta: string; onPress: () => void }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={eticheta}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 42, minWidth: 54, alignItems: "center", justifyContent: "center", paddingHorizontal: 13, borderRadius: 21, backgroundColor: pressed ? "#2A2A28" : "#222220", transform: [{ scale: pressed ? 0.95 : 1 }] })}
    >
      <T weight="semibold" style={{ fontSize: 13.5, color: acc }}>
        {l}
      </T>
    </Pressable>
  );
}
function Rand({ t, d, children }: { t: string; d: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 }}>
        <T weight="medium" style={{ fontSize: 14.5 }}>
          {t}
        </T>
        <T style={{ marginTop: 1, fontSize: 12.5, lineHeight: 17, color: "#8E8E87" }}>{d}</T>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>{children}</View>
    </View>
  );
}

export function Animatii({ onAvert }: { onAvert: (a: Avertizare) => void }) {
  const [alta, setAlta] = useState<Alta | null>(null);
  const [nivel, setNivel] = useState<Leg | null>(null);
  const [cadou, setCadou] = useState<StareCadou>(FARA_CADOU);
  const arata = (id: Pragul, n: number) => {
    const en = limbaUi() === "en", l = new Date();
    onAvert(avertizare(id, { luna: n, azi: n, revine: dataText(new Date(l.getFullYear(), l.getMonth() + 1, 1, 12).getTime(), en, false) }, en));
  };
  return (
    <View style={[CARD, { gap: 12 }]}>
      <View style={{ gap: 4 }}>
        <T weight="semibold">Animații</T>
        <Mic>Doar aici le poți porni când vrei. La oameni apar singure, la momentul lor.</Mic>
      </View>
      <Grup>
        {PRAGURI.map((r) => (
          <Rand key={r.t} t={`Limita, ${r.t.toLowerCase()}`} d={r.d}>
            {r.b.map(([l, id, n]) => (
              <Buton key={id} l={l} eticheta={`Limita ${r.t.toLowerCase()}, ${l}`} onPress={() => arata(id, n)} />
            ))}
          </Rand>
        ))}
        <Rand t="Trăsnetul din chatul gol" d="Atinge fulgerul de 3 ori">
          <Buton l="Vezi" eticheta="Trăsnetul din chatul gol" onPress={() => setAlta("trasnet")} />
        </Rand>
        <Rand t="Fulgerul cu lichid" d="Din „Consumul tău”">
          <Buton l="Vezi" eticheta="Fulgerul cu lichid" onPress={() => setAlta("lichid")} />
        </Rand>
        <Rand t="Nivel nou" d="Când te știe mai bine">
          {[1, 2, 4].map((n) => (
            <Buton key={n} l={String(n)} eticheta={`Nivel nou, ${n}`} onPress={() => setNivel(LEG(n))} />
          ))}
        </Rand>
        <Rand t="Cardul Fulger Pro" d="Scânteile de la plată">
          <Buton l="Vezi" eticheta="Cardul Fulger Pro" onPress={() => setAlta("pro")} />
        </Rand>
        <Rand t="Accesul cadou" d="Începutul și finalul">
          <Buton l="Început" eticheta="Accesul cadou, începutul" onPress={() => setCadou({ pana: Date.now() + 1_800_000, ramas: 1_800_000, activ: true, scade: false, gata: false })} />
          <Buton l="Final" eticheta="Accesul cadou, finalul" onPress={() => setCadou({ pana: Date.now(), ramas: 0, activ: false, scade: false, gata: true })} />
        </Rand>
        <Rand t="Ecranul de apel" d="Lumina de când vorbește">
          <Buton l="Vezi" eticheta="Ecranul de apel" onPress={() => setAlta("apel")} />
        </Rand>
        <Rand t="Nucleu memorie" d="Creierul din particule">
          <Buton l="Deschide" eticheta="Nucleu memorie" onPress={() => router.push("/nucleu")} />
        </Rand>
      </Grup>
      <Modal visible={!!alta} animationType="fade" onRequestClose={() => setAlta(null)} statusBarTranslucent>
        {alta ? <Ecran fel={alta} onClose={() => setAlta(null)} /> : null}
      </Modal>
      <NivelNou leg={nivel} onGata={() => setNivel(null)} />
      {/* anunțul de început stă sus pe ecran, deci are fereastra lui; se închide singur */}
      <Modal visible={cadou.activ} transparent animationType="fade" onRequestClose={() => setCadou(FARA_CADOU)} statusBarTranslucent>
        <Pressable accessibilityRole="button" accessibilityLabel="Închide" onPress={() => setCadou(FARA_CADOU)} style={{ flex: 1 }}>
          {cadou.activ ? <AnunturiCadou s={cadou} /> : null}
        </Pressable>
      </Modal>
      {cadou.gata ? <AnunturiCadou s={cadou} /> : null}
    </View>
  );
}

function Ecran({ fel, onClose }: { fel: Alta; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [plin, setPlin] = useState(0.62);
  const [on, setOn] = useState(false);
  const glow = useRef(new Animated.Value(0)).current, pulse = useRef(new Animated.Value(1)).current;
  const bucla = useRef<Animated.CompositeAnimation | null>(null);
  if (fel === "apel") {
    // vorbește și tace, ca într-un apel adevărat
    if (!bucla.current) {
      const p = (v: Animated.Value, toValue: number, duration: number) => Animated.timing(v, { toValue, duration, useNativeDriver: true });
      bucla.current = Animated.loop(Animated.sequence([p(glow, 1, 400), p(pulse, 1.12, 160), p(pulse, 1.03, 140), p(pulse, 1.14, 180), p(pulse, 1.05, 160), p(pulse, 1.1, 150), p(pulse, 1, 260), p(glow, 0, 500), Animated.delay(900)]));
      bucla.current.start();
    }
    const nimic = () => {};
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <CaTelefon timp={<T style={{ color: C.muted }}>00:42</T>} difuzor={false} mut={false} text={false} micInchis={false} glow={glow} pulse={pulse} onDifuzor={nimic} onMut={nimic} onText={nimic} onInchide={onClose} onInapoi={onClose} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingBottom: Math.max(16, insets.bottom) }}>
      <View style={{ alignItems: "flex-end", paddingHorizontal: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Închide" onPress={onClose} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
          <Icon d={ICONS.close} />
        </Pressable>
      </View>
      {fel === "trasnet" ? (
        <ChatGol still={reduce}>
          <T style={{ color: C.muted, fontSize: 16 }}>Atinge-l.</T>
        </ChatGol>
      ) : fel === "lichid" ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 28, paddingHorizontal: 20 }}>
          <FulgerLichid plin={plin} size={220} />
          <View style={{ alignSelf: "stretch" }}>
            <Segments
              label="Cât a rămas"
              value={plin}
              onChange={setPlin}
              options={[
                { v: 1, label: "100%" },
                { v: 0.62, label: "62%" },
                { v: 0.25, label: "25%" },
                { v: 0.04, label: "4%" },
              ]}
            />
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 20 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Alege Fulger Pro" onPress={() => setOn((x) => !x)} style={{ height: 230, borderRadius: 28, borderWidth: 2, borderColor: on ? C.lime : C.edge, backgroundColor: C.card, padding: 20 }}>
            <Scanteie on={on} />
            <T weight="bold" style={{ fontSize: 22 }}>
              Fulger Pro
            </T>
            <T style={{ marginTop: 6, color: C.muted }}>{on ? "Ales. Atinge ca să-l lași." : "Atinge ca să-l alegi."}</T>
          </Pressable>
        </View>
      )}
    </View>
  );
}
