// Panoul admin, nativ (doar proprietarul): aceleași date ca pagina de pe site, din /api/cont/panou.
// Fără browser: cifrele de sus, oamenii (cadou, Pro, ștergere), banii, consumul și uneltele (apel de probă, contul demo pentru Apple).
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Activitate } from "@/admin/Activitate";
import { cereJson } from "@/lib/cont";
import { inregistreazaIphone } from "@/lib/notificari";
import { CONV_IDS, type ConvId } from "@/lib/store";
import { C, F, amesteca, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { Icon, ICONS } from "@/ui/Bolt";
import { Chevron, Grup, Sectiune, lin } from "@/ui/Grup";
import { Button, Segments, T } from "@/ui/kit";
import { Avertizare } from "@/ui/Avertizare";
import type { Avertizare as Avertizare3D } from "@/lib/avertizari";
import { ConsumCont, ConsumDetaliat, type Consum as ConsumTot, type Modele } from "@/admin/ConsumDetaliat";
import { Animatii } from "@/admin/Animatii";
import { Examen } from "@/admin/Examen";
import { Fisiere } from "@/admin/Fisiere";
import { Postari } from "@/admin/Postari";
import { Masurare } from "@/admin/Masurare";
import { Posta } from "@/admin/Posta";
import { Vizite } from "@/admin/Vizite";
import { ProbaVibratii } from "@/admin/ProbaVibratii";
import { Bare, CARD, Camp, Insigna, Mic, Mica, Placa, deCand, lei, ora, usd, zi, type Ton } from "@/admin/parti";

// ---------- Datele ----------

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
  abon: { prin: "apple" | "stripe"; viu: boolean; prima: number; urmatoare: number; seOpreste: boolean; lansare: boolean; upgrade: number } | null;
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
  credit: { sold: number | null; soldTs: number; dinSold: number; ramas: number | null; azi: number; luna: number; total: number; gol: boolean } | null;
  voce: { folosit: number; limita: number; reset: number; plan: string } | { eroare: string };
  invata: { bune: number; slabe: number; cuText: number };
  consum: { perCine: GrupC[]; perCe: GrupC[]; perModel: GrupC[] } | null;
  consumTot?: ConsumTot | null;
  modele?: Modele;
  plati: (Plata & { email: string })[];
  oameni: Om[];
};

// ---------- Oamenii ----------

/** Abonamentul pe scurt (ca pe site): ce are, de când, următoarea plată, upgrade. */
function Abonament({ om }: { om: Om }) {
  const a = om.abon!;
  const rand = (eticheta: string, val: ReactNode) => (
    <View style={{ width: "50%", paddingRight: 8, gap: 2, marginBottom: 8 }}>
      <Mic>{eticheta}</Mic>
      {typeof val === "string" ? <T style={{ fontSize: 13.5, lineHeight: 18 }}>{val}</T> : val}
    </View>
  );
  const urm = !a.viu ? "Niciuna (oprit)" : a.seOpreste ? `Niciuna: se oprește pe ${zi(a.urmatoare)}` : a.urmatoare ? `${zi(a.urmatoare)} · ${lei(om.bani)}` : "–";
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>
      {rand(
        "Are acum",
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
          <T weight="semibold" style={{ fontSize: 13.5 }}>
            {om.pro ? "Fulger Pro" : "Fulger"} · {lei(om.bani)}
          </T>
          {a.lansare ? <Insigna ton="on">preț de lansare</Insigna> : null}
        </View>,
      )}
      {rand("Abonat prima dată", a.prin === "apple" ? "prin App Store" : a.prima ? `${zi(a.prima)} · ${ora(a.prima)}` : "–")}
      {rand(a.prin === "apple" ? "Plătit până pe" : "Următoarea plată", a.prin === "apple" ? zi(a.urmatoare) : urm)}
      {rand("Upgrade", a.upgrade ? `La Pro pe ${zi(a.upgrade)}` : om.pro ? "Pro de la început" : "Niciunul")}
    </View>
  );
}

