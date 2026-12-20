# Format nou: clipuri scurte, lecții și demo-uri

Planul pentru seria nouă de clipuri scurte pentru Fulger, în română și în engleză (SUA). Acesta e doar planul și scripturile. Nu s-a randat niciun video și nu s-a generat nicio voce.

Scripturile sunt în:
- `SCRIPTURI-scurte-ro.md`
- `SCRIPTURI-scurte-en.md`

> **ATENȚIE, ENGLEZĂ: clipurile în engleză NU rulează încă.**
> Prețul pentru SUA este fix: **$5.99 pe lună** și **Fulger Pro $15.99 pe lună**.
> Aplicația încasează acum pe toată lumea în lei:
> - `src/lib/stripe.ts` are `currency: "ron"` și `locale: "ro"`.
> - Când întrebi în engleză, Fulger spune tot „25 lei a month” (`src/lib/limba.ts` și `src/lib/identitate.ts`).
>
> Reclamele în engleză pornesc doar după ce checkout-ul încasează cu adevărat $5.99 / $15.99 de la utilizatorii în engleză. Fulger trebuie să spună și el aceleași prețuri.
>
> **Cele 7 povești existente în engleză** (`en/fulger-story-*.mp4`) spun pe final „25 lei a month (about $6)”. Înainte să ruleze trebuie refăcute două lucruri:
> - **cardul final:** „$5.99 A MONTH”, fără rândul de lansare;
> - **ultima frază din voce:** „Five ninety-nine a month, on fulger dot app.”
>
> Tot așa trebuie refăcut și textul cu prețul din `en/CAPTIONS.md`.

> **ATENȚIE, ROMÂNĂ: prețul de lansare.** Aplicația are prețurile scrise în `src/lib/stripe.ts` (`PRET`, `LANSARE_PANA = 2027-02-01 00:00, ora României`):
> - Fulger: 25 lei pe lună la lansare, 35 lei de la 1 februarie 2027.
> - Fulger Pro: 75 lei pe lună la lansare, 125 lei de la 1 februarie 2027.
>
> Oriunde apare prețul pe ecran, sub el stă rândul mic „preț de lansare, până pe 31 ianuarie 2027”.
>
> **Orice clip în română postat după 31 ianuarie 2027 se re-randează cu 35 de lei** (Pro: 125 de lei):
> - cardul se schimbă și dispare rândul de lansare;
> - ultima frază din voce devine „Treizeci și cinci de lei pe lună, pe fulger punct app.” Riko trebuie să o înregistreze o singură dată, apoi se refolosește.
>
> Reclamele plătite cu 25 de lei se opresc pe 31 ianuarie la 23:59.
>
> Atenție și la povestea întreagă „Drum”: replica „mai puțin de un leu pe zi” devine falsă la 35 de lei (35 / 30 = 1,17 lei pe zi). Niciuna dintre tăieturile de mai jos nu folosește replica asta.

---

## 1. Ce spune cercetarea (pe scurt)

Am folosit doar surse care se pot verifica. Lângă fiecare idee e sursa ei. Unde nu am găsit o sursă, scrie „judecata noastră”.

### Primele secunde (hook)
- TikTok cere ca **hook-ul să fie în primele 6 secunde**, iar ce oferi să apară în primele 3 secunde, ca să fie ținut minte. Mai cere: video vertical 9:16, cel puțin 720p, sunet „ca cerință de bază”, text sau subtitrare pentru context, un CTA clar la final și creative noi când rezultatele scad constant [1].
- În ghidul de reclame video, TikTok scrie: „Strong openings get higher watch-through rates.” Recomandă și să sari peste introducerile lungi și peste animațiile cu logo [2].
- Google (cadrul ABCD) recomandă:
  - să intri repede în miezul poveștii;
  - să numești marca devreme și des, pe ecran și în voce;
  - un singur mesaj, simplu;
  - un CTA spus și în voce [6].
- Asta se bate cap în cap cu regula poveștilor noastre („Fulger nu apare în prima jumătate”). În tăieturile scurte, numele apare deja în titlul de sus pe la secunda 3–5, chiar dacă vocea nu-l spune (judecata noastră). Merită testat: poveste întâi, apoi marcă devreme.

### Lungimi
- **TikTok:** „TikTok recommends 21–34 seconds for most ads.” [2]
- **YouTube Shorts:**
  - reclamele să aibă sub 60 de secunde;
  - pentru campaniile care cer o acțiune, 10–30 de secunde;
  - video vertical 9:16;
  - butonul de CTA apare la 3 secunde (sau la 10, în campaniile de vizualizări și reach) [5].
