// Consumul AI în admin (ca pe site): pe ce se duce creditul (cine, pe ce, ce model, ultimele apeluri) și consumul pe cardul fiecărui cont.
import { memo, useCallback, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { C, useAccent } from "@/lib/theme";
import { Chevron, lin } from "@/ui/Grup";
import { T } from "@/ui/kit";
import { CARD, ora, usd, zi } from "@/admin/parti";

// Aceeași formă ca `Consum` din src/lib/consum.ts (vine din /api/cont/panou, la `consumTot`).
export type GrupConsum = { cheie: string; usd: number; azi: number; n: number; tin: number; tout: number };
export type ApelConsum = { ts: number; cine: string; ce: string; model: string; tin: number; tout: number; usd: number };
export type Consum = {
  perCine: GrupConsum[];
  perCe: GrupConsum[];
  perModel: GrupConsum[];
  perCineCe: (GrupConsum & { ce: string })[];
  perCineModel: (GrupConsum & { ce: string })[];
  ultimele: ApelConsum[];
  /** Cheile care sunt adminul („eu” sau mailul proprietarului). */
  tu?: string[];
};
/** Ce model rulează acum: [eticheta, modelul] (din /api/cont/panou, la `modele`). */
export type Modele = [string, string][];

const tok = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
const cand = (ms: number) => `${zi(ms)}, ${ora(ms)}`;
const cineE = (d: Consum, c: string) => (c === "eu" || d.tu?.includes(c) ? "Tu (admin)" : c === "necunoscut" ? "Fără detalii (mai vechi)" : c);

/** Numele pe care îl recunoști, lângă cel tehnic. */
function nume(model: string) {
  const m = model.toLowerCase();
  const rapid = m.includes("(rapid)") ? " · rapid" : "";
  const fam = m.match(/(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d+))?/);
  if (!fam) return model;
  const ver = fam[3] && fam[3].length < 3 ? `${fam[2]}.${fam[3]}` : fam[2];
  return `${fam[1][0].toUpperCase()}${fam[1].slice(1)} ${ver}${rapid}`;
}

const MONO = { fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }), fontSize: 12 } as const;

function Bara({ v, max }: { v: number; max: number }) {
  const acc = useAccent();
  return (
    <View style={{ marginTop: 6, height: 4, borderRadius: 2, backgroundColor: "#232321", overflow: "hidden" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height: 4, width: `${max > 0 ? Math.min(1, v / max) * 100 : 0}%`, backgroundColor: acc }} />
    </View>
  );
}

function Titlu({ children }: { children: string }) {
  return (
    <T weight="semibold" accessibilityRole="header" style={{ marginTop: 16, fontSize: 13, letterSpacing: 0.6, color: "#8C8C85" }}>
      {children.toUpperCase()}
    </T>
  );
}

