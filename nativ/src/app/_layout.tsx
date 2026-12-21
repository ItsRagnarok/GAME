import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from "@expo-google-fonts/geist";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadSession, sesiuneSalvata } from "@/lib/api";
import { check, setupNotifications, thinkAhead } from "@/lib/brain";
import { get, load, set, useStore } from "@/lib/store";
import { incarcaLacat } from "@/lib/lacat";
import { limba } from "@/lib/cont";
import { inregistreazaIphone } from "@/lib/notificari";
import { arePlataApple, sincronizeaza } from "@/lib/plata";
import { incarcaLimbaUi, setLimbaUi, traduceFerestrele } from "@/lib/limba";
import { C, hexTema, incarcaTema } from "@/lib/theme";
import { incalzesteDesenul } from "@/ui/Trasnet";
import { pregatesteSunete } from "@/lib/sunete";
import { incarcaVibratii } from "@/lib/vibratii";
import { Siguranta } from "@/ui/Lacat";

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const [fonts] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void (async () => {
      // Pornirea nu așteaptă serverul: intri cu sesiunea salvată în telefon, iar reînnoirea vine pe urmă.
      const [, s] = await Promise.all([load(), sesiuneSalvata(), incarcaTema(), incarcaVibratii(), incarcaLacat(), incarcaLimbaUi(), setupNotifications().catch(() => {})]);
      set({ authed: s.intrat, metode: s.metode });
      traduceFerestrele();
      // Cât stă ecranul de pornire: placa grafică își pregătește desenul fulgerului, ca primul cadru să nu înghețe ecranul.
      incalzesteDesenul(hexTema());
      setReady(true);
      pregatesteSunete();
      const r = await loadSession(10_000);
      if (r.offline) return;
      set({ metode: r.metode ?? get().metode, ...(r.intrat && get().authed ? { email: r.email } : {}) });
      // Serverul spune că sesiunea salvată nu mai e bună (expirată, cont șters): înapoi la intrare.
      if (s.intrat && !r.intrat && get().authed) {
        set({ authed: false, email: null });
        router.replace("/login");
      }
    })();
  }, []);

  useEffect(() => {
    if (ready && fonts) void SplashScreen.hideAsync().catch(() => {});
  }, [ready, fonts]);

  // Bucla care „nu uită de tine”: cât e deschisă aplicația, verifică des dacă a venit momentul.
  useEffect(() => {
    if (!ready) return;
    const tick = () => AppState.currentState === "active" && void check();
    const id = setInterval(tick, 2000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      // Ce ți-a scris cât a fost închisă apare acum și în chat; notificările vechi dispar.
      void Notifications.dismissAllNotificationsAsync().catch(() => {});
      tick();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ready]);

  const authed = useStore((a) => a.authed);

  // Limba din cont (se poate schimba și de pe site): o luăm de acolo la pornire și după intrare.
  useEffect(() => {
    if (ready && authed) void limba().then((x) => x && setLimbaUi(x));
  }, [ready, authed]);

  // Pe iPhone: abonamentele din App Store rămase neconfirmate sau reînnoite, trimise în liniște la server.
  // Și când revii în aplicație (cel mult o dată la 30 de minute), ca reînnoirea lunară să ajungă la server fără repornire.
  useEffect(() => {
    if (!ready || !authed || !arePlataApple) return;
    let ultima = Date.now();
    void sincronizeaza();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" || Date.now() - ultima < 30 * 60_000) return;
      ultima = Date.now();
      void sincronizeaza();
    });
    return () => sub.remove();
  }, [ready, authed]);

  // Pe iPhone: adresa pentru notificările de pe server (Chogni, mementouri), ca să vină și cu aplicația închisă.
  useEffect(() => {
    if (ready && authed) void inregistreazaIphone();
  }, [ready, authed]);

  // Se gândește dinainte (pentru notificări) de fiecare dată când se schimbă conversația.
  const key = useStore((a) => `${a.settings.notif}:${a.streaming}:${a.chat.nextCheckAt}:${a.chat.messages.length}:${a.chat.unanswered}:${a.ahead ? 1 : 0}`);
  useEffect(() => {
    if (ready) void thinkAhead();
  }, [ready, key]);

  if (!ready || !fonts) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: "slide_from_right" }}>
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="login" options={{ animation: "fade" }} />
        <Stack.Screen name="chat" options={{ animation: "fade" }} />
        {/* iOS 26 dă înapoi trăgând oriunde pe ecran; aici tragi de creier, așa că înapoi merge doar de la marginea din stânga. */}
        <Stack.Screen name="nucleu" options={{ gestureResponseDistance: { end: 44 } }} />
        <Stack.Screen name="apel" options={{ presentation: "fullScreenModal", animation: "fade_from_bottom", gestureEnabled: false }} />
        <Stack.Screen name="te-suna" options={{ presentation: "fullScreenModal", animation: "fade", gestureEnabled: false }} />
      </Stack>
      <Siguranta activ={authed} />
    </SafeAreaProvider>
  );
}
