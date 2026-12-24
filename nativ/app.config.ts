import type { ExpoConfig } from "expo/config";

// Aplicația nativă a lui Fulger. Versiunea e cea a proiectului (package.json din rădăcină),
// iar numărul build-ului vine din GitHub Actions.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const version: string = require("../package.json").version;
const build = Number(process.env.FULGER_BUILD) || 1;

// Ce scrie telefonul când cere voie (iPhone).
const MICROFON = "Ca să vorbești cu Fulger în apel.";
const POZE = "Ca să-i trimiți poze lui Fulger.";
const SALVEAZA = "Ca să pună pozele și clipurile descărcate direct în galeria ta.";
const CAMERA = "Ca să-i trimiți o poză făcută acum.";
const FACE_ID = "Ca să deschizi Fulger doar tu, cu fața ta.";
const AGENDA = "Ca Fulger să găsească numărul cuiva când îi ceri să-i trimită un SMS.";
const MISCARE = "Lichidul din fulger se mișcă după cum ții telefonul.";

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
    // „Continuă cu Apple” cu fereastra de sistem (Face ID), nu cu pagina web.
    usesAppleSignIn: true,
    buildNumber: String(build),
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSMicrophoneUsageDescription: MICROFON,
      NSPhotoLibraryUsageDescription: POZE,
      NSCameraUsageDescription: CAMERA,
      NSFaceIDUsageDescription: FACE_ID,
      NSMotionUsageDescription: MISCARE,
      // „voip”: apelul lui Fulger sună ca un apel adevărat (PushKit + CallKit), și cu aplicația închisă.
      UIBackgroundModes: ["audio", "voip"],
      // Animațiile (Nucleu, apelul) merg la 120 Hz pe iPhone-urile cu ProMotion.
      CADisableMinimumFrameDurationOnPhone: true,
    },
    // Ce cere Apple la urcare: de ce folosește aplicația câteva funcții ale telefonului. Fără urmărire.
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1"] },
      ],
    },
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
    // Abonamentele din App Store (plata pe iPhone).
    "expo-iap",
    // Pătratul cu fulgerul, 80 pt, exact cât cel de pe ecranul de intrare (trecerea de la pornire e lină).
    ["expo-splash-screen", { backgroundColor: "#0E0E0D", image: "./assets/splash-icon.png", imageWidth: 180 }],
    "expo-apple-authentication",
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: "#C6FF4A", defaultChannel: "mesaje" }],
    // Apelul vocal (ElevenLabs prin WebRTC).
    "@livekit/react-native-expo-plugin",
    "@config-plugins/react-native-webrtc",
    // Pozele din chat (galerie și cameră). Textele sunt date aici ca să nu le pună pluginul pe cele în engleză;
    // microfonul rămâne pornit (îl folosesc apelul și mesajele vocale).
    ["expo-image-picker", { photosPermission: POZE, cameraPermission: CAMERA, microphonePermission: MICROFON }],
    // Fișierele din admin: pozele și clipurile se văd în aplicație și se salvează direct în galerie (doar adaugă, nu citește).
    ["expo-media-library", { photosPermission: POZE, savePhotosPermission: SALVEAZA, granularPermissions: [], preventAutomaticLimitedAccessAlert: true }],
    ["expo-video", { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    // Mesajele vocale și „Ascultă”. Fără serviciul de redare în fundal pe Android (nu e nevoie).
    ["expo-audio", { microphonePermission: MICROFON, recordAudioAndroid: true, enableBackgroundPlayback: false }],
    // Blocarea cu Face ID (Setări › Siguranță).
    ["expo-local-authentication", { faceIDPermission: FACE_ID }],
    // SMS-urile scrise de Fulger: numărul se caută în agendă doar când apeși „Trimite SMS”.
    ["expo-contacts", { contactsPermission: AGENDA }],
    // „Fulger te sună” cu aplicația închisă: vocea pornește imediat după răspuns, și fără ecranul aplicației.
    "./modules/fulger-apel/app.plugin.js",
  ],
  experiments: { typedRoutes: false },
  // `model` = versiunea modelului Fulger (ca pe site: „fulgerModel” din package.json-ul din rădăcină).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  extra: { build, api: process.env.FULGER_URL || "https://www.fulger.app", model: String(require("../package.json").fulgerModel ?? "") },
};

export default config;
