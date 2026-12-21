// Măsurarea totală, în admin (ca pe site): Start / Stop, cifrele de până acum și exportul complet (trimis din telefon ca fișier).
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { cere } from "@/lib/api";
import { cereJson } from "@/lib/cont";
import { C, alfa, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { lin } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { CARD, Mica, ora, zi } from "@/admin/parti";

// Aceeași formă ca `Rezumat` din src/lib/masurare.ts.
type Sesiune = { start: number; stop: number | null; actualizat: number | null; voce_start: number | null };
type K = { k: string; usd: number; n: number };
export type Rezumat = {
  s: Sesiune;
  usd: number;
  apeluri: number;
  mesaje: number;
  perMesaj: number;
  cache: number;
  vocale: number;
  voce: number | null;
  perCine: K[];
  perCe: K[];
  perPlan: { plan: string; usd: number; n: number; conturi: number; mesaje: number; perMesaj: number; ce: K[] }[];
};

const usd = (n: number, d = 4) => `$${n.toFixed(d)}`;
const cand = (ms: number) => `${zi(ms)}, ${ora(ms)}`;
const gol = (start: number): Rezumat => ({ s: { start, stop: null, actualizat: null, voce_start: null }, usd: 0, apeluri: 0, mesaje: 0, perMesaj: 0, cache: 0, vocale: 0, voce: null, perCine: [], perCe: [], perPlan: [] });

/** O etichetă mică: numele, câte și cât a costat. */
function Pastila({ k, n, v }: { k: string; n?: number; v: number }) {
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 9, paddingVertical: 4 }} accessible accessibilityLabel={`${k}${n != null ? `, ${n}` : ""}, ${usd(v, 3)}`}>
      <T style={{ fontSize: 12, color: "#C9C9C2", fontVariant: ["tabular-nums"] }}>
        <T brut style={{ fontSize: 12, color: "#C9C9C2" }}>
          {k}
        </T>
        {n != null ? <T style={{ fontSize: 12, color: "#8C8C85" }}>{` ${n} ·`}</T> : null}
        <T style={{ fontSize: 12, color: C.text }}>{` ${usd(v, 3)}`}</T>
      </T>
    </View>
  );
}

