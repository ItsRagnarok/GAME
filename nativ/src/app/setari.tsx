// Setări, ca pe site: abonamentul (doar starea), notificările, invitațiile, limba, tema, datele tale și contul.
// Pe iPhone nu se cumpără nimic de aici: nici prețuri, nici linkuri de plată.
import * as Application from "expo-application";
import Constants from "expo-constants";
import { router, useFocusEffect, useNavigation } from "expo-router";
import { FoaieLegala, type Pagina } from "@/ui/Legal";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AccessibilityInfo, Alert, AppState, Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cereDinNouAcord, retrageAcord, trimiteInainteDeIesire, uitaAcordul, useAcord } from "@/lib/acord";
import { logout } from "@/lib/api";
import { CHOGNI_DEFAULT, TACERE, schimbaTacere } from "@/lib/chogni";
import { doarEcranul } from "@/lib/navigare";
import { NIMIC_GASIT, arePlataApple, gestioneaza, restaureaza } from "@/lib/plata";
import { askExactAlarms, disableNotifications, enableNotifications, exactAlarmsOk, resetAhead, stop } from "@/lib/brain";
import { cheieProfil } from "@/lib/conv";
import {
  antrenare,
  invita,
  invitaStiut,
  limba,
  linkInvitatie,
  planStiut,
  planStiutDePeDisc,
  planul,
  schimbaLimba,
  setAntrenare,
  stergeContul,
  textInvitatie,
  textPlan,
  type Invita,
  type Limba,
  type Plan,
} from "@/lib/cont";
import { improspateaza as aduceConsumul, useConsum, type ConsumScurt } from "@/lib/consum";
import { disponibil, numeLacat, setAscunde, setLacat, useSiguranta, type TipLacat } from "@/lib/lacat";
import { opresteCitirea } from "@/lib/media";
import { DEFAULT_PROFILE, stiut, tineMinteAntrenare } from "@/lib/profil";
import { dataText } from "@/lib/retragere";
import { EMPTY, get, set, useStore, wipeConvs } from "@/lib/store";
import { C, F, TEME, alfa, amesteca, useAccent } from "@/lib/theme";
import { BOLT, Icon } from "@/ui/Bolt";
import { Chevron, Chip, Grup, Rand, RowIcon, Sectiune, lin, useReduceMotion } from "@/ui/Grup";
import { verificaPentruPornire } from "@/ui/Lacat";
import { Page } from "@/ui/Page";
import { Button, Segments, T, Toggle } from "@/ui/kit";
import { limbaUi, setLimbaUi, tr, useLimbaUi } from "@/lib/limba";
import { intensitateAleasa, setIntensitate, setVibratii, vibratiiPornite, vibreaza, type Intensitate } from "@/lib/vibratii";

const I = {
  bolt: "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0",
  /** „Când taci”: un balon de mesaj. */
  taci: "M20.5 12a8 8 0 0 1-8.2 7.8 8.6 8.6 0 0 1-3.6-.8L4 20l1.2-3.9A7.6 7.6 0 0 1 4 12a8 8 0 0 1 8.2-7.8A8 8 0 0 1 20.5 12z",
  consum: "M4 17a8.5 8.5 0 1 1 16 0M12 15l3.6-4.6",
  clock: "M12 5a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9v4l2 2M9 2h6",
  /** Tema (ca pe site): un cerc cu jumătatea din stânga plină. */
  tema: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z",
  temaPlin: "M12 3a9 9 0 0 0 0 18z",
  share: "M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  invata: "M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z",
  scut: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",
  bifa: "M20 6 9 17l-5-5",
  /** Acordul pentru răspunsuri: mesajul care pleacă. */
  acord: "M4 5h16v11H9l-5 4zM8.5 10.5l2.3 2.3 4.7-4.6",
  retragere: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  /** Panoul admin (ca pe site): bare. */
  admin: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  iesi: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10",
  cos: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
};

const LINIE = "#1F1F1E";

/** O secțiune din Setări (ca pe site): eticheta mică deasupra și grupul ei. */
function Bloc({ titlu, children }: { titlu?: string; children: ReactNode }) {
  return (
    <View>
      {titlu ? <Sectiune style={{ marginTop: 0, paddingHorizontal: 6 }}>{titlu}</Sectiune> : null}
      {children}
    </View>
  );
}

/** Un rând cu text și comutator, fără iconiță (Siguranță, Vibrații: ca pe site). */
function RandSimplu({ title, sub, right }: { title: string; sub: string; right: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="medium" style={{ fontSize: 15.5 }}>
          {title}
        </T>
        <T style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: C.dim }}>{sub}</T>
      </View>
      {right}
    </View>
  );
}

