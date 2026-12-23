// Cardul cu mailul scris de Fulger (ca pe site): Trimite, Modifică, Renunță. Pleacă doar când apasă omul, și îl mai poate opri 5 secunde.
// Ce arată cardul hotărăște lib/mail-stare.ts; dacă a plecat sau nu știe serverul. „Modifică” deschide foaia de scris (ScrieMail).
import { router } from "expo-router";
import { memo, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { laGoogle } from "@/lib/google-voie";
import { limbaUi, tr } from "@/lib/limba";
import { deschideScris, mailuri, useScris, type Scris } from "@/lib/mail";
import { adreseleDin, candA, MAX_CATRE, RAZGANDIRE, type BlocMail } from "@/lib/mail-bloc";
import { vedeMail, type Piedica } from "@/lib/mail-stare";
import { alfa, amesteca, C, F, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon } from "@/ui/Bolt";
import { lin } from "@/ui/Grup";
import { T } from "@/ui/kit";

const BIFA = "M5 12.5l4.5 4.5L19 7.5";
const CARD = "#161615";
const ROSU = "#FF9C8F";

const adresaGresita = (catre: string) =>
  adreseleDin(catre).length ? "" : !catre.trim() ? "Scrie adresa la care îl trimit." : catre.split(/[,;]/).length > MAX_CATRE ? "Pot să-l trimit la cel mult 5 adrese odată." : "Verifică adresa la care îl trimiți.";

function Rand({ nume, children }: { nume: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <T style={{ width: 58, fontSize: 13.5, lineHeight: 19, color: C.muted }}>{nume}</T>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Btn({ text, onPress, plin, ingust, disabled }: { text: string; onPress: () => void; plin?: boolean; ingust?: boolean; disabled?: boolean }) {
  useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        minWidth: plin && !ingust ? 104 : 0,
        paddingHorizontal: ingust ? (plin ? 16 : 12) : plin ? 20 : 16,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: plin ? C.lime : "transparent",
        borderWidth: plin ? 0 : 1,
        borderColor: C.edge,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <T weight={plin ? "bold" : "semibold"} style={{ fontSize: 15, color: plin ? C.onLime : C.text }}>
        {text}
      </T>
    </Pressable>
  );
}

/** Bara care scade cât îl mai poți opri. Pe firul nativ. */
function Bara({ at }: { at: number }) {
  useAccent();
  const [w, setW] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const trecut = Math.min(RAZGANDIRE, Math.max(0, Date.now() - at));
    v.setValue(trecut / RAZGANDIRE);
    const a = Animated.timing(v, { toValue: 1, duration: RAZGANDIRE - trecut, easing: Easing.linear, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [at, v]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 3, marginTop: 10, backgroundColor: C.line, overflow: "hidden" }}>
      {w > 0 && <Animated.View style={{ width: w, height: 3, backgroundColor: C.lime, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -w] }) }] }} />}
    </View>
  );
}