- **6 secunde (bumper):** YouTube spune că o reclamă de 6 secunde poate fi tăiată din una lungă (are chiar unealta „Trim video”) [8]. Google descrie campanii în care:
  - mai multe clipuri de 6 s spun părți diferite ale aceleiași povești;
  - un clip lung e urmat de bumpere.

  La Under Armour, cine a văzut ambele formate a avut de două ori mai mult interes pentru produs decât cine a văzut doar clipul lung. E un rezultat raportat de Google, din 2017 [7].
- **Reels:** Meta cere 9:16 și sub 90 de secunde. Nu am găsit la Meta o lungime recomandată oficial.

Ce alegem (judecata noastră, pe sursele de mai sus):
- **6 s:** doar pentru YouTube (bumper) și ca „teaser”;
- **15 s:** formatul principal de test;
- **30 s:** pentru TikTok, Reels și Shorts, în zona recomandată de TikTok;
- **povestea întreagă (75–85 s):** pentru cine a văzut deja ceva de la noi.

### Sunet și subtitrare
- **Meta** scrie că „peste 75% din vizionările de Reels pe Instagram sunt cu sunet” [12]. Tot Meta cere ca **ultimii 35% de jos ai cadrului 9:16** să rămână fără text, logo sau alte elemente importante [11].
- **Studiul Verizon Media / Publicis Media** (2019, SUA, 5.616 adulți, răspunsuri declarate) [13]:
  - 69% se uită la video fără sunet în locuri publice;
  - 80% spun că e mai probabil să vadă un video până la capăt dacă are subtitrare.

  Cifrele sunt vechi, așa că le folosim doar ca motiv pentru subtitrare, nu ca prognoză.
- **TikTok:** zona sigură depinde de lungimea descrierii și de elementele în plus. TikTok dă fișiere-șablon pentru ea [3].
- Concluzia noastră: vocea rămâne, iar subtitrarea cuvânt cu cuvânt rămâne și ea. Titlul stă sus, iar nimic important nu intră în treimea de jos (35% la Meta). Motorul respectă deja asta. La fiecare format nou verificăm cu șabloanele TikTok.

### Educativ și serii
- TikTok scrie, pe baza unui studiu propriu din 2021 (Flamingo, 3.500 de persoane): „77% of people on TikTok now want brands to create TikTok videos that teach them something new” [4]. Pentru firme mici recomandă:
  - videoclipuri care arată cum rezolvi ceva;
  - răspunsuri scurte la întrebările din comentarii [4].
- YouTube a lansat pe 23 septembrie 2026 „Shorts series”: Shorts grupate în sezoane și episoade, care se văd „ca o poveste continuă”. Deocamdată funcția e doar pentru canalele din YouTube Partner Program [10].
- Google: canalele care au și clipuri scurte, și clipuri lungi au mai mult timp de vizionare și mai mulți abonați. 59% din Gen Z spun că descoperă lucruri în clipuri scurte și apoi caută varianta lungă (Ipsos pentru YouTube, mai 2022) [9]. Pentru noi asta înseamnă: lecția scurtă trimite spre povestea întreagă.

### România
- DataReportal, Digital 2026 România (estimări de public pentru reclame, sfârșitul lui 2025) [14]:
  - YouTube: 12,9 milioane;
  - Facebook: 10,3 milioane;
  - TikTok: 8,71 milioane de adulți (57% din cei peste 18 ani);
  - Instagram: 6,00 milioane.
- TikTok a anunțat în septembrie 2025 9,1 milioane de utilizatori activi lunar în România (cifră dată de platformă) [15].
- Concluzia noastră: în România, TikTok și YouTube Shorts au prioritate. Instagram Reels rămâne, dar are publicul cel mai mic dintre cele trei.
- **Legea 158/2008:** publicitatea comparativă e permisă doar dacă îndeplinește toate condițiile legii, printre care să nu fie înșelătoare [16].
- **ANPC** a verificat 10 influenceri români în 2026 [17]:
  - publicitatea nu era marcată constant;
  - 70% dintre cei care au folosit conținut făcut cu AI nu au spus asta publicului.

  Dacă lucrăm cu creatori, reclama se marchează clar, iar vocea generată se spune.

### SUA
- **FTC, regulile pentru recomandări (Endorsement Guides):** o dezvăluire trebuie să fie greu de ratat. În video trebuie făcută și în imagine, și în voce [18].
- **FTC, „Operation AI Comply”** (25 septembrie 2024): DoNotPay a fost sancționată pentru că s-a prezentat drept „robot lawyer” care înlocuiește avocații. Președinta FTC a spus atunci: „there is no AI exemption from the laws on the books” [19]. De aici regula noastră: Fulger nu sună niciodată a înlocuitor de avocat, medic sau contabil.

