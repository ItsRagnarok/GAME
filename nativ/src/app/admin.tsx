// Panoul admin, nativ (doar proprietarul): aceleași date ca pagina de pe site, din /api/cont/panou.
// Fără browser: cifrele de sus, oamenii (cadou, Pro, ștergere), banii, consumul și uneltele (apel de probă, contul demo pentru Apple).
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cereJson } from "@/lib/cont";
import { CONV_IDS, type ConvId } from "@/lib/store";
import { C, F, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon, ICONS } from "@/ui/Bolt";
import { Chevron, Grup, Sectiune, lin } from "@/ui/Grup";
import { Button, Segments, T } from "@/ui/kit";

// ---------- Datele ----------

type Ton = "on" | "warn" | "off" | "free";
type Plata = { id: string; cand: number; motiv: string; bani: number; status: string | null };
type Om = {
  email: string;
  tu: boolean;
  liber: boolean;
  pro: boolean;
  creat: number;
  vazut: number;
  online: boolean;
  nou: boolean;
  mesaje: number;
  ultimMesaj: number;
  stare: { label: string; ton: Ton; detaliu?: string; detail?: string };
  platesteStripe: boolean;
  platesteApple: boolean;
  bani: number;
  cadouPana: number;
  stripeClient: string | null;
  buget: { luna: number; max: number } | null;
  plati: Plata[];
};
type GrupC = { cheie: string; usd: number; azi: number; n: number; tin: number; tout: number };
type Panou = {
  acum: number;
  conturi: number;
  online: number;
  mesajePeZi: number[];
  inscrieri: number[];
  inscrieriRecent: number;
  inscrieriLuna: number;
  platesc: number;
  venitLei: number;
  credit: { sold: number | null; ramas: number | null; azi: number; luna: number; total: number; gol: boolean } | null;
  voce: { folosit: number; limita: number; reset: number; plan: string } | { eroare: string };
  invata: { bune: number; slabe: number; cuText: number };
  consum: { perCine: GrupC[]; perCe: GrupC[]; perModel: GrupC[] } | null;
  plati: (Plata & { email: string })[];
  oameni: Om[];
};

// ---------- Mărunțișuri ----------

const LUNI = ["ian", "feb", "mar", "apr", "mai", "iun", "iul", "aug", "sep", "oct", "nov", "dec"];
const zi = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()} ${LUNI[d.getMonth()]}`;
};
const ora = (ms: number) => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
function deCand(ms: number, acum: number) {
  if (!ms) return "niciodată";
  const m = Math.round((acum - ms) / 60_000);
  if (m < 2) return "acum";
  if (m < 60) return `acum ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `acum ${h} h`;
  const z = Math.round(h / 24);
  return z === 1 ? "ieri" : z < 30 ? `acum ${z} zile` : zi(ms);
}
const lei = (bani: number) => `${Math.round(bani / 100)} lei`;
const usd = (v: number | null | undefined) => (v == null ? "–" : `$${v < 10 ? v.toFixed(2) : Math.round(v)}`);
const TON: Record<Ton, { fg: string; bg: string }> = {
  on: { fg: "#0E0E0D", bg: "" },
  warn: { fg: "#FFB547", bg: "#3A2A10" },
  off: { fg: "#A3A39C", bg: "#242422" },
  free: { fg: "#CFCFC8", bg: "#1F1F1D" },
};
const CARD = { borderRadius: 22, borderWidth: 1, borderColor: "#222220", backgroundColor: "#141413", padding: 16 } as const;

function Insigna({ ton, children }: { ton: Ton; children: ReactNode }) {
  const acc = useAccent();
  const c = TON[ton];
  return (
    <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: ton === "on" ? acc : c.bg }}>
      <T weight="semibold" style={{ fontSize: 11.5, color: ton === "on" ? C.onLime : c.fg }}>
        {children}
      </T>
    </View>
  );
}

