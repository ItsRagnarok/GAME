// „Consumul tău”: cât a mai rămas din luna asta, doar în procente (niciodată bani), pe ce s-a dus și celelalte limite.
// Pro: fulgerul e o sticlă cu lichid care se mișcă după telefon. Fulger simplu: un ecran scurt.
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, View, useWindowDimensions } from "react-native";
import { useAnimatedReaction, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { NUME_VARIANTA, consumLung, consumLungStiut, useConsum, type Categorie, type ConsumLung, type ConsumScurt } from "@/lib/consum";
import { planStiut } from "@/lib/cont";
import { tr, useLimbaUi } from "@/lib/limba";
import { arePlataApple, gestioneaza } from "@/lib/plata";
import { dataText } from "@/lib/retragere";
import { useStore } from "@/lib/store";
import { C, amesteca, useAccent } from "@/lib/theme";
import { Bolt, CALL_ICONS, CHAT_ICONS, ICONS, Icon } from "@/ui/Bolt";
import { FulgerLichid } from "@/ui/FulgerLichid";
import { Grup, Sectiune, lin, useReduceMotion } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { Button, T } from "@/ui/kit";

const PE: Record<Categorie, { nume: string; ic: string }> = {
  conversatii: { nume: "Conversații", ic: ICONS.chat },
  cautari: { nume: "Căutări pe internet", ic: ICONS.search },
  chogni: { nume: "Chogni", ic: ICONS.chogni },
  memorie: { nume: "Memorie și mail", ic: ICONS.nucleu },
  altele: { nume: "Altele", ic: "M6.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0zM13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0zM20.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0z" },
};
const GOL = "#2A2A28";
const CIFRE = { fontVariant: ["tabular-nums" as const] };
/** Ziua nu se desparte de lună la capăt de rând. */
const ziua = (ms: number, en: boolean) => dataText(ms, en, false).replace(" ", "\u00a0");

export default function Consum() {
  const acc = useAccent();
  const scurt = useConsum();
  const [lung, setLung] = useState(() => {
    const l = consumLungStiut();
    // de luna trecută: între timp s-a luat de la zero
    return l && l.revine > Date.now() ? l : null;
  });
  const [stare, setStare] = useState<"cauta" | "gata" | "eroare">("cauta");

  const ia = useCallback(async () => {
    const prima = !consumLungStiut();
    setStare("cauta");
    try {
      const d = await consumLung();
      if (prima) lin();
      setLung(d);
      setStare("gata");
    } catch {
      setStare("eroare");
    }
  }, []);
  // și la întoarcerea de pe ecranul de plată
  useFocusEffect(
    useCallback(() => {
      void ia();
    }, [ia]),
  );

  const d = scurt ?? lung;
  const eroare = stare === "eroare" && !lung ? <Eroare text={d ? "Restul n-a venit acum." : "N-am putut citi consumul acum."} onPress={() => void ia()} /> : null;
  return (
    <Page title="Consumul tău" setari>
      {!d ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 96 }}>
          {eroare ??
            (stare === "gata" ? (
              <T style={{ paddingHorizontal: 20, lineHeight: 22, color: C.soft, textAlign: "center" }}>Aici vezi cât ai folosit, după ce îți alegi abonamentul.</T>
            ) : (
              <ActivityIndicator color={acc} accessibilityLabel={tr("Se încarcă")} />
            ))}
        </View>
      ) : d.pro ? (
        <Pro d={d} lung={lung} eroare={eroare} />
      ) : (
        <Simplu d={d} lung={lung} eroare={eroare} />
      )}
    </Page>
  );
}