### Conținut făcut cu AI
- TikTok cere să fie etichetat conținutul generat cu AI care arată realist [20].
- În UE, articolul 50 din AI Act se aplică de la 2 august 2026 (deepfake-uri, conținut sintetic) [21].
- Desenele noastre sunt linii albe, nu scene realiste. Vocea e a lui Fulger, adică chiar a produsului, nu a unui om real.
- Totuși, recomandăm (judecata noastră, nu sfat juridic):
  - bifați eticheta de conținut AI acolo unde platforma o oferă;
  - lăsați în descriere „Vocea e a lui Fulger.”

### Surse
1. TikTok Ads Help, Creative best practices for performance ads: https://ads.tiktok.com/help/article/creative-best-practices?lang=en
2. TikTok for Business, Video advertising guide: https://ads.tiktok.com/business/en/guides/video-advertising-guide
3. TikTok Ads Help, Auction In-Feed Ads (specificații, zonă sigură): https://ads.tiktok.com/help/article/video-ads-specifications?lang=en
4. TikTok for Business, Education for small and medium businesses: https://ads.tiktok.com/business/en-GB/blog/education-for-small-medium-businesses
5. Google Ads Help, Your guide to YouTube Shorts ads: https://support.google.com/google-ads/answer/16041697
6. Google Ads Help, About the ABCDs of effective video ads: https://support.google.com/google-ads/answer/14783551
7. Google, „Say it in six” (2017): https://www.blog.google/products/ads/say-it-in-six-why-marketers-and?hl=en
8. Google Ads Help, Trim videos into 6-second bumper ads: https://support.google.com/google-ads/answer/12921529
9. Think with Google, Short and long form videos: https://business.google.com/us/think/search-and-video/short-and-long-form-videos/
10. TechCrunch, YouTube Shorts series (23.09.2026): https://techcrunch.com/2026/09/23/youtubes-new-short-series-feature-brings-episodic-viewing-to-shorts/
11. Meta for Developers, Reels ads (zona sigură 35% jos): https://developers.facebook.com/docs/marketing-api/creative/reels-ads
12. Meta for Developers, Unlock the power of Reels ads (nov. 2024): https://developers.facebook.com/blog/post/2024/11/07/unlock-the-power-of-reel-ads/
13. 3Play Media despre studiul Verizon Media / Publicis Media (2019): https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/
14. DataReportal, Digital 2026: Romania: https://datareportal.com/reports/digital-2026-romania
15. Business Forum, TikTok tops 9 million active users in Romania (05.09.2025): https://www.businessforum.ro/industry/20250905/tiktok-tops-9-million-active-users-in-romania-2279
16. Legea 158/2008, republicată: https://legislatie.just.ro/Public/DetaliiDocumentAfis/150055
17. Digi24 despre verificarea ANPC (iulie 2026): https://www.digi24.ro/stiri/sci-tech/lumea-digitala/activitatea-influencerilor-verificata-de-anpc-publicitatea-nu-era-marcata-constant-70-au-creat-continut-cu-ai-fara-a-informa-3844799
18. FTC, Endorsement Guides: What People Are Asking: https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking
19. FTC, Operation AI Comply (25.09.2024): https://www.ftc.gov/news-events/news/press-releases/2024/09/ftc-announces-crackdown-deceptive-ai-claims-schemes
20. TikTok, AI-generated content: https://www.tiktok.com/transparency/en/supporting-responsible-transparent-ai-generated-content/
21. Comisia Europeană, Guidelines on transparency of AI-generated content: https://digital-strategy.ec.europa.eu/policies/guidelines-transparency-ai-generated-content

Surse folosite doar pentru faptele din lecții:
- IRS, numărul scrisorii: https://www.irs.gov/notice
- IRS, cum contactează contribuabilii: https://www.irs.gov/newsroom/everyone-should-know-the-facts-about-how-the-irs-communicates-with-taxpayers
- FTC, mesajele text de tip spam (7726, ReportFraud.ftc.gov): https://consumer.ftc.gov/articles/how-recognize-report-spam-text-messages
- InfoCons despre raportarea fraudelor online (1911, DNSC): https://infocons.ro/ai-fost-pacalit-printr-un-scam-ce-faci-imediat-si-unde-raportezi-frauda-online/
- Fiscalitatea.ro despre contestațiile la ANAF (ce scrie în decizie, termenul): https://www.fiscalitatea.ro/contribuabilii-au-45-zile-la-dispozitie-de-la-primirea-actelor-administrative-fiscale-pentru-a-depune-contestatie-exceptii-de-la-termen-21874/

---

## 2. Ce poate Fulger, verificat în cod

În clipuri promitem doar ce se vede în cod.

