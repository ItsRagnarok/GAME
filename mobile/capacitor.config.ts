import type { CapacitorConfig } from "@capacitor/cli";

// Aplicația nativă e o fereastră care deschide Fulger de pe server.
// Cheia Claude rămâne pe server; în aplicație nu ajunge nimic secret.
// Adresa se dă la build: FULGER_URL=https://adresa-ta.ro npm run sync
const url = process.env.FULGER_URL?.replace(/\/+$/, "");
if (!url) console.warn("\n[fulger] Lipsește FULGER_URL: aplicația va arăta doar pagina „fără conexiune”.\n");

const config: CapacitorConfig = {
  appId: "ro.fulger.app",
  appName: "Fulger",
  webDir: "www",
  backgroundColor: "#0E0E0D",
  // Pagina își vede numărul aplicației (îl arată în Setări).
  // FulgerApel/1: apelul lui Fulger sună pe tot ecranul (ecran de apel nativ).
  // FulgerPush/1: aplicația are Firebase (google-services.json), deci poate primi notificări de la server.
  appendUserAgent: `FulgerApp/${process.env.FULGER_BUILD || "local"} FulgerVer/${process.env.FULGER_VER || "0.0.0"}${process.env.FULGER_PUSH === "1" ? " FulgerPush/1 FulgerApel/1" : ""}${process.env.FULGER_STORE === "1" ? " FulgerStore/1" : ""}`,
  // Pornește de la rădăcină: /login, /chat, /setari rămân în aplicație (nu se deschid în browser).
  server: url
    ? { url, allowNavigation: [new URL(url).host], errorPath: "offline.html", cleartext: url.startsWith("http://") }
    : undefined,
  android: { allowMixedContent: false },
  // Pagina însăși nu se trage (fără „elastic”); listele din aplicație derulează normal.
  ios: { contentInset: "never", scrollEnabled: false },
  plugins: {
    SplashScreen: { launchShowDuration: 500, backgroundColor: "#0E0E0D", showSpinner: false },
    StatusBar: { style: "DARK", backgroundColor: "#0E0E0D", overlaysWebView: false },
    // Android: fulgerul în bara de notificări, colorat verde-lime.
    LocalNotifications: { smallIcon: "ic_stat_fulger", iconColor: "#C6FF4A" },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
