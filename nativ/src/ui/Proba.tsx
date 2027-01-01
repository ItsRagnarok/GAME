// Pașii probei peste chat, cu aceleași texte și același aspect ca pe site (demo-tur.tsx).
import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tr } from "@/lib/limba";
import { type Proba } from "@/lib/proba";
import { C, alfa, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Bolt, CALL_ICONS, Icon } from "@/ui/Bolt";
import { useReduceMotion } from "@/ui/Grup";
import { T } from "@/ui/kit";

const CHAT = "M4 5h16v11H8l-4 4z";
const CEAS = "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2";
const BIFA = "M5 12.5 10 17 19 7";

/** Apare pe rând, de jos (ca „fg-up” de pe site). */
function Pe({ i, children, style }: { i: number; children: ReactNode; style?: object }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 500, delay: 120 + i * 160, easing: Easing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, i, still]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>{children}</Animated.View>;
}

function Buton({ children, onPress, icon }: { children: string; onPress: () => void; icon?: boolean }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void vibreaza("atingere");
        onPress();
      }}
      style={({ pressed }) => ({ minHeight: 52, borderRadius: 999, backgroundColor: acc, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, opacity: pressed ? 0.85 : 1 })}
    >
      {icon ? <Icon d={CALL_ICONS.phone} size={19} color={C.onLime} /> : null}
      <T weight="bold" style={{ fontSize: 16, color: C.onLime }}>
        {children}
      </T>
    </Pressable>
  );
}

function Semn() {
  const acc = useAccent();
  return (
    <View style={{ alignSelf: "center", width: 76, height: 76, borderRadius: 24, borderWidth: 1, borderColor: amesteca(acc, 0.18), backgroundColor: amesteca(acc, 0.05), alignItems: "center", justifyContent: "center", shadowColor: acc, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } }}>
      <Bolt size={34} color={acc} />
    </View>
  );
}

/** Ecranul plin de peste chat. */
function Ecran({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityViewIsModal style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 14, paddingHorizontal: 24, paddingTop: Math.max(48, insets.top + 24), paddingBottom: Math.max(26, insets.bottom + 10) }}>{children}</ScrollView>
    </View>
  );
}

function Titlu({ t, s, i }: { t: string; s: string; i: number }) {
  return (
    <>
      <Pe i={i}>
        <T weight="bold" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.5, textAlign: "center" }}>
          {t}
        </T>
      </Pe>
      <Pe i={i + 1}>
        <T style={{ marginTop: -4, fontSize: 15, lineHeight: 21, color: C.muted, textAlign: "center" }}>{s}</T>
      </Pe>
    </>
  );
}

/** Începutul: „Îți arăt ce pot”. */
export function ProbaStart({ onStart }: { onStart: () => void }) {
  const acc = useAccent();
  const pasi = [
    [CHAT, "Scrie-mi", "3 mesaje, vezi cum răspund"],
    [CALL_ICONS.phone, "Sună-mă", "Vorbim pe bune, cu vocea mea"],
    [CEAS, "Te sun eu", "Chogni: mă trezesc singur și te caut"],
  ] as const;
  return (
    <Ecran>
      <Pe i={0} style={{ paddingTop: 24 }}>
        <Semn />
      </Pe>
      <Titlu i={1} t="Îți arăt ce pot" s="Trei pași scurți, gratis. Durează cam 3 minute." />
      {pasi.map(([d, t, s], k) => (
        <Pe key={t} i={3 + k}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", paddingHorizontal: 14, paddingVertical: 12 }}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: amesteca(acc, 0.1), alignItems: "center", justifyContent: "center" }}>
              <Icon d={d} size={18} color={acc} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="semibold" style={{ fontSize: 15 }}>
                {t}
              </T>
              <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>{s}</T>
            </View>
          </View>
        </Pe>
      ))}
      <Pe i={6} style={{ marginTop: "auto", paddingTop: 16 }}>
        <Buton onPress={onStart}>Începem</Buton>
      </Pe>
    </Ecran>
  );
}