| Ce spunem | Unde e în cod |
|---|---|
| Faci o poză unei hârtii (ANAF, contract, factură, analize) și îți spune pe înțeles ce e, ce ți se cere, cât și până când. Te întreabă dacă să-ți pună memento. Îți spune direct dacă vede o clauză în dezavantajul tău, o reînnoire automată sau o înșelătorie. | `src/lib/fulger.ts` (SYSTEM, „Hârtii și documente”) |
| Poze: până la 4 odată. Fulger: 5 pe zi. Fulger Pro: 30 pe zi. | `src/lib/poze.ts`, `src/lib/identitate.ts` |
| Mesaj vocal: apeși pe microfon, vorbești, trimiți. Răspunsul se poate asculta cu vocea lui Fulger. | `fulger.tsx` (vocal, „Asculta”), `api/fulger/voce` |
| Apel: butonul de telefon de sus. Fulger: 5 apeluri pe zi. Pro: fără limita zilnică (rămâne bugetul lunar ascuns). | `api/fulger/apel`, `src/lib/buget.ts` |
| Chogni: îți scrie singur, la ora aleasă. Dacă îi dai voie, te și sună, cel mult o dată pe zi, între 9 și 21. | `src/lib/identitate.ts` (FUNCTII) |
| Mementouri: „amintește-mi mâine la 9…”, cu până la 60 de zile înainte, cu notificare. | `src/lib/memento.ts` (`MAX_MEMENTO_ZILE = 60`) |
| Mailul (Gmail sau mail de firmă) și Google Calendar, din Conexiuni. Fulger **doar citește**, nu trimite și nu șterge. Pune întâlniri în calendar. Paza pe mail îți scrie când vine ceva important. | `src/lib/conexiuni.ts`, `src/lib/gmail-paza.ts` |
| Învață cum vorbești (Personalizează › Învață cum vorbești; în engleză: Your style › Learns how you talk). | `src/lib/identitate.ts`, `dictionar-en.ts` |
| Caută pe internet lucruri actuale. | `src/lib/fulger.ts` (web_search, web_fetch) |
| Mod englez complet, cu voce englezească la apel („Nick”). | `src/lib/limba.ts` |
| Diferențele Fulger / Fulger Pro: <br>• Pro „se gândește” mai mult înainte să răspundă (efort mai mare la răspuns); <br>• 5 conversații în loc de 2; <br>• 30 de poze pe zi în loc de 5; <br>• apeluri fără limita zilnică de 5; <br>• mai multe căutări pe internet într-un răspuns. | `src/lib/fulger.ts`, `src/lib/identitate.ts`, `src/lib/poze.ts`, `src/lib/buget.ts`, pagina de plată `plata.tsx` |
| Cine se abonează înainte de 1 februarie 2027 își păstrează prețul de lansare cât timp ține abonamentul. | `src/lib/stripe.ts` (`lansareNota`), `src/lib/identitate.ts` |

Ce NU spunem:
- **Notion:** merge doar cu cheia serverului (`NOTION_TOKEN`), nu pentru orice cont.
- **Rezumat automat de dimineață:** nu există. „Ce am azi?” e o întrebare pe care o pui tu.
- **Trimiterea de mailuri:** Fulger scrie mesajul, dar tu îl trimiți.
- **„Greșește mai rar” (despre Pro):** scrie pe pagina de plată, dar nu avem cum s-o dovedim într-o reclamă.
- **Numele modelelor sau ale firmelor din spate:** nu le spunem niciodată.

---

## 3. Formatele

Legenda scripturilor:
- `*cuvânt*` = scris cu roșu (problema);
- `_cuvânt_` = scris în culoarea temei (soluția).

Temele sunt cele din aplicație: Verde Neon, Albastru Electric, Mov Cyber, Alb Pur, Portocaliu Foc, Roz Electrizant. Două postări la rând nu au aceeași temă.

Reguli pentru toate formatele:
- **Cuvinte interzise:** fără „gratis/gratuit/free”, fără „singurul/only”, fără „cel mai/best/cheapest”.
- **Nume:** fără nume de concurenți, de firme de AI sau de modele.
- **Nimic inventat:** fără oameni, recenzii, cifre sau nume de fondatori.
- **Ecranul:**
  - fără emoji;
  - textul nu intră în treimea de jos;
  - nimeni nu folosește telefonul la volan.
- **Profesioniștii:** Fulger nu înlocuiește medicul, avocatul sau contabilul.
- **Vocea:** Riko în română, Nick în engleză.

### (a) Tăieturi din poveștile existente: 15 s, 30 s și bumper de 6 s

**Ideea:** refolosim vocile și timpii cuvintelor care există deja în `poveste/*.mp3` și `poveste/*-cuvinte.json` (pentru engleză, în `poveste/en/`). Tăiem pe propoziții întregi, ca să nu se audă tăietura în mijlocul unui cuvânt.

