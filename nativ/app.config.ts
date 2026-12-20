import type { ExpoConfig } from "expo/config";

// Aplicația nativă a lui Fulger. Versiunea e cea a proiectului (package.json din rădăcină),
// iar numărul build-ului vine din GitHub Actions.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const version: string = require("../package.json").version;
const build = Number(process.env.FULGER_BUILD) || 1;

const config: ExpoConfig = {
  name: "Fulger",
  slug: "fulger",
  scheme: "fulger",
  version,
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "dark",
  backgroundColor: "#0E0E0D",
  ios: {
    bundleIdentifier: "ro.fulger.nativ",
    buildNumber: String(build),
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false, NSMicrophoneUsageDescription: "Ca să vorbești cu Fulger în apel.", UIBackgroundModes: ["audio"] },
  },
  android: {
    package: "ro.fulger.nativ",
    versionCode: build,
    adaptiveIcon: {
      backgroundColor: "#0E0E0D",
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // Ca mesajele lui să vină la secunda la care le-a gândit (Android 12+ cere și acordul tău în Setări).
    permissions: [
      "android.permission.SCHEDULE_EXACT_ALARM",
      "android.permission.POST_NOTIFICATIONS",
      // Apelul vocal.
      "android.permission.RECORD_AUDIO",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.BLUETOOTH",
      "android.permission.BLUETOOTH_CONNECT",
      "android.permission.WAKE_LOCK",
    ],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-web-browser",
    "expo-font",
    ["expo-splash-screen", { backgroundColor: "#0E0E0D", image: "./assets/splash-icon.png", imageWidth: 96 }],
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: "#C6FF4A", defaultChannel: "mesaje" }],
    // Apelul vocal (ElevenLabs prin WebRTC).
    "@livekit/react-native-expo-plugin",
    "@config-plugins/react-native-webrtc",
  ],
  experiments: { typedRoutes: false },
  extra: { build, api: process.env.FULGER_URL || "https://www.fulger.app" },
};

export default config;
