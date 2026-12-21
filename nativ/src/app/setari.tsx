// Setări, ca pe site: abonamentul (doar starea), notificările, invitațiile, limba, tema, datele tale și contul.
// Pe iPhone nu se cumpără nimic de aici: nici prețuri, nici linkuri de plată.
import * as Application from "expo-application";
import Constants from "expo-constants";
import { router, useNavigation } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState, type ReactNode } from "react";
import { AppState, Linking, Platform, Pressable, Share, View } from "react-native";
import { logout } from "@/lib/api";
import { arePlataApple, gestioneaza } from "@/lib/plata";
import { askExactAlarms, disableNotifications, enableNotifications, exactAlarmsOk, resetAhead, stop } from "@/lib/brain";
import {
  PAGINA_CONFIDENTIALITATE,
  antrenare,
  invita,
  invitaStiut,
  limba,
  linkAdmin,
  linkInvitatie,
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
import { disponibil, numeLacat, setAscunde, setLacat, useSiguranta, type TipLacat } from "@/lib/lacat";
import { opresteCitirea } from "@/lib/media";
import { DEFAULT_PROFILE, stiut, tineMinteAntrenare } from "@/lib/profil";
import { EMPTY, set, useStore, wipeConvs } from "@/lib/store";
import { C, TEME, amesteca, useAccent } from "@/lib/theme";
import { BOLT, Icon } from "@/ui/Bolt";
import { Grup, Rand, Sectiune, lin } from "@/ui/Grup";
import { verificaPentruPornire } from "@/ui/Lacat";
import { Page } from "@/ui/Page";
import { Button, Segments, T, Toggle } from "@/ui/kit";
import { limbaUi, setLimbaUi } from "@/lib/limba";
import { intensitateAleasa, setIntensitate, setVibratii, vibratiiPornite, vibreaza, type Intensitate } from "@/lib/vibratii";

const I = {
  bolt: "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0",
  clock: "M12 5a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9v4l2 2M9 2h6",
  /** Tema (ca pe site): un cerc cu jumătatea din stânga plină. */
  tema: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z",
  temaPlin: "M12 3a9 9 0 0 0 0 18z",
  share: "M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  invata: "M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z",
  scut: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",
  bifa: "M20 6 9 17l-5-5",
  /** Panoul admin (ca pe site): bare. */
  admin: "M4 20V10M10 20V4M16 20v-7M22 20H2",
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

/** Înapoi la intrare, fără nimic dedesubt (ca „înapoi” să nu ducă în chatul de dinainte). */
function useLaIntrare() {
  const nav = useNavigation();
  return () => nav.reset({ index: 0, routes: [{ name: "login" as never }] });
}

/** Ștergerea contului (cerută de Apple): un text discret sub „Ieși din cont” (ca pe site), apoi o confirmare. */
function Sterge({ email, platit }: { email: string | null; platit: boolean }) {
  const laIntrare = useLaIntrare();
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "gone">("idle");
  const [err, setErr] = useState("");
  const sterge = async () => {
    setStep("busy");
    setErr("");
    const r = await stergeContul();
    if (!r.ok) {
      setErr(r.error);
      setStep("confirm");
      return;
    }
    setStep("gone");
    void vibreaza("succes");
    // Tot ce era al contului dispare și din telefon.
    stop();
    opresteCitirea();
    resetAhead();
    await wipeConvs();
    await logout();
    set({ authed: false, email: null, pro: false, conv: "main", convs: ["main"], chat: EMPTY, others: {}, unread: null, chogni: null, profile: DEFAULT_PROFILE, pozeInfo: null });
    setTimeout(laIntrare, 900);
  };
  if (step === "gone")
    return (
      <View accessibilityRole="alert" style={{ marginTop: -8, alignItems: "center" }}>
        <T weight="medium" style={{ fontSize: 14, lineHeight: 20 }}>
          Cont șters.
        </T>
        <T style={{ fontSize: 13, lineHeight: 18, color: C.dim }}>Te scoatem din aplicație…</T>
      </View>
    );
  if (step === "idle")
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          lin();
          setStep("confirm");
        }}
        style={({ pressed }) => ({ marginTop: -8, minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
      >
        <T style={{ fontSize: 14, color: C.dim }}>Șterge contul</T>
      </Pressable>
    );
  return (
    <View accessibilityRole="alert" style={{ padding: 16, borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,107,90,.4)", backgroundColor: "rgba(255,107,90,.08)" }}>
      <T style={{ fontSize: 14, lineHeight: 20 }}>
        Ștergi definitiv contul{email ? " " : ""}
        {email ? <T weight="bold" style={{ fontSize: 14 }}>{email}</T> : null}, cu toate mesajele, memoria și setările lui.
        {platit ? " Abonamentul se oprește pe loc." : ""} Nu se mai poate recupera.
      </T>
      {err ? <T style={{ marginTop: 8, fontSize: 13, color: "#FFB39A" }}>{err}</T> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        <Button onPress={() => void sterge()} disabled={step === "busy"} style={{ minHeight: 44, backgroundColor: "#FF6B5A" }}>
          <T weight="semibold" style={{ fontSize: 14, color: C.bg }}>
            {step === "busy" ? "Se șterge…" : "Da, șterge definitiv"}
          </T>
        </Button>
        <Button
          kind="ghost"
          disabled={step === "busy"}
          onPress={() => {
            lin();
            setStep("idle");
          }}
          style={{ minHeight: 44 }}
        >
          Renunță
        </Button>
      </View>
    </View>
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

export default function Setari() {
  const acc = useAccent();
  const laIntrare = useLaIntrare();
  const settings = useStore((a) => a.settings);
  const emailStiut = useStore((a) => a.email);
  const proStiut = useStore((a) => a.pro);
  const [denied, setDenied] = useState(false);
  const [exact, setExact] = useState(true);
  const [confirmOut, setConfirmOut] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planErr, setPlanErr] = useState(false);
  const [adminErr, setAdminErr] = useState(false);

  useEffect(() => {
    const look = () => void exactAlarmsOk().then(setExact);
    look();
    void planul().then((p) => {
      if (!p) return setPlanErr(true);
      setPlan(p);
      set({ pro: p.pro, ...(p.email ? { email: p.email } : {}) });
    });
    const sub = AppState.addEventListener("change", (s) => s === "active" && look());
    return () => sub.remove();
  }, []);

  const toggleNotif = async () => {
    if (settings.notif) return disableNotifications();
    setDenied((await enableNotifications()) === "denied");
  };

  const email = plan?.email ?? emailStiut;
  const initial = (email ?? "F").trim().charAt(0).toUpperCase();
  const stare = plan ? textPlan(plan) : null;
  // Până vine răspunsul (sau dacă nu vine): ce știm deja din telefon.
  const pro = plan ? plan.pro : proStiut;
  const tema = TEME.find((t) => t.c === acc)?.nume ?? "Verde Neon";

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

      {/* Abonamentul: doar starea (pe iPhone nu se cumpără de aici). Fără etichetă, ca pe site. */}
      <Grup lineColor={LINIE}>
        {plan?.apple && stare?.activ ? (
          // Luat din App Store: se schimbă sau se oprește din pagina de abonamente a iPhone-ului.
          <Rand icon={I.bolt} on title={pro ? "Fulger Pro" : "Fulger"} sub={stare.titlu} chevron onPress={() => void gestioneaza()} />
        ) : (
          <Rand icon={I.bolt} on title={pro ? "Fulger Pro" : "Fulger"} sub={stare ? stare.titlu : planErr ? "Nu am putut încărca abonamentul." : "Se încarcă…"} />
        )}
        {/* Pe iPhone: alegi abonamentul oricând nu plătești unul (și cu acces cadou sau contul demo pentru verificarea Apple). */}
        {arePlataApple && plan && !plan.platit ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 2 }}>
            <Button onPress={() => router.push("/plata?din=setari")}>
              <T weight="bold" style={{ fontSize: 16, color: C.onLime }}>
                Alege abonamentul
              </T>
            </Button>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/plata?din=setari")}
              style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <T style={{ fontSize: 14, color: C.muted }}>Restaurează cumpărăturile</T>
            </Pressable>
          </View>
        ) : null}
      </Grup>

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
          <AntrenareRand key="antrenare" />
          <Rand
            key="conf"
            icon={I.scut}
            title="Confidențialitate și termeni"
            chevron
            onPress={() => void WebBrowser.openBrowserAsync(PAGINA_CONFIDENTIALITATE, { controlsColor: acc, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {})}
          />
        </Grup>
      </Bloc>

      {plan?.admin ? (
        <Grup lineColor={LINIE}>
          <Rand
            icon={I.admin}
            on
            title="Panou admin"
            sub={adminErr ? "Nu s-a deschis. Mai încearcă." : "Doar pentru tine"}
            chevron
            onPress={async () => {
              setAdminErr(false);
              const url = await linkAdmin();
              if (!url) return setAdminErr(true);
              void WebBrowser.openBrowserAsync(url, { controlsColor: acc, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => setAdminErr(true));
            }}
          />
        </Grup>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityHint={confirmOut ? undefined : email ?? undefined}
        onPress={async () => {
          if (!confirmOut) {
            void vibreaza("atingere");
            return setConfirmOut(true);
          }
          stop();
          opresteCitirea();
          await logout();
          set({ authed: false });
          laIntrare();
        }}
        style={({ pressed }) => ({ minHeight: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
      >
        <T weight="medium" style={{ fontSize: 15, color: "#FF8A7A" }}>
          {confirmOut ? "Atinge din nou ca să ieși" : "Ieși din cont"}
        </T>
      </Pressable>
      <Sterge email={email} platit={!!plan?.platit} />

      <Versiune />
    </Page>
  );
}
