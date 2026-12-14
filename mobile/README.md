# Fulger pentru Android și iOS

Aplicațiile native sunt o fereastră (Capacitor) care deschide Fulger de pe server.
Cheia Claude stă doar pe server, nu ajunge în aplicație.

## Android (APK)

Ai nevoie de Node 24, JDK 21 și Android SDK (variabila `ANDROID_HOME`).

```bash
npm install
FULGER_URL=https://adresa-ta.ro npm run apk
```

APK-ul iese în `android/app/build/outputs/apk/debug/app-debug.apk`. Îl copiezi pe telefon și îl instalezi
(Android îți cere să permiți instalarea din surse necunoscute). Pentru Google Play trebuie un build semnat (`bundleRelease`).

## iOS

Se construiește doar pe un Mac, cu Xcode:

```bash
npm install
FULGER_URL=https://adresa-ta.ro npx cap sync ios
npx cap open ios
```

Pe un iPhone real și în App Store / TestFlight e nevoie de un cont Apple Developer (99 USD pe an).
Până atunci, pe iPhone merge varianta web: deschizi adresa în Safari, Partajare, „Adaugă pe ecranul principal”.

## Iconițe

Sursele sunt în `assets/`. După ce le schimbi: `npx @capacitor/assets generate`.