function Pro({ d, lung, eroare }: { d: ConsumScurt; lung: ConsumLung | null; eroare: ReactNode }) {
  const acc = useAccent();
  const en = useLimbaUi() === "en";
  const still = useReduceMotion();
  const { width } = useWindowDimensions();
  const ramas = 100 - d.folosit;
  const nivel = useSharedValue(still ? ramas / 100 : 1);
  // Pro stins, Pro V3.2 aprins. Fără alegere, o singură culoare și niciun nume.
  const culori = [amesteca(acc, 0.55), acc];
  const bucati = (p: number, v: number) => (d.alegere ? [{ p, c: culori[0] }, { p: v, c: culori[1] }] : [{ p: p + v, c: acc }]);
  const ritm = lung?.ritm;
  // luna se reia oricum la „revine”: se poate termina cel târziu cu o clipă înainte
  const gata = ritm && "gata" in ritm ? Math.min(ritm.gata, d.revine - 60_000) : 0;
  const cuV32 = d.alegere && d.varianta === "v32";
  // pe 390 e ca în schiță; pe ecrane mici se strâng împreună sticla și cifra
  const k = (width - 44) / 346;
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 8, paddingLeft: 4, marginBottom: -4 }}>
        <FulgerLichid plin={ramas / 100} size={Math.round(186 * Math.min(1.12, k))} nivel={nivel} />
        <Cifre d={d} nivel={nivel} marime={Math.round(58 * Math.min(1, k))} />
      </View>
      {d.folosit > 0 ? (
        <Grup>
          <View style={{ padding: 16, gap: 12 }}>
            <Bara parti={bucati(d.folosit - d.v32, d.v32)} h={14} />
            {d.alegere ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 20, rowGap: 6 }}>
                {(["pro", "v32"] as const).map((v, i) => (
                  <View key={v} accessible style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: culori[i] }} />
                    <T brut style={{ fontSize: 14, lineHeight: 20, color: C.soft }}>
                      {NUME_VARIANTA[v]}{"  "}
                      <T brut weight="semibold" style={[{ fontSize: 14, lineHeight: 20 }, CIFRE]}>
                        {i ? d.v32 : d.folosit - d.v32}%
                      </T>
                    </T>
                  </View>
                ))}
              </View>
            ) : null}
            {ritm && "final" in ritm ? <Gri>{`În ritmul ăsta ajungi pe la ${ritm.final}% până la final de lună.`}</Gri> : null}
            {gata ? (
              <Gri brut>
                {en
                  ? `At this pace, what's left runs out around ${ziua(gata, true)}.${cuV32 ? " On Pro, it lasts longer." : ""}`
                  : `În ritmul ăsta, ce a rămas se termină cam pe ${ziua(gata, false)}.${cuV32 ? " Pe Pro ține mai mult." : ""}`}
              </Gri>
            ) : null}
          </View>
        </Grup>
      ) : null}
      {d.faraLimita ? <FaraLimita /> : null}
      {eroare ?? (
        <>
          {d.folosit > 0 && (!lung || lung.pe.length) ? (
            <Bloc titlu="Pe ce s-a dus">
              {lung
                ? lung.pe.map((x) => (
                    <Linie
                      key={x.k}
                      {...(PE[x.k] ?? PE.altele)}
                      val={`${x.p + x.v32}%`}
                      spus={d.alegere ? `${NUME_VARIANTA.pro} ${x.p}%, ${NUME_VARIANTA.v32} ${x.v32}%` : undefined}
                      parti={bucati(x.p, x.v32)}
                    />
                  ))
                : [112, 148, 72].map((w) => <Asteapta key={w} w={w} />)}
            </Bloc>
          ) : null}
          <Limite lung={lung} />
        </>
      )}
    </>
  );
}

/** Locul unui rând, cât vine lista. */
function Asteapta({ w }: { w: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ paddingVertical: 13, paddingHorizontal: 16, gap: 9 }}>
      <View style={{ height: 20, justifyContent: "center" }}>
        <View style={{ marginLeft: 31, width: w, height: 12, borderRadius: 6, backgroundColor: "#242422" }} />
      </View>
      <View style={{ marginLeft: 31, height: 5, borderRadius: 3, backgroundColor: "#1E1E1D" }} />
    </View>
  );
}

