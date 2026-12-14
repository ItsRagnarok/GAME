# Calfa

Prototip de asistent AI în limba română pentru firmele de instalații (electrice, sanitare, termice) din România.

Ideea vine din auditul MyCo/Muse din 14 decembrie 2026: niciunul dintre cele două produse nu declară că deservește firme de instalații din România, în română. Calfa preia ce merge la MyCo și îl adaptează pentru piața locală:

- **Raport zilnic**: ce s-a schimbat, programul de azi și de mâine, cererile noi, facturile restante.
- **Aprobare obligatorie**: asistentul pregătește mesajele, omul le citește, le poate edita și le aprobă. Nimic nu pleacă la client fără un „da”.
- **Rutine**: instrucțiuni permanente scrise în cuvintele tale, de exemplu „luni la 8 verifică facturile restante”.
- **Asistent în chat**: întrebi despre lucrări, clienți și facturi și îi ceri să pregătească mesaje sau să înregistreze cereri.

Proiectul este separat de ElectroField.

## Stadiu

Acesta este un prototip web. Ce **nu** face încă:

- Nu trimite mesajele aprobate. Aprobarea doar le marchează ca aprobate. WhatsApp (WhatsApp Business Cloud API), SMS și email vin în etapa următoare.
- Rutinele rulează doar cu butonul „Rulează acum”. Rularea automată după program (Vercel Cron) vine ulterior.
- Nu are conturi de utilizator și nici mai multe firme. Datele aparțin unei singure firme. Pentru o protecție de bază există `APP_PASSWORD`.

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

Aplicația pornește pe http://localhost:3000. Fără Supabase rulează în **mod demo**: o firmă fictivă, „Instalații Demo”, cu clienți, lucrări și facturi inventate, păstrate în memorie. Datele se resetează la fiecare repornire.

## Supabase (date persistente)

1. Creează un proiect Supabase.
2. Rulează `supabase/migrations/0001_init.sql` în SQL Editor sau cu `supabase db push`.
3. Pune `SUPABASE_URL` și `SUPABASE_SERVICE_ROLE_KEY` în `.env.local`.
4. Opțional, încarcă datele demo:

```bash
npm run seed:supabase
```

Aplicația accesează baza de date doar de pe server, cu cheia service role. Pe tabele este activ RLS fără politici, așa că cheia publică nu poate citi nimic.

## Publicare pe Vercel

Importă repository-ul în Vercel și setează variabilele din `.env.example`. Dacă aplicația e publică, setează neapărat `APP_PASSWORD`: altfel oricine are linkul poate folosi asistentul pe costul tău.

## Cum e construit

- **Next.js 16** (App Router, Cache Components, Server Actions) și Tailwind CSS 4.
- **Claude** (`claude-opus-5-5`) prin Messages API, cu tool runner-ul din `@anthropic-ai/sdk`. Bucla rulează pe serverul aplicației, în `src/lib/assistant.ts`. Uneltele asistentului citesc datele firmei și pun ciorne în coada de aprobare. Nicio unealtă nu trimite mesaje. Fallback-ul pe server (`fallbacks: "default"`) este activ: dacă modelul refuză o cerere, aceasta se reia pe un model de rezervă.
- **Datele** stau în `src/lib/store/`. Aceeași interfață (`Store`) are o implementare în memorie pentru demo și una pe Supabase.

| Pagină | Ce face |
|---|---|
| `/` | Raportul zilei |
| `/aprobari` | Coada de mesaje de aprobat și istoricul |
| `/asistent` | Chatul cu asistentul |
| `/lucrari` | Lucrări filtrate după stare, cu schimbare de stare |
| `/clienti` | Clienți, lucrări deschise și sume de încasat |
| `/facturi` | Facturi, restanțe și marcare ca plătite |
| `/rutine` | Rutine: rulare manuală, pornire, oprire și adăugare |

## Pași următori propuși

1. Trimiterea reală pe WhatsApp, prin WhatsApp Business Cloud API: mesajele aprobate pleacă, iar cele primite de la clienți intră ca activitate și cereri noi.
2. Rularea rutinelor după program, cu Vercel Cron, inclusiv un raport zilnic trimis dimineața pe WhatsApp patronului.
3. Conturi și mai multe firme: Supabase Auth, cu `firm_id` și politici RLS.
4. Testare cu 2-3 firme de instalații reale, pentru a valida ipoteza din audit.