Propozițiile sunt numerotate P00, P01… în ordinea din voce. În română și în engleză ordinea e aceeași (motorul cere asta deja), așa că o tăietură definită pe numere de propoziții merge în ambele limbi.

**Ce se refolosește și ce e nou:**
- **Română:** totul se refolosește, inclusiv fraza cu prețul („Douăzeci și cinci de lei pe lună, pe fulger punct app.”).
- **Engleză:** se refolosește tot, mai puțin prețul. Lipsește o singură linie nouă, generată o dată cu Nick și pusă în toate cele 21 de tăieturi și în cele 7 povești întregi: „Five ninety-nine a month, on fulger dot app.” Am estimat-o la aproximativ 3,0 s; se măsoară după generare.

| | 6 s (bumper) | 15 s | 30 s |
|---|---|---|---|
| La ce folosește | YouTube bumper, teaser înainte de clipul de 30 s | test principal: TikTok, Reels, Shorts, reclame | TikTok (21–34 s), Reels, Shorts |
| Structura | 0,4–3,4 s hook-ul din voce (întrebarea clipului); 3,4–6,0 s card: fulger + FULGER + o replică + fulger.app | 0,4–~3,5 s hook; ~3,5–9 s ce face Fulger (o propoziție); ~9–12 s prețul; ~12–15 s cardul final ținut | 0–~7 s hook + 1–3 replici de problemă; ~7–15 s „De aici a pornit Fulger.” + dorința; ~15–22 s ce face; ~22–28 s „parte din poveste” + prețul; ~28–31 s cardul final |
| Hook | Întrebarea de la începutul poveștii (la Hârtia: „Trebuie să plătesc? Până când?”) | Întrebarea de la început | Întrebarea de la început + problema concretă |
| Temă | cea a poveștii | cea a poveștii | cea a poveștii |
| CTA | „fulger.app” pe card. Fără preț: în 6 s nu se poate citi prețul cu rândul de lansare, iar clipul nu trebuie refăcut pe 1 februarie. | prețul în voce + card cu preț, rândul de lansare (RO) și fulger.app | „Iar dacă vrei să faci și tu parte din poveste, încearcă-l.” + prețul + card |
| Motor | **Mic** (după tăieturi) | **Mediu** (o dată, apoi zero pe clip) | la fel ca 15 s |

Exact ce propoziții și ce scene păstrăm, cu secundele, e în scripturi, la fiecare clip.

Pe scurt, ce propoziții păstrăm:

| Clip (temă) | 15 s | 30 s | Bumper 6 s (vocea) |
|---|---|---|---|
| Drum (verde) | P00 + P13 + preț | P00, P03–P05, P08, P13, P21 + preț | P00 |
| Hârtia (albastru) | P00 + P20 + preț | P00, P03–P04, P11–P12, P16–P17, P22 + preț | P03–P04 |
| Uitatul (mov) | P00–P02 + P24 + preț | P00–P02, P06, P11–P12, P14–P15, P19, P26 + preț | P00 |
| Seara (portocaliu) | P00 + P20 + preț | P00–P02, P06–P07, P13, P20, P22 + preț | P00 |
| Mesajul (alb) | P00 + P10 + P26 + preț | P00–P03, P10, P18–P20, P26, P29 + preț | P00 |
| Mâinile (roz) | P00–P01 + P29 + preț | P00–P01, P05, P08, P12, P17–P18, P20, P31 + preț | P00 |
| Dimineața (verde) | P00 + P28 + preț | P00, P02–P04, P07, P18–P19, P21, P23, P30 + preț | P00 |

Durate calculate din timpii reali ai cuvintelor:
- **15 s:** 13,6–14,9 s în română și 13,2–15,3 s în engleză.
- **30 s:** 28,3–30,9 s în română și 26,9–29,3 s în engleză.

Ce am lăsat afară intenționat:
- **„Toate, pentru mai puțin de un leu pe zi” (Drum P14):** devine fals la 35 de lei.
- **Replicile cu „only” din poveștile englezești:**
  - Forgetting P21: „…message you only when it's worth it”;
  - Morning P26: „…tell you only what matters”.

### (b) Seria educativă „Pe înțeles” (EN: „In Plain English”), 30–45 s

Mini-lecții chiar utile. Fulger apare abia la final, ca ajutor, fără predici. Fiecare episod se termină cu o limită clară: „Pentru decizii, vorbești cu contabilul.” sau „Nu e avocat.”

