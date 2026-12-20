// Cardul cu SMS-ul scris de Fulger. „Trimite SMS” deschide fereastra de mesaje a iPhone-ului
// direct în aplicație, cu textul gata scris; pleacă de pe numărul omului, ca un SMS obișnuit.
// Dacă Fulger n-a primit numărul, îl caută în agendă după nume (cere voie o singură dată).
import * as Clipboard from "expo-clipboard";
import * as Contacts from "expo-contacts/legacy";
import * as SMS from "expo-sms";
import { useState } from "react";
import { ActionSheetIOS, Alert, Linking, Platform, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { tr } from "@/lib/limba";
import { legaturaSms, numarCurat } from "@/lib/sms";
import { alfa, C, useAccent } from "@/lib/theme";
import { vibreaza } from "@/lib/vibratii";
import { T } from "@/ui/kit";

type Numar = { nume: string; numar: string };

/** Numerele din agendă pentru numele spus (null = omul a renunțat la alegere). */
async function dinAgenda(nume: string): Promise<string[] | null> {
  try {
    const p = await Contacts.requestPermissionsAsync();
    if (p.status !== "granted" && p.status !== ("limited" as typeof p.status)) return [];
    const { data } = await Contacts.getContactsAsync({ name: nume, fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name] });
    const gasite: Numar[] = [];
    for (const c of data) for (const t of c.phoneNumbers ?? []) if (t.number) gasite.push({ nume: c.name ?? nume, numar: t.number });
    const unice = gasite.filter((g, i) => gasite.findIndex((x) => numarCurat(x.numar) === numarCurat(g.numar)) === i).slice(0, 8);
    if (unice.length <= 1) return unice.map((u) => numarCurat(u.numar));
    return await new Promise((gata) => {
      const optiuni = unice.map((u) => `${u.nume} · ${u.numar}`);
      if (Platform.OS === "ios") {
        ActionSheetIOS.showActionSheetWithOptions({ title: tr("Cui îi trimit?"), options: [...optiuni, tr("Anulează")], cancelButtonIndex: optiuni.length }, (i) =>
          gata(i < unice.length ? [numarCurat(unice[i].numar)] : null),
        );
      } else {
        Alert.alert(tr("Cui îi trimit?"), undefined, [
          ...unice.slice(0, 2).map((u, i) => ({ text: optiuni[i], onPress: () => gata([numarCurat(u.numar)]) })),
          { text: tr("Anulează"), style: "cancel" as const, onPress: () => gata(null) },
        ]);
      }
    });
  } catch {
    return [];
  }
}

export function CardSms({ catre, numar, text, gata }: { catre: string; numar: string; text: string; gata: boolean }) {
  const acc = useAccent();
  const [lucreaza, setLucreaza] = useState(false);
  const [stare, setStare] = useState<"" | "trimis" | "copiat">("");

  async function trimite() {
    if (lucreaza) return;
    setLucreaza(true);
    void vibreaza("atingere");
    try {
      let catreNr: string[] | null = numar ? [numar] : [];
      if (!catreNr.length && catre) catreNr = await dinAgenda(catre);
      if (catreNr === null) return;
      if (await SMS.isAvailableAsync()) {
        const { result } = await SMS.sendSMSAsync(catreNr, text);
        if (result === "sent") {
          void vibreaza("succes");
          setStare("trimis");
        }
      } else {
        await Linking.openURL(legaturaSms(catreNr[0] ?? "", text));
      }
    } catch {
      void vibreaza("eroare");
    } finally {
      setLucreaza(false);
    }
  }

  function copiaza() {
    void Clipboard.setStringAsync(text).then(() => {
      void vibreaza("copiat");
      setStare("copiat");
      setTimeout(() => setStare((s) => (s === "copiat" ? "" : s)), 1600);
    });
  }

  return (
    <View style={{ marginVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,255,255,.10)", backgroundColor: "rgba(255,255,255,.04)", overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,.07)" }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: alfa(acc, 0.16) }}>
          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={acc} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z" />
          </Svg>
        </View>
        <View style={{ flex: 1 }}>
          <T brut weight="semibold" numberOfLines={1} style={{ fontSize: 14, color: C.text }}>
            {catre ? `${tr("SMS către")} ${catre}` : tr("SMS")}
          </T>
          {!!numar && (
            <T brut numberOfLines={1} style={{ fontSize: 12.5, color: C.dim }}>
              {numar}
            </T>
          )}
        </View>
        {stare === "trimis" && (
          <T brut weight="medium" style={{ fontSize: 12.5, color: acc }}>
            {tr("Trimis")}
          </T>
        )}
      </View>
      <T brut selectable style={{ paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, lineHeight: 22, color: C.text }}>
        {text || (gata ? "" : tr("Scriu mesajul…"))}
      </T>
      {gata && !!text && (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingBottom: 14 }}>
          <Pressable
            accessibilityRole="button"
            onPress={trimite}
            disabled={lucreaza}
            style={({ pressed }) => ({ flex: 1, minHeight: 44, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: acc, opacity: lucreaza ? 0.6 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
          >
            <T brut weight="semibold" style={{ fontSize: 14.5, color: C.onLime }}>
              {tr(stare === "trimis" ? "Trimite din nou" : "Trimite SMS")}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={copiaza}
            style={({ pressed }) => ({ minHeight: 44, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,.15)", opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
          >
            <T brut weight="medium" style={{ fontSize: 14.5, color: C.text }}>
              {tr(stare === "copiat" ? "Copiat" : "Copiază")}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}
