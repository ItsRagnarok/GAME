# Atelier

Prototip în limba română pentru a-ți construi propriii agenți AI, fără cod. Fiecare agent face ce îi spui tu:

- **Rolul**, în cuvintele tale: ce face, pentru cine lucrează, ce ton are, în ce limbă vorbește și ce nu face niciodată.
- **Cunoștințele**: prețuri, program, politici, întrebări frecvente. Agentul răspunde din ele și nu inventează ce nu scrie acolo.
- **Ce are voie să facă**, pe lângă a răspunde: să preia cereri (nume și telefon sau email), să predea conversația unui om, să pregătească mesaje pentru aprobare, să țină minte lucruri și să caute pe internet.
- **Cu cine vorbește**: cu clienții, printr-o pagină publică (`/a/<nume>`), sau doar cu tine, ca asistent personal.

Tot ce produc agenții ajunge într-un **inbox** comun: cererile de la clienți, conversațiile predate și mesajele care așteaptă un „da”. Nimic nu pleacă singur.

Pornești de la un șablon (recepție pentru o firmă de instalații, programări la salon, suport pentru magazin, asistent personal, cercetător) sau de la zero. În editor ai un chat de test, ca să vezi pe loc cum se poartă agentul.

## Fulger

`/fulger` e un chat separat, făcut pentru viteză:

- **Răspunde imediat.** Textul apare cuvânt cu cuvânt, cât se scrie. Sub fiecare răspuns vezi în cât timp a apărut primul cuvânt și în cât s-a terminat. Răspunsurile sunt scurte din instrucțiuni, iar modelul gândește puțin (`effort: "low"`).
- **Mod rapid** (bifat implicit): același model, de până la 2,5 ori mai rapid la generare, la preț dublu. Dacă modul rapid e refuzat (limită atinsă), cererea se reia imediat la viteză normală.
- **Dacă uiți de el, îți scrie singur.** După o pauză aleasă de tine (30 de secunde, 2 minute, 10 minute, o oră sau niciodată), Fulger citește conversația și decide singur dacă merită să-ți scrie, ce îți scrie și când se mai uită. Îți arată și de ce a decis așa. Dacă îți scrie de trei ori fără răspuns, se oprește până revii tu. Dacă permiți notificările, primești una când îți scrie și tab-ul e în fundal.

Limită: Fulger îți poate scrie doar cât pagina e deschisă (și în fundal). Dacă închizi tab-ul, decide imediat ce revii. Conversația stă în browser (`localStorage`).

## Pornire locală

```bash
npm install
```

```bash
cp .env.example .env.local
```

Pune cheia Claude în `.env.local` (`ANTHROPIC_API_KEY`), apoi:

```bash
npm run dev
```

Aplicația pornește pe http://localhost:3000. Fără Supabase rulează în **mod demo**: doi agenți de exemplu și câteva intrări în inbox, păstrate în memorie. Datele se resetează la fiecare repornire.

## Supabase (date persistente)

1. Creează un proiect Supabase.
2. Rulează `supabase/migrations/0001_init.sql` în SQL Editor sau cu `supabase db push`.
3. Pune `SUPABASE_URL` și `SUPABASE_SERVICE_ROLE_KEY` în `.env.local`.

Aplicația accesează baza de date doar de pe server, cu cheia service role. Pe tabele este activ RLS fără politici, așa că cheia publică nu poate citi nimic.

## Publicare pe Vercel

Importă repository-ul în Vercel și setează variabilele din `.env.example`. Setează neapărat `APP_PASSWORD`: protejează editorul și inboxul. Paginile publice ale agenților publicați (`/a/...`) rămân deschise, cu o limită de 20 de mesaje la 10 minute pentru fiecare vizitator.

## Siguranță

- Un agent care vorbește cu clienții nu poate pregăti mesaje în numele tău și nu are memorie, chiar dacă bifezi aceste opțiuni. Altfel un vizitator ar putea să-l convingă să scrie lucruri în numele tău sau în memoria lui.
- Cunoștințele și mesajele vizitatorilor sunt tratate ca date, nu ca instrucțiuni.
- Fiecare acțiune de administrare verifică parola pe server, nu doar pagina.

## Cum e construit

- **Next.js 16** (App Router, Cache Components, Server Actions) și Tailwind CSS 4.
- **Claude** (`claude-opus-5-5`) prin Messages API, cu tool runner-ul din `@anthropic-ai/sdk`, în `src/lib/agent-runtime.ts`. Promptul de sistem se compune din configurația agentului. Uneltele sunt alese după ce are voie să facă agentul. Căutarea pe internet folosește unealta de server `web_search`. Fallback-ul pe server (`fallbacks: "default"`) este activ.
- **Datele** stau în `src/lib/store/`. Aceeași interfață (`Store`) are o implementare în memorie pentru demo și una pe Supabase.

| Pagină | Ce face |
|---|---|
| `/` | Agenții tăi și șabloanele pentru unul nou |
| `/agenti/[id]` | Editorul agentului, cu chat de test și publicare |
| `/inbox` | Cereri, predări și mesaje de aprobat |
| `/a/[slug]` | Pagina publică a unui agent publicat |
| `/fulger` | Chatul rapid care îți scrie singur când uiți de el |

## Stadiu și pași următori

Este un prototip. Nu are conturi de utilizator: un singur proprietar, protejat cu `APP_PASSWORD`. Mesajele aprobate nu se trimit singure, le copiezi și le trimiți tu.

Pași propuși:

1. Canale: agentul public pe WhatsApp, în Messenger sau ca widget pe site, pe lângă pagina `/a/...`.
2. Trimiterea mesajelor aprobate (email, WhatsApp).
3. Unelte noi: calendar pentru programări, documente încărcate (PDF) ca sursă de cunoștințe.
4. Conturi și echipe, cu Supabase Auth și politici RLS.
5. Fulger cu notificări push (Web Push) și decizii luate pe server după program, ca să-ți poată scrie și cu pagina închisă.