/** „Consumul tău”: procentul lunii și bara lui mică, împărțită pe Pro (stins) și Pro V3.2 (aprins) la cine are de ales. */
function ConsumRand({ d }: { d: ConsumScurt }) {
  const acc = useAccent();
  const en = useLimbaUi() === "en";
  const ziua = dataText(d.revine, en, false).replace(" ", "\u00a0"); // ziua nu se desparte de lună
  const v32 = d.pro && d.alegere ? Math.min(d.v32, d.folosit) : 0;
  const parti: [number, string][] = [[d.folosit - v32, d.pro && d.alegere ? amesteca(acc, 0.55) : acc], [v32, acc], [100 - d.folosit, C.edge]];
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push("/consum")} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 58, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: pressed ? "#1A1A19" : "transparent" })}>
      <RowIcon d={I.consum} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="medium" style={{ fontSize: 15.5 }}>
          Consumul tău
        </T>
        <T style={{ marginTop: 2, fontSize: 13, lineHeight: 18, color: C.dim }}>
          {en ? `${d.folosit}% used, starts over on ${ziua}` : `${d.folosit}% folosit, se reia pe ${ziua}`}
        </T>
        <View style={{ flexDirection: "row", gap: 2, height: 5, marginTop: 6 }}>
          {parti.map(([p, cul], i) => (p > 0 ? <View key={i} style={{ flex: p, minWidth: 3, borderRadius: 3, backgroundColor: cul }} /> : null))}
        </View>
      </View>
      <Chevron open={false} />
    </Pressable>
  );
}