| | |
|---|---|
| Lungime | 30–45 s (estimat din numărul de cuvinte: 32–41 s) |
| Structura | 0–3 s hook (întrebare directă, situația ta); 3–5 s „Caută trei lucruri.”; 5–25 s pașii 1-2-3(-4), câte un desen și un număr mare sus; 25–35 s cum ajută Fulger, cu limita lui; 35–40 s cardul final: „PE ÎNȚELES · ep. N” + FULGER + fulger.app |
| Hook | Întrebarea exactă a omului („Ai primit o scrisoare de la ANAF?”). TikTok cere ce oferi în primele 3 secunde [1]. |
| Temă | pe subiect: hârtii = albastru, facturi = portocaliu, casă = roz, mesaje = alb, termene = mov, dimineața = verde, țepe = albastru |
| CTA | Organic: fără preț, doar „fulger.app” și „Salvează-l pentru când ai nevoie”. Nu se reface pe 1 februarie. Ca reclamă plătită: același card, cu preț și rândul de lansare. |
| Motor | **Mare** la primul episod: scene generice „lecție” (numere de pas, hârtie cu rânduri marcate, telefon cu bule configurabile). Apoi **Mic** pe episod: în mare doar configurare, plus câteva desene noi (colet, contor, casă, mașină parcată). |
| Voce | nouă, Riko / Nick, câte o generare pe episod (nu acum) |

Episoade:
1. Scrisoarea de la ANAF / IRS letter.
2. Factura la curent / electric bill.
3. Contractul de închiriere / lease.
4. Mesajul către clientul care n-a plătit / client who hasn't paid.
5. Cum nu mai uiți termene / deadlines.
6. Dimineața se pregătește de seara / calmer morning.
7. SMS-ul cu coletul (țeapă) / package text scam.

### (c) Demo-uri: o funcție în 15–20 s

| | |
|---|---|
| Lungime | 15–18 s (Pro: aproximativ 25 s în română, aproximativ 22 s în engleză) |
| Structura | 0–1,5 s ecranul aplicației, fără voce: degetul apasă; 1,5–10 s vocea spune ce se întâmplă, iar pe telefon apar bulele; 10–13 s prețul în voce; 13–16 s cardul final |
| Hook | Acțiunea însăși („Faci o poză unei hârtii.”). Începe direct cu mișcarea, cum recomandă Google („Start fast”) [6]. |
| Temă | poza = albastru, vocal = roz, memento = mov, mail = portocaliu, scrie ca tine = alb, apel = albastru, Pro = verde (culoarea Pro din pagina de plată) |
| CTA | prețul + fulger.app; în română, cu rândul de lansare. Demo-ul Pro arată ambele prețuri. |
| Motor | **Mediu**: scena „telefon cu chat” configurabilă (aceeași ca la lecții) + card final cu două prețuri |

Demo-uri:
1. Poza unei hârtii.
2. Mesajul vocal.
3. Memento-ul.
4. Mailul (doar citește).
5. Scrie ca tine.
6. Apelul și Chogni.
7. Fulger sau Fulger Pro.

### (d) Alte formate susținute de cercetare

1. **Variante de hook (A/B), fără voce nouă.** Același clip de 15 sau 30 s, cu altă primă propoziție, luată tot din povestea existentă.
   - TikTok recomandă creative noi când rezultatele scad și testarea CTA-ului în Ads Manager [1][2].
   - Hook-urile alternative sunt scrise în scripturi, la fiecare tăietură.
   - Motor: **Mic** (vine odată cu tăieturile).
2. **Răspuns la comentarii.**
   - TikTok recomandă clipuri scurte care răspund la întrebările din comentarii [4].
   - Se fac **doar pe comentarii reale** (nu inventăm comentarii), în formatul demo: comentariul sus, cu sticker-ul platformei, iar răspunsul în 15–25 s.
   - Voce nouă pentru fiecare.
   - Motor: **Mic**.
3. **Ordinea de difuzare: bumper → 30 s → povestea întreagă.**
   - Google arată că 6 s după un clip lung (sau un clip lung urmat de 6 s) a dat rezultate mai bune decât un singur format. E un rezultat raportat de Google [7].
   - Pe YouTube: întâi bumperul, apoi, peste câteva zile, clipul de 30 s celor care au văzut bumperul, apoi povestea întreagă.
   - Fără muncă la motor.
4. **„Ultima săptămână cu prețul de lansare”**, doar în română, 25–31 ianuarie 2027.
   - 15 s, voce nouă.
   - Mesajul e adevărat, din cod: „Cine se abonează până pe 31 ianuarie își păstrează prețul, cât timp ține abonamentul.”
   - Temă: Portocaliu Foc.
   - Motor: **Mic**.
   - Se oprește pe 31 ianuarie la 23:59.
5. **Seria pe YouTube.** Lecțiile se pun într-o „Shorts series” pe canal, când canalul are acces [10]. Până atunci, o listă de redare cu același nume.

### Ce trebuie schimbat în motor (`poveste2.cjs` / `poveste2.html`)

