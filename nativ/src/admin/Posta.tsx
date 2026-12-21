// Fila „Mail” din admin, nativ: citești și răspunzi de pe adresele fulger.app (contact@, info@, admin@, news@, noreply@).
// Aceleași rute ca pe site (/api/fulger/posta). Lista se ține pe fiecare adresă, ca să se schimbe pe loc; serverul o reface în spate.
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, TextInput, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cere } from "@/lib/api";
import { C, F, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { CHAT_ICONS, Icon, ICONS } from "@/ui/Bolt";
import { Grup, Nota, lin } from "@/ui/Grup";
import { Button, T } from "@/ui/kit";
import { CARD, Mic, Mica, ora, zi } from "@/admin/parti";

// ---------- Datele ----------

type Adresa = "contact" | "info" | "admin" | "news" | "noreply";
type Ales = Adresa | "toate";
type Cutie = { adresa: Adresa; email: string; pornita: boolean; necitite: number | null; eroare?: string };
type Mail = { adresa: Adresa; uid: number; de: string; nume: string; subiect: string; data: number; citit: boolean; fragment: string };
type MailIntreg = Mail & { catre: string; cc: string; text: string; messageId: string; references: string; atasamente: { nume: string; marime: number }[] };
type Ciorna = { de: Adresa; catre: string; subiect: string; text: string; inReplyTo?: string; references?: string };
type Raspuns<T> = { ok: true; d: T } | { ok: false; error: string };

const ENV: Record<Adresa, string> = { contact: "MAIL_PASS_CONTACT", info: "MAIL_PASS_INFO", admin: "MAIL_PASS_ADMIN", news: "MAIL_PASS_NEWS", noreply: "SMTP_PASS" };

/** Azi: ora; altfel ziua (ca pe site). */
const cand = (ms: number) => (!ms ? "" : new Date(ms).toDateString() === new Date().toDateString() ? ora(ms) : zi(ms));
const dataLunga = (ms: number) => `${zi(ms)} ${new Date(ms).getFullYear()}, ${ora(ms)}`;
const kb = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const acelasi = (a: Mail, b: Mail) => a.adresa === b.adresa && a.uid === b.uid;

/** Cererea către poștă: serverul de mail poate sta mult, așa că are o limită de 45 de secunde (ca pe site). */
async function posta<T>(path: string, body?: Ciorna): Promise<Raspuns<T>> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 45_000);
  try {
    const res = await cere(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
    const d = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (res.status === 401) return { ok: false, error: "Sesiunea a expirat. Ieși și intră din nou." };
    if (!res.ok || !d) return { ok: false, error: d?.error || "Serverul n-a răspuns cum trebuie. Mai încearcă o dată." };
    return { ok: true, d };
  } catch {
    return { ok: false, error: ctl.signal.aborted ? "Serverul de mail nu răspunde. Mai încearcă o dată." : "Nu s-a putut încărca." };
  } finally {
    clearTimeout(t);
  }
}

// ---------- Bucăți mici ----------

function Tag({ a }: { a: Adresa }) {
  return (
    <View style={{ flexShrink: 0, borderRadius: 999, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 8, paddingVertical: 2 }}>
      <T weight="medium" style={{ fontSize: 11, color: C.muted }}>{`${a}@`}</T>
    </View>
  );
}