/** Pasul 3: ce face Chogni, apoi te sună. */
export function ProbaChogni({ onSuna }: { onSuna: () => void }) {
  const acc = useAccent();
  return (
    <Ecran>
      <Pe i={0}>
        <View style={{ gap: 44, borderRadius: 24, borderWidth: 1, borderColor: C.edge, backgroundColor: amesteca(acc, 0.04), padding: 18 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View>
              <T weight="bold" style={{ fontSize: 30, lineHeight: 36, letterSpacing: -0.6, fontVariant: ["tabular-nums"] }}>
                03:14
              </T>
              <T style={{ fontSize: 13, color: C.muted }}>tu dormi, eu mă trezesc</T>
            </View>
            <Bolt size={34} color={acc} />
          </View>
          <View style={{ gap: 6 }}>
            {(["100%", "80%", "60%"] as const).map((w, k) => (
              <View key={w} style={{ width: w, height: 8, borderRadius: 6, backgroundColor: k ? "#242422" : alfa(acc, 0.35) }} />
            ))}
          </View>
        </View>
      </Pe>
      <Titlu i={1} t="Acum te sun eu" s="Așa lucrează Chogni, fără să-i ceri." />
      {["Mă trezesc singur, la ora aleasă de tine", "Citesc ce am vorbit și ce ai de făcut", "Dacă e ceva important, îți scriu sau te sun"].map((t, k) => (
        <Pe key={t} i={3 + k}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", paddingHorizontal: 12, paddingVertical: 11 }}>
            <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: amesteca(acc, 0.1), alignItems: "center", justifyContent: "center" }}>
              <T weight="bold" style={{ fontSize: 12, color: acc }}>
                {k + 1}
              </T>
            </View>
            <T style={{ flex: 1, fontSize: 14, lineHeight: 19 }}>{t}</T>
          </View>
        </Pe>
      ))}
      <Pe i={6} style={{ marginTop: "auto", paddingTop: 12 }}>
        <Buton onPress={onSuna} icon>
          Hai să încercăm
        </Buton>
      </Pe>
    </Ecran>
  );
}

/** Finalul probei. */
export function ProbaFinal({ onPlata, onLater }: { onPlata: () => void; onLater: () => void }) {
  const acc = useAccent();
  return (
    <Ecran>
      <Pe i={0} style={{ paddingTop: 32 }}>
        <Semn />
      </Pe>
      <Titlu i={1} t="Asta a fost demo-ul" s="Ai văzut tot ce pot. Cu abonament le ai pe toate." />
      <Pe i={3} style={{ gap: 10, paddingTop: 4 }}>
        {["Îmi scrii oricând, țin minte ce contează", "Ai minute de apel în fiecare lună", "Chogni: te caut eu când contează", "Gmail, Calendar, mementouri"].map((t) => (
          <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon d={BIFA} size={18} color={acc} width={2.4} />
            <T style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>{t}</T>
          </View>
        ))}
      </Pe>
      <Pe i={4} style={{ marginTop: "auto", paddingTop: 16 }}>
        <Buton onPress={onPlata}>Alege abonamentul</Buton>
      </Pe>
      <Pressable accessibilityRole="button" onPress={onLater} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        <T style={{ fontSize: 14, color: C.muted }}>Mai târziu</T>
      </Pressable>
    </Ecran>
  );
}

/** Bara de sus: la ce pas e și ce mai are. */
export function ProbaBara({ p, onPlata }: { p: Proba; onPlata: () => void }) {
  const acc = useAccent();
  const ramase = Math.max(0, p.max.mesaje - p.mesaje);
  const text = p.pas >= 4 ? "terminat" : p.pas === 3 ? "Pasul 3 · Chogni te sună" : p.pas === 2 || !ramase ? "Pasul 2 · sună-l pe Fulger" : ramase === 1 ? "Pasul 1 · 1 mesaj rămas" : `Pasul 1 · ${ramase} mesaje rămase`;
  const acum = p.pas >= 4 ? 4 : p.pas === 3 ? 3 : p.pas === 2 || !ramase ? 2 : 1;
  return (
    <View style={{ marginHorizontal: 12, marginTop: 8, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, borderWidth: 1, borderColor: amesteca(acc, 0.18), backgroundColor: amesteca(acc, 0.05), paddingLeft: 12, paddingRight: 8, paddingVertical: 8 }}>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: "row", gap: 5 }}>
          <T weight="bold" style={{ fontSize: 13, color: acc }}>
            Demo
          </T>
          <T numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>
            {text}
          </T>
        </View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", gap: 4 }}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={{ flex: 1, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: amesteca(acc, 0.12) }}>
              <View style={{ width: acum > n ? "100%" : acum === n ? "50%" : 0, height: 4, backgroundColor: acc }} />
            </View>
          ))}
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={onPlata} hitSlop={6} style={({ pressed }) => ({ minHeight: 36, borderRadius: 999, backgroundColor: acc, paddingHorizontal: 14, justifyContent: "center", opacity: pressed ? 0.85 : 1 })}>
        <T weight="bold" style={{ fontSize: 13, color: C.onLime }}>
          Ia Fulger
        </T>
      </Pressable>
    </View>
  );
}