| # | Schimbare | Pentru ce | Mărime |
|---|---|---|---|
| 1 | `taie: ["P00","P13","pret"]`: <br>• păstrează doar propozițiile date; <br>• lipește bucățile din mp3 cu o pauză de 0,25 s; <br>• refăce timpii cuvintelor; <br>• aruncă scenele și titlurile care cad în afară; <br>• o scenă care începe înaintea bucății păstrate rămâne de la începutul bucății. <br>Animațiile legate de cuvinte tăiate apar la începutul bucății. | tăieturi 15/30/6 s, variante de hook | **Mediu** |
| 2 | `pret` pe cardul final (acum „25 LEI / LUNĂ” e scris direct în `poveste2.html`): <br>• „25 LEI / LUNĂ” + `lansare`; <br>• „35 LEI / LUNĂ”; <br>• „$5.99 A MONTH”; <br>• variantă fără preț, pentru bumper. | toate | **Mic** |
| 3 | `voceFinal`: un mp3 scurt + timpii lui, lipit în locul ultimei propoziții | engleză ($5.99), română după 1 februarie (35 lei), cele 7 povești englezești | **Mic** (după 1) |
| 4 | Card cu două prețuri (Fulger / Fulger Pro) | demo Pro | **Mic** |
| 5 | Modul bumper: hook + card de 2,6 s, fără preț, cu o replică | 6 s | **Mic** |
| 6 | Scene generice pentru lecții și demo-uri: <br>• `chat` (telefon cu bule date din configurare, „scrie…”, poză în bulă, notificare); <br>• `document` (hârtie cu rânduri care se aprind); <br>• `pasi4` (acum există `pasi3`); <br>• eticheta de serie sus | lecții, demo-uri, răspunsuri la comentarii | **Mare** (o dată) |
| 7 | Desene noi: <br>• SMS cu link; <br>• colet; <br>• contor; <br>• casă cu cheie; <br>• mașină **parcată**; <br>• factură cu rânduri | lecții | **Mediu** |
| 8 | Etichete englezești noi în dicționarul `tr` | engleză | **Mic** |

În afara motorului, necesar înainte de reclame:
- **Engleză:** checkout în USD ($5.99 / $15.99), plus textele despre preț din `limba.ts` (`ENGLEZA`) și `identitate.ts` pentru utilizatorii în engleză.
- **Măsurare:** site-ul nu păstrează acum `utm_*` (am căutat în `src`, nu e nimic). Fără asta nu putem lega un abonament de un clip.

---

## 4. Calendarul primelor 4 săptămâni

Câte o postare organică pe zi, aceeași pe TikTok, Reels și Shorts. Reclamele plătite rulează separat.

Ritmul și împărțirea sunt judecata noastră. Nu există o cifră „corectă” din surse. Ce spun sursele: creative noi când rezultatele scad, iar creativele noi se adaugă în același grup de reclame [1].

### Română (4–31 ianuarie 2027, cât ține prețul de lansare)

| Săpt. | Luni | Marți | Miercuri | Joi | Vineri | Sâmbătă | Duminică |
|---|---|---|---|---|---|---|---|
| 1 (4–10 ian) | T15 Mesajul (alb) | EP-01 Scrisoarea (albastru) | DM-03 Memento (mov) | T15 Seara (portocaliu) | EP-05 Termene (mov) | T15 Mâinile (roz) | DM-01 Poza (albastru) |
| 2 (11–17 ian) | T15 Dimineața (verde) | EP-02 Factura (portocaliu) | DM-02 Vocal (roz) | T15 Hârtia (albastru) | EP-04 Clientul (alb) | T30 Uitatul (mov) | DM-04 Mail (portocaliu) |
| 3 (18–24 ian) | T15 Drum (verde) | EP-03 Contractul (roz) | DM-05 Scrie ca tine (alb) | T30 Hârtia (albastru) | EP-06 Dimineața (verde) | T15 Uitatul (mov) | DM-06 Apel (albastru) |
| 4 (25–31 ian) | T30 Seara (portocaliu) | EP-07 Coletul (albastru) | U-01 Final de lansare (portocaliu) | DM-07 Fulger Pro (verde) | T30 Mâinile (roz) | T30 Dimineața (verde) | U-01 Ultima zi (portocaliu) |

Reclame plătite, în română:
- **Săpt. 1:**
  - TikTok și Reels: T15 Mesajul, T15 Hârtia și T15 Uitatul în același grup, plus Mesajul cu hook-ul alternativ.
  - YouTube: cele 7 bumpere, apoi T30 celor care le-au văzut.
- **Săpt. 2:**
  - Clipul de 15 s care ține cel mai bine merge și în varianta de 30 s.
  - Se adaugă EP-01 ca reclamă, varianta cu preț.
- **Săpt. 3:**
  - Clipurile care scad constant se înlocuiesc cu alte tăieturi sau hook-uri [1].