export const CardMail = memo(function CardMail({ bloc, conv }: { bloc: BlocMail; conv: string }) {
  const acc = useAccent();
  const ingust = useWindowDimensions().width <= 360;
  const v = useSyncExternalStore(mailuri.abonare, () => mailuri.vazut(conv));
  /** A apăsat Oprește și așteaptă să afle dacă l-a mai prins. */
  const [opresc, setOpresc] = useState(false);
  const [intreb, setIntreb] = useState(false);
  /** Google e deschis, așteptăm să termine. */
  const [astept, setAstept] = useState(false);
  const [google, setGoogle] = useState("");
  const viu = useRef(true);
  useEffect(() => {
    viu.current = true;
    return () => void (viu.current = false);
  }, []);
  const faraAdrese = !v.adrese;
  // Întrebăm serverul de cum începe să-l scrie: până termină, știm deja de pe ce adresă poate pleca.
  useEffect(() => {
    if (faraAdrese) void mailuri.citeste(conv);
  }, [conv, faraAdrese]);

  const { m, fata, piedica, gmail, eroare, refuzati, at } = vedeMail(bloc, v);
  const fost = useRef(fata);
  useEffect(() => {
    if (fata === fost.current) return;
    if (fata === "trimis" && (fost.current === "pleaca" || fost.current === "trimite")) void vibreaza("succes");
    fost.current = fata;
    setOpresc(false);
  }, [fata]);

  const modifica = (mesaj = "") => deschideScris({ conv, bloc, m, mesaj });
  const trimite = (iar = false) => {
    const rau = adresaGresita(m.catre);
    if (rau) return modifica(rau);
    void vibreaza("trimite");
    lin();
    void mailuri.trimite(conv, m, iar);
  };
  const tine = (stare: "ciorna" | "renuntat") => {
    lin();
    mailuri.tine(conv, m, stare);
  };
  const daVoie = async () => {
    if (astept) return;
    setAstept(true);
    setGoogle("");
    const g = await laGoogle("trimite", m.de, acc, () => viu.current);
    if (!g) return;
    setAstept(false);
    if (g.r === "faratrimis") setGoogle("N-ai bifat trimiterea de mailuri, așa că le poate doar citi. Mai încearcă și las-o bifată.");
    else if (g.r !== "trimite" && g.r !== "anulat") setGoogle("N-a mers conectarea. Mai încearcă.");
    mailuri.reciteste();
  };

  const spune = (text: string, rosu = false) => <T style={{ paddingHorizontal: 16, paddingTop: 12, fontSize: 14, lineHeight: 19, color: rosu ? ROSU : C.soft }}>{text}</T>;
  const jos = (copii: ReactNode) => <View style={{ flexDirection: "row", alignItems: "center", gap: ingust ? 6 : 8, paddingHorizontal: ingust ? 12 : 14, paddingTop: 12, paddingBottom: 14 }}>{copii}</View>;
  const stare = (text: string, bifa = false, cand = "") => (
    <View accessible accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 }}>
      {bifa && <Icon d={BIFA} size={20} color={C.lime} width={2} />}
      <T style={{ flexShrink: 1, fontSize: 15, lineHeight: 20, color: C.soft }}>{text}</T>
      {!!cand && (
        <T brut style={{ fontSize: 13.5, lineHeight: 20, color: C.muted }}>
          {cand}
        </T>
      )}
    </View>
  );
  const valoare = (t: string) => (
    <T brut weight="medium" style={{ fontSize: 13.5, lineHeight: 19 }}>
      {t}
    </T>
  );
  const gol = (t: string) => <T style={{ fontSize: 13.5, lineHeight: 19, color: C.muted }}>{t}</T>;
  /** De ce nu poate pleca de pe adresa asta, și butonul care rezolvă. */
  const deCe = (p: Piedica) =>
    p === "voie"
      ? spune(google || "Ca să-l trimit de pe adresa asta, Google trebuie să-mi dea voie. O singură dată.", !!google)
      : spune(p === "oprit" ? "Ai oprit trimisul de pe adresa asta. Îl pornești din Conexiuni." : p === "expirat" ? "Nu mai am acces la adresa asta. O legi din nou din Conexiuni." : "Ca să-l trimit, leagă-ți adresa de mail din Conexiuni.");
  const rezolva = (p: Piedica) =>
    p === "voie" ? (
      <Btn text={astept ? "Aștept…" : "Dă-mi voie să trimit"} plin ingust={ingust} disabled={astept} onPress={() => void daVoie()} />
    ) : (
      <Btn text="Conexiuni" plin ingust={ingust} onPress={() => router.push("/conexiuni")} />
    );
  const nume = bloc.nume && m.catre === bloc.catre ? bloc.nume : "";
  const cui = [nume, m.catre].filter(Boolean).join(", ");

  return (
    <View style={{ alignSelf: "stretch", marginVertical: 6, borderRadius: 20, borderCurve: "continuous", borderWidth: 1, borderColor: C.edge, backgroundColor: CARD, overflow: "hidden" }}>
      <View style={{ gap: 4, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Rand nume="Către">{cui || !bloc.gata ? valoare(cui) : gol("Încă fără adresă")}</Rand>
        {!!m.de && <Rand nume="De pe">{valoare(m.de)}</Rand>}
        <Rand nume="Subiect">{m.subiect || !bloc.gata ? valoare(m.subiect) : gol("Fără subiect")}</Rand>
      </View>
      <T brut selectable style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, fontSize: 15.5, lineHeight: 23 }}>
        {m.text}
      </T>
      {fata === "pleaca" && <Bara at={at} />}
      {!bloc.gata ? (
        <View style={{ height: 12 }} />
      ) : fata === "incarca" ? (
        jos(<View style={{ height: 44, width: 104, borderRadius: 22, backgroundColor: C.bubble }} />)
      ) : fata === "nustiu" ? (
        jos(
          <>
            {stare("Nu pot verifica acum mailul ăsta.")}
            <Btn
              text="Mai încearcă"
              ingust={ingust}
              disabled={intreb}
              onPress={() => {
                setIntreb(true);
                void mailuri.citeste(conv).finally(() => viu.current && setIntreb(false));
              }}
            />
          </>,
        )
      ) : fata === "gata" ? (
        <>
          {!!eroare && spune(eroare, true)}
          {jos(
            <>
              <Btn text="Trimite" plin ingust={ingust} onPress={() => trimite()} />
              <Btn text="Modifică" ingust={ingust} onPress={() => modifica()} />
              <Pressable accessibilityRole="button" onPress={() => tine("renuntat")} hitSlop={{ left: 6, right: 8 }} style={({ pressed }) => ({ marginLeft: "auto", minHeight: 44, justifyContent: "center", paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
                <T style={{ fontSize: 14, color: C.muted }}>Renunță</T>
              </Pressable>
            </>,
          )}
        </>
      ) : fata === "voie" || fata === "oprit" || fata === "expirat" || fata === "fara" ? (
        <>
          {deCe(fata)}
          {jos(
            <>
              {rezolva(fata)}
              <Btn text="Modifică" ingust={ingust} onPress={() => modifica()} />
            </>,
          )}
        </>
      ) : fata === "pleaca" || fata === "trimite" ? (
        jos(
          <>
            {stare("Se trimite…")}
            {fata === "pleaca" && (
              <Btn
                text="Oprește"
                ingust={ingust}
                disabled={opresc}
                onPress={() => {
                  setOpresc(true);
                  void mailuri.opreste(conv, m).finally(() => viu.current && setOpresc(false));
                }}
              />
            )}
          </>,
        )
      ) : fata === "trimis" ? (
        <>
          {jos(stare("Trimis", true, at ? candA(at, limbaUi() === "en") : ""))}
          {!!refuzati && (
            <T brut style={{ marginTop: -6, paddingHorizontal: 16, paddingBottom: 14, fontSize: 14, lineHeight: 19, color: ROSU }}>
              {`${tr("N-a ajuns la")} ${refuzati}`}
            </T>
          )}
        </>
      ) : fata === "renuntat" ? (
        jos(
          <>
            {stare("Nu l-am trimis.")}
            <Btn text="Adu-l înapoi" ingust={ingust} onPress={() => tine("ciorna")} />
          </>,
        )
      ) : (
        <>
          {spune(
            gmail
              ? "Nu știu sigur dacă a plecat: serverul de mail nu mi-a confirmat. Uită-te în „Trimise” înainte să-l trimiți din nou."
              : "Nu știu sigur dacă a plecat: serverul de mail nu mi-a confirmat. Poate a ajuns deja: întreabă-l pe cel căruia i-ai scris, înainte să-l trimiți din nou.",
          )}
          {piedica ? (
            deCe(piedica)
          ) : eroare ? (
            <T brut style={{ paddingHorizontal: 16, paddingTop: 12, fontSize: 14, lineHeight: 19, color: ROSU }}>
              {`${tr("Ultima încercare:")} ${tr(eroare)}`}
            </T>
          ) : null}
          {jos(piedica ? rezolva(piedica) : <Btn text="Trimite din nou" ingust={ingust} onPress={() => trimite(true)} />)}
        </>
      )}
    </View>
  );
});

/** „Scrie-i un răspuns”, sub mesajul despre un mail important. */
export function ButonRaspuns({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 44, justifyContent: "center", marginTop: 8, marginBottom: 2, paddingHorizontal: 16, borderRadius: 22, backgroundColor: amesteca(acc, 0.16), opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}
    >
      <T weight="semibold" style={{ fontSize: 15, color: acc }}>
        Scrie-i un răspuns
      </T>
    </Pressable>
  );
}