/** O adresă din rândul de sus, cu câte necitite are. */
const Pastila = memo(function Pastila({ id, eticheta, necitite, pornita, on, onPress }: { id: Ales; eticheta: string; necitite: number; pornita: boolean; on: boolean; onPress: (a: Ales) => void }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${eticheta}${necitite ? `, ${necitite} necitite` : ""}`}
      onPress={() => onPress(id)}
      style={({ pressed }) => ({
        minHeight: 40,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: on ? 0 : 1,
        borderColor: C.edge,
        backgroundColor: on ? acc : pressed ? "#1F1F1D" : "transparent",
        opacity: pornita ? 1 : 0.45,
      })}
    >
      <T weight="semibold" style={{ fontSize: 13.5, color: on ? C.onLime : C.soft }}>
        {eticheta}
      </T>
      {necitite ? (
        <View style={{ borderRadius: 999, paddingHorizontal: 6, backgroundColor: on ? C.bg : acc }}>
          <T weight="semibold" style={{ fontSize: 11.5, fontVariant: ["tabular-nums"], color: on ? acc : C.onLime }}>
            {necitite}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
});

/** Un mail din listă. */
const MailRand = memo(function MailRand({ m, arataAdresa, onPress }: { m: Mail; arataAdresa: boolean; onPress: (m: Mail) => void }) {
  const acc = useAccent();
  const cine = m.nume || m.de;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.citit ? "" : "Necitit, "}${cine}, ${m.subiect}, ${cand(m.data)}`}
      onPress={() => onPress(m)}
      style={({ pressed }) => ({ flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
    >
      <View style={{ marginTop: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: m.citit ? "transparent" : acc }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <T brut weight={m.citit ? "regular" : "semibold"} numberOfLines={1} style={{ flex: 1, minWidth: 0, fontSize: 14.5, color: m.citit ? C.soft : C.text }}>
            {cine}
          </T>
          {arataAdresa ? <Tag a={m.adresa} /> : null}
          <T style={{ flexShrink: 0, fontSize: 12, color: C.dim, fontVariant: ["tabular-nums"] }}>{cand(m.data)}</T>
        </View>
        <T brut numberOfLines={1} style={{ fontSize: 14, color: m.citit ? C.muted : C.text }}>
          {m.subiect}
        </T>
        {m.fragment ? (
          <T brut numberOfLines={1} style={{ fontSize: 12.5, color: "#6E6E68" }}>
            {m.fragment}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
});

function Eticheta({ children }: { children: string }) {
  return <T style={{ marginTop: 12, marginBottom: 4, fontSize: 12.5, color: C.muted }}>{children}</T>;
}

const STIL_CAMP = { minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, color: C.text, paddingHorizontal: 14, fontSize: 15, fontFamily: F.regular } as const;

/** Formularul de răspuns sau de mail nou. Ciorna stă aici (scrisul nu redesenează lista din spate). */
function Formular({ start, cutii, trimit, onTrimite, onRenunta }: { start: Ciorna; cutii: Cutie[]; trimit: boolean; onTrimite: (c: Ciorna) => void; onRenunta: () => void }) {
  const acc = useAccent();
  const [c, setC] = useState(start);
  const text = useRef<TextInputInstance>(null);
  const raspuns = !!start.inReplyTo;
  const gata = !trimit && !!c.catre.trim() && !!c.text.trim();
  return (
    <View style={[CARD, { marginTop: 12 }]}>
      <T weight="semibold">{raspuns ? "Răspuns" : "Mail nou"}</T>
      <Eticheta>De pe</Eticheta>
      <View accessibilityRole="radiogroup" accessibilityLabel="De pe" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {cutii.map((x) => {
          const merge = x.pornita && !x.eroare;
          const on = c.de === x.adresa;
          return (
            <Pressable
              key={x.adresa}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !merge }}
              disabled={!merge}
              onPress={() => setC((v) => ({ ...v, de: x.adresa }))}
              style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 18, borderWidth: on ? 0 : 1, borderColor: C.edge, backgroundColor: on ? acc : "transparent", opacity: merge ? 1 : 0.35 }}
            >
              <T weight="medium" style={{ fontSize: 13, color: on ? C.onLime : C.soft }}>{`${x.adresa}@`}</T>
            </Pressable>
          );
        })}
      </View>
      <Eticheta>Către</Eticheta>
      <TextInput
        value={c.catre}
        onChangeText={(s) => setC((v) => ({ ...v, catre: s }))}
        placeholder="nume@exemplu.ro"
        placeholderTextColor="#6E6E68"
        keyboardType="email-address"
        textContentType="emailAddress"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Către"
        style={STIL_CAMP}
      />
      <Eticheta>Subiect</Eticheta>
      <TextInput value={c.subiect} onChangeText={(s) => setC((v) => ({ ...v, subiect: s }))} placeholderTextColor="#6E6E68" accessibilityLabel="Subiect" style={STIL_CAMP} />
      <TextInput
        ref={text}
        value={c.text}
        onChangeText={(s) => setC((v) => ({ ...v, text: s }))}
        placeholder="Scrie mailul…"
        placeholderTextColor="#6E6E68"
        accessibilityLabel="Textul mailului"
        multiline
        autoFocus={!raspuns}
        // La răspuns, cursorul stă deasupra citatului.
        onFocus={() => raspuns && text.current?.setSelection(0, 0)}
        textAlignVertical="top"
        style={[STIL_CAMP, { marginTop: 12, minHeight: 180, paddingTop: 12, paddingBottom: 12, lineHeight: 22 }]}
      />
      <View style={{ marginTop: 12, flexDirection: "row", gap: 8 }}>
        <Button style={{ flex: 1, minHeight: 44 }} disabled={!gata} onPress={() => onTrimite(c)}>
          {trimit ? "Trimit…" : `Trimite de pe ${c.de}@`}
        </Button>
        <Button kind="ghost" style={{ minHeight: 44, paddingHorizontal: 16 }} onPress={onRenunta}>
          Renunță
        </Button>
      </View>
    </View>
  );
}

// ---------- Fila ----------

type Deschis = { m: Mail; intreg: MailIntreg | null; eroare: string };

export function Posta() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [cutii, setCutii] = useState<Cutie[] | null>(null);
  const [ales, setAles] = useState<Ales>("toate");
  // Listele, pe fiecare adresă: cea aleasă apare pe loc, apoi se reface de pe server.
  const [liste, setListe] = useState<Partial<Record<Ales, Mail[]>>>({});
  const [incarc, setIncarc] = useState(false);
  const [eroare, setEroare] = useState("");
  const [deschis, setDeschis] = useState<Deschis | null>(null);
  const [scrie, setScrie] = useState<{ cheie: number; c: Ciorna } | null>(null);
  const [trimit, setTrimit] = useState(false);
  const [nota, setNota] = useState<{ text: string; eroare?: boolean } | null>(null);
  const alesAcum = useRef<Ales>("toate");
  const cerere = useRef(0);

  const incarca = useCallback(async (a: Ales) => {
    const n = ++cerere.current;
    setIncarc(true);
    setEroare("");
    const [c, l] = await Promise.all([posta<{ cutii: Cutie[] }>("/api/fulger/posta"), posta<{ mailuri: Mail[] }>(`/api/fulger/posta?a=${a}`)]);
    if (c.ok) setCutii(c.d.cutii);
    if (l.ok) setListe((x) => ({ ...x, [a]: l.d.mailuri }));
    if (alesAcum.current !== a) return;
    if (n === cerere.current) setIncarc(false);
    const e = !l.ok ? l.error : !c.ok ? c.error : "";
    setEroare(e);
    if (e) setListe((x) => (x[a] ? x : { ...x, [a]: [] }));
  }, []);

  // Fila se încarcă abia când o deschizi (fiecare cutie înseamnă o intrare pe serverul de mail).
  useEffect(() => {
    alesAcum.current = ales;
    void incarca(ales);
  }, [ales, incarca]);

  const pornite = (cutii ?? []).filter((c) => c.pornita && !c.eroare);
  const mailuri = liste[ales];

  /** Citit sau necitit, pe loc, în toate listele și în numărătoarea adresei. */
  const marcheaza = useCallback((m: Mail, citit: boolean) => {
    setListe((x) => {
      const y: Partial<Record<Ales, Mail[]>> = {};
      for (const k of Object.keys(x) as Ales[]) y[k] = x[k]?.map((v) => (acelasi(v, m) ? { ...v, citit } : v));
      return y;
    });
    setCutii((x) => x?.map((c) => (c.adresa !== m.adresa || c.necitite == null ? c : { ...c, necitite: citit ? Math.max(0, c.necitite - 1) : c.necitite + 1 })) ?? x);
  }, []);

  const deschide = useCallback(
    async (m: Mail) => {
      setNota(null);
      setScrie(null);
      setDeschis({ m, intreg: null, eroare: "" });
      if (!m.citit) marcheaza(m, true);
      // Serverul îl marchează citit când îl trimite întreg.
      const r = await posta<{ mail: MailIntreg }>(`/api/fulger/posta?a=${m.adresa}&uid=${m.uid}`);
      setDeschis((d) => (d && acelasi(d.m, m) ? (r.ok ? { ...d, intreg: r.d.mail } : { ...d, eroare: r.error }) : d));
      if (!r.ok && !m.citit) marcheaza(m, false);
    },
    [marcheaza],
  );

  const alege = useCallback((a: Ales) => {
    lin();
    setAles(a);
    setDeschis(null);
  }, []);

  const mailNou = () => {
    setDeschis(null);
    setNota(null);
    const de = ales !== "toate" && pornite.some((c) => c.adresa === ales) ? ales : (pornite.find((c) => c.adresa === "contact")?.adresa ?? pornite[0]?.adresa ?? "contact");
    setScrie({ cheie: Date.now(), c: { de, catre: "", subiect: "", text: "" } });
  };

  const raspunde = (m: MailIntreg) =>
    setScrie({
      cheie: Date.now(),
      c: {
        de: pornite.some((c) => c.adresa === m.adresa) ? m.adresa : (pornite[0]?.adresa ?? m.adresa),
        catre: m.de,
        subiect: /^re:/i.test(m.subiect) ? m.subiect : `Re: ${m.subiect}`,
        text: `\n\n\nPe ${dataLunga(m.data)}, ${m.nume || m.de} a scris:\n${m.text
          .split("\n")
          .slice(0, 60)
          .map((r) => `> ${r}`)
          .join("\n")}`,
        inReplyTo: m.messageId,
        references: m.references,
      },
    });

  const trimite = async (c: Ciorna) => {
    setTrimit(true);
    setNota(null);
    void vibreaza("trimite");
    const r = await posta<{ ok: boolean }>("/api/fulger/posta", c);
    setTrimit(false);
    if (!r.ok) {
      void vibreaza("eroare");
      return setNota({ text: r.error, eroare: true });
    }
    void vibreaza("succes");
    setNota({ text: `Trimis de pe ${c.de}@fulger.app către ${c.catre}.` });
    setScrie(null);
  };

  const inchide = () => {
    setDeschis(null);
    setScrie(null);
  };

  const stricate = (cutii ?? []).filter((c) => !c.pornita || c.eroare);
  const toateNecitite = (cutii ?? []).reduce((s, c) => s + (c.necitite ?? 0), 0);
  const notaEl = nota ? <Nota eroare={nota.eroare}>{nota.text}</Nota> : null;
  const d = deschis;
  const intreg = d?.intreg;

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }} accessibilityRole="tablist">
          <Pastila id="toate" eticheta="Toate" necitite={toateNecitite} pornita on={ales === "toate"} onPress={alege} />
          {(cutii ?? []).map((c) => (
            <Pastila key={c.adresa} id={c.adresa} eticheta={`${c.adresa}@`} necitite={c.necitite ?? 0} pornita={c.pornita} on={ales === c.adresa} onPress={alege} />
          ))}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scrie un mail nou"
          accessibilityState={{ disabled: !pornite.length }}
          disabled={!pornite.length}
          onPress={mailNou}
          style={({ pressed }) => ({ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, borderRadius: 20, backgroundColor: acc, opacity: !pornite.length ? 0.4 : pressed ? 0.85 : 1 })}
        >
          <Icon d={ICONS.plus} size={15} width={2.4} color={C.onLime} />
          <T weight="semibold" style={{ fontSize: 13.5, color: C.onLime }}>
            Scrie
          </T>
        </Pressable>
      </View>

      {stricate.length ? (
        <View style={[CARD, { marginTop: 12 }]}>
          <T weight="semibold">Adrese care nu merg încă</T>
          <T style={{ marginTop: 4, fontSize: 13.5, lineHeight: 19, color: C.muted }}>Pune parola fiecărei adrese în Vercel (Settings, Environment Variables), apoi refă deploy-ul.</T>
          <View style={{ marginTop: 10, gap: 6 }}>
            {stricate.map((c) => (
              <View key={c.adresa} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 }}>
                <T weight="medium" style={{ fontSize: 13.5 }}>
                  {c.email}
                </T>
                <T style={{ fontSize: 13.5, color: C.dim }}>·</T>
                {c.pornita ? (
                  <T brut style={{ fontSize: 13.5, color: "#FFB547" }}>
                    {c.eroare}
                  </T>
                ) : (
                  <View style={{ borderRadius: 6, backgroundColor: "#1C1C1B", paddingHorizontal: 6, paddingVertical: 2 }}>
                    <T brut selectable style={{ fontSize: 12.5, color: acc, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" }}>
                      {ENV[c.adresa]}
                    </T>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {d || scrie ? null : notaEl}

      <Grup style={{ marginTop: 12 }}>
        {eroare ? (
          <T key="eroare" style={{ padding: 16, fontSize: 14, color: "#FF9C8F" }}>
            {eroare}
          </T>
        ) : null}
        {!mailuri ? (
          <View key="incarc" style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 16 }}>
            <ActivityIndicator color={acc} />
            <T style={{ fontSize: 14, color: C.muted }}>Se încarcă mailurile…</T>
          </View>
        ) : null}
        {mailuri && !mailuri.length && !eroare ? (
          <T key="gol" style={{ padding: 16, fontSize: 14, color: C.muted }}>
            {pornite.length ? "Niciun mail aici." : "Nicio adresă nu are încă parola pusă în Vercel."}
          </T>
        ) : null}
        {(mailuri ?? []).map((m) => (
          <MailRand key={`${m.adresa}-${m.uid}`} m={m} arataAdresa={ales === "toate"} onPress={deschide} />
        ))}
      </Grup>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reîmprospătează"
        accessibilityState={{ busy: incarc }}
        onPress={() => void incarca(ales)}
        hitSlop={6}
        style={{ marginTop: 6, minHeight: 36, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 4 }}
      >
        <T style={{ fontSize: 13, color: C.dim }}>Reîmprospătează</T>
        {incarc && mailuri ? <ActivityIndicator size="small" color={C.dim} /> : null}
      </Pressable>

      {/* Mailul întreg și formularul: o foaie peste listă. Cât scrii, nu se închide trăgând în jos (ciorna nu se pierde). */}
      <Modal visible={!!d || !!scrie} animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal={!scrie} onRequestClose={inchide}>
        <View style={{ flex: 1, backgroundColor: C.bg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Platform.OS === "ios" ? 10 : Math.max(10, insets.top), paddingBottom: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Înapoi"
              onPress={inchide}
              hitSlop={6}
              style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 2, paddingRight: 10, borderRadius: 22, opacity: pressed ? 0.6 : 1 })}
            >
              <Icon d={ICONS.back} size={20} width={2} color={C.muted} />
              <T style={{ fontSize: 14.5, color: C.muted }}>Înapoi</T>
            </Pressable>
            <View style={{ flex: 1 }} />
            {d ? <Tag a={d.m.adresa} /> : null}
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: Math.max(28, insets.bottom + 16) }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
          >
            {d ? (
              <View>
                <T brut weight="semibold" accessibilityRole="header" selectable style={{ fontSize: 19, lineHeight: 25 }}>
                  {d.m.subiect}
                </T>
                <T brut selectable style={{ marginTop: 8, fontSize: 13.5, color: C.soft }}>
                  <T brut weight="semibold" style={{ fontSize: 13.5, color: C.soft }}>
                    {d.m.nume || d.m.de}
                  </T>
                  <T brut style={{ fontSize: 13.5, color: C.dim }}>{` <${d.m.de}>`}</T>
                </T>
                <T brut selectable style={{ marginTop: 2, fontSize: 12.5, color: C.dim }}>
                  {intreg ? `către ${intreg.catre}${intreg.cc ? ` · cc ${intreg.cc}` : ""} · ${dataLunga(intreg.data)}` : dataLunga(d.m.data)}
                </T>
                <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                  {intreg ? (
                    <T brut selectable style={{ fontSize: 15, lineHeight: 23 }}>
                      {intreg.text || "(mail fără text)"}
                    </T>
                  ) : d.eroare ? (
                    <View style={{ gap: 10, alignItems: "flex-start" }}>
                      <T accessibilityRole="alert" style={{ fontSize: 14, color: "#FF9C8F" }}>
                        {d.eroare}
                      </T>
                      <Mica onPress={() => void deschide(d.m)}>Mai încearcă</Mica>
                    </View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      {d.m.fragment ? (
                        <T brut style={{ fontSize: 15, lineHeight: 23, color: C.muted }}>
                          {d.m.fragment}
                        </T>
                      ) : null}
                      <ActivityIndicator color={acc} style={{ alignSelf: "flex-start" }} />
                    </View>
                  )}
                </View>
                {intreg?.atasamente.length ? (
                  <View style={{ marginTop: 14, gap: 6 }}>
                    <Mic>Atașate:</Mic>
                    {intreg.atasamente.map((a, i) => (
                      <View key={`${a.nume}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessible accessibilityLabel={`${a.nume}, ${kb(a.marime)}`}>
                        <Icon d={CHAT_ICONS.doc} size={16} width={1.8} color={C.dim} />
                        <T brut numberOfLines={1} style={{ flexShrink: 1, fontSize: 13, color: C.soft }}>
                          {a.nume}
                        </T>
                        <T style={{ fontSize: 12.5, color: C.dim }}>{kb(a.marime)}</T>
                      </View>
                    ))}
                  </View>
                ) : null}
                {!scrie ? (
                  <Button style={{ marginTop: 16, minHeight: 44 }} disabled={!intreg || !pornite.length} onPress={() => intreg && raspunde(intreg)}>
                    Răspunde
                  </Button>
                ) : null}
              </View>
            ) : null}

            {notaEl}
            {scrie ? <Formular key={scrie.cheie} start={scrie.c} cutii={cutii ?? []} trimit={trimit} onTrimite={(c) => void trimite(c)} onRenunta={() => setScrie(null)} /> : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