/** Cifrele de lângă sticlă numără odată cu lichidul. Doar bucata asta se redesenează, la fiecare procent. */
function Cifre({ d, nivel, marime }: { d: ConsumScurt; nivel: SharedValue<number>; marime: number }) {
  const en = useLimbaUi() === "en";
  const still = useReduceMotion();
  const [n, setN] = useState(still ? 100 - d.folosit : 100);
  useAnimatedReaction(
    () => Math.round(nivel.value * 100),
    (acum, inainte) => {
      if (acum !== inainte) scheduleOnRN(setN, acum);
    },
  );
  const terminat = d.folosit >= 100 && !d.faraLimita;
  const folosit = (p: number) => (!d.folosit ? "Încă n-ai folosit nimic." : terminat && p >= 100 ? "Ai folosit tot." : `Ai folosit ${p}%.`);
  const cand = ziua(d.revine, en);
  const data = terminat ? (en ? `Fulger is back on ${cand}.` : `Fulger revine pe ${cand}.`) : en ? `Recharges on ${cand}.` : `Se reîncarcă pe ${cand}.`;
  const mic = { fontSize: 14, lineHeight: 20, color: C.muted };
  return (
    <View accessible accessibilityLabel={`${100 - d.folosit}% ${tr("rămas luna asta")}. ${tr(folosit(d.folosit))} ${data}`} style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <T brut weight="bold" numberOfLines={1} maxFontSizeMultiplier={1} style={[{ fontSize: marime, lineHeight: Math.round(marime * 1.08), letterSpacing: -0.05 * marime }, CIFRE]}>
        {n}%
      </T>
      <T style={{ lineHeight: 20, color: C.soft }}>rămas luna asta</T>
      <View style={{ marginTop: 14 }}>
        <T style={[mic, CIFRE]}>{folosit(100 - n)}</T>
        <T brut style={[mic, terminat && { color: C.text }]}>
          {data}
        </T>
      </View>
    </View>
  );
}

function Simplu({ d, lung, eroare }: { d: ConsumScurt; lung: ConsumLung | null; eroare: ReactNode }) {
  const acc = useAccent();
  const en = useLimbaUi() === "en";
  // Unde duce butonul: abonatul din App Store schimbă planul acolo, cine n-are abonament alege unul. Cine a plătit cu cardul
  // n-are ce apăsa în aplicație, deci nu vede cardul.
  const plan = planStiut(useStore((a) => a.email));
  const spre = plan?.apple ? (arePlataApple ? () => void gestioneaza() : null) : plan?.platit || (!arePlataApple && !plan) ? null : () => router.push("/plata?din=setari");
  return (
    <>
      <Grup>
        <View style={{ paddingTop: 20, paddingHorizontal: 18, paddingBottom: 18, gap: 14 }}>
          <View accessible style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 10 }}>
            <T brut weight="bold" maxFontSizeMultiplier={1.3} style={[{ fontSize: 52, lineHeight: 54, letterSpacing: -2 }, CIFRE]}>
              {d.folosit}%
            </T>
            <T style={{ color: C.soft }}>folosit luna asta</T>
          </View>
          <Bara parti={[{ p: d.folosit, c: acc }]} h={12} />
          {d.folosit >= 100 && !d.faraLimita ? (
            <T brut style={{ fontSize: 14, lineHeight: 20, color: C.soft }}>
              {en ? `You've used it all. Fulger is back on ${ziua(d.revine, true)}.` : `Ai folosit tot. Fulger revine pe ${ziua(d.revine, false)}.`}
            </T>
          ) : (
            <Gri brut>{en ? `Starts again from zero on ${ziua(d.revine, true)}.` : `Se reia de la zero pe ${ziua(d.revine, false)}.`}</Gri>
          )}
        </View>
      </Grup>
      {d.faraLimita ? <FaraLimita /> : null}
      {eroare ?? <Limite lung={lung} />}
      {spre ? (
        <Bloc titlu="Vrei mai mult?">
          <View style={{ padding: 16, gap: 14 }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Bolt size={24} color={acc} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <T weight="semibold" style={{ fontSize: 16, lineHeight: 22 }}>
                  Fulger Pro
                </T>
                <T style={{ fontSize: 15, lineHeight: 21, color: C.soft }}>
                  {d.alegere ? "Răspunsuri mai bune, 30 de minute de apel și Pro V3.2 pentru lucruri grele." : "Răspunsuri mai bune și 30 de minute de apel."}
                </T>
              </View>
            </View>
            <Button onPress={spre}>Vezi Fulger Pro</Button>
          </View>
        </Bloc>
      ) : null}
    </>
  );
}

