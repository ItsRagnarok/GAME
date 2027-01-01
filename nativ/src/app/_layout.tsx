import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, useFonts } from "@expo-google-fonts/geist";
import * as Notifications from "expo-notifications";
import { router, Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { incarcaAcord, reiaAcord, trimiteAcordul, useAcord } from "@/lib/acord";
import { cere, loadSession, sesiuneNecitita, sesiuneSalvata } from "@/lib/api";
import { ascultaApeluri, ascultaApeluriNative, respingeApeluriNative } from "@/lib/apel";
import { check, resetAhead, setupNotifications, thinkAhead, trimiteCoada } from "@/lib/brain";
import { get, load, set, useStore } from "@/lib/store";
import { incarcaLacat } from "@/lib/lacat";
import { limba } from "@/lib/cont";
import { ascultaTokenVoip, inregistreazaIphone, uitaInregistrarea } from "@/lib/notificari";
import { arePlataApple, sincronizeaza } from "@/lib/plata";
import { incarcaLimbaUi, setLimbaUi, traduceFerestrele } from "@/lib/limba";
import { C, hexTema, incarcaTema } from "@/lib/theme";
import { incalzesteDesenul } from "@/ui/Trasnet";
import { pregatesteSunete } from "@/lib/sunete";
import { incarcaVibratii } from "@/lib/vibratii";
import { EcranAcord } from "@/ui/Acord";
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

  // Pornită în fundal de un apel cu telefonul blocat de la pornire: sesiunea nu s-a putut citi. Nu înseamnă că ai
  // ieșit din cont: o citim din nou când vii în aplicație (după deblocare) și intri direct în chat.
  useEffect(() => {
    if (!ready || authed || !sesiuneNecitita()) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" || !sesiuneNecitita()) return;
      void sesiuneSalvata().then((r) => {
        if (!r.intrat || get().authed) return;
        set({ authed: true, ...(r.metode ? { metode: r.metode } : {}) });
        router.replace("/chat");
      });
    });
    return () => sub.remove();
  }, [ready, authed]);

  // Semn de viață cât e pe ecran (la deschidere, din minut în minut și la ieșire): adminul vede cine e online și cât a stat.
  useEffect(() => {
    if (!ready || !authed) return;
    const semn = () => void cere("/api/auth/aici", { method: "POST", headers: { "x-fulger-unde": Platform.OS } }).catch(() => {});
    if (AppState.currentState === "active") semn();
    const t = setInterval(() => AppState.currentState === "active" && semn(), 60_000);
    const sub = AppState.addEventListener("change", (s) => (s === "active" || s === "background") && semn());
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [ready, authed]);

  // Acordurile contului (Termenii și trimiterea datelor): la intrare și când aflăm emailul; ce n-a ajuns la server pleacă
  // la revenirea în aplicație. Ecranul lor stă peste toate celelalte, mai puțin peste un apel.
  const email = useStore((a) => a.email);
  const { acord, ecran, termeni } = useAcord();
  const cale = usePathname();
  const ecranAcord = authed && cale !== "/apel" && cale !== "/te-suna" ? ecran : false;
  useEffect(() => {
    if (!ready || !authed) return;
    void incarcaAcord(email);
    const sub = AppState.addEventListener("change", (s) => s === "active" && reiaAcord(get().email));
    return () => sub.remove();
  }, [ready, authed, email]);
  // Retras: ce gândise dinainte și notificările programate dispar. Dat: pleacă mesajele care așteptau.
  useEffect(() => {
    if (!ready || !authed) return;
    if (acord === false) resetAhead();
    else if (acord === true) void trimiteAcordul().then(trimiteCoada);
  }, [ready, authed, acord]);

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
  // Și tokenul VoIP (apelul adevărat), care poate veni de la iOS și puțin mai târziu.
  // La fiecare revenire în aplicație verifică din nou (ex. ai dat voie la microfon între timp): trimite doar ce s-a schimbat.
  useEffect(() => {
    if (!ready || !authed) return;
    void inregistreazaIphone();
    const opreste = ascultaTokenVoip();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void inregistreazaIphone());
    return () => {
      opreste();
      sub.remove();
    };
  }, [ready, authed]);

  // „Fulger te sună”: apelul răspuns din ecranul de apel al iPhone-ului intră direct în apel, cele ratate rămân
  // în chat „Te-am sunat”; notificarea de apel (construcțiile vechi) deschide ecranul care sună.
  // Abia după ce ecranele sunt pe loc (și ești în cont), ca deschiderea apelului să nu se piardă.
  useEffect(() => {
    if (!ready || !fonts) return;
    // Ieșit din cont (nu doar sesiunea încă necitită cu telefonul blocat): apelurile native nu mai au unde ajunge.
    if (!authed) {
      if (sesiuneNecitita()) return;
      uitaInregistrarea();
      return respingeApeluriNative();
    }
    let opriri: (() => void)[] = [];
    const t = setTimeout(() => {
      opriri = [ascultaApeluri(), ascultaApeluriNative()];
    }, 300);
    return () => {
      clearTimeout(t);
      opriri.forEach((f) => f());
    };
  }, [ready, fonts, authed]);

  // Se gândește dinainte (pentru notificări) de fiecare dată când se schimbă conversația.
  const key = useStore((a) => `${a.settings.notif}:${a.streaming}:${a.chat.nextCheckAt}:${a.chat.messages.length}:${a.chat.unanswered}:${a.ahead ? 1 : 0}`);
  useEffect(() => {
    if (ready) void thinkAhead();
  }, [ready, key, acord]);

  if (!ready || !fonts) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {/* Cu ecranul de acord deschis, cititorul de ecran nu vede ce e dedesubt. */}
      <View style={{ flex: 1 }} accessibilityElementsHidden={!!ecranAcord} importantForAccessibility={ecranAcord ? "no-hide-descendants" : "auto"}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: "slide_from_right" }}>
          <Stack.Screen name="index" options={{ animation: "none" }} />
          <Stack.Screen name="login" options={{ animation: "fade" }} />
          <Stack.Screen name="chat" options={{ animation: "fade" }} />
          {/* iOS 26 dă înapoi trăgând oriunde pe ecran; aici tragi de creier, așa că înapoi merge doar de la marginea din stânga. */}
          <Stack.Screen name="nucleu" options={{ gestureResponseDistance: { end: 44 } }} />
          {/* Ecrane obișnuite, nu ferestre modale: lacătul cu Face ID (o fereastră deasupra) le acoperă mereu, iar ele
              nu-l închid când se deschid (de ex. apelul răspuns cu aplicația blocată). */}
          <Stack.Screen name="apel" options={{ animation: "fade_from_bottom", gestureEnabled: false }} />
          <Stack.Screen name="te-suna" options={{ animation: "fade", gestureEnabled: false }} />
        </Stack>
      </View>
      <EcranAcord ecran={ecranAcord} termeni={termeni} />
      <Siguranta activ={authed} />
    </SafeAreaProvider>
  );
}