/** „Când taci”: continuă discuția după o pauză, rar și doar cu un motiv. Merge cât e pornit Chogni. */
function CandTaci() {
  const f = useStore((a) => a.chogni) ?? CHOGNI_DEFAULT;
  const nextCheckAt = useStore((a) => a.chat.nextCheckAt);
  const nota = useStore((a) => a.chat.note);
  const areMesaje = useStore((a) => a.chat.messages.length > 0);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  // Ce face chiar acum, în telefon.
  const stare = !f.on || !f.tacere
    ? ""
    : [
        nota && tr(nota),
        // peste mai mult de o zi, ora singură ar părea că e azi
        nextCheckAt && nextCheckAt - Date.now() > 20 * 3600_000 ? null : tr(nextCheckAt ? `Următoarea verificare: ${nextCheckAt <= Date.now() ? "acum" : `la ${new Date(nextCheckAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}`}.` : areMesaje ? "Nu mai verifică până îi scrii tu." : "Începe după primul tău mesaj."),
      ]
        .filter(Boolean)
        .join(" ");
  const alege = (v: number) => {
    if (v === f.tacere) return;
    void vibreaza("atingere");
    setErr("");
    void schimbaTacere(v).then((e) => {
      if (!e) return;
      void vibreaza("eroare");
      lin();
      setErr(e);
    });
  };
  return (
    <View>
      <Rand
        icon={I.taci}
        title="Când taci"
        sub={!f.on ? "Nu scrie cât e oprit Chogni" : f.tacere ? `Scrie după ${TACERE.find((x) => x.v === f.tacere)?.label}, dacă are un motiv` : "Nu scrie"}
        chevron={open ? "down" : true}
        expanded={open}
        onPress={() => {
          lin();
          setOpen(!open);
        }}
      />
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr("Când taci")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {TACERE.map((x) => (
              <Chip key={x.v} on={f.tacere === x.v} label={x.label} onPress={() => alege(x.v)} />
            ))}
          </View>
          <T style={{ fontSize: 12.5, lineHeight: 18, color: C.dim }}>Continuă discuția cel mult de două ori pe zi și doar dacă are un motiv din ce ați vorbit. Merge cât e pornit Chogni.</T>
          {stare ? (
            <T brut style={{ fontSize: 12.5, lineHeight: 18, color: C.dim }}>
              {stare}
            </T>
          ) : null}
          {err ? (
            <T accessibilityRole="alert" style={{ fontSize: 12.5, lineHeight: 18, color: "#FF9C8F" }}>
              {err}
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Siguranță: blocare cu Face ID și ascunderea conversației în lista de aplicații (ca în aplicația de iPhone). */
function SigurantaSectiune() {
  const { lacat, ascunde } = useSiguranta();
  const [tip, setTip] = useState<TipLacat | null>(null);
  const [nota, setNota] = useState("");
  useEffect(() => {
    void disponibil().then(setTip);
  }, []);
  // Pe telefoanele fără Face ID, Touch ID sau cod nu apare nimic.
  if (!tip || tip === "nimic") return null;
  const nume = numeLacat(tip);
  const comuta = async () => {
    setNota("");
    if (lacat) return setLacat(false);
    // Înainte să pornim, verificăm o dată că merge (și telefonul cere acordul pentru Face ID).
    const r = await verificaPentruPornire();
    if (r !== "ok") {
      lin();
      return setNota(`Nu s-a pornit. Dacă ai refuzat ${nume}, îl permiți din Setările telefonului › Fulger.`);
    }
    setLacat(true);
    void vibreaza("atingere");
  };
  return (
    <Bloc titlu="Siguranță">
      <Grup lineColor={LINIE}>
        <View key="lacat" style={{ padding: 16 }}>
          <RandSimplu
            title={`Blocare cu ${nume}`}
            sub={`Cere ${tip === "faceid" ? "fața ta" : nume} când deschizi Fulger sau te întorci după 5 minute.`}
            right={<Toggle on={lacat} label={`Blocare cu ${nume}`} onChange={() => void comuta()} />}
          />
        </View>
        {Platform.OS === "ios" ? (
          <View key="ascunde" style={{ padding: 16 }}>
            <RandSimplu
              title="Ascunde în lista de aplicații"
              sub="Când schimbi aplicația, conversația nu se vede în previzualizare."
              right={<Toggle on={ascunde} label="Ascunde în lista de aplicații" onChange={() => setAscunde(!ascunde)} />}
            />
          </View>
        ) : null}
      </Grup>
      {nota ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, paddingHorizontal: 6, fontSize: 13, lineHeight: 18, color: "#FF9C8F" }}>
          {nota}
        </T>
      ) : null}
    </Bloc>
  );
}

/** Vibrații: pornite sau oprite și cât de tare (ca pe site). Se aplică la toate vibrațiile din aplicație. */
function VibratiiSectiune() {
  useAccent();
  const [on, setOn] = useState(vibratiiPornite);
  const [k, setK] = useState<Intensitate>(intensitateAleasa);
  return (
    <Bloc titlu="Vibrații">
      <Grup>
        <View style={{ padding: 16 }}>
          <RandSimplu
            title="Vibrații"
            sub="Împreună cu sunetele, la mesaje și la apel."
            right={
              <Toggle
                on={on}
                label="Vibrații"
                onChange={() => {
                  lin();
                  setVibratii(!on);
                  setOn(!on);
                  if (!on) void vibreaza("atingere", k);
                }}
              />
            }
          />
          {on ? (
            <View style={{ marginTop: 14 }}>
              <Segments
                size="lg"
                label="Cât de tare"
                options={[
                  { v: "fina" as Intensitate, label: "Fină" },
                  { v: "medie" as Intensitate, label: "Medie" },
                  { v: "puternica" as Intensitate, label: "Puternică" },
                ]}
                value={k}
                onChange={(x) => {
                  setIntensitate(x);
                  setK(x);
                  void vibreaza("atingere", x);
                }}
              />
            </View>
          ) : null}
        </View>
      </Grup>
    </Bloc>
  );
}

/** Invită un prieten: el are câteva zile pe noi; tu, o lună când se abonează (ca pe site).
 *  Pornește cu ce știm deja din telefon (citit la pornirea aplicației), ca secțiunea să fie acolo din primul cadru. */
function InvitaSectiune() {
  useAccent();
  const [d, setD] = useState<Invita | null>(() => stiut.invita);
  useEffect(() => {
    if (!stiut.invita) void invitaStiut().then((x) => x && setD((v) => v ?? x));
    void invita().then((x) => {
      if (!x) return;
      stiut.invita = x;
      setD(x);
    });
  }, []);
  if (!d?.cod) return null;
  const zile = d.zile ?? 7;
  const link = linkInvitatie(d.cod);
  const trimite = async () => {
    void vibreaza("atingere");
    const text = textInvitatie(zile);
    // iPhone: textul și linkul separat (linkul arată previzualizarea); Android: într-un singur mesaj.
    await Share.share(Platform.OS === "ios" ? { message: text, url: link } : { message: `${text} ${link}`, title: "Fulger" }, { dialogTitle: "Invită un prieten" }).catch(() => {});
  };
  return (
    <Bloc titlu="Invită un prieten">
      <Grup>
        <View style={{ padding: 16 }}>
          <T weight="semibold" style={{ fontSize: 15.5, lineHeight: 21 }}>
            El are {zile} zile de Fulger pe noi. Tu, o lună pe noi când se abonează.
          </T>
          <Button onPress={() => void trimite()} style={{ marginTop: 12, minHeight: 44, borderRadius: 22 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon d={I.share} size={17} color={C.onLime} />
              <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
                Trimite linkul
              </T>
            </View>
          </Button>
          {!!d.adusi && (
            <T style={{ marginTop: 10, fontSize: 13, lineHeight: 18, color: C.dim }}>
              Ai adus {d.adusi === 1 ? "un prieten" : `${d.adusi} prieteni`}
              {d.abonati ? ` · ${d.abonati === 1 ? "unul s-a abonat" : `${d.abonati} s-au abonat`}, deci ai ${d.abonati === 1 ? "o lună" : `${d.abonati} luni`} pe noi` : ""}.
            </T>
          )}
        </View>
      </Grup>
    </Bloc>
  );
}

/** Limba: română sau engleză. Pe server: Fulger îți scrie și vorbește la telefon în limba aleasă.
 *  Pornește pe limba aplicației de acum (citită la pornire), ca să nu sară din română în engleză. */
function LimbaSectiune() {
  const acc = useAccent();
  const [l, setL] = useState<Limba>(() => limbaUi());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    void limba().then((x) => {
      if (!x) return;
      setL(x);
      setLimbaUi(x);
    });
  }, []);
  const alege = async (n: Limba) => {
    if (n === l || busy) return;
    const fost = l;
    lin();
    setL(n);
    setErr("");
    setBusy(true);
    const ok = await schimbaLimba(n);
    setBusy(false);
    if (!ok) {
      setL(fost);
      setErr("Nu am putut schimba limba acum. Mai încearcă.");
      return;
    }
    setLimbaUi(n);
    // Ce gândise dinainte să-ți scrie era în limba veche.
    resetAhead();
  };
  return (
    <Bloc titlu="Limbă">
      <Grup>
        <View style={{ padding: 16 }}>
          <Segments
            size="lg"
            label="Limba aplicației"
            disabled={busy}
            options={[
              { v: "ro" as Limba, label: "Română" },
              { v: "en" as Limba, label: "English" },
            ]}
            value={l}
            onChange={(v) => void alege(v)}
          />
          {l === "en" ? (
            <View style={{ marginTop: 14, gap: 8 }}>
              {["Toată aplicația e în engleză", "Fulger îți scrie doar în engleză", "Apelurile sunt doar în engleză, cu o voce englezească"].map((t) => (
                <View key={t} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={{ marginTop: 1 }}>
                    <Icon d={I.bifa} size={18} color={acc} />
                  </View>
                  <T style={{ flex: 1, fontSize: 14.5, lineHeight: 20, color: "#D8D8D2" }}>{t}</T>
                </View>
              ))}
            </View>
          ) : (
            <T style={{ marginTop: 14, fontSize: 14, lineHeight: 20, color: C.muted }}>Pe English, toată aplicația, Fulger și apelurile sunt doar în engleză.</T>
          )}
          {err ? <T style={{ marginTop: 10, fontSize: 13, color: "#FF9C8F" }}>{err}</T> : null}
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: LINIE }}>
            <T style={{ fontSize: 13, lineHeight: 18, color: "#8A8A84" }}>Aleasă singură după țara ta, la prima intrare în cont.</T>
          </View>
        </View>
      </Grup>
    </Bloc>
  );
}

