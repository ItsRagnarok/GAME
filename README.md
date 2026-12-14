# Atelier

Prototip în limba română pentru a-ți construi propriii agenți AI, fără cod. Fiecare agent face ce îi spui tu:

- **Rolul**, în cuvintele tale: ce face, pentru cine lucrează, ce ton are, în ce limbă vorbește și ce nu face niciodată.
- **Cunoștințele**: prețuri, program, politici, întrebări frecvente. Agentul răspunde din ele și nu inventează ce nu scrie acolo.
- **Ce are voie să facă**, pe lângă a răspunde: să preia cereri (nume și telefon sau email), să predea conversația unui om, să pregătească mesaje pentru aprobare, să țină minte lucruri și să caute pe internet.
- **Cu cine vorbește**: cu clienții, printr-o pagină publică (`/a/<nume>`), sau doar cu tine, ca asistent personal.

Tot ce produc agenții ajunge într-un **inbox** comun: cererile de la clienți, conversațiile predate și mesajele care așteaptă un „da”. Nimic nu pleacă singur.

Pornești de la un șablon (recepție pentru o firmă de instalații, programări la salon, suport pentru magazin, asistent personal, cercetător) sau de la zero. În editor ai un chat de test, ca să vezi pe loc cum se poartă agentul.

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

## Stadiu și pași următori

Este un prototip. Nu are conturi de utilizator: un singur proprietar, protejat cu `APP_PASSWORD`. Mesajele aprobate nu se trimit singure, le copiezi și le trimiți tu.

Pași propuși:

1. Canale: agentul public pe WhatsApp, în Messenger sau ca widget pe site, pe lângă pagina `/a/...`.
2. Trimiterea mesajelor aprobate (email, WhatsApp).
3. Unelte noi: calendar pentru programări, documente încărcate (PDF) ca sursă de cunoștințe.
4. Conturi și echipe, cu Supabase Auth și politici RLS.