const OmRand = memo(function OmRand({ om, acum, deschis, onToggle, onSchimbat, consum }: { om: Om; acum: number; deschis: boolean; onToggle: (e: string) => void; onSchimbat: () => void; consum: ConsumTot | null }) {
  const acc = useAccent();
  const [istoric, setIstoric] = useState(false);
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

          {om.tu ? null : <Activitate email={om.email.toLowerCase()} />}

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

          {om.abon ? <Abonament om={om} /> : null}

          {om.plati.length ? (
            <View style={{ gap: 4 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: istoric }} onPress={() => setIstoric((x) => !x)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <T weight="medium" style={{ fontSize: 13.5, color: C.soft }}>
                  Istoric plăți ({om.plati.length})
                </T>
                <Chevron open={istoric} />
              </Pressable>
              {istoric
                ? om.plati.map((p) => (
                    <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontSize: 13, color: C.text }}>{p.motiv}</T>
                        <Mic>
                          {zi(p.cand)} · {ora(p.cand)}
                        </Mic>
                      </View>
                      <T style={{ fontSize: 12.5, color: p.status === "paid" ? C.soft : "#FFB547", fontVariant: ["tabular-nums"] }}>{p.status === "paid" ? lei(p.bani) : "neplătit"}</T>
                    </View>
                  ))
                : null}
            </View>
          ) : null}

          <ConsumCont d={consum} cont={om.tu ? "eu" : om.email.toLowerCase()} />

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
  // Ordinea înscrierii, cel mai nou sus (la egalitate după mail), ca pe site; online/„Nou” sunt doar semne, nu mută pe nimeni.
  const ordonati = useMemo(() => [...d.oameni].sort((a, b) => b.creat - a.creat || (a.email < b.email ? -1 : a.email > b.email ? 1 : 0)), [d.oameni]);
  const lista = useMemo(() => {
    const s = cauta.trim().toLowerCase();
    return ordonati.filter(
      (o) => (!s || o.email.toLowerCase().includes(s)) && (filtru === "toti" || (filtru === "platesc" && (o.platesteApple || o.platesteStripe)) || (filtru === "online" && o.online) || (filtru === "noi" && o.nou)),
    );
  }, [ordonati, cauta, filtru]);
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
            <OmRand key={o.email} om={o} acum={d.acum} deschis={deschis === o.email} onToggle={toggle} onSchimbat={onSchimbat} consum={d.consumTot ?? null} />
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
  const cProc = c?.sold ? Math.max(0, Math.min(1, (c.ramas ?? 0) / c.sold)) : 0;
  const cPutin = !!c && c.ramas != null && c.sold != null && (c.ramas < 5 || cProc < 0.15);
  const cCuloare = c?.gol ? "#FF6B5A" : cPutin ? "#FFB547" : C.text;
  const vRamas = "eroare" in v ? 0 : Math.max(0, v.limita - v.folosit);
  const vProc = "eroare" in v || !v.limita ? 0 : Math.min(1, v.folosit / v.limita);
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
      {d.plati.length ? (
        <Mic>Starea și plățile cu cardul vin direct de la Stripe.</Mic>
      ) : null}

      <Sectiune>Credit pentru răspunsuri · Anthropic</Sectiune>
      <View style={[CARD, { gap: 10 }, c?.gol ? { borderColor: "rgba(255,107,90,.6)", backgroundColor: "#1E1311" } : null]}>
        {c ? (
          <>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Mic>Rămas</Mic>
                <T weight="bold" style={{ fontSize: 28, fontVariant: ["tabular-nums"], color: cCuloare }}>
                  {c.gol ? usd(0) : c.ramas != null ? usd(c.ramas) : "–"}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <Mic>{c.sold != null ? "Consumat din sold" : "Consumat"}</Mic>
                <T weight="bold" style={{ fontSize: 28, fontVariant: ["tabular-nums"] }}>
                  {usd(c.sold != null ? c.dinSold : c.total)}
                </T>
              </View>
            </View>
            {c.sold != null ? <Bara f={c.gol ? 0 : cProc} culoare={cCuloare === C.text ? acc : cCuloare} /> : null}
            {c.gol ? (
              <T weight="semibold" style={{ fontSize: 14, color: "#FF6B5A" }}>
                S-a terminat. Fulger nu poate răspunde nimănui până încarci.
              </T>
            ) : null}
            <View style={{ flexDirection: "row", gap: 8, borderTopWidth: 1, borderTopColor: "#2A2A28", paddingTop: 10 }}>
              {(
                [
                  ["Azi", c.azi],
                  ["Luna asta", c.luna],
                  [c.sold != null ? "Sold scris" : "Total", c.sold ?? c.total],
                ] as const
              ).map(([k, n]) => (
                <View key={k} style={{ flex: 1 }}>
                  <Mic>{k}</Mic>
                  <T weight="semibold" style={{ fontSize: 14, fontVariant: ["tabular-nums"] }}>
                    {usd(n)}
                  </T>
                </View>
              ))}
            </View>
            <Mic>
              {c.sold != null ? `Sold scris pe ${zi(c.soldTs)}. ` : "Scrie o dată soldul din consolă și de aici îl număr în jos. "}
              Calculat din ce consumă Fulger; suma exactă e în consolă.
            </Mic>
          </>
        ) : (
          <Mic>Nu pot citi acum.</Mic>
        )}
        <Mic>{c?.gol ? "Ai încărcat? Scrie soldul nou din consolă, în dolari." : "Ai pus bani în cont? Scrie soldul de acum, în dolari."}</Mic>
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

      <Sectiune>{`Voce pentru apeluri · ElevenLabs${"eroare" in v || !v.plan ? "" : ` · ${v.plan}`}`}</Sectiune>
      <View style={[CARD, { gap: 6 }]}>
        {"eroare" in v ? (
          <Mic>{v.eroare}</Mic>
        ) : (
          <>
            <T weight="bold" style={{ fontSize: 28, fontVariant: ["tabular-nums"], color: vProc > 0.85 ? "#FFB547" : C.text }}>
              {vRamas.toLocaleString("ro-RO")}
            </T>
            <Mic>credite rămase</Mic>
            <Bara f={vProc} culoare={vProc > 0.85 ? "#FFB547" : acc} />
            <Mic>
              Folosit {v.folosit.toLocaleString("ro-RO")} din {v.limita.toLocaleString("ro-RO")} ({Math.round(vProc * 100)}%)
            </Mic>
            {v.reset > 0 ? <Mic>Se reîncarcă pe {zi(v.reset)}</Mic> : null}
          </>
        )}
      </View>
    </View>
  );
}