/** Ajută-l să învețe: notele tale (cu mesajul, anonim) pot ajuta la îmbunătățirea lui Fulger.
 *  Pornește cu ultima valoare știută (ca pe site), ca rândul să nu se schimbe sub ochii tăi. */
function AntrenareRand() {
  const [on, setOn] = useState(() => stiut.antrenare ?? false);
  const [gata, setGata] = useState(false);
  useEffect(() => {
    void antrenare()
      .then((v) => {
        if (v === null) return;
        setOn(v);
        tineMinteAntrenare(v);
      })
      .finally(() => setGata(true));
  }, []);
  return (
    <Rand
      icon={I.invata}
      title="Ajută-l să învețe"
      sub={on ? "Din notele tale, cu mesajul, anonim" : "Se păstrează doar notele, fără mesaje"}
      right={
        <Toggle
          on={on}
          label="Ajută la îmbunătățirea Fulger"
          onChange={() => {
            if (!gata) return;
            setOn(!on);
            tineMinteAntrenare(!on);
            void setAntrenare(!on);
          }}
        />
      }
    />
  );
}

/** Acordul pentru trimiterea datelor la furnizorii care îl ajută să răspundă: se retrage de aici, pe loc; pornit din nou, întâi
 *  se deschide ecranul de acord, ca omul să vadă ce pleacă și la cine înainte să accepte. */
function AcordRand() {
  const { acord, nesalvat } = useAcord();
  const on = acord === true;
  return (
    <Rand
      icon={I.acord}
      title="Acordul pentru răspunsuri"
      sub={nesalvat ? "Oprit pe telefon. Se salvează când revine internetul." : acord === false ? "Oprit. Fără acord nu-ți poate răspunde." : "Mesajele, pozele și vocea ajung la furnizorii care îl ajută să răspundă"}
      right={
        <Toggle
          on={on}
          label="Acordul pentru răspunsuri"
          onChange={() => {
            if (acord === "?") return;
            if (!on) return cereDinNouAcord();
            lin();
            // Din clipa asta nu mai pleacă nimic: se oprește și răspunsul care se scrie, și citirea cu voce.
            retrageAcord();
            stop();
            opresteCitirea();
          }}
        />
      }
    />
  );
}

/** Înapoi la intrare, fără nimic dedesubt (ca „înapoi” să nu ducă în chatul de dinainte). */
function useLaIntrare() {
  const nav = useNavigation();
  return () => doarEcranul(nav, "login");
}

/** Contul (varianta B): un card cu „Ieși din cont” și „Șterge contul”, ca restul Setărilor.
 *  Ieșirea se confirmă cu fereastra iPhone-ului; ștergerea (cerută de Apple) cu o foaie de jos, unde scrii ȘTERGE. */
