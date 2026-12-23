// Conexiuni: adresele de Gmail, adresele de firmă (IMAP) și Google Calendar, fiecare la locul ei. Ca pe site.
// Ce știm din ultima dată apare pe loc; schimbările se văd imediat și pleacă la server în spate.
// Google se deschide în browserul din aplicație; întrebăm serverul cum s-a terminat și îl închidem singuri.
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, AppState, Platform, Pressable, TextInput, View } from "react-native";
import { conecteazaMail, conexiuni, conexiuniStiute, googleGata, linkGoogle, pazaAdresa, scoateAdresa, scoateCalendarul, tineConexiuni, type Adresa, type Conex } from "@/lib/cont";
import { C, F, useAccent } from "@/lib/theme";
import { Grup, Nota, Rand, Sectiune, lin } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { Button, T, Toggle } from "@/ui/kit";
import { tr } from "@/lib/limba";

const ICON_MAIL = "M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM3.5 6.5 12 13l8.5-6.5";
const ICON_FIRMA = "M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4";
const ICON_CAL = "M6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-10A2.5 2.5 0 0 1 6.5 5zM4 10h16M9 3v4M15 3v4";
const ICON_PLUS = "M12 5v14M5 12h14";

/** Cum s-a terminat la Google. */
const GOOGLE_MSG: Record<string, string> = {
  gmail: "Gata, Gmail e conectat.",
  calendar: "Gata, calendarul e conectat.",
  nebifat: "Nu s-a conectat, pentru că accesul n-a fost bifat. Mai încearcă și lasă-l bifat.",
  faragmail: "Contul ăsta Google n-are Gmail. Leagă adresa la „Mail de firmă”, cu parola mailului.",
  plin: "Ai deja 5 adrese de mail. Deconectează una ca să adaugi alta.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă.",
};
const INTREABA = "Spune-mi când vine un mail important";
const CALENDAR = "calendar";
const NOU = "nou";

const field = { minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontFamily: F.regular, fontSize: 16 } as const;
/** Grupurile din Conexiuni (ca pe site): colțuri de 18, margini și linii #222220. */
const GRUP = { borderRadius: 18, borderColor: C.line } as const;

/** Ce se vede sub un rând deschis. */
const Sub = ({ children }: { children: ReactNode }) => <View style={{ gap: 12, paddingLeft: 60, paddingRight: 14, paddingTop: 2, paddingBottom: 14 }}>{children}</View>;

/** „Deconectează”: un link roșu simplu (ca pe site), cu loc de atins mai mare decât se vede. */
function Scoate({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={{ top: 4, bottom: 4, left: 6, right: 16 }} style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 36, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <T weight="semibold" style={{ fontSize: 14, color: "#FF9C8F" }}>
        Deconectează
      </T>
    </Pressable>
  );
}

