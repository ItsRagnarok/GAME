import * as Application from "expo-application";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import { logout } from "@/lib/api";
import { askExactAlarms, disableNotifications, enableNotifications, exactAlarmsOk } from "@/lib/brain";
import { set, useStore } from "@/lib/store";
import { C } from "@/lib/theme";
import { Label, Page } from "@/ui/Page";
import { Button, Row, Segments, T, Toggle } from "@/ui/kit";

const PATIENCE = [
  { v: 30, label: "30 s", long: "30 de secunde" },
  { v: 120, label: "2 min", long: "2 minute" },
  { v: 600, label: "10 min", long: "10 minute" },
  { v: 3600, label: "1 oră", long: "o oră" },
  { v: 0, label: "Niciodată", long: "" },
];

export default function Setari() {
  const settings = useStore((a) => a.settings);
  const chat = useStore((a) => a.chat);
  const email = useStore((a) => a.email);
  const [denied, setDenied] = useState(false);
  const [exact, setExact] = useState(true);
  const [confirmOut, setConfirmOut] = useState(false);

  useEffect(() => {
    const look = () => void exactAlarmsOk().then(setExact);
    look();
    const sub = AppState.addEventListener("change", (s) => s === "active" && look());
    return () => sub.remove();
  }, []);

  const p = PATIENCE.find((x) => x.v === settings.patience);
  const hint = settings.patience === 0 ? "Nu-ți scrie primul. Răspunde doar când îi scrii tu." : `Dacă nu mai răspunzi ${p?.long ?? "o vreme"}, decide singur dacă merită să-ți scrie.`;
  const status = settings.patience === 0
    ? null
    : [
        chat.note,
        chat.nextCheckAt
          ? `Următoarea verificare: ${chat.nextCheckAt <= Date.now() ? "acum" : `la ${new Date(chat.nextCheckAt).toLocaleTimeString("ro-RO")}`}.`
          : chat.messages.length
            ? "Nu mai verifică până îi scrii tu."
            : "Începe după primul tău mesaj.",
      ].filter(Boolean).join(" ");

  const changePatience = (v: number) =>
    set((a) => {
      const lastAt = [...a.chat.messages].reverse().find((m) => m.role === "user")?.at ?? Date.now();
      return {
        settings: { ...a.settings, patience: v },
        ahead: null,
        chat: { ...a.chat, nextCheckAt: v > 0 && a.chat.messages.length && a.chat.unanswered < 6 ? Math.max(Date.now(), lastAt + v * 1000) : null },
      };
    });

  const toggleNotif = async () => {
    if (settings.notif) return disableNotifications();
    setDenied((await enableNotifications()) === "denied");
  };

  return (
    <Page title="Setări">
      <Label>ÎMI SCRIE CÂND TAC</Label>
      <T style={{ color: C.muted, fontSize: 13, lineHeight: 18, marginBottom: 12 }}>{hint}</T>
      <Segments label="Îmi scrie când tac" options={PATIENCE} value={settings.patience} onChange={changePatience} />
      {status ? <T style={{ color: C.dim, fontSize: 12, lineHeight: 17, marginTop: 10 }}>{status}</T> : null}

      <Label>NOTIFICĂRI</Label>
      <View style={{ borderTopWidth: 1, borderTopColor: C.line }}>
        <Row
          title="Notificări"
          sub={denied ? "Blocate. Le pornești din setările telefonului." : settings.notif ? "Îți vin mesajele lui și cu aplicația închisă." : "Află când îți scrie, chiar dacă aplicația e închisă."}
          right={denied ? <Button kind="ghost" onPress={() => void Linking.openSettings()}>Deschide</Button> : <Toggle on={settings.notif} onChange={() => void toggleNotif()} label="Notificări" />}
        />
        {Platform.OS === "android" && settings.notif && !exact ? (
          <Row title="Să vină la timp" sub="Fără asta, Android poate întârzia mesajele lui câteva minute." right={<Button onPress={() => void askExactAlarms().then(setExact)}>Permite</Button>} />
        ) : null}
      </View>

      <Label>CONT</Label>
      <View style={{ borderTopWidth: 1, borderTopColor: C.line }}>
        <Row
          title="Contul tău"
          sub={email ?? "Intrat pe acest telefon."}
          right={
            <Button
              kind="ghost"
              onPress={async () => {
                if (!confirmOut) return setConfirmOut(true);
                await logout();
                set({ authed: false });
                router.replace("/login");
              }}
            >
              {confirmOut ? "Sigur?" : "Ieși"}
            </Button>
          }
        />
      </View>

      <T style={{ textAlign: "center", color: "#6E6E68", fontSize: 12, marginTop: 28 }}>
        Fulger v{Application.nativeApplicationVersion} (#{Application.nativeBuildVersion}) · aplicație nativă
      </T>
    </Page>
  );
}