// Abonamentul din App Store nu-l putem opri noi: îl oprește omul din iPhone (Apple cere să-i spunem).
const NU_SE_OPRESTE_APPLE = "Abonamentul din App Store nu se oprește singur: îl oprești din Setările iPhone-ului, la Abonamente.";

function ContSectiune({ email, platit, apple, retragere }: { email: string | null; platit: boolean; apple: boolean; retragere: boolean }) {
  const laIntrare = useLaIntrare();
  const [foaie, setFoaie] = useState(false);
  const [gata, setGata] = useState(false);
  const iesi = () =>
    Alert.alert("Ieși din cont?", email ? `Ieși din ${email}. Conversațiile rămân în cont.` : "Conversațiile rămân în cont.", [
      { text: "Renunță", style: "cancel" },
      {
        text: "Ieși",
        style: "destructive",
        onPress: async () => {
          stop();
          opresteCitirea();
          await trimiteInainteDeIesire();
          await logout();
          set({ authed: false });
          laIntrare();
        },
      },
    ]);
  const sters = async () => {
    setGata(true);
    void vibreaza("succes");
    // Tot ce era al contului dispare și din telefon (și ce stătea la rând: nu mai pleacă nimic).
    set((x) => ({ chat: { ...x.chat, messages: x.chat.messages.filter((m) => !m.asteapta) } }));
    stop();
    opresteCitirea();
    resetAhead();
    await Promise.all([wipeConvs(), uitaAcordul(email), email ? AsyncStorage.removeItem(cheieProfil(email)).catch(() => {}) : null]);
    await logout();
    set({ authed: false, email: null, pro: false, conv: "main", convs: ["main"], chat: EMPTY, others: {}, unread: null, chogni: null, profile: DEFAULT_PROFILE, pozeInfo: null });
    setTimeout(laIntrare, 900);
  };
  return (
    <Bloc titlu="Cont">
      <Grup lineColor={LINIE}>
        <Rand key="iesi" icon={I.iesi} title="Ieși din cont" chevron onPress={iesi} label={email ? `Ieși din cont, ${email}` : "Ieși din cont"} />
        <Rand key="sterge" icon={I.cos} danger title={gata ? "Cont șters" : "Șterge contul"} sub={gata ? "Te scoatem din aplicație…" : null} chevron={!gata} onPress={gata ? undefined : () => setFoaie(true)} />
      </Grup>
      <T style={{ marginTop: 8, paddingHorizontal: 6, fontSize: 13, lineHeight: 18, color: C.dim }}>
        Ștergerea scoate definitiv conversațiile, memoria și stilul tău.{platit ? (apple ? ` ${NU_SE_OPRESTE_APPLE}` : " Abonamentul se oprește.") : ""}
      </T>
      <FoaieSterge visible={foaie} email={email} platit={platit} apple={apple} retragere={retragere} onClose={() => setFoaie(false)} onSters={() => { setFoaie(false); void sters(); }} />
    </Bloc>
  );
}

