// Setări, ca pe site: abonamentul (doar starea), notificările, invitațiile, limba, tema, datele tale și contul.
// Pe iPhone nu se cumpără nimic de aici: nici prețuri, nici linkuri de plată.
import * as Application from "expo-application";
import { router, useNavigation } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, Share, View } from "react-native";
import { logout } from "@/lib/api";
import { askExactAlarms, disableNotifications, enableNotifications, exactAlarmsOk, resetAhead, stop } from "@/lib/brain";
import {
  PAGINA_CONFIDENTIALITATE,
  antrenare,
  invita,
  invitaStiut,
  limba,
  limbaStiuta,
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
import { DEFAULT_PROFILE } from "@/lib/profil";
import { EMPTY, set, useStore, wipeConvs } from "@/lib/store";
import { C, TEME, amesteca, useAccent } from "@/lib/theme";
import { CHAT_ICONS, ICONS, Icon } from "@/ui/Bolt";
import { Grup, Rand, Sectiune, lin } from "@/ui/Grup";
import { verificaPentruPornire } from "@/ui/Lacat";
import { Page } from "@/ui/Page";
import { Button, Segments, T, Toggle } from "@/ui/kit";
import { setLimbaUi } from "@/lib/limba";
import { intensitateAleasa, setIntensitate, setVibratii, vibratiiPornite, vibreaza, type Intensitate } from "@/lib/vibratii";

const I = {
  bolt: "M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0",
  clock: "M12 5a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 9v4l2 2M9 2h6",
  tema: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 3v18M12 8h5M12 13h7M12 18h4",
  share: "M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  invata: "M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8L12 3a2.1 2.1 0 0 1 3 2.9Z",
  scut: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",
  bifa: "M20 6 9 17l-5-5",
  fata: "M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M9 9v1.5M15 9v1.5M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0",
  ochi: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM3 3l18 18",
  vibra: "M8 4h8a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 9v6M21 9v6",
};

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
    <>
      <Sectiune>Siguranță</Sectiune>
      <Grup>
        <Rand
          icon={I.fata}
          on={lacat}
          title={`Blocare cu ${nume}`}
          sub={`Cere ${tip === "faceid" ? "fața ta" : nume} când deschizi Fulger sau te întorci după 5 minute.`}
          right={<Toggle on={lacat} label={`Blocare cu ${nume}`} onChange={() => void comuta()} />}
        />
        {Platform.OS === "ios" ? (
          <Rand
            icon={I.ochi}
            on={ascunde}
            title="Ascunde în lista de aplicații"
            sub="Când schimbi aplicația, conversația nu se vede în previzualizare."
            right={<Toggle on={ascunde} label="Ascunde în lista de aplicații" onChange={() => setAscunde(!ascunde)} />}
          />
        ) : null}
      </Grup>
      {nota ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, paddingHorizontal: 6, fontSize: 13, lineHeight: 18, color: "#FF9C8F" }}>
          {nota}
        </T>
      ) : null}
    </>
  );
}

/** Vibrații: pornite sau oprite și cât de tare (ca pe site). Se aplică la toate vibrațiile din aplicație. */
function VibratiiSectiune() {
  useAccent();
  const [on, setOn] = useState(vibratiiPornite);
  const [k, setK] = useState<Intensitate>(intensitateAleasa);
  return (
    <>
      <Sectiune>Vibrații</Sectiune>
      <Grup>
        <View>
          <Rand
            icon={I.vibra}
            on={on}
            title="Vibrații"
            sub="La mesaje, la apel și la atingeri."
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
            <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
              <Segments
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
    </>
  );
}

