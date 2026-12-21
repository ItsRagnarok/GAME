// În admin: probă pentru vibrații, ca să le alegi înainte să intre în chat. Aceleași momente ca pe site.
import { useState } from "react";
import { Pressable, View } from "react-native";
import { C, useAccent } from "@/lib/theme";
import { vibreaza, type FelVibratie, type Intensitate } from "@/lib/vibratii";
import { Grup } from "@/ui/Grup";
import { Segments, T } from "@/ui/kit";
import { CARD, Mic } from "@/admin/parti";

// „lung” de pe site nu există în aplicație: cea mai lungă de aici e „supra” (trei bătăi).
const LISTA: { t: string; d: string; b: [string, FelVibratie][] }[] = [
  { t: "Test: merge vibrația?", d: "O vibrație lungă, cât să fie sigur că o simți.", b: [["Simte", "supra"]] },
  { t: "1. Trimiți un mesaj", d: "O atingere scurtă, ca o confirmare.", b: [["Simte", "trimite"]] },
  { t: "2. Fulger începe să răspundă", d: "O atingere mică la primul cuvânt.", b: [["Simte", "raspuns"]] },
  { t: "3. Îți scrie singur / Chogni", d: "Două atingeri, cât ești în aplicație.", b: [["Simte", "singur"]] },
  { t: "4. Gesturi", d: "Schimbi conversația, ții apăsat, glisezi.", b: [["Simte", "gest"]] },
  { t: "5. Apelul", d: "Când răspunzi și când închizi.", b: [["Răspunzi", "apelDa"], ["Închizi", "apelNu"]] },
  { t: "6. Ceva n-a mers", d: "Ca să-ți dai seama fără să citești.", b: [["Simte", "eroare"]] },
];

export function ProbaVibratii() {
  const acc = useAccent();
  const [i, setI] = useState<Intensitate>("medie");
  return (
    <View style={[CARD, { gap: 12 }]}>
      <View style={{ gap: 4 }}>
        <T weight="semibold">Probă vibrații</T>
        <Mic>Ești în aplicație: vibrațiile sunt cele native ale telefonului.</Mic>
      </View>
      <Segments
        label="Cât de tare"
        value={i}
        onChange={(k) => {
          setI(k);
          void vibreaza("gest", k);
        }}
        options={[
          { v: "fina", label: "Fină" },
          { v: "medie", label: "Medie" },
          { v: "puternica", label: "Puternică" },
        ]}
      />
      <Grup>
        {LISTA.map((r) => (
          <View key={r.t} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="medium" style={{ fontSize: 14 }}>
                {r.t}
              </T>
              <T style={{ marginTop: 1, fontSize: 12, lineHeight: 16, color: "#8E8E87" }}>{r.d}</T>
            </View>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {r.b.map(([l, f]) => (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityLabel={`${l}: ${r.t}`}
                  onPress={() => void vibreaza(f, i)}
                  style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 20, backgroundColor: pressed ? "#2A2A28" : "#222220", transform: [{ scale: pressed ? 0.95 : 1 }] })}
                >
                  <T weight="semibold" style={{ fontSize: 13, color: acc }}>
                    {l}
                  </T>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </Grup>
    </View>
  );
}