/** Confirmarea ștergerii: foaie de jos, cu ȘTERGE de scris (merge și fără diacritice). */
/** `retragere`: e în primele 14 zile, când își poate lua banii înapoi pe zilele nefolosite. */
function FoaieSterge({ visible, email, platit, apple, retragere, onClose, onSters }: { visible: boolean; email: string | null; platit: boolean; apple: boolean; retragere: boolean; onClose: () => void; onSters: () => void }) {
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Cu tastatura deschisă rămâne loc puțin: pleacă iconița și indiciul (le-a văzut deja), rămâne ce se șterge.
  const [tasta, setTasta] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setText("");
    setErr("");
    setBusy(false);
    setTasta(false);
    const ios = Platform.OS === "ios";
    const sus = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () => setTasta(true));
    const jos = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setTasta(false));
    return () => {
      sus.remove();
      jos.remove();
    };
  }, [visible]);
  const bun = text.trim().toUpperCase().replace(/Ș|Ş/g, "S") === "STERGE";
  const sterge = async () => {
    if (!bun || busy) return;
    setBusy(true);
    setErr("");
    const r = await stergeContul();
    if (!r.ok) {
      setErr(r.error);
      setBusy(false);
      return;
    }
    onSters();
  };
  return (
    <Modal visible={visible} transparent animationType={still ? "fade" : "slide"} onRequestClose={() => { if (!busy) onClose(); }} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Închide" onPress={() => { if (!busy) onClose(); }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,.6)" }} />
        {/* Niciodată mai înaltă decât ecranul rămas: textele se derulează, câmpul și butoanele stau mereu la vedere. */}
        <View accessibilityViewIsModal style={{ flexShrink: 1, marginTop: insets.top + 8, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, borderColor: C.edge, backgroundColor: "#161615", paddingHorizontal: 20, paddingTop: 12, paddingBottom: tasta ? 12 : insets.bottom + 20, gap: tasta ? 10 : 14 }}>
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: "#3A3A37" }} />
          <ScrollView keyboardShouldPersistTaps="handled" alwaysBounceVertical={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 14 }}>
            {tasta ? null : (
              <View style={{ alignSelf: "center", marginTop: 6, width: 56, height: 56, borderRadius: 18, backgroundColor: "#2A1512", alignItems: "center", justifyContent: "center" }}>
                <Icon d={I.cos} size={26} width={2} color={C.red} />
              </View>
            )}
            <T weight="bold" accessibilityRole="header" style={{ textAlign: "center", fontSize: 22 }}>
              Ștergi contul?
            </T>
            <T style={{ textAlign: "center", fontSize: 15, lineHeight: 22, color: C.muted }}>
              {email ? `Se șterge ${email}, cu conversațiile, memoria și stilul tău.` : "Se șterg definitiv conversațiile, memoria și stilul tău."}
              {platit ? (apple ? ` ${NU_SE_OPRESTE_APPLE}` : " Abonamentul se oprește pe loc.") : ""} Nu se mai poate recupera.
            </T>
            {retragere && !tasta ? (
              <T style={{ textAlign: "center", fontSize: 14, lineHeight: 20, color: C.soft }}>
                Ești în primele 14 zile. Ca să primești banii pe zilele nefolosite, retrage-te întâi din contract, din rândul de sub Abonament, apoi șterge contul de aici.
              </T>
            ) : null}
          </ScrollView>
          <View style={{ gap: 6 }}>
            <T style={{ fontSize: 13, color: C.muted }}>Ca să confirmi, scrie ȘTERGE</T>
            <TextInput
              value={text}
              onChangeText={setText}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!busy}
              accessibilityLabel="Scrie ȘTERGE ca să confirmi"
              placeholder="ȘTERGE"
              placeholderTextColor="#4A4A46"
              onSubmitEditing={() => void sterge()}
              style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.bg, color: C.text, paddingHorizontal: 14, fontSize: 16, fontFamily: F.regular }}
            />
          </View>
          {err ? <T accessibilityRole="alert" style={{ fontSize: 13, color: "#FFB39A" }}>{err}</T> : null}
          <Button onPress={() => void sterge()} disabled={!bun || busy} style={{ minHeight: 52, backgroundColor: "#FF6B5A", opacity: bun ? 1 : 0.45 }}>
            <T weight="bold" style={{ fontSize: 16, color: C.bg }}>
              {busy ? "Se șterge…" : "Șterge definitiv"}
            </T>
          </Button>
          <Button kind="ghost" disabled={busy} onPress={onClose} style={{ minHeight: 48 }}>
            Renunță
          </Button>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Versiunea, ca pe site: aceeași aplicație peste tot și modelul Fulger. */