/** Minutele de apel și pozele. Cât vin de la server, rândurile stau la locul lor, fără cifre. */
function Limite({ lung }: { lung: ConsumLung | null }) {
  const din = (n: number, tot: number) => [{ p: tot > 0 ? Math.min(100, (n / tot) * 100) : 0, c: C.soft }];
  const min = lung?.apel.min;
  return (
    <Bloc titlu="Alte limite">
      <Linie
        nume="Apeluri luna asta"
        ic={CALL_ICONS.phone}
        val={!lung ? "" : min == null ? "n-am putut citi acum" : `${min} din ${lung.apel.din} ${lung.apel.din >= 20 ? "de " : ""}minute`}
        stins={min == null}
        parti={lung && min == null ? undefined : din(min ?? 0, lung?.apel.din ?? 0)}
      />
      <Linie nume="Poze trimise azi" ic={CHAT_ICONS.photo} val={lung ? `${lung.poze.n} din ${lung.poze.din}` : ""} parti={din(lung?.poze.n ?? 0, lung?.poze.din ?? 0)} />
    </Bloc>
  );
}

function Linie({ ic, nume, val, spus, stins, parti }: { ic: string; nume: string; val: string; spus?: string; stins?: boolean; parti?: { p: number; c: string }[] }) {
  return (
    <View accessible accessibilityLabel={[tr(nume), tr(val), spus].filter(Boolean).join(", ")} style={{ paddingVertical: 13, paddingHorizontal: 16, gap: 9 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Icon d={ic} size={19} width={1.8} />
        <T weight="medium" style={{ flex: 1, minWidth: 0, lineHeight: 20 }}>
          {nume}
        </T>
        <T weight={stins ? "regular" : "semibold"} style={[{ flexShrink: 0, fontSize: stins ? 13.5 : 15, lineHeight: 20, color: stins ? C.muted : C.text }, CIFRE]}>
          {val}
        </T>
      </View>
      {parti ? (
        <View style={{ marginLeft: 31 }}>
          <Bara parti={parti} />
        </View>
      ) : null}
    </View>
  );
}

/** O bară la scara 0–100, cu una sau două bucăți colorate; crește lin la intrare. Cifrele scriu alături, deci cititorul de ecran o sare. */
function Bara({ parti, h = 5 }: { parti: { p: number; c: string }[]; h?: number }) {
  const still = useReduceMotion();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  const cat = parti.reduce((a, x) => a + x.p, 0);
  const are = cat > 0;
  useEffect(() => {
    if (!are) return;
    if (still) return v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 1100, delay: 150, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [are, still, v]);
  const bucati = parti.filter((x) => x.p > 0);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: h, borderRadius: h / 2, overflow: "hidden", backgroundColor: GOL }}>
      {are ? (
        <Animated.View style={{ flexDirection: "row", gap: h > 5 ? 3 : 2, height: h, width: `${cat}%`, minWidth: h, transformOrigin: "left", transform: [{ scaleX: v }] }}>
          {bucati.map((x) => (
            <View key={x.c} style={{ flexGrow: x.p, flexBasis: 0, minWidth: 3, borderRadius: bucati.length > 1 ? 3 : h / 2, backgroundColor: x.c }} />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

function Bloc({ titlu, children }: { titlu: string; children: ReactNode }) {
  return (
    <View>
      <Sectiune style={{ marginTop: 0, paddingHorizontal: 6 }}>{titlu}</Sectiune>
      <Grup>{children}</Grup>
    </View>
  );
}

function Gri({ children, brut }: { children: string; brut?: boolean }) {
  return (
    <T brut={brut} style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>
      {children}
    </T>
  );
}

const FaraLimita = () => <T style={{ marginTop: -8, marginHorizontal: 6, fontSize: 13, lineHeight: 18, color: C.dim }}>Contul tău n-are limită. Procentul e ca la un cont obișnuit.</T>;

function Eroare({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <View style={{ alignItems: "center", gap: 14, paddingVertical: 8 }}>
      <T accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ lineHeight: 22, color: C.soft, textAlign: "center" }}>
        {text}
      </T>
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 20, borderRadius: 22, borderWidth: 1, borderColor: "#3A3A37", opacity: pressed ? 0.7 : 1 })}>
        <T weight="semibold">Mai încearcă</T>
      </Pressable>
    </View>
  );
}