const SUGESTII = ["Ce poți face pentru mine?", "Mâine am o întâlnire importantă", "Ține minte ceva despre mine"];

/** Sugestia din pasul 1, deasupra căsuței de scris. */
export function ProbaSugestie({ n, onPick }: { n: number; onPick: (t: string) => void }) {
  const acc = useAccent();
  const t = SUGESTII[Math.min(n, SUGESTII.length - 1)];
  return (
    <Pressable accessibilityRole="button" onPress={() => onPick(tr(t))} hitSlop={4} style={({ pressed }) => ({ alignSelf: "center", marginBottom: 8, minHeight: 36, justifyContent: "center", borderRadius: 999, borderWidth: 1, borderStyle: "dashed", borderColor: amesteca(acc, 0.35), paddingHorizontal: 14, opacity: pressed ? 0.6 : 1 })}>
      <T style={{ fontSize: 13, color: acc }}>{t}</T>
    </Pressable>
  );
}

/** După cele 3 mesaje: mergi la apel. */
export function ProbaSpreApel({ onSuna }: { onSuna: () => void }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ marginHorizontal: 12, marginBottom: Math.max(12, insets.bottom), gap: 4, borderRadius: 22, borderWidth: 1, borderColor: amesteca(acc, 0.18), backgroundColor: amesteca(acc, 0.04), padding: 16 }}>
      <T weight="semibold" style={{ fontSize: 16, textAlign: "center" }}>
        Ai văzut cum scriu
      </T>
      <T style={{ marginBottom: 8, fontSize: 14, lineHeight: 19, color: C.muted, textAlign: "center" }}>Acum ascultă-mă. Pasul 2: mă suni și vorbim.</T>
      <Buton onPress={onSuna} icon>
        Sună-l pe Fulger
      </Buton>
    </View>
  );
}

/** Proba s-a terminat: în locul căsuței de scris rămâne drumul spre abonament. */
export function ProbaTerminata({ onPlata }: { onPlata: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingHorizontal: 12, paddingTop: 10, paddingBottom: Math.max(12, insets.bottom) }}>
      <Buton onPress={onPlata}>Demo terminat · Alege abonamentul</Buton>
    </View>
  );
}

/** În apel: ce are de spus la test (se bifează pe rând), apoi câte replici libere mai are. */
export function ProbaTest({ cuvinte, ok, ramase, auzit }: { cuvinte: string[]; ok: number; ramase: number; auzit: string }) {
  const acc = useAccent();
  const test = ok < cuvinte.length;
  return (
    <View style={{ marginHorizontal: 20, marginTop: 4, borderRadius: 20, borderWidth: 1, borderColor: C.edge, backgroundColor: "#141413", paddingHorizontal: 14, paddingVertical: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
        <T weight="bold" style={{ fontSize: 13, color: C.muted }}>
          {test ? "Spune cu voce tare" : "Acum vorbește liber"}
        </T>
        <T weight="bold" brut={test} style={{ fontSize: 13, color: test ? C.muted : acc }}>
          {test ? `${ok + 1} / ${cuvinte.length}` : ramase === 1 ? "1 replică rămasă" : `${ramase} replici rămase`}
        </T>
      </View>
      {test ? (
        <T brut weight="semibold" style={{ marginTop: 4, fontSize: 19, lineHeight: 25, color: acc }}>
          {cuvinte[ok]}
        </T>
      ) : (
        <T style={{ marginTop: 4, fontSize: 14, lineHeight: 19, color: C.muted }}>Zi-i orice. Apelul se închide singur.</T>
      )}
      {test && auzit ? (
        <T brut numberOfLines={1} style={{ marginTop: 6, fontSize: 14, color: C.soft }}>
          {auzit}
        </T>
      ) : null}
      <View style={{ marginTop: 10, flexDirection: "row", gap: 6 }}>
        {cuvinte.map((c, i) => (
          <View key={c} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < ok ? acc : C.edge }} />
        ))}
      </View>
    </View>
  );
}