const MODEL = String((Constants.expoConfig?.extra as { model?: unknown } | undefined)?.model ?? "");
function Versiune() {
  const v = Application.nativeApplicationVersion ?? "";
  // Numărul construcției (#51, #52…): așa se vede dacă e instalată ultima, chiar când versiunea rămâne aceeași.
  const b = Application.nativeBuildVersion ?? "";
  return (
    <View style={{ marginTop: "auto", paddingTop: 14 }}>
      <T style={{ textAlign: "center", color: "#6E6E68", fontSize: 12, fontVariant: ["tabular-nums"] }}>{`AN v${v}${b ? ` (#${b})` : ""}${MODEL ? ` · Model Fulger v${MODEL}` : ""}`}</T>
    </View>
  );
}

/** Cum arată cardul abonamentului (dacă se schimbă când vine răspunsul, schimbarea se face lin). */
const formaPlan = (p: Plan | null) => (p ? `${!p.platit}|${p.apple}|${p.admin}|${textPlan(p).sub}|${p.retragere}` : "");

export default function Setari() {
  const acc = useAccent();
  const [legal, setLegal] = useState<Pagina | null>(null);
  const laIntrare = useLaIntrare();
  const settings = useStore((a) => a.settings);
  const emailStiut = useStore((a) => a.email);
  const proStiut = useStore((a) => a.pro);
  const consum = useConsum();
  const [denied, setDenied] = useState(false);
  const [exact, setExact] = useState(true);
  // Din primul cadru: abonamentul de data trecută (ținut în telefon, doar al contului intrat acum); serverul îl reînnoiește pe urmă.
  const [plan, setPlan] = useState<Plan | null>(() => planStiut(emailStiut));
  const [planErr, setPlanErr] = useState(false);
  const planAcum = useRef(plan);
  planAcum.current = plan;
  // „Restaurează cumpărăturile”: caută abonamentul în App Store chiar aici.
  const [caut, setCaut] = useState(false);
  // Pe loc, fără să aștepte redesenarea: două atingeri repezi pornesc o singură căutare.
  const cautAcum = useRef(false);
  const [nota, setNota] = useState<{ text: string; eroare: boolean } | null>(null);

  const ePlan = useCallback((p: Plan) => {
    if (formaPlan(p) !== formaPlan(planAcum.current)) lin();
    planAcum.current = p;
    setPlan(p);
    setPlanErr(false);
    set({ pro: p.pro, ...(p.email ? { email: p.email } : {}) });
  }, []);

  const improspateaza = useCallback(() => {
    // Întâi ce știe deja telefonul (ex. tocmai s-a retras din contract), ca rândul vechi să nu mai apară nici fără internet.
    const p = planStiut(get().email);
    if (p && (p.pro !== planAcum.current?.pro || formaPlan(p) !== formaPlan(planAcum.current))) ePlan(p);
    void planul().then((p) => (p ? ePlan(p) : setPlanErr(true)));
    aduceConsumul();
  }, [ePlan]);

  useEffect(() => {
    const look = () => void exactAlarmsOk().then(setExact);
    look();
    // Nu era încă citit din telefon la pornire (rar): îl luăm de pe disc, dacă serverul n-a răspuns între timp.
    if (!planAcum.current) void planStiutDePeDisc(emailStiut).then((p) => p && !planAcum.current && ePlan(p));
    // Și la revenirea în aplicație (ex. din abonamentele iPhone-ului, unde l-a oprit sau l-a schimbat).
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      look();
      improspateaza();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // La intrare și la fiecare revenire pe ecran (ex. după ce a ales abonamentul), în liniște, fără să golească nimic.
  useFocusEffect(improspateaza);

  const toggleNotif = async () => {
    if (settings.notif) return disableNotifications();
    setDenied((await enableNotifications()) === "denied");
  };

  const spune = (text: string, eroare: boolean) => {
    lin();
    setNota({ text, eroare });
    AccessibilityInfo.announceForAccessibility(tr(text));
  };

  const restaurare = async () => {
    if (cautAcum.current) return;
    cautAcum.current = true;
    if (nota) lin();
    setNota(null);
    setCaut(true);
    try {
      const r = await restaureaza();
      if (r.ok) {
        void vibreaza("succes");
        set({ pro: r.pro });
        // Planul nou (plătit din App Store): rândul arată de unde e și până când, butonul mare pleacă.
        const p = await planul();
        if (p) ePlan(p);
        spune("Am găsit abonamentul. E activ.", false);
      } else if (!("anulat" in r)) {
        void vibreaza("eroare");
        spune(r.error, r.error !== NIMIC_GASIT);
      }
    } finally {
      cautAcum.current = false;
      setCaut(false);
    }
  };

  const email = plan?.email ?? emailStiut;
  const initial = (email ?? "F").trim().charAt(0).toUpperCase();
  const stare = plan ? textPlan(plan) : null;
  // Până vine răspunsul (sau dacă nu vine): ce știm deja din telefon.
  const pro = plan ? plan.pro : proStiut;
  const tema = TEME.find((t) => t.c === acc)?.nume ?? "Verde Neon";
  // Fără nimic știut (prima deschidere, înainte de răspuns): același rând, cu un rând gol de aceeași înălțime în loc de text.
  const subPlan = stare ? stare.sub : planErr ? "Nu am putut încărca abonamentul." : " ";
  // Pe iPhone: alegi abonamentul oricând nu plătești unul (și cu acces cadou, Pro dat din admin sau contul demo pentru verificarea Apple).
  // Cât nu știm încă, butonul e la locul lui: cine n-are nimic știut e de obicei cont nou, fără abonament.
  // Pe Android plata e cu cardul, în browser: butonul apare abia când știm sigur că n-are abonament.
  const alege = arePlataApple ? !plan?.platit : !!plan && !plan.platit && !plan.apple;

  return (
    <Page title="Setări" setari>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 6, paddingTop: 4 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(acc, 0.17) }}>
          <T weight="bold" style={{ fontSize: 20, color: acc }}>
            {initial}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T weight="semibold" numberOfLines={1} style={{ fontSize: 16 }}>
            {email ?? "Intrat cu codul de acces"}
          </T>
          <T style={{ fontSize: 13, color: pro && (!stare || stare.activ) ? acc : C.dim }}>{pro ? "Fulger Pro · activ" : stare?.activ ? "Fulger · activ" : "Fulger"}</T>
        </View>
      </View>

      {/* Abonamentul: un singur card, fără etichetă (ca pe site). Rândul și butonul stau împreună, fără linie între ele. */}
      <View>
        <Grup>
          <View key="abonament">
            {plan?.apple ? (
              // Luat din App Store: se schimbă sau se oprește din pagina de abonamente a iPhone-ului.
              <Rand iconPlin={I.bolt} on title={pro ? "Fulger Pro" : "Fulger"} sub={subPlan} chevron onPress={() => void gestioneaza()} />
            ) : (
              <Rand iconPlin={I.bolt} on title={pro ? "Fulger Pro" : "Fulger"} sub={subPlan} />
            )}
            {alege ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
                {/* 12 sub rând + 4 = 16 până la buton */}
                <Button onPress={() => !caut && router.push("/plata?din=setari")} style={{ marginTop: 4, minHeight: 50, borderRadius: 25 }}>
                  <T weight="bold" style={{ fontSize: 16, color: C.onLime }}>
                    Alege abonamentul
                  </T>
                </Button>
                {arePlataApple ? <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: caut, busy: caut }}
                  disabled={caut}
                  onPress={() => void restaurare()}
                  style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
                >
                  <T style={{ fontSize: 14, color: C.muted }}>{caut ? "Caut abonamentul…" : "Restaurează cumpărăturile"}</T>
                </Pressable> : null}
              </View>
            ) : null}
          </View>
          {plan?.retragere ? (
            // Butonul cerut de lege în primele 14 zile: cuvintele lui sunt cele din OUG 34/2014, articolul 11^1.
            <View key="retragere" style={{ backgroundColor: alfa(acc, 0.06) }}>
              <Rand
                icon={I.retragere}
                on
                title="Retrageți-vă din contract aici"
                sub={limbaUi() === "en" ? `Only until ${dataText(plan.retragere, true, false)}` : `Doar până pe ${dataText(plan.retragere, false, false)}`}
                chevron
                onPress={() => router.push("/retragere")}
              />
            </View>
          ) : null}
          {consum ? <ConsumRand key="consum" d={consum} /> : null}
        </Grup>
        {nota ? (
          <T
            accessibilityLiveRegion="polite"
            accessibilityRole={nota.eroare ? "alert" : "text"}
            style={{ marginTop: 8, paddingHorizontal: 6, fontSize: 13, lineHeight: 18, color: nota.eroare ? "#FF9C8F" : C.dim }}
          >
            {nota.text}
          </T>
        ) : null}
      </View>

      <Bloc titlu="Notificări">
        <Grup lineColor={LINIE}>
          <Rand
            key="notif"
            icon={I.bell}
            title="Notificări"
            sub={denied ? "Blocate. Le pornești din setările telefonului." : settings.notif ? "Pornite pe telefonul ăsta" : "Află când îți scrie, și cu aplicația închisă"}
            right={denied ? <Button kind="ghost" onPress={() => void Linking.openSettings()} style={{ minHeight: 40, paddingHorizontal: 16 }}>Deschide</Button> : <Toggle on={settings.notif} onChange={() => void toggleNotif()} label="Notificări" />}
          />
          {Platform.OS === "android" && settings.notif && !exact ? (
            <Rand
              key="exact"
              icon={I.clock}
              title="Să vină la timp"
              sub="Fără asta, Android le poate întârzia"
              right={
                <Button onPress={() => void askExactAlarms().then(setExact)} style={{ minHeight: 40, paddingHorizontal: 16 }}>
                  <T weight="semibold" style={{ fontSize: 14, color: C.onLime }}>
                    Permite
                  </T>
                </Button>
              }
            />
          ) : null}
          <CandTaci key="taci" />
        </Grup>
      </Bloc>

      <InvitaSectiune />
      <LimbaSectiune />
      <SigurantaSectiune />
      <VibratiiSectiune />

      <Bloc titlu="Aspect">
        <Grup lineColor={LINIE}>
          <Rand icon={I.tema} iconPlin={I.temaPlin} on title="Temă" sub={tema} chevron onPress={() => router.push("/teme")} />
        </Grup>
      </Bloc>

      <Bloc titlu="Ajutor">
        <Grup lineColor={LINIE}>
          <Rand
            iconPlin={BOLT}
            on
            title="Refă turul"
            sub="Îți arată din nou ce poate Fulger"
            chevron
            onPress={() => {
              // Întâi se închid Setările, apoi pornește turul (ca pe site), ca să nu înceapă în timpul tranziției.
              router.back();
              setTimeout(() => set({ tur: "direct" }), 350);
            }}
          />
        </Grup>
      </Bloc>

      <Bloc titlu="Datele tale">
        <Grup lineColor={LINIE}>
          <AcordRand key="acord" />
          <AntrenareRand key="antrenare" />
          <Rand
            key="conf"
            icon={I.scut}
            title="Confidențialitate și termeni"
            chevron
            onPress={() => setLegal("confidentialitate")}
          />
        </Grup>
      </Bloc>

      {plan?.admin ? (
        <Grup lineColor={LINIE}>
          <Rand
            icon={I.admin}
            on
            title="Panou admin"
            sub="Doar pentru tine"
            chevron
            onPress={() => router.push("/admin")}
          />
        </Grup>
      ) : null}

      <ContSectiune email={email} platit={!!plan?.platit} apple={!!plan?.apple} retragere={!!plan?.retragere} />

      <Versiune />
      <FoaieLegala pag={legal} onClose={() => setLegal(null)} />
    </Page>
  );
}