- **Săpt. 4:**
  - U-01 + cel mai bun clip de 15 s.
- **31 ianuarie, 23:59:** stop la tot ce are 25 de lei. De pe 1 februarie se re-randează cu 35 de lei (Pro: 125).

### Engleză (S1 = prima săptămână după ce checkout-ul în dolari merge)

| Săpt. | Luni | Marți | Miercuri | Joi | Vineri | Sâmbătă | Duminică |
|---|---|---|---|---|---|---|---|
| S1 | T15 Message (white) | EP-01 IRS letter (blue) | DM-03 Reminder (purple) | T15 Evenings (orange) | EP-05 Deadlines (purple) | T15 Hands (pink) | DM-01 Photo (blue) |
| S2 | T15 Morning (green) | EP-02 Electric bill (orange) | DM-02 Voice (pink) | T15 Paperwork (blue) | EP-04 Client (white) | T30 Forgetting (purple) | DM-04 Email (orange) |
| S3 | T15 Drum (green) | EP-03 Lease (pink) | DM-05 Like you (white) | T30 Paperwork (blue) | EP-06 Morning (green) | T15 Forgetting (purple) | DM-06 Call (blue) |
| S4 | T30 Evenings (orange) | EP-07 Package scam (blue) | T30 Message (white) | DM-07 Fulger Pro (green) | T30 Hands (pink) | T30 Morning (green) | Story: Drum, cu finalul refăcut (green) |

Reclamele plătite în engleză merg la fel ca în română, fără U-01. În engleză nu există preț de lansare.

---

## 5. Ce măsurăm

Nu dăm ținte inventate. Comparăm clipurile între ele, în aceeași campanie, cu buget și public comparabile. Decidem doar după ce fiecare variantă a avut un număr asemănător de afișări (judecata noastră).

**Atenția (primele secunde)**
- TikTok: vizualizări de 2 s și de 6 s, raportate la afișări.
- Meta: redări de 3 s raportate la afișări.
- Shorts (YouTube Studio): „Viewed vs. swiped away”.
- Arată dacă hook-ul ține. Aici comparăm variantele de hook.

**Cât se uită**
- Timp mediu de vizionare.
- Procent ajuns la 25 / 50 / 75 / 100%.
- Meta: ThruPlay.
- La 30 s: unde pleacă oamenii, adică la ce propoziție.

**Interes**
- Salvări și distribuiri: mai ales la lecții, pentru că arată că lecția e utilă.
- Comentarii cu întrebări: din ele se fac clipurile de răspuns.
- Vizite pe profil.

**Clicuri**
- CTR pe link sau buton, cost pe clic, vizite pe fulger.app.

**Afacere**
- Conturi noi, plăți începute (`/api/plata/start`, `/api/plata/pro`), abonamente plătite (Stripe).
- Fulger sau Pro; română sau engleză.
- Cost pe abonament.
- Abonamente oprite în prima lună.

**Pe limbă și pe format**
- 6 / 15 / 30 s, lecție, demo.
- Vedem ce format aduce abonamente, nu doar vizualizări.

Ca să meargă măsurarea:
- **UTM:** fiecare clip are linkul lui (de exemplu `fulger.app/?utm_source=tiktok&utm_campaign=t15-mesajul-ro`), iar aplicația trebuie să păstreze `utm_*` la intrare și la crearea contului. Acum nu le păstrează.
- **Etichetare AI:** pe TikTok și Meta se bifează eticheta de conținut AI acolo unde e oferită, iar în descriere stă „Vocea e a lui Fulger.” (judecata noastră, vezi cercetarea).

---

## 6. Ce trebuie verificat înainte de rulare

- **Drum, 30 s** (P03–P04): spune că mulți nu dau „peste o sută de lei pe lună” (în engleză: „twenty dollars a month”). Fraza sugerează o comparație de preț cu asistenții mari. Prețul lor real în România (cu TVA) și în SUA trebuie verificat în ziua în care pornește reclama (Legea 158/2008, FTC). Dacă nu se poate verifica, folosiți doar tăietura de 15 s, care nu are fraza.
- **Lecțiile** au fapte de lume reală. Mai jos sunt toate, cu sursa lor. Se verifică încă o dată înainte de voce.
  - ANAF: decizia scrie dacă o poți contesta, unde și până când.
  - IRS:
    - numărul scrisorii e în colțul din dreapta;
    - primul contact e de obicei prin scrisoare.
  - Țepe:
    - România: 1911 (DNSC);
    - SUA: 7726 și ReportFraud.ftc.gov.
- **Engleză:** nimic nu rulează până la checkout-ul în dolari.
- **Română:** nimic cu 25 de lei după 31 ianuarie 2027.