/** Mailul de firmă: adresă și parolă, pe serverul firmei. `fix`: adresa e deja legată, îi trebuie doar parola nouă. */
function MailForm({ email: dat, fix, onGata, onPicat, onRenunta }: { email?: string; fix?: boolean; onGata: () => void; /** N-a mers, iar formularul nu mai e pe ecran ca s-o spună el. */ onPicat: (mesaj: string) => void; onRenunta?: () => void }) {
  const viu = useRef(true);
  useEffect(() => {
    viu.current = true;
    return () => void (viu.current = false);
  }, []);
  const [email, setEmail] = useState(dat ?? "");
  const [parola, setParola] = useState("");
  const [server, setServer] = useState("");
  const [avansat, setAvansat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const conecteaza = async () => {
    if (!email.trim() || !parola) return setMsg("Scrie emailul și parola.");
    setBusy(true);
    setMsg("");
    const r = await conecteazaMail(email.trim(), parola, avansat ? server.trim() : "");
    setBusy(false);
    if (!r.ok) {
      setMsg(r.mesaj ?? "N-a mers. Mai încearcă.");
      if (!viu.current) return onPicat(r.mesaj ?? "N-a mers. Mai încearcă.");
      if (/server/i.test(r.mesaj ?? "")) {
        lin();
        setAvansat(true);
      }
      return;
    }
    setParola("");
    onGata();
  };
  return (
    <View style={{ gap: 10 }}>
      {fix ? null : <TextInput value={email} onChangeText={setEmail} placeholder={tr("nume@firma.ro")} placeholderTextColor={C.dim} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" accessibilityLabel={tr("Adresa de mail")} style={field} />}
      <TextInput value={parola} onChangeText={setParola} placeholder={tr(fix ? "Parola nouă a mailului" : "Parola mailului")} placeholderTextColor={C.dim} secureTextEntry autoCapitalize="none" autoComplete="password" textContentType="password" accessibilityLabel={tr("Parola mailului")} style={field} />
      {avansat ? (
        <TextInput value={server} onChangeText={setServer} placeholder={tr("Server (ex. mail.firma.ro)")} placeholderTextColor={C.dim} autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel={tr("Serverul de mail")} style={field} />
      ) : (
        <T
          accessibilityRole="button"
          onPress={() => {
            lin();
            setAvansat(true);
          }}
          style={{ alignSelf: "flex-start", fontSize: 12.5, color: C.dim, paddingVertical: 10 }}
        >
          Știu serverul de mail
        </T>
      )}
      {msg ? <T style={{ fontSize: 13, lineHeight: 18, color: "#FF9C8F" }}>{msg}</T> : null}
      <T style={{ fontSize: 12.5, lineHeight: 17, color: C.muted }}>Parola stă criptată și o folosește doar Fulger, ca să-ți citească mailurile.</T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Button onPress={() => void conecteaza()} disabled={busy} style={{ minHeight: 44 }}>
          <T weight="bold" style={{ fontSize: 15, color: C.onLime }}>
            {busy ? "Verific…" : fix ? "Conectează din nou" : "Conectează"}
          </T>
        </Button>
        {onRenunta ? (
          <Pressable accessibilityRole="button" onPress={onRenunta} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
            <T style={{ fontSize: 14, color: C.muted }}>Renunță</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function Conexiuni() {
  const acc = useAccent();
  const [c, setC] = useState<Conex | null>(null);
  const [pica, setPica] = useState(false);
  const [msg, setMsg] = useState("");
  /** Rândul deschis: o adresă, calendarul sau formularul de adresă nouă. */
  const [deschis, setDeschis] = useState("");
  /** Adresa pusă deja în formular (când contul Google ales n-are Gmail). */
  const [propus, setPropus] = useState("");
  /** Așteptăm să termine la Google (ce leagă). */
  const [astept, setAstept] = useState<"" | "gmail" | "calendar">("");
  const viu = useRef(true);
  /** Schimbări plecate spre server; cât timp e vreuna pe drum, lista cerută între timp e deja veche. */
  const pleaca = useRef(0);
  const schimbari = useRef(0);
  /** Cum era înainte de prima schimbare care n-a mers. */
  const bun = useRef<Conex | null>(null);
  /** O listă venită cât se schimba ceva a fost aruncată: o cerem iar după ultima schimbare. */
  const reia = useRef(false);

  /** Întreabă serverul ce e legat; false = n-a răspuns. Ce a răspuns se ține minte și dacă ecranul s-a închis între timp. */
  const load = useCallback(async function cere(): Promise<boolean> {
    const inainte = schimbari.current;
    const x = await conexiuni();
    if (viu.current) setPica(!x);
    if (!x) return false;
    reia.current = pleaca.current > 0 || inainte !== schimbari.current;
    if (reia.current) {
      if (!pleaca.current) void cere();
    } else {
      tineConexiuni(x);
      if (viu.current) setC(x);
    }
    return true;
  }, []);

  useEffect(() => {
    viu.current = true;
    void conexiuniStiute().then((x) => x && viu.current && setC((v) => v ?? x));
    void load();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void load());
    return () => {
      viu.current = false;
      sub.remove();
    };
  }, [load]);

  const comuta = (k: string) => {
    lin();
    setPropus("");
    setDeschis((d) => (d === k ? "" : k));
  };
  const spune = (m: string) => {
    lin();
    setMsg(m);
  };

  /** Schimbă pe loc ce se vede și abia apoi cere serverului; dacă n-a mers, spune și arată din nou ce e de fapt. */
  const schimba = async (nou: (v: Conex) => Conex, cere: () => Promise<{ ok: boolean }>) => {
    if (!c) return;
    const v = nou(c);
    setMsg("");
    setC(v);
    tineConexiuni(v);
    schimbari.current++;
    pleaca.current++;
    const r = await cere();
    pleaca.current--;
    if (!r.ok) bun.current ??= c;
    const era = bun.current;
    if (pleaca.current) return;
    if (!era) return void (reia.current && load());
    bun.current = null;
    if (viu.current) spune("N-a mers. Mai încearcă.");
    else Alert.alert(tr("Conexiuni"), tr("Schimbarea de la Conexiuni n-a mers. Mai încearcă."));
    // Fără internet nu putem întreba serverul: punem la loc ce era.
    if (await load()) return;
    tineConexiuni(era);
    setC(era);
  };
  const paza = (a: Adresa, on: boolean) => void schimba((v) => ({ ...v, adrese: v.adrese.map((x) => (x.email === a.email ? { ...x, paza: on } : x)) }), () => pazaAdresa(a.email, on));
  const scoate = (a: Adresa) => {
    lin();
    setDeschis("");
    void schimba((v) => ({ ...v, adrese: v.adrese.filter((x) => x.email !== a.email) }), () => scoateAdresa(a.email));
  };
  const scoateCal = () => {
    lin();
    setDeschis("");
    void schimba((v) => ({ ...v, calendarul: null }), scoateCalendarul);
  };
  /** Verificarea parolei poate ține câteva zeci de secunde: între timp omul poate a deschis alt rând, pe care nu-l închidem. */
  const legat = (k: string) => {
    lin();
    setDeschis((d) => (d === k ? "" : d));
    if (k === NOU) setPropus("");
    setMsg("Gata, mailul e conectat.");
    void load();
  };

  const laGoogle = async (fel: "gmail" | "calendar", email?: string) => {
    if (astept) return;
    setAstept(fel);
    setMsg("");
    const l = await linkGoogle(fel, email);
    if (!viu.current) return;
    if (!l) {
      setAstept("");
      return spune(GOOGLE_MSG.eroare);
    }
    let inchis = false;
    // Pe Android răspunde pe loc („opened”): browserul s-a închis abia când omul se întoarce în aplicație. createTask: false = stă peste aplicație, nu rămâne deschis separat.
    let intors: { remove: () => void } | undefined;
    void WebBrowser.openBrowserAsync(l.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: acc, toolbarColor: C.bg, dismissButtonStyle: "cancel", createTask: false })
      .then((x) => {
        if (x.type !== WebBrowser.WebBrowserResultType.OPENED) return void (inchis = true);
        intors = AppState.addEventListener("change", (s) => s === "active" && (inchis = true));
      })
      .catch(() => (inchis = true));
    // Până la 15 minute, cât e valabilă cererea. După ce închizi browserul mai întrebăm puțin (poate ai terminat chiar atunci).
    const pana = Date.now() + 15 * 60_000;
    let g: { r?: string; email?: string } = {};
    let dupa = 0;
    while (viu.current && Date.now() < pana && !(inchis && ++dupa > 3)) {
      await new Promise((ok) => setTimeout(ok, inchis ? 600 : 1500));
      g = await googleGata(l.n);
      if (g.r) break;
    }
    intors?.remove();
    if (!inchis && Platform.OS === "ios") void WebBrowser.dismissBrowser();
    if (!viu.current) return;
    setAstept("");
    spune(GOOGLE_MSG[g.r ?? "anulat"] ?? GOOGLE_MSG.eroare);
    if (g.r === "faragmail") {
      setPropus(g.email ?? "");
      setDeschis(NOU);
    } else if (g.r) setDeschis("");
    void load();
  };

  const plin = !!c && c.adrese.length >= c.max;
  const adauga = (titlu: string, onPress: () => void, e?: { expanded?: boolean; asteapta?: boolean }) =>
    plin ? (
      <Rand conn icon={ICON_PLUS} title={`Ai ajuns la ${c?.max ?? 5} adrese`} culoare={C.muted} />
    ) : (
      <Rand conn icon={ICON_PLUS} title={e?.asteapta ? "Aștept…" : titlu} culoare={acc} expanded={e?.expanded} onPress={onPress} />
    );
  const rand = (a: Adresa) => (
    <View key={a.email}>
      <Rand
        conn
        on
        icon={a.fel === "gmail" ? ICON_MAIL : ICON_FIRMA}
        title={a.email}
        sub={a.expirat ? "Nu mai are acces" : a.paza ? "Te anunță la mail important" : "Fără anunțuri"}
        subRosu={a.expirat}
        chevron={deschis === a.email ? "down" : true}
        expanded={deschis === a.email}
        onPress={() => comuta(a.email)}
      />
      {deschis === a.email && (
        <Sub>
          {!a.expirat ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <T style={{ flex: 1, fontSize: 14, lineHeight: 19 }}>{INTREABA}</T>
              <Toggle on={a.paza} onChange={() => paza(a, !a.paza)} label={INTREABA} />
            </View>
          ) : a.fel === "gmail" ? (
            <DinNou astept={astept === "gmail"} onPress={() => void laGoogle("gmail", a.email)} />
          ) : (
            <MailForm email={a.email} fix onGata={() => legat(a.email)} onPicat={spune} />
          )}
          <Scoate onPress={() => scoate(a)} />
        </Sub>
      )}
    </View>
  );
  const gmail = c?.adrese.filter((a) => a.fel === "gmail") ?? [];
  const firma = c?.adrese.filter((a) => a.fel === "firma") ?? [];

  return (
    <Page title="Conexiuni">
      {msg ? <Nota style={{ marginTop: 0, marginBottom: 14 }}>{msg}</Nota> : null}
      {!c && !pica ? <T style={{ color: C.dim, fontSize: 14 }}>Se încarcă…</T> : null}
      {!c && pica ? <Nota eroare style={{ marginTop: 0 }}>Nu am putut încărca conexiunile. Verifică internetul și deschide din nou.</Nota> : null}

      {c ? (
        <>
          {(c.google || gmail.length > 0) && (
            <View style={{ marginBottom: 18 }}>
              <Sectiune mic style={{ marginTop: 0 }}>
                Gmail
              </Sectiune>
              <Grup style={GRUP} lineColor={C.line}>
                {gmail.map(rand)}
                {c.google ? <View key="adauga">{adauga(gmail.length ? "Adaugă alt Gmail" : "Conectează Gmail", () => void laGoogle("gmail"), { asteapta: astept === "gmail" })}</View> : null}
              </Grup>
            </View>
          )}

          {(c.imap || firma.length > 0) && (
            <View style={{ marginBottom: 18 }}>
              <Sectiune mic style={{ marginTop: 0 }}>
                Mail de firmă
              </Sectiune>
              <Grup style={GRUP} lineColor={C.line}>
                {firma.map(rand)}
                {c.imap ? (
                  <View key="adauga">
                    {adauga(firma.length ? "Adaugă altă adresă de firmă" : "Conectează mailul de firmă", () => comuta(NOU), { expanded: deschis === NOU })}
                    {deschis === NOU && !plin && (
                      <Sub>
                        <MailForm key={propus} email={propus} onGata={() => legat(NOU)} onPicat={spune} onRenunta={() => comuta(NOU)} />
                      </Sub>
                    )}
                  </View>
                ) : null}
              </Grup>
            </View>
          )}

          {(c.google || c.calendarul) && (
            <View style={{ marginBottom: 18 }}>
              <Sectiune mic style={{ marginTop: 0 }}>
                Google Calendar
              </Sectiune>
              <Grup style={GRUP} lineColor={C.line}>
                {c.calendarul ? (
                  <View key="calendar">
                    <Rand
                      conn
                      on
                      icon={ICON_CAL}
                      title={c.calendarul.email}
                      sub={c.calendarul.expirat ? "Nu mai are acces" : "Vede programul și pune întâlniri"}
                      subRosu={c.calendarul.expirat}
                      chevron={deschis === CALENDAR ? "down" : true}
                      expanded={deschis === CALENDAR}
                      onPress={() => comuta(CALENDAR)}
                    />
                    {deschis === CALENDAR && (
                      <Sub>
                        {c.calendarul.expirat ? <DinNou astept={astept === "calendar"} onPress={() => void laGoogle("calendar", c.calendarul?.email)} /> : null}
                        <Scoate onPress={scoateCal} />
                      </Sub>
                    )}
                  </View>
                ) : (
                  <Rand key="adauga" conn icon={ICON_PLUS} title={astept === "calendar" ? "Aștept…" : "Conectează Google Calendar"} culoare={acc} onPress={() => void laGoogle("calendar")} />
                )}
              </Grup>
            </View>
          )}

          <T style={{ paddingHorizontal: 6, fontSize: 13, lineHeight: 18, color: C.muted }}>Mailurile doar le citește: nu trimite și nu șterge nimic.</T>
        </>
      ) : null}
    </Page>
  );
}

/** Accesul la Google s-a pierdut: îl dă din nou, pe același cont. */
function DinNou({ astept, onPress }: { astept: boolean; onPress: () => void }) {
  return (
    <Button onPress={onPress} disabled={astept} style={{ minHeight: 44, alignSelf: "flex-start" }}>
      <T weight="bold" style={{ fontSize: 15, color: C.onLime }}>
        {astept ? "Aștept…" : "Conectează din nou"}
      </T>
    </Button>
  );
}
