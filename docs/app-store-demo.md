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
   - Contul uită acordurile date înainte, ca primul care intră să vadă ecranul de la contul nou.
3. Verifică o dată din aplicație: intră cu emailul și parola, trimite un mesaj, apoi ieși din cont.
4. **Ultimul pas, chiar înainte de trimitere:** apasă din nou **Fă contul**, cu aceeași parolă. Verificarea de la pasul 3 a
   răspuns la acorduri, iar așa recenzentul vede din nou ecranul lor.
5. În App Store Connect, la Sign-In Information, completează:
   - **User name:** `demo@fulger.app`
   - **Password:** parola de la pasul 2
   - **Notes** (în engleză, pentru recenzent; bune oricum ar fi contul, și dacă altcineva a răspuns deja la acorduri):
     > Sign in: tap "Am cont vechi, cu parolă" (I have an old account, with password), then enter the email and password above.
     > On the first sign-in, a screen asks for two separate consents, each with its own checkbox: the Terms, and sending messages,
     > photos and voice to external AI providers. Tick both and tap "Continuă" (Continue). Until the second one is given, nothing is sent
     > and Fulger does not answer.
     > If this account has already answered, that screen does not appear. To see it, open Settings, turn off "Acordul pentru răspunsuri"
     > (Consent for answers) under "Datele tale" (Your data), go back to the chat and tap "Vezi din nou" (See it again).
     > The same switch withdraws the consent at any time.
     > Account deletion: Settings › "Șterge contul" (Delete account).
     > The app is in Romanian; English can be chosen in Settings › "Limbă".

Ruta din spate: `POST /api/cont/demo-apple` (`{ parola, zile }`), doar pentru conturile de admin (`isOwnerEmail`), la fel ca
celelalte acțiuni din admin (`/api/cont/cadou`, `/api/cont/pro`). Emailul nu se poate alege, ca ruta să nu poată atinge alt cont.

## Alternativa fără admin

Dacă vrei ca demo@fulger.app să intre fără termen, adaugă-l în variabila de mediu `ALLOWED_EMAILS` pe server
(ex. `ALLOWED_EMAILS=demo@fulger.app`) și redeployează. Contul și parola tot din admin le faci (pasul 2).

## Ce să nu faci

- Nu pune parola în cod, în repo sau în mesaje de commit. Doar în App Store Connect.
- Nu folosi contul de admin pentru recenzie.
- Nu-i cumpăra abonament contului de test: accesul lui e cadou, iar pe iPhone rămâne la vedere „Alege abonamentul”, ca recenzentul să poată verifica plata din App Store.
- Ștergerea contului din aplicație (Setări › Șterge contul) chiar îl șterge. Dacă recenzentul o încearcă, refaci contul de la pasul 2.