/** Măsurare totală: Start / Stop, cifrele de până acum și exportul complet (se reface singur din oră în oră). */
export function Masurare() {
  const acc = useAccent();
  const [r, setR] = useState<Rezumat | null>(null);
  const [incarcat, setIncarcat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporta, setExporta] = useState(false);
  const [msg, setMsg] = useState("");
  const ruleaza = !!r && !r.s.stop;

  const incarca = useCallback(async () => {
    const x = await cereJson<{ r: Rezumat | null }>("/api/cont/masurare?rezumat=1");
    if (!x.ok) setMsg(x.error);
    else setR(x.d.r);
    setIncarcat(true);
  }, []);
  useEffect(() => {
    void incarca();
  }, [incarca]);

  const trimite = async (actiune: "start" | "stop") => {
    const inainte = r;
    setBusy(true);
    setMsg("");
    // Se vede pe loc; dacă serverul refuză, revine.
    lin();
    setR(actiune === "stop" && r ? { ...r, s: { ...r.s, stop: Date.now() } } : gol(Date.now()));
    const x = await cereJson("/api/cont/masurare", { method: "POST", body: { actiune } });
    if (!x.ok) {
      lin();
      setR(inainte);
      setMsg(x.error || "Nu a mers.");
    } else {
      void vibreaza("succes");
      await incarca();
    }
    setBusy(false);
  };

  // Exportul: serverul reface documentul acum; îl scriem în telefon și îl trimitem (Fișiere, mail, AirDrop).
  const exportaAcum = async () => {
    setExporta(true);
    setMsg("");
    try {
      const res = await cere("/api/cont/masurare");
      const text = await res.text();
      if (!res.ok) throw new Error(text && text.length < 300 ? text : "Nu a mers.");
      const din = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1];
      const nume = din ?? `fulger-masurare-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}.md`;
      const f = new File(Paths.cache, nume);
      f.create({ overwrite: true });
      await f.write(text);
      if (!(await Sharing.isAvailableAsync())) throw new Error("Telefonul nu poate trimite fișierul de aici.");
      await Sharing.shareAsync(f.uri, { mimeType: "text/markdown", UTI: "net.daringfireball.markdown", dialogTitle: "Măsurare totală" });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Nu a mers.");
    } finally {
      setExporta(false);
    }
  };

  const cifre: [string, string][] = r
    ? [
        ["Cost AI", usd(r.usd, 3)],
        ["Apeluri AI", String(r.apeluri)],
        ["Mesaje în chat", String(r.mesaje)],
        ["Cost / mesaj", r.mesaje ? usd(r.perMesaj) : "-"],
        ["Din cache", `${(r.cache * 100).toFixed(0)}%`],
        ["Apeluri vocale", String(r.vocale)],
        ["Voce (credite)", r.voce != null ? r.voce.toLocaleString("ro-RO") : "-"],
      ]
    : [];

  return (
    <View style={CARD}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <T weight="semibold" accessibilityRole="header" style={{ fontSize: 17 }}>
          Măsurare totală
        </T>
        {incarcat ? (
          <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: ruleaza ? acc : "transparent", borderWidth: ruleaza ? 0 : 1, borderColor: C.edge }}>
            <T weight="semibold" style={{ fontSize: 12, color: ruleaza ? C.onLime : "#8C8C85" }}>
              {ruleaza ? "rulează" : r ? "oprită" : "nepornită"}
            </T>
          </View>
        ) : null}
      </View>
      <T style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: "#8C8C85" }}>
        Strânge tot ce consumă Fulger: cine, pe ce, ce model, tokeni, cache, durate, poze, căutări, apeluri vocale. Documentul se reface singur în baza de date în fiecare oră; Export îl descarcă acum, complet.
      </T>

      {!incarcat ? (
        <ActivityIndicator color={acc} style={{ marginTop: 14, alignSelf: "flex-start" }} />
      ) : r ? (
        <>
          <T style={{ marginTop: 12, fontSize: 13, lineHeight: 18, color: "#C9C9C2" }}>
            De la {cand(r.s.start)}
            {r.s.stop ? ` până la ${cand(r.s.stop)}` : ""}
            {r.s.actualizat ? ` · document actualizat la ${cand(r.s.actualizat)}` : ""}
          </T>
          <View style={{ marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {cifre.map(([k, v]) => (
              <View key={k} accessible accessibilityLabel={`${k}: ${v}`} style={{ flexGrow: 1, flexBasis: "46%", borderRadius: 12, borderWidth: 1, borderColor: C.edge, backgroundColor: C.bg, paddingHorizontal: 12, paddingVertical: 8 }}>
                <T style={{ fontSize: 11, color: "#8C8C85" }}>{k}</T>
                <T weight="semibold" style={{ marginTop: 2, fontSize: 16, fontVariant: ["tabular-nums"] }}>
                  {v}
                </T>
              </View>
            ))}
          </View>

          {r.perPlan.length ? (
            <View style={{ marginTop: 12, gap: 8 }}>
              {r.perPlan.map((p) => {
                const ePro = p.plan === "pro";
                return (
                  <View key={p.plan} style={{ borderRadius: 12, borderWidth: 1, borderColor: ePro ? alfa(acc, 0.5) : C.edge, backgroundColor: C.bg, paddingHorizontal: 12, paddingVertical: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                      <T weight="semibold" style={{ fontSize: 14, color: ePro ? acc : C.text }}>
                        {ePro ? "Fulger Pro" : p.plan === "standard" ? "Fulger" : "Altele"}
                      </T>
                      <T weight="semibold" style={{ fontSize: 15, fontVariant: ["tabular-nums"] }}>
                        {usd(p.usd, 3)}
                      </T>
                    </View>
                    <T style={{ marginTop: 2, fontSize: 11.5, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>
                      {p.conturi} {p.conturi === 1 ? "cont" : "conturi"} · {p.mesaje} mesaje · {p.mesaje ? `${usd(p.perMesaj)} / mesaj` : "fără chat"}
                    </T>
                    {p.ce.length ? (
                      <View style={{ marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                        {p.ce.map((x) => (
                          <Pastila key={x.k} k={x.k} n={x.n} v={x.usd} />
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {r.perCe.length ? (
            <View style={{ marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {r.perCe.map((x) => (
                <Pastila key={x.k} k={x.k} n={x.n} v={Number(x.usd)} />
              ))}
            </View>
          ) : null}
          {r.perCine.length ? (
            <View style={{ marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {r.perCine.map((x) => (
                <Pastila key={x.k} k={x.k === "eu" ? "Tu (admin)" : x.k} v={Number(x.usd)} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {incarcat ? (
        <View style={{ marginTop: 16, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {ruleaza ? (
            <Mica disabled={busy} onPress={() => void trimite("stop")}>
              Stop
            </Mica>
          ) : (
            <Mica plin disabled={busy} onPress={() => void trimite("start")}>
              {r ? "Start din nou" : "Start"}
            </Mica>
          )}
          {r ? (
            <Mica disabled={exporta} onPress={() => void exportaAcum()}>
              {exporta ? "Se pregătește…" : "Export"}
            </Mica>
          ) : null}
          {exporta ? <ActivityIndicator color={acc} /> : null}
        </View>
      ) : null}
      {msg ? (
        <T accessibilityRole="alert" style={{ marginTop: 8, fontSize: 13, color: "#FF6B6B" }}>
          {msg}
        </T>
      ) : null}
    </View>
  );
}