const camp = { minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontFamily: F.regular, fontSize: 16 } as const;

/** Foaia în care schimbi mailul. Stă o singură dată în ecranul de chat; „ascuns” = aplicația e blocată (ce ai scris rămâne). */
export function ScrieMail({ ascuns }: { ascuns: boolean }) {
  const s = useScris();
  // Cât coboară foaia, înăuntru rămâne mailul de dinainte; la următorul pornește curată.
  const [t, setT] = useState<{ s: Scris; n: number } | null>(null);
  if (s && s !== t?.s) setT({ s, n: (t?.n ?? 0) + 1 });
  return t && <Foaie key={t.n} s={t.s} deschis={!!s && !ascuns} />;
}

function Foaie({ s, deschis }: { s: Scris; deschis: boolean }) {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const adrese = useSyncExternalStore(mailuri.abonare, () => mailuri.vazut(s.conv)).adrese ?? [];
  const [catre, setCatre] = useState(s.m.catre);
  const [de, setDe] = useState(s.m.de);
  const [subiect, setSubiect] = useState(s.m.subiect);
  const [text, setText] = useState(s.m.text);
  const [gresit, setGresit] = useState(s.mesaj);
  const inchide = () => deschideScris(null);
  const gata = () => {
    const rau = adresaGresita(catre) || (text.trim() ? "" : "Mailul e gol.");
    if (rau) {
      void vibreaza("eroare");
      return setGresit(rau);
    }
    const n = { ...s.m, de, catre: catre.trim(), subiect: subiect.trim(), text: text.trim() };
    const b = s.bloc;
    if (n.de !== s.m.de || n.catre !== s.m.catre || n.subiect !== s.m.subiect || n.text !== s.m.text)
      mailuri.tine(s.conv, { ...n, schimbat: s.m.schimbat || n.catre !== b.catre || n.subiect !== b.subiect || n.text !== b.text }, "ciorna");
    inchide();
  };
  const eticheta = (t: string) => (
    <T weight="semibold" style={{ marginBottom: 6, marginLeft: 4, fontSize: 13, color: C.muted }}>
      {t}
    </T>
  );
  return (
    <Modal visible={deschis} animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal={false} onRequestClose={inchide}>
      {/* pe iPhone face loc tastaturii chiar lista (jos); pe Android foaia e pe tot ecranul și trebuie ridicată */}
      <KeyboardAvoidingView behavior={Platform.OS === "android" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingTop: Platform.OS === "ios" ? 14 : Math.max(14, insets.top), paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Pressable accessibilityRole="button" onPress={inchide} hitSlop={8} style={({ pressed }) => ({ minHeight: 44, minWidth: 72, justifyContent: "center", paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 16, color: C.muted }}>Înapoi</T>
          </Pressable>
          <T weight="semibold" style={{ fontSize: 17 }}>
            Modifică mailul
          </T>
          <Btn text="Gata" plin ingust onPress={gata} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ gap: 16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: insets.bottom + 24 }}>
          {!!gresit && <T style={{ fontSize: 14, lineHeight: 19, color: ROSU }}>{gresit}</T>}
          <View>
            {eticheta("Către")}
            <TextInput
              value={catre}
              onChangeText={(x) => (setCatre(x), setGresit(""))}
              autoFocus={!!s.mesaj}
              placeholder={tr("nume@firma.ro")}
              placeholderTextColor={C.dim}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              accessibilityLabel={tr("Către")}
              style={camp}
            />
          </View>
          {adrese.length > 1 && (
            <View accessibilityRole="radiogroup">
              {eticheta("De pe")}
              <View style={{ borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", overflow: "hidden" }}>
                {adrese.map((a, i) => {
                  const on = a.email === de;
                  return (
                    <Pressable key={a.email} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.email} onPress={() => setDe(a.email)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, backgroundColor: on ? alfa(acc, 0.1) : pressed ? "rgba(255,255,255,.04)" : "transparent" })}>
                      <T brut weight={on ? "semibold" : "regular"} numberOfLines={1} style={{ flex: 1, fontSize: 15.5 }}>
                        {a.email}
                      </T>
                      {on && <Icon d={BIFA} size={18} color={acc} width={2.2} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          <View>
            {eticheta("Subiect")}
            <TextInput value={subiect} onChangeText={setSubiect} maxLength={300} accessibilityLabel={tr("Subiect")} style={camp} />
          </View>
          <View>
            {eticheta("Mailul")}
            <TextInput value={text} onChangeText={(x) => (setText(x), setGresit(""))} multiline scrollEnabled={false} maxLength={20_000} textAlignVertical="top" accessibilityLabel={tr("Textul mailului")} style={{ ...camp, minHeight: 220, lineHeight: 23, paddingTop: 14, paddingBottom: 14 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