/** Barele pe 14 zile: simple, fără animație (se desenează o dată). */
const Bare = memo(function Bare({ v, culoare, h = 44 }: { v: number[]; culoare: string; h?: number }) {
  const max = Math.max(1, ...v);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {v.map((n, i) => (
        <View key={i} style={{ flex: 1, height: Math.max(3, (n / max) * h), borderRadius: 3, backgroundColor: i === v.length - 1 ? culoare : amesteca(culoare, 0.4) }} />
      ))}
    </View>
  );
});

function Placa({ titlu, valoare, sub, ton }: { titlu: string; valoare: string; sub?: string | null; ton?: "warn" }) {
  return (
    <View style={[CARD, { flex: 1, minWidth: 150, padding: 14 }]} accessible accessibilityLabel={`${titlu}: ${valoare}${sub ? `, ${sub}` : ""}`}>
      <T style={{ fontSize: 12.5, color: C.muted }}>{titlu}</T>
      <T weight="semibold" style={{ marginTop: 6, fontSize: 22, fontVariant: ["tabular-nums"], color: ton === "warn" ? "#FFB547" : C.text }}>
        {valoare}
      </T>
      {sub ? <T style={{ marginTop: 2, fontSize: 12, color: C.dim }}>{sub}</T> : null}
    </View>
  );
}

function Mic({ children }: { children: ReactNode }) {
  return <T style={{ fontSize: 12.5, lineHeight: 17, color: C.dim }}>{children}</T>;
}

function Camp(props: { value: string; onChangeText: (s: string) => void; placeholder: string; secure?: boolean; numeric?: boolean; label: string }) {
  return (
    <TextInput
      value={props.value}
      onChangeText={props.onChangeText}
      placeholder={props.placeholder}
      placeholderTextColor="#6E6E68"
      secureTextEntry={props.secure}
      keyboardType={props.numeric ? "decimal-pad" : "default"}
      autoCapitalize="none"
      autoCorrect={false}
      accessibilityLabel={props.label}
      style={{ minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: C.edge, backgroundColor: C.card, color: C.text, paddingHorizontal: 14, fontSize: 15, fontFamily: F.regular }}
    />
  );
}

function Mica({ children, onPress, disabled, danger, plin }: { children: string; onPress: () => void; disabled?: boolean; danger?: boolean; plin?: boolean }) {
  const acc = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 20,
        justifyContent: "center",
        borderWidth: plin ? 0 : 1,
        borderColor: danger ? "rgba(255,138,128,.45)" : C.edge,
        backgroundColor: plin ? acc : pressed ? "#1F1F1D" : "transparent",
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <T weight="semibold" style={{ fontSize: 13.5, color: plin ? C.onLime : danger ? C.red : C.text }}>
        {children}
      </T>
    </Pressable>
  );
}

// ---------- Oamenii ----------

