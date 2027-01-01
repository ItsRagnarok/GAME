# Aplicația nativă Fulger (Expo / React Native, iPhone și Android)

## Înainte să scrii cod
Expo se schimbă la fiecare versiune. Nu te baza pe memorie: ia versiunea lui `expo`
din `package.json` și citește `https://docs.expo.dev/versions/v<major>.0.0/`.
Pentru restul: https://docs.expo.dev/llms.txt

## Comenzi (din `nativ/`)
- `npx expo install <pachet>`: mereu așa, nu cu npm
- `npx tsc --noEmit`: înainte să spui că e gata
- `npx expo export --platform ios --output-dir <folder temporar>`: verifică dacă se împachetează
- `npx expo-doctor`: când sunt probleme cu pachetele

## Reguli
- Nu face push pe ramura de producție fără aprobarea mea explicită.
- Ecranele stau în `src/app/` (Expo Router). Restul codului, în afara lui.
- `ios/` și `android/` se generează. Nu le edita: folosește `app.config.ts` și pluginuri.
  Excepție: codul nostru nativ din `modules/fulger-apel/`.
- Preferă modulele Expo. Un pachet cu cod nativ cere un build nou.
- Build-urile le face GitHub Actions (`.github/workflows/nativ.yml`), nu EAS.
  Un push pe ramura de producție trimite și în TestFlight.
