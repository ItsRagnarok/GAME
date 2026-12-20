# Contul de test pentru App Store

Apple cere, la fiecare trimitere spre verificare, un cont cu care recenzentul să poată intra în aplicație
(App Store Connect › aplicația › versiunea › **App Review Information › Sign-In Information**).
Fulger are pentru asta un singur cont, mereu același: **demo@fulger.app**.

Nimic din cod nu face contul singur și nicio parolă nu stă în cod sau în repo. Îl faci tu, o dată, din panoul de admin.

## Pașii (o singură dată, apoi doar la nevoie)

1. Intră pe site cu contul de admin (admin@fulger.app) și deschide **/admin**.
2. În ultima filă, la **Cont de test pentru App Store**, scrie o parolă nouă (cel puțin 10 caractere, una pe care n-o folosești altundeva) și apasă **Fă contul**.
   - Dacă contul nu există, se face acum. Dacă există, i se schimbă parola.
   - Primește acces 90 de zile (ca un cadou din admin, fără plată). Apasă din nou înainte să expire ca să prelungești.
3. În App Store Connect, la Sign-In Information, completează:
   - **User name:** `demo@fulger.app`
   - **Password:** parola de la pasul 2
   - **Notes** (exemplu, în engleză, pentru recenzent):
     > Sign in with the email and password fields (under "sau cu email") using the account above. The first screen asks for consent to send
     > messages, photos and voice messages to external AI providers; tap "Sunt de acord" (I agree).
     > Account deletion: Settings › "Șterge contul". The app is in Romanian.
4. Verifică o dată din aplicație: intră cu emailul și parola, trimite un mesaj, apoi ieși din cont.

Ruta din spate: `POST /api/cont/demo-apple` (`{ parola, zile }`), doar pentru conturile de admin (`isOwnerEmail`), la fel ca
celelalte acțiuni din admin (`/api/cont/cadou`, `/api/cont/pro`). Emailul nu se poate alege, ca ruta să nu poată atinge alt cont.

## Alternativa fără admin

Dacă vrei ca demo@fulger.app să intre fără termen, adaugă-l în variabila de mediu `ALLOWED_EMAILS` pe server
(ex. `ALLOWED_EMAILS=demo@fulger.app`) și redeployează. Contul și parola tot din admin le faci (pasul 2).

## Ce să nu faci

- Nu pune parola în cod, în repo sau în mesaje de commit. Doar în App Store Connect.
- Nu folosi contul de admin pentru recenzie.
- Contul de test nu vede nicio plată în aplicația de iPhone (acolo nu se cumpără nimic), doar starea („Fulger, activ până pe …”).
- Ștergerea contului din aplicație (Setări › Șterge contul) chiar îl șterge. Dacă recenzentul o încearcă, refaci contul de la pasul 2.