const OmRand = memo(function OmRand({ om, acum, deschis, onToggle, onSchimbat }: { om: Om; acum: number; deschis: boolean; onToggle: (e: string) => void; onSchimbat: () => void }) {
  const acc = useAccent();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const cadouActiv = om.cadouPana > acum;

  const actiune = async (path: string, body: Record<string, unknown>, gata: string) => {
    setBusy(true);
    setMsg("");
    const r = await cereJson<{ mail?: boolean }>(path, { method: "POST", body: { email: om.email, ...body } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    void vibreaza("succes");
    setMsg(gata + (r.d.mail ? " I-am trimis și mail." : ""));
    onSchimbat();
  };
  const sterge = () =>
    Alert.alert("Ștergi contul?", `${om.email}, cu tot ce are. Abonamentul din Stripe se oprește. Nu se mai poate recupera.`, [
      { text: "Renunță", style: "cancel" },
      { text: "Șterge", style: "destructive", onPress: () => void actiune("/api/cont/sterge", {}, "Cont șters.") },
    ]);

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: deschis }}
        accessibilityLabel={`${om.email}, ${om.stare.label}`}
        onPress={() => {
          lin();
          onToggle(om.email);
        }}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60, backgroundColor: pressed ? "#1A1A19" : "transparent" })}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: amesteca(acc, om.online ? 0.22 : 0.08) }}>
          <T weight="bold" style={{ fontSize: 15, color: om.online ? acc : C.soft }}>
            {om.email.charAt(0).toUpperCase()}
          </T>
          {om.online ? <View style={{ position: "absolute", right: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: "#141413", backgroundColor: acc }} /> : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <T weight="medium" numberOfLines={1} style={{ flexShrink: 1, fontSize: 15 }}>
              {om.email}
            </T>
            {om.pro ? (
              <T weight="bold" style={{ fontSize: 10.5, letterSpacing: 0.6, color: acc }}>
                PRO
              </T>
            ) : null}
            {om.nou ? (
              <T weight="semibold" style={{ fontSize: 11, color: "#FFB547" }}>
                Nou
              </T>
            ) : null}
          </View>
          <T numberOfLines={1} style={{ marginTop: 2, fontSize: 12.5, color: C.dim }}>
            {om.online ? "Online acum" : `Văzut ${deCand(om.vazut, acum)}`} · {om.mesaje} mesaje
          </T>
        </View>
        <Insigna ton={om.stare.ton}>{om.stare.label}</Insigna>
        <Chevron open={deschis} size={16} color="#4A4A46" />
      </Pressable>

      {deschis ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
          <View style={{ gap: 3 }}>
            {om.stare.detaliu || om.stare.detail ? <Mic>{om.stare.detaliu || om.stare.detail}</Mic> : null}
            <Mic>
              Cont făcut pe {zi(om.creat)}
              {om.ultimMesaj ? ` · ultimul mesaj ${deCand(om.ultimMesaj, acum)}` : ""}
            </Mic>
            {om.platesteApple ? <Mic>Plătește prin App Store · {lei(om.bani)} pe lună</Mic> : om.platesteStripe ? <Mic>Plătește cu cardul · {lei(om.bani)} pe lună</Mic> : null}
            {cadouActiv ? <Mic>Cadou până la {ora(om.cadouPana)}</Mic> : null}
          </View>

          {om.buget ? (
            <View style={{ gap: 5 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Mic>Consum luna asta</Mic>
                <Mic>
                  {usd(om.buget.luna)} din {usd(om.buget.max)}
                </Mic>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: "#242422", overflow: "hidden" }}>
                <View style={{ width: `${Math.min(100, (om.buget.luna / Math.max(0.01, om.buget.max)) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: om.buget.luna > om.buget.max * 0.8 ? "#FFB547" : acc }} />
              </View>
            </View>
          ) : null}

          {om.plati.length ? (
            <View style={{ gap: 4 }}>
              {om.plati.slice(0, 6).map((p) => (
                <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Mic>
                    {zi(p.cand)} · {p.motiv}
                  </Mic>
                  <T style={{ fontSize: 12.5, color: p.status === "paid" ? C.soft : "#FFB547", fontVariant: ["tabular-nums"] }}>{p.status === "paid" ? lei(p.bani) : "neplătit"}</T>
                </View>
              ))}
            </View>
          ) : null}

          {om.tu ? null : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {cadouActiv ? (
                <>
                  <Mica disabled={busy} onPress={() => void actiune("/api/cont/cadou", { extend: true }, "Cadoul ține încă 30 de minute.")}>
                    + 30 min
                  </Mica>
                  <Mica disabled={busy} onPress={() => void actiune("/api/cont/cadou", { stop: true }, "Cadou oprit.")}>
                    Oprește cadoul
                  </Mica>
                </>
              ) : (
                <Mica plin disabled={busy} onPress={() => void actiune("/api/cont/cadou", {}, "Are 30 de minute cadou.")}>
                  Cadou 30 min
                </Mica>
              )}
              <Mica disabled={busy} onPress={() => void actiune("/api/cont/pro", { on: !om.pro }, om.pro ? "Nu mai e Pro." : "E Pro acum.")}>
                {om.pro ? "Scoate Pro" : "Fă-l Pro"}
              </Mica>
              {om.stripeClient ? <Mica onPress={() => void Linking.openURL(`https://dashboard.stripe.com/customers/${om.stripeClient}`)}>Stripe</Mica> : null}
              {om.liber ? null : (
                <Mica danger disabled={busy} onPress={sterge}>
                  Șterge
                </Mica>
              )}
            </View>
          )}
          {busy ? <ActivityIndicator color={acc} style={{ alignSelf: "flex-start" }} /> : msg ? <T style={{ fontSize: 13, color: C.soft }}>{msg}</T> : null}
        </View>
      ) : null}
    </View>
  );
});

