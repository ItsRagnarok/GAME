// Conexiuni: Gmail și Google Calendar (prin Google) și mailul de firmă (IMAP). Ca pe site.
// Google se deschide în browserul din aplicație; când îl închizi (sau revii în aplicație), starea se reîncarcă.
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, TextInput, View } from "react-native";
import { conecteazaMail, conexiuni, google, linkGoogle, mail, pazaGoogle, pazaMail, scoateGoogle, scoateMail, type GoogleSt, type MailSt, type Status } from "@/lib/cont";
import { C, F, alfa, useAccent } from "@/lib/theme";
import { Grup, Nota, Rand, Sectiune, lin } from "@/ui/Grup";
import { Page } from "@/ui/Page";
import { Button, T, Toggle } from "@/ui/kit";
import { tr } from "@/lib/limba";

const ICON_MAIL = "M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM3.5 6.5 12 13l8.5-6.5";
const ICON_FIRMA = "M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4";

const GOOGLE_MSG = {
  ok: "Gata, Gmail și Calendar sunt conectate.",
  partial: "S-a conectat, dar n-ai bifat tot. Conectează din nou și lasă bifate Gmail și Calendar.",
  anulat: "Conectarea a fost anulată.",
  eroare: "N-a mers conectarea. Mai încearcă.",
  oprit: "Conectarea cu Google nu e pornită încă.",
};

const field = { minHeight: 48, borderRadius: 16, borderWidth: 1, borderColor: C.edge, backgroundColor: "#171716", paddingHorizontal: 14, paddingVertical: 12, color: C.text, fontFamily: F.regular, fontSize: 16 } as const;
/** Grupurile din Conexiuni (ca pe site): colțuri de 18, margini și linii #222220. */
const GRUP = { borderRadius: 18, borderColor: C.line } as const;

/** Punctul „conectat”: în culoarea temei, cu un inel slab în jur (ca pe site). */
function Conectat() {
  const acc = useAccent();
  return (
    <View accessible accessibilityLabel={tr("Conectat")} style={{ width: 8, height: 8, margin: 3 }}>
      <View style={{ position: "absolute", left: -3, top: -3, width: 14, height: 14, borderRadius: 7, backgroundColor: alfa(acc, 0.18) }} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: acc }} />
    </View>
  );
}

/** O opțiune cu comutator, în interiorul unui rând deschis. */
function Optiune({ title, hint, on, onChange }: { title: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 13.5, lineHeight: 18 }}>{title}</T>
        <T style={{ fontSize: 12, lineHeight: 16, color: C.dim }}>{hint}</T>
      </View>
      <Toggle on={on} onChange={() => onChange(!on)} label={title} />
    </View>
  );
}

/** „Deconectează”: un link roșu simplu (ca pe site), cu loc de atins mai mare decât se vede. */
function Scoate({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled} hitSlop={{ top: 10, bottom: 10, left: 6, right: 16 }} style={({ pressed }) => ({ alignSelf: "flex-start", paddingVertical: 4, opacity: disabled ? 0.5 : pressed ? 0.6 : 1 })}>
      <T weight="semibold" style={{ fontSize: 13.5, color: "#FF9C8F" }}>
        {label}
      </T>
    </Pressable>
  );
}

/** Mailul de firmă: adresă și parolă, pe serverul firmei. */
function MailForm({ onGata, onRenunta }: { onGata: () => void; onRenunta: () => void }) {
  const [email, setEmail] = useState("");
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
      <TextInput value={email} onChangeText={setEmail} placeholder={tr("nume@firma.ro")} placeholderTextColor={C.dim} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" accessibilityLabel={tr("Adresa de mail")} style={field} />
      <TextInput value={parola} onChangeText={setParola} placeholder={tr("Parola mailului")} placeholderTextColor={C.dim} secureTextEntry autoCapitalize="none" autoComplete="password" textContentType="password" accessibilityLabel={tr("Parola mailului")} style={field} />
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
      <T style={{ fontSize: 12, lineHeight: 17, color: C.dim }}>Parola stă criptată și o folosește doar Fulger, ca să-ți citească mailurile.</T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Button onPress={() => void conecteaza()} disabled={busy} style={{ minHeight: 44 }}>
          <T weight="bold" style={{ fontSize: 14, color: C.onLime }}>
            {busy ? "Verific…" : "Conectează"}
          </T>
        </Button>
        <Pressable accessibilityRole="button" onPress={onRenunta} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
          <T style={{ fontSize: 13, color: C.dim }}>Renunță</T>
        </Pressable>
      </View>
    </View>
  );
}