const Cine = memo(function Cine({ d, g, max, deschis, onToggle }: { d: Consum; g: GrupConsum; max: number; deschis: boolean; onToggle: (k: string) => void }) {
  const det = d.perCineCe.filter((x) => x.cheie === g.cheie);
  const n = cineE(d, g.cheie);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: deschis }}
      accessibilityLabel={`${n}, ${usd(g.usd)}, azi ${usd(g.azi)}`}
      onPress={() => {
        lin();
        onToggle(g.cheie);
      }}
      style={({ pressed }) => ({ borderRadius: 16, borderWidth: 1, borderColor: "#222220", backgroundColor: pressed ? "#141413" : "#0F0F0E", padding: 12 })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <T weight="medium" numberOfLines={1} brut style={{ flex: 1, minWidth: 0, fontSize: 14 }}>
          {n}
        </T>
        <T weight="semibold" style={{ fontSize: 14, fontVariant: ["tabular-nums"] }}>
          {usd(g.usd)}
        </T>
        <T style={{ fontSize: 12, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>azi {usd(g.azi)}</T>
        <Chevron open={deschis} size={14} color="#4A4A46" />
      </View>
      <Bara v={g.usd} max={max} />
      <T style={{ marginTop: 6, fontSize: 12, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>
        {g.n} apeluri · {tok(g.tin)} tokeni intrare · {tok(g.tout)} ieșire
      </T>
      {deschis && det.length ? (
        <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#222220", gap: 4 }}>
          {det.map((x) => (
            <View key={x.ce} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <T style={{ flex: 1, fontSize: 13, color: C.muted }}>
                {x.ce} <T style={{ fontSize: 13, color: "#6E6E68" }}>· {x.n}×</T>
              </T>
              <T style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}>{usd(x.usd)}</T>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
});

/** Pe ce se duce creditul (ultimele 30 de zile) și ce model rulează acum. */
export function ConsumDetaliat({ d, modele }: { d: Consum | null; modele?: Modele | null }) {
  const [deschis, setDeschis] = useState<string | null>(null);
  const [ultimele, setUltimele] = useState(false);
  const toggle = useCallback((k: string) => setDeschis((x) => (x === k ? null : k)), []);
  const maxCine = Math.max(0, ...(d?.perCine.map((g) => g.usd) ?? []));
  const maxCe = Math.max(0, ...(d?.perCe.map((g) => g.usd) ?? []));
  const total = d?.perCine.reduce((s, g) => s + g.usd, 0) ?? 0;
  const apeluri = d?.perCine.reduce((s, g) => s + g.n, 0) ?? 0;

  return (
    <View style={[CARD, { borderRadius: 24 }]}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <T weight="semibold" accessibilityRole="header">
          Pe ce se duce creditul
        </T>
        <T style={{ fontSize: 13, color: "#8C8C85" }}>ultimele 30 de zile</T>
      </View>

      {modele?.length ? (
        <View style={{ marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: "#222220", backgroundColor: "#0F0F0E", padding: 12 }}>
          <T weight="semibold" style={{ fontSize: 13, color: C.muted }}>
            Ce model rulează acum
          </T>
          <View style={{ marginTop: 8, gap: 8 }}>
            {modele.map(([k, v]) => (
              <View key={k} accessible accessibilityLabel={`${k}: ${nume(v.split(" ")[0])}`}>
                <T style={{ fontSize: 13, color: C.muted }}>{k}</T>
                <T brut style={{ marginTop: 1, ...MONO, color: C.text }}>
                  {v} <T style={{ fontSize: 12, color: "#8C8C85" }}>({nume(v.split(" ")[0])})</T>
                </T>
              </View>
            ))}
          </View>
          <T style={{ marginTop: 8, fontSize: 12, lineHeight: 16, color: "#8C8C85" }}>Dacă un model refuză o cerere, serverul o reia pe altul. Mai jos vezi modelul care a răspuns de fapt.</T>
        </View>
      ) : null}

      {!d ? (
        <T style={{ marginTop: 12, fontSize: 14, color: C.muted }}>Nu pot citi acum.</T>
      ) : apeluri === 0 ? (
        <T style={{ marginTop: 12, fontSize: 14, color: C.muted }}>Niciun apel notat încă. Apar aici de la primul răspuns.</T>
      ) : (
        <>
          <T style={{ marginTop: 12, fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>
            {usd(total)} în {apeluri.toLocaleString("ro-RO")} apeluri
          </T>

          <Titlu>Cine</Titlu>
          <View style={{ marginTop: 8, gap: 8 }}>
            {d.perCine.map((g) => (
              <Cine key={g.cheie} d={d} g={g} max={maxCine} deschis={deschis === g.cheie} onToggle={toggle} />
            ))}
          </View>

          <Titlu>Pe ce</Titlu>
          <View style={{ marginTop: 8, gap: 10 }}>
            {d.perCe.map((g) => (
              <View key={g.cheie} accessible accessibilityLabel={`${g.cheie}, ${g.n} apeluri, ${usd(g.usd)}`}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <T style={{ flex: 1, fontSize: 14 }}>
                    {g.cheie} <T style={{ fontSize: 12, color: "#8C8C85" }}>· {g.n}×</T>
                  </T>
                  <T weight="semibold" style={{ fontSize: 14, fontVariant: ["tabular-nums"] }}>
                    {usd(g.usd)}
                  </T>
                </View>
                <Bara v={g.usd} max={maxCe} />
              </View>
            ))}
          </View>

          <Titlu>Ce model a răspuns</Titlu>
          <View style={{ marginTop: 8, gap: 8 }}>
            {d.perModel.map((g) => (
              <View key={g.cheie} accessible accessibilityLabel={`${nume(g.cheie)}, ${g.n} apeluri, ${usd(g.usd)}`}>
                <T brut style={{ fontSize: 13 }}>
                  <T brut style={MONO}>
                    {g.cheie}
                  </T>{" "}
                  <T style={{ fontSize: 13, color: "#8C8C85" }}>({nume(g.cheie)})</T>
                </T>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <T style={{ fontSize: 13, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>
                    {g.n}× · {tok(g.tin)} / {tok(g.tout)}
                  </T>
                  <T weight="semibold" style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}>
                    {usd(g.usd)}
                  </T>
                </View>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: ultimele }}
            onPress={() => {
              lin();
              setUltimele((x) => !x);
            }}
            style={{ marginTop: 16, minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6 }}
          >
            <T weight="semibold" style={{ fontSize: 13, letterSpacing: 0.6, color: "#8C8C85" }}>
              {"Ultimele apeluri".toUpperCase()}
            </T>
            <Chevron open={ultimele} size={14} color="#6E6E68" />
          </Pressable>
          {ultimele ? (
            <View>
              {d.ultimele.map((a, i) => (
                <View key={`${a.ts}-${i}`} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: "#222220" }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                    <T numberOfLines={1} style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                      {cineE(d, a.cine)} <T style={{ fontSize: 13, color: "#8C8C85" }}>· {a.ce}</T>
                    </T>
                    <T weight="semibold" style={{ fontSize: 13, fontVariant: ["tabular-nums"] }}>
                      {usd(a.usd)}
                    </T>
                  </View>
                  <T style={{ fontSize: 12, color: "#8C8C85", fontVariant: ["tabular-nums"] }}>
                    {cand(a.ts)} · {nume(a.model)} · {tok(a.tin)} intrare / {tok(a.tout)} ieșire
                  </T>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/** Pe cardul fiecărui cont: cât a consumat, pe ce și cu ce model (ultimele 30 de zile). `cont` = „eu” pentru admin, altfel mailul mic. */
export function ConsumCont({ d, cont }: { d: Consum | null; cont: string }) {
  if (!d) return null;
  const g = d.perCine.find((x) => x.cheie === cont);
  if (!g)
    return (
      <View style={{ marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#222220" }}>
        <T style={{ fontSize: 13, color: "#8C8C85" }}>Consum AI: nimic în ultimele 30 de zile.</T>
      </View>
    );
  const ce = d.perCineCe.filter((x) => x.cheie === cont);
  const mod = d.perCineModel.filter((x) => x.cheie === cont);
  const chat = ce.filter((x) => x.ce.startsWith("Chat"));
  const nChat = chat.reduce((s, x) => s + x.n, 0);
  const uChat = chat.reduce((s, x) => s + x.usd, 0);
  return (
    <View style={{ marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#222220" }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <T style={{ fontSize: 13, color: "#8C8C85" }}>Consum AI · 30 de zile</T>
        <T weight="semibold" style={{ fontSize: 16, fontVariant: ["tabular-nums"] }}>
          {usd(g.usd)}
        </T>
      </View>
      <T style={{ marginTop: 2, fontSize: 13, color: C.muted, fontVariant: ["tabular-nums"] }}>
        Azi {usd(g.azi)} · {g.n} apeluri{nChat ? ` · un mesaj în chat ≈ ${usd(uChat / nChat)}` : ""}
      </T>
      {ce.length ? (
        <View style={{ marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {ce.map((x) => (
            <View key={x.ce} style={{ borderRadius: 999, backgroundColor: "#1C1C1A", paddingHorizontal: 10, paddingVertical: 4 }} accessible accessibilityLabel={`${x.ce}, ${x.n} apeluri, ${usd(x.usd)}`}>
              <T style={{ fontSize: 12, fontVariant: ["tabular-nums"] }}>
                {x.ce} <T style={{ fontSize: 12, color: "#8C8C85" }}>{x.n}×</T> {usd(x.usd)}
              </T>
            </View>
          ))}
        </View>
      ) : null}
      {mod.length ? (
        <T style={{ marginTop: 8, fontSize: 12, lineHeight: 17, color: "#8C8C85" }}>
          Modele:{" "}
          {mod.map((x, i) => (
            <T key={x.ce} style={{ fontSize: 12, color: "#8C8C85" }}>
              {i > 0 ? ", " : ""}
              <T style={{ fontSize: 12, color: "#C9C9C2" }}>{nume(x.ce)}</T> {usd(x.usd)}
            </T>
          ))}
        </T>
      ) : null}
    </View>
  );
}