function Oameni({ d, onSchimbat }: { d: Panou; onSchimbat: () => void }) {
  const [cauta, setCauta] = useState("");
  const [filtru, setFiltru] = useState<"toti" | "platesc" | "online" | "noi">("toti");
  const [deschis, setDeschis] = useState<string | null>(null);
  const toggle = useCallback((e: string) => setDeschis((x) => (x === e ? null : e)), []);
  const lista = useMemo(() => {
    const s = cauta.trim().toLowerCase();
    return d.oameni.filter(
      (o) => (!s || o.email.toLowerCase().includes(s)) && (filtru === "toti" || (filtru === "platesc" && (o.platesteApple || o.platesteStripe)) || (filtru === "online" && o.online) || (filtru === "noi" && o.nou)),
    );
  }, [d.oameni, cauta, filtru]);
  return (
    <View style={{ gap: 12 }}>
      <Camp value={cauta} onChangeText={setCauta} placeholder="Caută după mail" label="Caută după mail" />
      <Segments
        label="Arată"
        value={filtru}
        onChange={(v) => {
          lin();
          setFiltru(v);
        }}
        options={[
          { v: "toti", label: `Toți ${d.conturi}` },
          { v: "platesc", label: `Plătesc ${d.platesc}` },
          { v: "online", label: `Online ${d.online}` },
          { v: "noi", label: "Noi" },
        ]}
      />
      {lista.length ? (
        <Grup>
          {lista.slice(0, 200).map((o) => (
            <OmRand key={o.email} om={o} acum={d.acum} deschis={deschis === o.email} onToggle={toggle} onSchimbat={onSchimbat} />
          ))}
        </Grup>
      ) : (
        <Mic>Nimeni aici.</Mic>
      )}
    </View>
  );
}

// ---------- Banii ----------