export default function Conexiuni() {
  const acc = useAccent();
  const [st, setSt] = useState<Status | null>(null);
  const [g, setG] = useState<GoogleSt | null>(null);
  const [m, setM] = useState<MailSt | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [incarc, setIncarc] = useState(true);
  const [deschis, setDeschis] = useState<"google" | "mail" | "mailNou" | null>(null);
  /** Așteptăm să se întoarcă de la Google (ca să-i spunem dacă a mers). */
  const asteapta = useRef(false);

  const loadG = useCallback(async () => {
    const x = await google();
    if (x) setG(x);
    if (asteapta.current && x?.conectat) {
      asteapta.current = false;
      lin();
      setMsg(x.gmail === false || x.calendar === false ? GOOGLE_MSG.partial : GOOGLE_MSG.ok);
    }
    return x;
  }, []);
  const loadM = useCallback(async () => {
    const x = await mail();
    if (x) setM(x);
  }, []);

  useEffect(() => {
    void Promise.all([conexiuni().then((x) => x && setSt(x)), loadG(), loadM()]).finally(() => setIncarc(false));
    // Pe Android, browserul se închide fără să ne spună: când revii în aplicație, reîncărcăm.
    const sub = AppState.addEventListener("change", (s) => s === "active" && void loadG());
    return () => sub.remove();
  }, [loadG, loadM]);

  const gOn = !!g?.conectat;
  const mOn = !!m?.conectat;
  const comuta = (k: "google" | "mail" | "mailNou") => {
    lin();
    setDeschis((d) => (d === k ? null : k));
  };

  const conecteazaGoogle = async () => {
    setBusy(true);
    setMsg("");
    const url = await linkGoogle();
    if (!url) {
      setBusy(false);
      setMsg(g?.pornit === false ? GOOGLE_MSG.oprit : GOOGLE_MSG.eroare);
      return;
    }
    asteapta.current = true;
    const r = await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET, controlsColor: acc, toolbarColor: C.bg, dismissButtonStyle: "done" }).catch(() => null);
    // iPhone: ne întoarcem aici când închizi pagina.
    const x = await loadG();
    setBusy(false);
    // Ai închis pagina fără să termini: îți spunem (ca pe site) și nu mai așteptăm.
    if (!x?.conectat && (r?.type === "cancel" || r?.type === "dismiss")) {
      asteapta.current = false;
      lin();
      setMsg(GOOGLE_MSG.anulat);
    }
  };
  const setPazaG = (on: boolean) => {
    setG((v) => (v ? { ...v, paza: on } : v));
    void pazaGoogle(on);
  };
  const setPazaM = (on: boolean) => {
    setM((x) => (x ? { ...x, paza: on } : x));
    void pazaMail(on);
  };
  const scoate = async (ce: "google" | "mail") => {
    setBusy(true);
    await (ce === "google" ? scoateGoogle() : scoateMail());
    await (ce === "google" ? loadG() : loadM());
    setBusy(false);
    lin();
    setDeschis(null);
    setMsg(ce === "google" ? "Google a fost deconectat." : "Mailul a fost deconectat.");
  };

  const deAdaugat = (!gOn && g?.pornit) || (!mOn && m?.pornit);
  // „În curând”: doar ce omul își va conecta singur. Fără nume de modele.
  // Pe iPhone nu arătăm ce nu e gata încă: Apple respinge aplicațiile cu funcții „în curând”.
  const curand = Platform.OS !== "ios" && st && !st.notion ? ["Notion"] : [];

  return (
    <Page title="Conexiuni">
      {msg ? <Nota style={{ marginTop: 0, marginBottom: 4 }}>{msg}</Nota> : null}
      {incarc && !g && !m ? <T style={{ marginTop: 4, color: C.dim, fontSize: 14 }}>Se încarcă…</T> : null}
      {!incarc && !g && !m ? <Nota eroare style={{ marginTop: 0 }}>Nu am putut încărca conexiunile. Verifică internetul și deschide din nou.</Nota> : null}

      {(gOn || mOn) && (
        <>
          <Sectiune mic>Conectate</Sectiune>
          <Grup style={GRUP} lineColor={C.line}>
            {gOn && (
              <View key="google">
                <Rand
                  conn
                  icon={ICON_MAIL}
                  on
                  title="Gmail și Google Calendar"
                  sub={`${g?.email ?? "Contul Google"}${g?.gmail === false ? " · doar Calendar" : ""}`}
                  right={<Conectat />}
                  chevron={deschis === "google" ? "down" : true}
                  expanded={deschis === "google"}
                  onPress={() => comuta("google")}
                />
                {deschis === "google" && (
                  <View style={{ gap: 10, paddingLeft: 60, paddingRight: 14, paddingBottom: 14 }}>
                    {g?.gmail !== false && <Optiune title="Spune-mi când vine un mail important" hint="Se uită la 15 minute, fără reclame" on={!!g?.paza} onChange={setPazaG} />}
                    <Scoate label="Deconectează Google" disabled={busy} onPress={() => void scoate("google")} />
                  </View>
                )}
              </View>
            )}
            {mOn && (
              <View key="mail">
                <Rand
                  conn
                  icon={ICON_FIRMA}
                  on
                  title="Mail de firmă"
                  sub={m?.email ?? ""}
                  right={<Conectat />}
                  chevron={deschis === "mail" ? "down" : true}
                  expanded={deschis === "mail"}
                  onPress={() => comuta("mail")}
                />
                {deschis === "mail" && (
                  <View style={{ gap: 10, paddingLeft: 60, paddingRight: 14, paddingBottom: 14 }}>
                    <Optiune title="Spune-mi când vine un mail important" hint="Se uită la 15 minute, fără reclame" on={!!m?.paza} onChange={setPazaM} />
                    <Scoate label="Deconectează mailul" disabled={busy} onPress={() => void scoate("mail")} />
                  </View>
                )}
              </View>
            )}
          </Grup>
        </>
      )}

      {deAdaugat && (
        <>
          <Sectiune mic>Adaugă</Sectiune>
          <Grup style={GRUP} lineColor={C.line}>
            {!gOn && g?.pornit && (
              <Rand
                key="google"
                conn
                icon={ICON_MAIL}
                title="Gmail și Google Calendar"
                sub="Mailuri, program, întâlniri"
                label="Conectează Gmail și Google Calendar"
                disabled={busy}
                onPress={() => void conecteazaGoogle()}
                right={
                  <T weight="semibold" style={{ fontSize: 13.5, color: acc }}>
                    {busy && asteapta.current ? "Aștept…" : "Conectează"}
                  </T>
                }
              />
            )}
            {!mOn && m?.pornit && (
              <View key="mailNou">
                <Rand
                  conn
                  icon={ICON_FIRMA}
                  title="Mail de firmă"
                  sub="nume@firma.ro, cu parola"
                  chevron={deschis === "mailNou" ? "down" : true}
                  expanded={deschis === "mailNou"}
                  onPress={() => comuta("mailNou")}
                  right={
                    deschis === "mailNou" ? undefined : (
                      <T weight="semibold" style={{ fontSize: 13.5, color: acc }}>
                        Conectează
                      </T>
                    )
                  }
                />
                {deschis === "mailNou" && (
                  <View style={{ paddingLeft: 60, paddingRight: 14, paddingBottom: 14 }}>
                    <MailForm
                      onGata={() => {
                        lin();
                        setDeschis(null);
                        setMsg("Gata, mailul e conectat.");
                        void loadM();
                      }}
                      onRenunta={() => comuta("mailNou")}
                    />
                  </View>
                )}
              </View>
            )}
          </Grup>
        </>
      )}

      {curand.length > 0 && (
        <>
          <Sectiune mic>În curând</Sectiune>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {curand.map((n) => (
              <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: "#141413", paddingHorizontal: 12, paddingVertical: 8 }}>
                <T style={{ fontSize: 13.5, color: C.soft }}>{n}</T>
                <T weight="semibold" style={{ fontSize: 11, color: "#FFB547" }}>
                  urmează
                </T>
              </View>
            ))}
          </View>
        </>
      )}

      <T style={{ marginTop: 20, paddingHorizontal: 6, fontSize: 12.5, lineHeight: 17, color: "#6E6E68" }}>
        Fulger folosește singur aplicațiile conectate când îi ceri ceva, în chat sau la telefon. Mailurile doar le citește: nu trimite și nu șterge nimic.
      </T>
    </Page>
  );
}