/** Invită un prieten: el are câteva zile pe noi; tu, o lună când se abonează (ca pe site). */
function InvitaSectiune() {
  useAccent();
  const [d, setD] = useState<Invita | null>(null);
  useEffect(() => {
    void invitaStiut().then((x) => x && setD((v) => v ?? x));
    void invita().then((x) => x && setD(x));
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
    <>
      <Sectiune>Invită un prieten</Sectiune>
      <Grup>
        <View style={{ padding: 16 }}>
          <T weight="semibold" style={{ fontSize: 15.5, lineHeight: 21 }}>
            El are {zile} zile de Fulger pe noi. Tu, o lună pe noi când se abonează.
          </T>
          <T selectable style={{ marginTop: 6, fontSize: 13, color: C.dim }}>
            {link.replace("https://", "")}
          </T>
          <Button onPress={() => void trimite()} style={{ marginTop: 14, minHeight: 46 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon d={I.share} size={17} color={C.onLime} />
              <T weight="semibold" style={{ fontSize: 15, color: C.onLime }}>
                Trimite linkul
              </T>
            </View>
          </Button>
          {!!d.adusi && (
            <T style={{ marginTop: 12, fontSize: 13, lineHeight: 18, color: C.dim }}>
              Ai adus {d.adusi === 1 ? "un prieten" : `${d.adusi} prieteni`}
              {d.abonati ? ` · ${d.abonati === 1 ? "unul s-a abonat" : `${d.abonati} s-au abonat`}, deci ai ${d.abonati === 1 ? "o lună" : `${d.abonati} luni`} pe noi` : ""}.
            </T>
          )}
        </View>
      </Grup>
    </>
  );
}

/** Limba: română sau engleză. Pe server: Fulger îți scrie și vorbește la telefon în limba aleasă. */
function LimbaSectiune() {
  const acc = useAccent();
  const [l, setL] = useState<Limba>("ro");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    void limbaStiuta().then(setL);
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
    <>
      <Sectiune>Limbă</Sectiune>
      <Grup>
        <View style={{ padding: 14 }}>
          <Segments
            label="Limba lui Fulger"
            options={[
              { v: "ro" as Limba, label: "Română" },
              { v: "en" as Limba, label: "English" },
            ]}
            value={l}
            onChange={(v) => void alege(v)}
          />
          {l === "en" ? (
            <View style={{ marginTop: 14, gap: 8 }}>
              {["Fulger îți scrie doar în engleză", "Apelurile sunt doar în engleză, cu o voce englezească", "Toată aplicația e în engleză"].map((t) => (
                <View key={t} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={{ marginTop: 1 }}>
                    <Icon d={I.bifa} size={18} color={acc} />
                  </View>
                  <T style={{ flex: 1, fontSize: 14.5, lineHeight: 20, color: "#D8D8D2" }}>{t}</T>
                </View>
              ))}
            </View>
          ) : (
            <T style={{ marginTop: 14, fontSize: 14, lineHeight: 20, color: C.muted }}>Pe English, Fulger îți scrie și vorbește la telefon doar în engleză.</T>
          )}
          {err ? <T style={{ marginTop: 10, fontSize: 13, color: "#FF9C8F" }}>{err}</T> : null}
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#1F1F1E" }}>
            <T style={{ fontSize: 13, lineHeight: 18, color: "#8A8A84" }}>Aleasă singură după țara ta, la prima intrare în cont.</T>
          </View>
        </View>
      </Grup>
    </>
  );
}

/** Ajută-l să învețe: notele tale (cu mesajul, anonim) pot ajuta la îmbunătățirea lui Fulger. */
function AntrenareRand() {
  const [on, setOn] = useState(false);
  const [gata, setGata] = useState(false);
  useEffect(() => {
    void antrenare()
      .then((v) => v !== null && setOn(v))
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

/** Ștergerea contului (cerută de Apple): definitiv, după o confirmare. */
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
  if (step === "gone") return <Rand icon={CHAT_ICONS.trash} title="Cont șters." sub="Te scoatem din aplicație…" />;
  if (step === "idle")
    return (
      <Rand
        icon={CHAT_ICONS.trash}
        danger
        title="Șterge contul"
        sub="Definitiv, cu mesajele, memoria și setările"
        onPress={() => {
          lin();
          setStep("confirm");
        }}
      />
    );
  return (
    <View accessibilityRole="alert" style={{ margin: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,107,90,.4)", backgroundColor: "rgba(255,107,90,.08)" }}>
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

export default function Setari() {
  const acc = useAccent();
  const laIntrare = useLaIntrare();
  const settings = useStore((a) => a.settings);
  const emailStiut = useStore((a) => a.email);
  const [denied, setDenied] = useState(false);
  const [exact, setExact] = useState(true);
  const [confirmOut, setConfirmOut] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);

  useEffect(() => {
    const look = () => void exactAlarmsOk().then(setExact);
    look();
    void planul().then((p) => {
      if (!p) return;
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
  const tema = TEME.find((t) => t.c === acc)?.nume ?? "Verde Neon";

  return (
    <Page title="Setări">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 4, marginTop: 8 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(acc, 0.17) }}>
          <T weight="bold" style={{ fontSize: 20, color: acc }}>
            {initial}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T weight="semibold" numberOfLines={1} style={{ fontSize: 16 }}>
            {email ?? "Contul tău"}
          </T>
          <T style={{ fontSize: 13, color: plan?.pro && stare?.activ ? acc : C.dim }}>{plan ? (stare?.activ ? (plan.pro ? "Fulger Pro · activ" : "Fulger · activ") : "Fulger") : " "}</T>
        </View>
      </View>

      <Sectiune>Abonament</Sectiune>
      <Grup>
        <Rand icon={I.bolt} on={!!stare?.activ} title={plan?.pro ? "Fulger Pro" : "Fulger"} sub={stare ? stare.titlu : "Se încarcă…"} />
      </Grup>

      <Sectiune>Notificări</Sectiune>
      <Grup>
        <Rand
          icon={I.bell}
          title="Notificări"
          sub={denied ? "Blocate. Le pornești din setările telefonului." : settings.notif ? "Îți vin mesajele lui și cu aplicația închisă." : "Află când îți scrie, chiar dacă aplicația e închisă."}
          right={denied ? <Button kind="ghost" onPress={() => void Linking.openSettings()} style={{ minHeight: 44 }}>Deschide</Button> : <Toggle on={settings.notif} onChange={() => void toggleNotif()} label="Notificări" />}
        />
        {Platform.OS === "android" && settings.notif && !exact ? (
          <Rand icon={I.clock} title="Să vină la timp" sub="Fără asta, Android le poate întârzia" right={<Button onPress={() => void askExactAlarms().then(setExact)} style={{ minHeight: 44 }}>Permite</Button>} />
        ) : null}
      </Grup>

      <InvitaSectiune />
      <LimbaSectiune />
      <SigurantaSectiune />
      <VibratiiSectiune />

      <Sectiune>Aspect</Sectiune>
      <Grup>
        <Rand icon={I.tema} on title="Temă" sub={tema} chevron onPress={() => router.push("/teme")} />
      </Grup>

      <Sectiune>Ajutor</Sectiune>
      <Grup>
        <Rand
          icon={I.bolt}
          on
          title="Refă turul"
          sub="Îți arată din nou ce poate Fulger"
          chevron
          onPress={() => {
            set({ tur: "direct" });
            router.back();
          }}
        />
      </Grup>

      <Sectiune>Datele tale</Sectiune>
      <Grup>
        <AntrenareRand />
        <Rand
          icon={I.scut}
          title="Confidențialitate și termeni"
          chevron
          onPress={() => void WebBrowser.openBrowserAsync(PAGINA_CONFIDENTIALITATE, { controlsColor: acc, toolbarColor: C.bg, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(() => {})}
        />
      </Grup>

      <Sectiune>Cont</Sectiune>
      <Grup>
        <Rand
          icon={ICONS.out}
          title={confirmOut ? "Atinge din nou ca să ieși" : "Ieși din cont"}
          sub={confirmOut ? null : email ?? "Intrat pe acest telefon."}
          danger={confirmOut}
          onPress={async () => {
            if (!confirmOut) return setConfirmOut(true);
            stop();
            opresteCitirea();
            await logout();
            set({ authed: false });
            laIntrare();
          }}
        />
        <Sterge email={email} platit={!!plan?.platit} />
      </Grup>

      <T style={{ textAlign: "center", color: "#6E6E68", fontSize: 12, marginTop: 28 }}>
        Fulger AN v{Application.nativeApplicationVersion} (#{Application.nativeBuildVersion})
      </T>
    </Page>
  );
}