function Bani({ d, onSchimbat }: { d: Panou; onSchimbat: () => void }) {
  const acc = useAccent();
  const [sold, setSold] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const pune = async () => {
    const v = Number(sold.replace(",", "."));
    if (!Number.isFinite(v) || v < 0) return setMsg("Scrie o sumă, de exemplu 50.");
    setBusy(true);
    const r = await cereJson("/api/cont/sold", { method: "POST", body: { usd: v } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setSold("");
    setMsg("Gata, am pus soldul.");
    onSchimbat();
  };
  const c = d.credit;
  const v = d.voce;
  return (
    <View style={{ gap: 12 }}>
      <Sectiune style={{ marginTop: 4 }}>Ultimele plăți</Sectiune>
      {d.plati.length ? (
        <Grup>
          {d.plati.map((p) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T numberOfLines={1} style={{ fontSize: 14.5 }}>
                  {p.email}
                </T>
                <Mic>
                  {zi(p.cand)} · {p.motiv}
                </Mic>
              </View>
              <T weight="semibold" style={{ fontSize: 15, color: acc, fontVariant: ["tabular-nums"] }}>
                {lei(p.bani)}
              </T>
            </View>
          ))}
        </Grup>
      ) : (
        <Mic>Nicio plată cu cardul încă. Plățile din App Store le vezi în App Store Connect.</Mic>
      )}

      <Sectiune>Credit pentru răspunsuri</Sectiune>
      <View style={[CARD, { gap: 8 }]}>
        {c ? (
          <>
            <T weight="semibold" style={{ fontSize: 22, color: c.gol ? "#FFB547" : C.text }}>
              {c.ramas == null ? "Sold nesetat" : `${usd(c.ramas)} rămași`}
            </T>
            <Mic>
              Azi {usd(c.azi)} · luna asta {usd(c.luna)} · în total {usd(c.total)}
            </Mic>
          </>
        ) : (
          <Mic>Nu am putut citi creditul.</Mic>
        )}
        <Mic>Ai pus bani în cont? Scrie soldul de acum, în dolari.</Mic>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Camp value={sold} onChangeText={setSold} placeholder="ex. 50" numeric label="Soldul în dolari" />
          </View>
          <Mica plin disabled={busy || !sold.trim()} onPress={() => void pune()}>
            Pune
          </Mica>
        </View>
        {msg ? <T style={{ fontSize: 13, color: C.soft }}>{msg}</T> : null}
      </View>

      <Sectiune>Voce pentru apeluri</Sectiune>
      <View style={[CARD, { gap: 6 }]}>
        {"eroare" in v ? (
          <Mic>{v.eroare}</Mic>
        ) : (
          <>
            <T weight="semibold" style={{ fontSize: 22 }}>
              {Math.max(0, v.limita - v.folosit).toLocaleString("ro-RO")} caractere rămase
            </T>
            <Mic>
              {v.folosit.toLocaleString("ro-RO")} din {v.limita.toLocaleString("ro-RO")} folosite{v.reset ? ` · se reface pe ${zi(v.reset)}` : ""}
            </Mic>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: "#242422", overflow: "hidden", marginTop: 4 }}>
              <View style={{ width: `${Math.min(100, (v.folosit / Math.max(1, v.limita)) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: v.folosit > v.limita * 0.85 ? "#FFB547" : acc }} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}

// ---------- Consumul ----------

function ListaConsum({ titlu, g }: { titlu: string; g: GrupC[] }) {
  if (!g.length) return null;
  return (
    <>
      <Sectiune>{titlu}</Sectiune>
      <Grup>
        {g.map((x) => (
          <View key={x.cheie} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 11 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T numberOfLines={1} style={{ fontSize: 14.5 }}>
                {x.cheie}
              </T>
              <Mic>
                {x.n} cereri · azi {usd(x.azi)}
              </Mic>
            </View>
            <T weight="semibold" style={{ fontSize: 14.5, fontVariant: ["tabular-nums"] }}>
              {usd(x.usd)}
            </T>
          </View>
        ))}
      </Grup>
    </>
  );
}

function Consum({ d }: { d: Panou }) {
  return (
    <View>
      <View style={[CARD, { gap: 4, marginTop: 4 }]}>
        <T weight="semibold">Ce strânge Fulger ca să învețe</T>
        <Mic>
          {d.invata.bune} note bune · {d.invata.slabe} slabe · {d.invata.cuText} cu mesajele păstrate
        </Mic>
      </View>
      {d.consum ? (
        <>
          <ListaConsum titlu="Pe oameni (luna asta)" g={d.consum.perCine} />
          <ListaConsum titlu="Pe ce" g={d.consum.perCe} />
          <ListaConsum titlu="Pe model" g={d.consum.perModel} />
        </>
      ) : (
        <View style={{ marginTop: 12 }}>
          <Mic>Nu am putut citi consumul.</Mic>
        </View>
      )}
    </View>
  );
}

// ---------- Uneltele ----------

type Fel = "chat" | "text" | "simplu";
function TestApel() {
  const [fel, setFel] = useState<Fel>("chat");
  const [conv, setConv] = useState<ConvId>("main");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const suna = async (intarziere: number) => {
    setBusy(true);
    setMsg(fel === "chat" ? "Fulger citește conversația și hotărăște ce să-ți zică…" : "");
    const r = await cereJson<{ motiv?: string }>("/api/fulger/apel/test", { method: "POST", body: { intarziere, fel, text, conv } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setMsg((intarziere ? "Te sună peste un minut. Închide aplicația sau blochează telefonul." : "Gata, a plecat apelul.") + (r.d.motiv ? `\n${r.d.motiv}` : ""));
  };
  return (
    <View style={[CARD, { gap: 10 }]}>
      <T weight="semibold">Testează apelul</T>
      <Mic>Te sună Fulger pe contul tău, oricât e ceasul. Nu se socotește la „o dată pe zi”.</Mic>
      <Segments
        label="Despre ce te sună"
        value={fel}
        onChange={setFel}
        options={[
          { v: "chat", label: "Din conversație" },
          { v: "text", label: "Scriu eu" },
          { v: "simplu", label: "Simplu" },
        ]}
      />
      {fel === "chat" ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {CONV_IDS.map((c, i) => (
            <Mica key={c} plin={conv === c} onPress={() => setConv(c)}>
              {`Conversația ${i + 1}`}
            </Mica>
          ))}
        </View>
      ) : fel === "text" ? (
        <Camp value={text} onChangeText={(s) => setText(s.slice(0, 160))} placeholder="Ex: Mi-a venit o idee pentru sâmbătă. Ai un minut?" label="Ce să-ți zică" />
      ) : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Mica plin disabled={busy} onPress={() => void suna(0)}>
          Sună-mă acum
        </Mica>
        <Mica disabled={busy} onPress={() => void suna(60)}>
          Peste un minut
        </Mica>
      </View>
      {msg ? <T style={{ fontSize: 13, lineHeight: 18, color: C.soft }}>{msg}</T> : null}
    </View>
  );
}

function ContDemo() {
  const [parola, setParola] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const fa = async () => {
    if (parola.length < 10) return setMsg("Parola trebuie să aibă cel puțin 10 caractere.");
    setBusy(true);
    const r = await cereJson<{ email: string; until: number }>("/api/cont/demo-apple", { method: "POST", body: { parola, zile: 90 } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setParola("");
    void vibreaza("succes");
    setMsg(`Gata: ${r.d.email}, cu acces până pe ${zi(r.d.until)}. Pune mailul și parola în App Store Connect, la „App Review Information”.`);
  };
  return (
    <View style={[CARD, { gap: 10 }]}>
      <T weight="semibold">Contul demo pentru Apple</T>
      <Mic>Cei de la Apple intră cu el ca să verifice aplicația. Are Fulger 90 de zile. Alege tu parola; dacă îl faci din nou, primește parola nouă.</Mic>
      <Camp value={parola} onChangeText={setParola} placeholder="Parolă (minim 10 caractere)" secure label="Parola contului demo" />
      <View style={{ flexDirection: "row" }}>
        <Mica plin disabled={busy || !parola} onPress={() => void fa()}>
          {busy ? "Se face…" : "Fă contul demo"}
        </Mica>
      </View>
      {msg ? <T style={{ fontSize: 13, lineHeight: 18, color: C.soft }}>{msg}</T> : null}
    </View>
  );
}

// ---------- Ecranul ----------

type Tab = "oameni" | "bani" | "consum" | "unelte";

export default function Admin() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Panou | null>(null);
  const [err, setErr] = useState("");
  const [trage, setTrage] = useState(false);
  const [tab, setTab] = useState<Tab>("oameni");
  const [insc, setInsc] = useState<"azi" | "ieri" | "7" | "luna">("7");

  const incarca = useCallback(async () => {
    const r = await cereJson<Panou>("/api/cont/panou");
    if (!r.ok) return setErr(r.error);
    setErr("");
    setD(r.d);
  }, []);
  useEffect(() => {
    void incarca();
  }, [incarca]);

  const nrInsc = d ? (insc === "azi" ? d.inscrieri[13] : insc === "ieri" ? d.inscrieri[12] : insc === "7" ? d.inscrieri.slice(7).reduce((a, b) => a + b, 0) : d.inscrieriLuna) : 0;
  const c = d?.credit;
  const v = d?.voce;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: Math.max(12, insets.top), paddingBottom: 12, paddingLeft: 8, paddingRight: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Înapoi"
          onPress={() => router.back()}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? "rgba(255,255,255,0.05)" : "transparent" })}
        >
          <Icon d={ICONS.back} size={22} width={2} color={C.soft} />
        </Pressable>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 20, flex: 1 }}>
          Admin
        </T>
        {d ? <Mic>{`la ${ora(d.acum)}`}</Mic> : null}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(28, insets.bottom + 16), gap: 12 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        refreshControl={
          <RefreshControl
            refreshing={trage}
            tintColor={acc}
            onRefresh={async () => {
              setTrage(true);
              await incarca();
              setTrage(false);
            }}
          />
        }
      >
        {!d ? (
          <View style={{ paddingTop: 60, alignItems: "center", gap: 14 }}>
            {err ? (
              <>
                <T style={{ color: C.soft, textAlign: "center" }}>{err}</T>
                <Button kind="ghost" onPress={() => void incarca()}>
                  Mai încearcă
                </Button>
              </>
            ) : (
              <ActivityIndicator color={acc} />
            )}
          </View>
        ) : (
          <>
            {err ? <T style={{ fontSize: 13, color: "#FFB547" }}>{err}</T> : null}
            <View style={[CARD, { gap: 12 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: d.online ? acc : "#4A4A46" }} />
                <T style={{ fontSize: 13, color: C.muted }}>Online acum</T>
              </View>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                <T weight="bold" style={{ fontSize: 40, lineHeight: 44, fontVariant: ["tabular-nums"] }}>
                  {d.online}
                </T>
                <T style={{ marginBottom: 6, fontSize: 13, color: C.dim }}>din {d.conturi} conturi</T>
              </View>
              <Bare v={d.mesajePeZi} culoare={acc} />
              <Mic>Mesaje pe zi, ultimele 14 zile · azi {d.mesajePeZi[13] ?? 0}</Mic>
            </View>

            <View style={[CARD, { gap: 12 }]}>
              <T style={{ fontSize: 13, color: C.muted }}>Înscrieri noi</T>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                <T weight="bold" style={{ fontSize: 40, lineHeight: 44, fontVariant: ["tabular-nums"] }}>
                  {nrInsc}
                </T>
                <T style={{ marginBottom: 6, fontSize: 13, color: C.dim }}>{insc === "azi" ? "azi" : insc === "ieri" ? "ieri" : insc === "7" ? "în 7 zile" : "luna asta"}</T>
              </View>
              <Bare v={d.inscrieri} culoare="#FFB547" h={36} />
              <Segments
                label="Perioada"
                value={insc}
                onChange={setInsc}
                options={[
                  { v: "azi", label: "Azi" },
                  { v: "ieri", label: "Ieri" },
                  { v: "7", label: "7 zile" },
                  { v: "luna", label: "Luna" },
                ]}
              />
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              <Placa titlu="Plătesc" valoare={String(d.platesc)} sub={`din ${d.conturi}`} />
              <Placa titlu="Venit lunar" valoare={`${Math.round(d.venitLei)} lei`} sub="card și App Store" />
              <Placa titlu="Credit răspunsuri" valoare={c ? (c.ramas == null ? "–" : usd(c.ramas)) : "–"} sub={c ? `azi ${usd(c.azi)}` : null} ton={c?.gol ? "warn" : undefined} />
              <Placa
                titlu="Voce pentru apeluri"
                valoare={v && !("eroare" in v) ? `${Math.round(Math.max(0, 1 - v.folosit / Math.max(1, v.limita)) * 100)}%` : "–"}
                sub={v && !("eroare" in v) ? "rămasă luna asta" : "nu am putut citi"}
                ton={v && !("eroare" in v) && v.folosit > v.limita * 0.85 ? "warn" : undefined}
              />
            </View>

            <View style={{ marginTop: 8 }}>
              <Segments
                label="Secțiunea"
                size="lg"
                value={tab}
                onChange={setTab}
                options={[
                  { v: "oameni", label: "Oameni" },
                  { v: "bani", label: "Bani" },
                  { v: "consum", label: "Consum" },
                  { v: "unelte", label: "Unelte" },
                ]}
              />
            </View>

            {tab === "oameni" ? (
              <Oameni d={d} onSchimbat={() => void incarca()} />
            ) : tab === "bani" ? (
              <Bani d={d} onSchimbat={() => void incarca()} />
            ) : tab === "consum" ? (
              <Consum d={d} />
            ) : (
              <View style={{ gap: 12 }}>
                <ContDemo />
                <TestApel />
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