/** Bară de progres subțire (fără animație). */
function Bara({ f, culoare }: { f: number; culoare: string }) {
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: "#242422", overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, f)) * 100}%`, height: 6, borderRadius: 3, backgroundColor: culoare }} />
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
  const acc = useAccent();
  return (
    <View>
      <View style={[CARD, { gap: 4, marginTop: 4 }]}>
        <T weight="semibold">Ce strânge Fulger ca să învețe</T>
        <Mic>
          {d.invata.bune} note bune · {d.invata.slabe} slabe · {d.invata.cuText} cu mesajele păstrate
        </Mic>
      </View>
      <Pressable accessibilityRole="link" onPress={() => router.push("/admin-note")} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
        <T weight="semibold" style={{ fontSize: 14, color: acc }}>
          Vezi notele și alege exemple
        </T>
      </Pressable>
      {d.consumTot !== undefined ? (
        <ConsumDetaliat d={d.consumTot} modele={d.modele} />
      ) : d.consum ? (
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
  // Ce a răspuns serverul: dacă telefonul are apelul adevărat, ce dispozitiv primește și pe ce cale a plecat.
  const [rasp, setRasp] = useState<{ nativ?: boolean; fel?: string; canal?: string; motivVoip?: string } | null>(null);
  const suna = async (intarziere: number) => {
    setBusy(true);
    setRasp(null);
    setMsg(fel === "chat" ? "Fulger citește conversația și hotărăște ce să-ți zică…" : "");
    // Întâi serverul află adresa de acum a telefonului ăstuia (și tokenul de apel), ca proba să sune chiar aici.
    await inregistreazaIphone(true);
    const r = await cereJson<{ motiv?: string; nativ?: boolean; fel?: string; canal?: string; motivVoip?: string }>("/api/fulger/apel/test", { method: "POST", body: { intarziere, fel, text, conv } });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setRasp(r.d);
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
      {rasp?.fel && rasp.fel !== "apns" ? (
        <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>
          Notificările tale sunt legate acum de alt dispozitiv (site sau Android). Pornește notificările lui Fulger pe acest iPhone și încearcă din nou.
        </T>
      ) : rasp?.nativ === false ? (
        <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>
          Pe telefonul tău vine încă doar ca notificare. Ca să sune ca un apel adevărat: ultima versiune a aplicației, deschisă o dată, și voie la microfon pentru Fulger.
        </T>
      ) : rasp?.canal === "alert" ? (
        <View style={{ gap: 2 }}>
          <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>A plecat ca notificare, nu ca apel. Apple n-a primit apelul:</T>
          {rasp.motivVoip ? (
            <T brut style={{ fontSize: 12, lineHeight: 16, color: C.dim }}>
              {rasp.motivVoip}
            </T>
          ) : null}
        </View>
      ) : null}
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

type Tab = "oameni" | "vizite" | "bani" | "consum" | "mail" | "fisiere" | "postari" | "unelte" | "animatii";

export default function Admin() {
  const acc = useAccent();
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Panou | null>(null);
  const [err, setErr] = useState("");
  const [trage, setTrage] = useState(false);
  const [tab, setTab] = useState<Tab>("oameni");
  const [avert, setAvert] = useState<Avertizare3D | null>(null);
  const gataAvert = useCallback(() => setAvert(null), []);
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
              <Placa
                titlu="Credit răspunsuri"
                valoare={!c ? "–" : c.gol ? usd(0) : c.ramas != null ? usd(c.ramas) : usd(c.total)}
                sub={!c ? "nu am putut citi" : c.gol ? "s-a terminat" : c.ramas != null ? `rămași · azi ${usd(c.azi)}` : `consumat · azi ${usd(c.azi)}`}
                ton={c?.gol || (c?.ramas != null && c.sold != null && (c.ramas < 5 || c.ramas / c.sold < 0.15)) ? "warn" : undefined}
              />
              <Placa
                titlu="Voce pentru apeluri"
                valoare={v && !("eroare" in v) ? Math.max(0, v.limita - v.folosit).toLocaleString("ro-RO") : "–"}
                sub={v && !("eroare" in v) ? `credite rămase din ${v.limita.toLocaleString("ro-RO")}` : "nu am putut citi"}
                ton={v && !("eroare" in v) && v.folosit > v.limita * 0.85 ? "warn" : undefined}
              />
            </View>

            <View style={{ marginTop: 8 }}>
              {/* Secțiunile ca pe site: pe trei rânduri, ca să încapă numele întregi pe telefon. */}
              <View style={{ gap: 6 }}>
                <Segments
                  label="Secțiunea"
                  size="lg"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { v: "oameni", label: "Oameni" },
                    { v: "vizite", label: "Vizite" },
                    { v: "bani", label: "Bani" },
                  ]}
                />
                <Segments
                  label="Secțiunea"
                  size="lg"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { v: "consum", label: "Consum" },
                    { v: "postari", label: "Postări" },
                    { v: "mail", label: "Mail" },
                  ]}
                />
                <Segments
                  label="Secțiunea"
                  size="lg"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { v: "fisiere", label: "Fișiere" },
                    { v: "unelte", label: "Unelte" },
                    { v: "animatii", label: "Animații" },
                  ]}
                />
              </View>
            </View>

            {tab === "oameni" ? (
              <Oameni d={d} onSchimbat={() => void incarca()} />
            ) : tab === "vizite" ? (
              <Vizite />
            ) : tab === "bani" ? (
              <Bani d={d} onSchimbat={() => void incarca()} />
            ) : tab === "consum" ? (
              <View style={{ gap: 12 }}>
                <Consum d={d} />
                <Examen />
              </View>
            ) : tab === "mail" ? (
              <Posta />
            ) : tab === "fisiere" ? (
              <Fisiere />
            ) : tab === "postari" ? (
              <Postari />
            ) : tab === "animatii" ? (
              <Animatii onAvert={setAvert} />
            ) : (
              <View style={{ gap: 12 }}>
                <ContDemo />
                <TestApel />
                <ProbaVibratii />
                <Masurare />
              </View>
            )}
          </>
        )}
      </ScrollView>
      {avert ? <Avertizare key={avert.id} a={avert} onGata={gataAvert} /> : null}
    </View>
  );
}
