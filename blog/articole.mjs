// Articolele blogului Fulger (sursa). Paginile din public/blog se fac cu: node scripts/blog.mjs.
// Corpul e HTML simplu; <div data-w="..."> sunt bucățile interactive.
export const ARTICOLE = [
  {
    slug: "chatgpt-in-romana",
    titlu: "ChatGPT în română: merge? Da. Dar uite ce nu-ți spune nimeni",
    descriere: "Cum folosești ChatGPT în limba română, de ce sună uneori a traducere și ce alternativă ai dacă vrei un AI care vorbește ca noi.",
    cuvant: "chatgpt romana",
    data: "2026-12-13T10:20",
    minute: 4,
    pescurt: "Merge. Îi scrii în română și îți răspunde în română, fără nicio setare. Doar că de multe ori sună ca un funcționar politicos care a învățat limba din manual. Dacă asta te deranjează, ai și variante făcute de la început pentru română.",
    corp: `
<h2>Cum îl folosești, pe bune</h2>
<p>Nu e nicio filozofie. Intri pe chatgpt.com sau iei aplicația oficială din magazin și îi scrii exact cum ai scrie pe WhatsApp. Fără „Hello”, fără setări de limbă. Dacă la un moment dat o ia pe engleză, îi zici „scrie-mi în română” și gata.</p>
<p>Un singur sfat: aplicația s-o iei pe cea oficială. În magazine sunt zeci de aplicații cu „GPT” în nume care n-au nicio legătură cu OpenAI.</p>

<h2>Site-urile cu „ChatGPT română” în titlu</h2>
<p>Caută pe Google și o să găsești o grămadă. Cele mai multe sunt intermediari: iau ce scrii, trimit mai departe la un model AI și îți afișează răspunsul, cu reclame pe margini. Pentru o întrebare rapidă, nicio problemă. Pentru acte, bani sau lucruri personale, aș sta departe de ceva unde nu știu cine e în spate.</p>

<h2>Unde se simte că nu e de-al nostru</h2>
<p>Româna lui e corectă. Problema e că e prea corectă. „Desigur! Iată câteva sugestii care te-ar putea ajuta.” Tu ai zis că te doare capul, nu ai cerut un raport.</p>
<div data-w="ton"></div>
<p>Mai e ceva: el nu vine niciodată la tine. Îi spui marți că ai interviu joi, iar joi seara tace. Nu e vina lui, așa e făcut: răspunde când îl întrebi.</p>

<h2>Și atunci ce alegi?</h2>
<p>Dacă vrei un instrument pe care îl deschizi de câteva ori pe săptămână pentru un text sau o întrebare, ChatGPT gratis e foarte ok.</p>
<p>Noi am făcut <a href="/">Fulger</a> pentru altceva: un AI cu care vorbești zilnic, care ține minte ce i-ai spus, te poate suna și îți scrie el primul când are ceva de zis. Și care vorbește românește ca un om, nu ca un ghid turistic.</p>
`,
  },
  {
    slug: "chat-gpt-gratis",
    titlu: "Chat GPT gratis: ce primești de fapt și unde te lovești de limite",
    descriere: "Varianta gratuită ChatGPT e mai generoasă decât crezi. Ce poți face pe ea, unde se oprește și când are sens să plătești.",
    cuvant: "chat gpt gratis",
    data: "2026-12-14T19:05",
    minute: 4,
    pescurt: "Da, există ChatGPT gratis, și chiar e bun: conversațiile text de zi cu zi sunt nelimitate. Pozele, vocea și fișierele au plafon, iar în unele țări pot apărea reclame. Plus costă 20 de dolari pe lună, cam 100 de lei.",
    corp: `
<h2>Ce primești fără să dai un leu</h2>
<p>Partea bună: pentru întrebări, mailuri, rețete, explicații și idei, varianta gratuită ține pasul fără probleme. OpenAI spune că discuțiile text obișnuite sunt nelimitate, cu niște protecții împotriva abuzurilor.</p>
<p>Ai și câteva poze, fișiere și discuții vocale pe zi. Câteva, nu nelimitate.</p>

<h2>Unde te oprește</h2>
<p>Te oprește când începi să-l folosești serios. Încarci al treilea document al zilei și primești mesajul că ai atins limita. Cele mai noi modele sunt, de obicei, pentru cei care plătesc. Iar în unele țări varianta gratuită poate avea reclame.</p>
<p>Și ceva ce nu apare în nicio listă de prețuri: totul pornește de la tine. Nu te sună, nu revine, nu te întreabă ce-ai făcut.</p>

<h2>Site-urile „gratis, fără cont”</h2>
<p>Ai grijă cu ele. Nu toate sunt rele, dar aproape niciunul nu e oficial. Cineva plătește serverele alea, iar dacă nu tu, atunci reclamele sau ce faci tu acolo.</p>

<h2>Cât costă când nu mai e gratis</h2>
<div data-w="preturi"></div>
<p class="nota">Prețuri la data scrierii. Pot să se schimbe, așa că verifică-le pe site-urile lor.</p>

<h2>Deci merită să plătești?</h2>
<p>Depinde cât de des îl folosești. Am făcut un calcul simplu, cu un mic calculator, în articolul <a href="/blog/ai-gratis-sau-platit">AI gratis sau AI plătit</a>. Spoiler: pentru cine îl deschide de două ori pe lună, nu merită.</p>
`,
  },
  {
    slug: "chat-inteligenta-artificiala",
    titlu: "Chat cu inteligență artificială, explicat pentru părinții noștri",
    descriere: "Ce e un chat cu inteligență artificială, cum ajunge să-ți răspundă și zece lucruri banale la care chiar te ajută. Fără termeni tehnici.",
    cuvant: "inteligenta artificiala chat",
    data: "2026-12-15T21:40",
    minute: 5,
    pescurt: "Îi scrii ca unui om și îți răspunde în câteva secunde. A învățat din foarte mult text cum se leagă cuvintele, așa că explică, scrie și dă idei. Uneori greșește cu mare siguranță, deci lucrurile importante le mai verifici o dată.",
    corp: `
<h2>Ce e, în două fraze</h2>
<p>E un program căruia îi scrii ca pe mesaje și care îți răspunde aproape pe loc. Poți să-l contrazici, să-i ceri „mai scurt”, „mai simplu” sau „altfel”, exact ca unui om.</p>
<div data-w="demo"></div>

<h2>Cum de știe atâtea?</h2>
<p>A „citit” o cantitate de text greu de imaginat: cărți, articole, discuții. Din tot textul ăla a învățat cum arată un răspuns bun. Nu caută răspunsul într-un sertar și nu dă de fiecare dată un Google. Îl compune pe loc, cuvânt după cuvânt.</p>
<p>De aici vine și partea care merită știută: când nu știe ceva, uneori nu zice „nu știu”. Inventează frumos. Cifrele, datele și sfaturile medicale le verifici.</p>

<h2>Zece lucruri banale la care te scapă de bătaie de cap</h2>
<ol>
<li>Mailul ăla către bancă pe care îl amâni de o săptămână.</li>
<li>Ce gătești din trei ouă, o ceapă și jumătate de dovlecel.</li>
<li>Ce scrie de fapt pe factura de curent.</li>
<li>Un CV care nu sună ca toate celelalte.</li>
<li>Un program de sală pentru cineva care n-a mai fost din liceu.</li>
<li>Un mesaj greu către un prieten, scris fără nervi.</li>
<li>Un cadou pentru socrul care „nu are nevoie de nimic”.</li>
<li>O traducere care să nu sune a dicționar.</li>
<li>Repetiție pentru un interviu, cu întrebări incomode.</li>
<li>Să-ți pui gândurile în ordine seara, când ai prea multe în cap.</li>
</ol>

<h2>Cum începi</h2>
<p>Cel mai prost mod e să stai să formulezi întrebarea perfectă. Scrie-i ce ai pe cap acum, cu greșeli cu tot. Dacă vrei unul care să-ți răspundă pe limba ta și să țină minte ce i-ai zis, <a href="/">încearcă Fulger</a>.</p>
`,
  },
  {
    slug: "ai-gratis-sau-platit",
    titlu: "AI gratis sau plătit? Fă calculul în 30 de secunde",
    descriere: "Cât ar trebui să dai pe lună pe inteligența artificială? Un calcul simplu cu timpul tău, trei tipuri de oameni și ce verifici înainte să plătești.",
    cuvant: "ai gratis",
    data: "2026-12-16T12:15",
    minute: 4,
    pescurt: "Cei mai mulți oameni n-au nevoie să dea mai mult de 100 de lei pe lună pe AI, iar mulți nici atât. Întrebarea bună nu e „cât costă”, ci „câte ore îmi scutește”. Dacă sunt măcar câteva pe lună, abonamentul se plătește singur.",
    corp: `
<h2>De ce nu e totul gratis</h2>
<p>Fiecare răspuns pe care îl primești e calculat atunci, pe niște calculatoare foarte scumpe care consumă mult curent. Deci un AI bun costă pe cineva la fiecare mesaj. Când nu plătești tu, plătesc limitele, reclamele sau datele tale. Nu e o tragedie, doar e bine să știi.</p>

<h2>Calculul cu ora ta</h2>
<p>Uită de prețuri pentru un minut. Gândește-te cât valorează o oră din timpul tău și câte ore pe lună ți-ar scuti un AI bun: un mail scris în două minute în loc de douăzeci, o factură înțeleasă, o seară în care nu mai stai pe gânduri.</p>
<div data-w="calc"></div>

<h2>În ce categorie ești</h2>
<p><strong>Îl folosești din când în când.</strong> Varianta gratuită a unui AI cunoscut îți ajunge. Nu da bani degeaba.</p>
<p><strong>Îl folosești zilnic</strong>, pentru mesaje, organizare și sfaturi. Aici contează să te țină minte și să vorbească natural, altfel îi explici aceleași lucruri în fiecare zi. Un buget de până la 100 de lei pe lună e rezonabil.</p>
<p><strong>Muncești cu el</strong>: texte lungi, analize, documente. Ia cel mai puternic model pe care ți-l permiți. 100–250 de lei pe lună.</p>

<h2>Patru întrebări înainte să-ți bagi cardul</h2>
<ol>
<li>Pot să mă opresc dintr-un clic, fără să sun pe nimeni?</li>
<li>Vorbește românește ca un om sau ca un traducător grăbit?</li>
<li>Mă ține minte de la o zi la alta?</li>
<li>Face ceva ce varianta gratuită nu face, sau doar „mai mult din același lucru”?</li>
</ol>
<p>Dacă la ultima răspunsul e „doar mai mult”, mai gândește-te. Noi am vrut ca la <a href="/">Fulger</a> răspunsul să fie altul, și am scris de ce în <a href="/blog/asistent-ai-personal">articolul despre asistentul AI</a>.</p>
`,
  },
  {
    slug: "asistent-ai-personal",
    titlu: "Asistent virtual sau asistent AI? O zi întreagă cu unul în buzunar",
    descriere: "Diferența dintre un asistent virtual și un asistent AI, o zi obișnuită cu unul alături și ce primești concret, lună de lună.",
    cuvant: "asistent ai",
    data: "2026-12-17T08:30",
    minute: 5,
    pescurt: "Un chat îți răspunde când îl întrebi. Un asistent AI te ține minte, îți amintește de lucruri, îți citește mailurile și revine singur când e ceva de spus. Asta e toată diferența, și e mare.",
    corp: `
<h2>Două lucruri diferite cu nume aproape la fel</h2>
<p>Când spui „asistent virtual”, cei mai mulți se gândesc la un om care îți răspunde la mailuri de la distanță, sau la vocea din telefon care îți pune alarma. Un asistent AI e la mijloc: îi vorbești normal, înțelege ce vrei și se ocupă, fără să-i explici totul de la zero în fiecare zi.</p>

<h2>O zi obișnuită</h2>
<div data-w="zi"></div>
<p>Nimic din ziua de mai sus nu e science-fiction. Sunt lucruri pe care Fulger le face deja.</p>

<h2>Ce face Fulger și un chat obișnuit nu</h2>
<p><strong>Te sună.</strong> Când n-ai chef să scrii, vorbești cu el ca la telefon, cu voce românească.</p>
<p><strong>Îți scrie primul.</strong> Revine la ce ați lăsat deschis, la o oră potrivită, nu la trei noaptea.</p>
<p><strong>Ține minte, și vezi ce ține minte.</strong> Tot ce știe despre tine stă la vedere, în nucleul memoriei.</p>
<p><strong>Vorbește ca tine.</strong> Prinde felul în care scrii și îți răspunde la fel.</p>
<p><strong>Mementouri adevărate, mail și calendar.</strong> „Amintește-mi mâine la 9” chiar înseamnă mâine la 9. Iar dacă vrei, se leagă de Gmail și Google Calendar.</p>

<h2>Cât costă și ce primești</h2>
<p>Fulger costă 99,99 lei pe lună, cu 10 minute de apeluri vocale pe lună. Pentru munca grea există Fulger Pro, cu 30 de minute de apeluri: 249,99 lei pe lună. Te oprești oricând, dintr-un clic.</p>
<p>De ce aici? Pentru că plătești un asistent care te cunoaște, nu doar un chat mai rapid. Și pentru că e făcut aici, pentru cum vorbim noi. <a href="/">Încearcă-l</a> și zi-ne cum ți se pare.</p>
`,
  },
  {
    slug: "email-formal",
    titlu: "Email formal în română: structura, formulele și 6 modele de copiat",
    descriere: "Cum începi, cum închei și ce pui la mijloc. Plus șase modele gata de copiat: cerere, reclamație, concediu, demisie, amânare și mulțumire după interviu.",
    cuvant: "email formal",
    data: "2026-12-24T01:05",
    minute: 6,
    pescurt: "Un email formal are cinci părți: subiect clar, salut, ce vrei în prima frază, detaliile pe scurt și o încheiere cu numele tău. Dacă omul înțelege din primele două rânduri ce ai nevoie și până când, e bun. Restul sunt modele, le ai mai jos.",
    corp: `
<h2>Structura, în cinci rânduri</h2>
<ol>
<li><strong>Subiectul</strong> spune despre ce e vorba: „Factura din noiembrie, suma greșită”, nu „Întrebare” și nu gol.</li>
<li><strong>Salutul</strong>, cu numele dacă îl știi.</li>
<li><strong>Ce vrei</strong>, din prima frază. Povestea vine după.</li>
<li><strong>Detaliile</strong> de care are nevoie ca să te ajute: număr de contract, dată, sumă. Dacă sunt mai multe, pune-le pe rânduri separate.</li>
<li><strong>Încheierea</strong>, numele întreg și un telefon.</li>
</ol>

<h2>Cum începi</h2>
<table>
<tr><th>Situația</th><th>Scrii</th></tr>
<tr><td>Știi numele</td><td>Stimată doamnă Ionescu, / Stimate domnule Popa,</td></tr>
<tr><td>Nu știi cine citește</td><td>Bună ziua,</td></tr>
<tr><td>Un profesor</td><td>Bună ziua, domnule profesor,</td></tr>
<tr><td>V-ați mai scris, dar nu sunteți apropiați</td><td>Bună ziua, Andrei,</td></tr>
</table>
<p>Un detaliu care se greșește des: dacă după salut pui virgulă, rândul următor începe cu literă mică. Cu literă mare începe doar dacă ai pus semnul exclamării.</p>

<h2>Cum închei</h2>
<p>„Cu stimă” și „Cu respect” merg oriunde. „O zi bună” e mai cald și e în regulă cu oameni cu care ai mai vorbit. „Vă mulțumesc anticipat” poate suna a presiune, așa că mai bine „Vă mulțumesc pentru ajutor”.</p>
<p>După încheiere pui virgulă, apoi numele pe rândul următor.</p>

<h2>Același mesaj, înainte și după</h2>
<div data-w="mailton"></div>

<h2>Șase modele de copiat</h2>
<p>Schimbă ce e între paranteze drepte și trimite. Le-am ținut scurte intenționat: un email lung se citește mâine.</p>
<div data-w="m_cerere"></div>
<div data-w="m_reclamatie"></div>
<div data-w="m_concediu"></div>
<div data-w="m_demisie"></div>
<p class="nota">La demisie: Codul muncii (art. 81) cere o notificare scrisă și spune că nu ești obligat să dai un motiv. Preavizul e cel din contractul tău, cel mult 20 de zile lucrătoare pentru funcțiile de execuție și cel mult 45 pentru cele de conducere. Întreabă la resurse umane dacă o acceptă pe email sau o vor semnată, și cere confirmarea că au înregistrat-o. Articolul ăsta nu ține loc de sfatul unui avocat.</p>
<div data-w="m_amanare"></div>
<div data-w="m_multumire"></div>

<h2>Cinci lucruri de verificat înainte să trimiți</h2>
<ul>
<li>Ai scris numele omului corect?</li>
<li>Se înțelege din primele două rânduri ce vrei?</li>
<li>Ai pus o dată clară, nu „cât mai repede”?</li>
<li>Ai atașat fișierul despre care vorbești?</li>
<li>Dacă l-ai scris nervos, l-ai recitit după zece minute?</li>
</ul>

<h2>Dacă n-ai chef să-l scrii tu</h2>
<p>Îi spui lui <a href="/">Fulger</a> așa cum îți vine: „zi-i ferm, dar frumos, că e a treia amânare”. El scrie mailul și ți-l arată într-un card, cu destinatarul, subiectul și textul. Îl citești, schimbi ce vrei și apeși Trimite. Fără să apeși tu, nu pleacă nimic. Merge cu Gmail și cu mailul de firmă, dacă ți le legi din Conexiuni.</p>
<p>Pleci în concediu? Ai și <a href="/blog/mesaj-out-of-office">modele de mesaj out of office</a>. Iar dacă te întrebi ce altceva poate face un asistent într-o zi obișnuită, am scris <a href="/blog/asistent-ai-personal">aici</a>.</p>
`,
  },
  {
    slug: "siri-in-romana",
    titlu: "Siri în română: există? Ce merge și ce nu, la final de 2026",
    descriere: "Nu, Siri încă nu vorbește românește. Dar iPhone-ul tău știe mai multă română decât crezi. Ce funcționează azi, ce nu și cu cine poți vorbi în limba ta.",
    cuvant: "siri in romana",
    data: "2026-12-24T01:10",
    minute: 5,
    pescurt: "Nu. La 24 decembrie 2026, româna nu e pe lista Apple de limbi pentru Siri, nici în varianta veche, nici în cea nouă. Dictarea și tastatura merg însă în română. Dacă vrei să vorbești cu un asistent pe limba ta, ai alte variante, le găsești mai jos.",
    corp: `
<h2>Ce scrie pe lista Apple</h2>
<p>Apple are o pagină unde trece fiecare funcție și fiecare limbă. Ne-am uitat pe ea azi. La Siri, România nu apare. Iar varianta nouă, Siri AI, are două piedici: nu e disponibilă pe iPhone în Uniunea Europeană și nici nu are româna printre limbi.</p>
<p>La începutul anului s-a tot scris că Siri vine în română în 2026. Anul se termină și pe listă tot nu e. Dacă apare, schimbăm articolul. Până atunci, nu te baza pe titluri cu „în curând”.</p>

<h2>Ce știe totuși iPhone-ul în română</h2>
<ul>
<li><strong>Dictarea.</strong> Apeși pe microfonul de la tastatură și vorbești, iar el scrie. Merge în Mesaje, WhatsApp, Notițe, oriunde poți scrie.</li>
<li><strong>Căutarea cu vocea în Safari.</strong></li>
<li><strong>Tastatura</strong>, cu corectare și sugestii de cuvinte.</li>
<li><strong>Textul din poze.</strong> Faci poză la o hârtie și poți copia ce scrie pe ea.</li>
</ul>
<p>Dacă dictarea îți scrie prostii, de obicei e setată pe altă limbă. Verifici în Configurări, la General, apoi Tastatură: româna trebuie să fie adăugată, iar dictarea pornită.</p>

<h2>Pe cine poți întreba în română</h2>
<table>
<tr><th>Asistent</th><th>În română?</th><th>De știut</th></tr>
<tr><td>Siri</td><td>Nu</td><td>Îl poți ține pe engleză pentru alarme, cronometru și apeluri.</td></tr>
<tr><td>Gemini, pe telefon</td><td>Da, cu limite</td><td>Google scrie că în română nu merge „Hey Google” și nici unele acțiuni. <a href="/blog/gemini-in-romana">Detalii</a>.</td></tr>
<tr><td>Alexa</td><td>Nu</td><td>Româna nu e printre limbile din documentația Amazon.</td></tr>
<tr><td>Fulger</td><td>Da</td><td>Vorbiți în scris sau la telefon. Nu comandă lumina și nu deschide aplicații.</td></tr>
</table>
<p>Atenție la boxele „cu Alexa în limba română” din magazinele online. Titlul e pus de vânzător, nu de Amazon. Înainte să dai banii, uită-te pe lista de limbi a producătorului.</p>

<h2>Ce vrei să faci, de fapt?</h2>
<div data-w="voce"></div>

<h2>De ce durează atât</h2>
<p>Un asistent vocal are de învățat două lucruri: să te audă corect și să-ți răspundă firesc. Româna are accente, cuvinte prescurtate, „mă” și „bă”, nume de străzi și de oameni. Apple nu a spus de ce lipsește. Nu ține doar de câți suntem: Siri știe daneza și norvegiana, limbi vorbite de mult mai puțini oameni decât româna.</p>

<h2>Cum e să vorbești cu unul care știe română</h2>
<p>Noi am făcut <a href="/">Fulger</a> pentru limba asta de la început. Îl suni și vorbiți ca la telefon, cu voce, sau îi trimiți un mesaj vocal și îți răspunde. Îi spui „amintește-mi mâine la nouă de RCA” și îți amintește. Dacă îi dai voie, te sună și el.</p>
<p>Ce nu face: nu îți aprinde becul, nu îți pornește muzica și nu umblă prin setările telefonului. Pentru astea rămâi la Siri sau la Google, pe engleză. Pentru vorbit, organizat și scris în română, îl ai pe el, de pe fulger.app, din orice browser.</p>
<p>Vrei să vezi întâi diferența dintre un chat și un asistent? Am scris despre ea <a href="/blog/asistent-ai-personal">în articolul ăsta</a>.</p>

<p class="nota">Surse, citite pe 24 decembrie 2026: <a href="https://www.apple.com/ios/feature-availability/" rel="nofollow noopener" target="_blank">Apple, disponibilitatea funcțiilor iOS</a>, <a href="https://support.google.com/gemini/answer/14579026?hl=ro" rel="nofollow noopener" target="_blank">Google, limbile aplicației Gemini</a>, <a href="https://developer.amazon.com/en-US/docs/alexa/custom-skills/develop-skills-in-multiple-languages.html" rel="nofollow noopener" target="_blank">Amazon, limbile Alexa</a>.</p>
`,
  },
  {
    slug: "mesaj-out-of-office",
    titlu: "Mesaj out of office: 6 modele în română și engleză, plus cum îl pui",
    descriere: "Modele gata de copiat pentru concediu, sărbători și absențe lungi. Și pașii pentru Outlook, Gmail și iCloud, cu numele butoanelor în română.",
    cuvant: "mesaj out of office",
    data: "2026-12-26T14:20",
    minute: 5,
    pescurt: "Un mesaj out of office bun spune trei lucruri: până când lipsești, cine te înlocuiește și când răspunzi. Atât. Mai jos ai șase modele de copiat, trei minute de pași pentru Outlook și Gmail și două greșeli pe care le plătești când te întorci.",
    corp: `
<h2>Ce trebuie să scrie în el</h2>
<ul>
<li><strong>Perioada</strong>, cu date. „Săptămâna viitoare” nu ajută pe nimeni care citește lunea.</li>
<li><strong>Cine rezolvă în locul tău</strong>, cu un nume și o adresă. Întreabă-l înainte, nu după.</li>
<li><strong>Când răspunzi.</strong> Dacă te întorci luni cu două sute de mailuri, scrie miercuri.</li>
</ul>
<p>Nu trebuie să spui unde pleci. „Sunt la mare două săptămâni” e simpatic pentru colegi și prea mult pentru un necunoscut care îți știe adresa.</p>

<h2>Șase modele de copiat</h2>
<p>Schimbă ce e între paranteze drepte și ești gata.</p>
<div data-w="m_o_concediu"></div>
<div data-w="m_o_scurt"></div>
<div data-w="m_o_sarbatori"></div>
<div data-w="m_o_maternitate"></div>
<div data-w="m_o_engleza"></div>
<div data-w="m_o_doua"></div>

<h2>Cum îl pui în Outlook</h2>
<h3>Outlook nou și Outlook pe web</h3>
<ol>
<li>Deschizi setările: în Outlook nou din <strong>Vizualizare</strong>, apoi <strong>Vizualizați setările</strong>; pe web, din rotița de sus.</li>
<li>Mergi la <strong>Conturi</strong> (pe web scrie <strong>Cont</strong>), apoi <strong>Răspunsuri automate</strong>.</li>
<li>Pornești comutatorul și bifezi <strong>Trimiteți răspunsuri numai într-un anumit interval de timp</strong>. Pui data de început și de sfârșit.</li>
<li>Lipești mesajul și apeși <strong>Salvați</strong>.</li>
</ol>
<h3>Outlook clasic, pe Windows</h3>
<ol>
<li><strong>Fișier</strong>, apoi <strong>Răspunsuri automate</strong>.</li>
<li>Alegi <strong>Se trimit răspunsuri automate</strong> și intervalul.</li>
<li>Scrii mesajul în fila <strong>În Organizație</strong>, pentru colegi, și în <strong>În afara organizației</strong>, pentru restul lumii. Pot fi diferite, și e bine să fie.</li>
</ol>
<p>Nu vezi butonul „Răspunsuri automate”? De obicei înseamnă că adresa ta e Gmail, Yahoo sau alt cont adăugat în Outlook. Microsoft scrie că la acestea funcția nu merge. Pune răspunsul direct din Gmail, ca mai jos.</p>

<h2>Cum îl pui în Gmail</h2>
<table>
<tr><th>De unde</th><th>Pașii</th></tr>
<tr><td>Calculator</td><td>Setări, Vezi toate setările, fila Generale, jos la Răspuns automat</td></tr>
<tr><td>Android</td><td>Aplicația Gmail, Meniu, Setări, contul tău, Răspuns automat</td></tr>
<tr><td>iPhone</td><td>Aplicația Gmail, Meniu, Setări, Răspuns automat (la „Scrie și răspunde”)</td></tr>
</table>
<p>Pornește la ora 00:00 în prima zi și se oprește singur la 23:59 în ultima. Un om primește răspunsul de obicei o dată, iar dacă îți scrie din nou după patru zile, îl primește iar. La spam și la listele de abonați nu răspunde.</p>

<h2>Și în Mail, de la Apple</h2>
<p>Dacă ai adresă iCloud, îl pui din browser, pe icloud.com/mail: butonul de configurări de deasupra listei de căsuțe, apoi <strong>Răspuns automat</strong>. Cine îți scrie de mai multe ori primește cel mult un răspuns pe zi.</p>

<h2>Două greșeli care se simt la întoarcere</h2>
<ol>
<li><strong>Îl lași fără dată de sfârșit.</strong> Te întorci, răspunzi la mailuri, iar clientul primește în continuare „sunt în concediu”. Pune mereu intervalul.</li>
<li><strong>Răspunzi automat la toată lumea.</strong> În Outlook, mesajul pentru cei din afara firmei ajunge și la reclame, și la spam, adică le confirmi că adresa e vie. Dacă poți, bifează <strong>Trimiteți răspunsuri numai persoanelor de contact</strong>.</li>
</ol>

<h2>Dacă vrei să-l scrie altcineva</h2>
<p>Îi zici lui <a href="/">Fulger</a> cum îți vine: „plec pe 27, mă întorc pe 7, mă ține locul Ana, fă-l și în engleză”. Îți dă textul gata, tu îl copiezi în Outlook sau în Gmail. Răspunsul automat nu îl poate porni el în locul tău, pentru asta ai pașii de mai sus.</p>
<p>Cât ești plecat, îl poți întreba dacă a venit ceva important pe mail, fără să mai deschizi căsuța. Iar pentru celelalte mailuri, cele pe care le scrii tu, avem <a href="/blog/email-formal">șase modele de email formal</a>.</p>

<p class="nota">Surse, citite pe 26 decembrie 2026: <a href="https://support.microsoft.com/ro-ro/office/9742f476-5348-4f9f-997f-5e208513bd67" rel="nofollow noopener" target="_blank">Microsoft, răspunsuri automate în Outlook</a>, <a href="https://support.google.com/mail/answer/25922?hl=ro" rel="nofollow noopener" target="_blank">Google, răspuns automat în Gmail</a>, <a href="https://support.apple.com/ro-ro/guide/icloud/mm6b1a04d1/icloud" rel="nofollow noopener" target="_blank">Apple, răspuns automat în iCloud Mail</a>.</p>
`,
  },
  {
    slug: "gemini-in-romana",
    titlu: "Gemini în română: ce merge, ce e gratis și când alegi ChatGPT",
    descriere: "Gemini vorbește românește, dar nu peste tot la fel. Ce primești fără bani, cât costă abonamentele în lei și în ce situații e mai potrivit altceva.",
    cuvant: "gemini in romana",
    data: "2026-12-26T14:40",
    minute: 5,
    pescurt: "Da, Gemini merge în română, pe site și în aplicația de telefon, și îl poți folosi fără să plătești. Pe telefon, în română nu răspunde la „Hey Google” și nu face toate acțiunile. Abonamentele încep de la 26,99 lei pe lună. E bun mai ales dacă trăiești oricum în Gmail, Documente și Android.",
    corp: `
<h2>Cum îl pui pe română</h2>
<p>De cele mai multe ori n-ai ce să pui. Intri pe gemini.google.com cu contul tău Google și îi scrii românește. Meniurile iau limba browserului sau a telefonului, iar răspunsul vine în limba în care ai scris tu.</p>
<p>Dacă îți răspunde în engleză, scrie-i „răspunde-mi în română”. Dacă butoanele sunt în engleză, schimbi limba din setările browserului sau ale telefonului, nu din Gemini.</p>

<h2>Ce merge și ce nu, în română</h2>
<table>
<tr><th>Ce vrei să faci</th><th>În română?</th></tr>
<tr><td>Să-i scrii, pe site sau în aplicație</td><td>Da</td></tr>
<tr><td>Să-i zici „Hey Google” din cealaltă cameră</td><td>Nu</td></tr>
<tr><td>Să-i ceri acțiuni pe telefon</td><td>Doar o parte</td></tr>
<tr><td>Să vorbești cu el prin voce, în Gemini Live</td><td>Google nu publică o listă de limbi; încearcă pe telefonul tău</td></tr>
<tr><td>Să-l folosești pe boxele Google din casă</td><td>Nu, româna nu e pe listă</td></tr>
</table>
<p>Rândurile cu „nu” vin din paginile de ajutor Google, nu din impresii. Se mai schimbă, așa că am pus sursele la final.</p>

<h2>Ce primești fără bani și cât costă restul</h2>
<table>
<tr><th>Plan</th><th>Pe lună</th><th>Pe scurt</th></tr>
<tr><td>Fără abonament</td><td>0 lei</td><td>Chat, imagini, Deep Research și Gemini Live, cu limită de folosire</td></tr>
<tr><td>Google AI Plus</td><td>26,99 lei</td><td>De două ori mai mult decât fără abonament</td></tr>
<tr><td>Google AI Pro</td><td>109,99 lei</td><td>De patru ori mai mult</td></tr>
<tr><td>Google AI Ultra</td><td>de la 499,99 lei</td><td>Pentru cine lucrează cu el toată ziua</td></tr>
</table>
<p>Google nu spune câte mesaje ai voie. Limita ține de cât de greu e ce îi ceri și se reface la cinci ore, până atingi și o limită pe săptămână. La întrebări obișnuite s-ar putea să n-o simți. La poze multe și la documente lungi, da.</p>
<p>Ești student? În septembrie, Google a anunțat 12 luni de AI Plus fără cost pentru studenții din România. În anunț n-am găsit până când te poți înscrie, așa că verifică pe pagina lor înainte să te bazezi pe asta.</p>

<h2>Gemini sau ChatGPT: care e mai bun?</h2>
<p>Depinde ce faci cu el. Amândouă știu română și amândouă au variantă fără bani.</p>
<ul>
<li><strong>Gemini</strong>, dacă ai totul la Google: mailul, documentele, telefonul cu Android. Acolo se leagă cel mai firesc.</li>
<li><strong>ChatGPT</strong>, dacă vrei un chat separat, în care îți ții conversațiile și proiectele. Cum se descurcă cu româna am scris <a href="/blog/chatgpt-in-romana">aici</a>, iar ce primești fără să plătești, <a href="/blog/chat-gpt-gratis">aici</a>.</li>
</ul>
<p>Ai un mod simplu să afli singur. Ia trei lucruri pe care chiar le ai de făcut săptămâna asta: un mail de scris, o factură de înțeles, o rețetă din ce e în frigider. Dă-le la amândoi, cu aceleași cuvinte. Îl păstrezi pe cel ale cărui răspunsuri le poți folosi fără să le rescrii.</p>

<h2>Înainte să-i dai documente</h2>
<p>Google scrie clar că o parte din conversații sunt citite de oameni, ca să îmbunătățească serviciul, iar acelea pot fi păstrate până la trei ani. Istoricul se șterge singur după 18 luni, dacă nu schimbi tu.</p>
<p>Ce poți face, în două minute: din setările de activitate alegi o perioadă mai scurtă sau oprești istoricul, iar pentru ceva delicat folosești conversația temporară. Și, orice AI ai folosi, taie din poză CNP-ul și contul din bancă.</p>

<h2>Unde intrăm noi în poveste</h2>
<p>Gemini e un chat foarte capabil: îl deschizi, îl întrebi, îl închizi. <a href="/">Fulger</a> l-am făcut pentru partea cealaltă, când ai nevoie ca cineva să țină minte și să te caute el. Îi spui „în fiecare zi la opt, amintește-mi pastila” și îți scrie la opt. Îl suni și vorbiți românește. Îi dictezi un mail și pleacă după ce apeși tu Trimite.</p>
<p>Ce nu face Fulger: nu desenează imagini și nu îți umblă prin setările telefonului. Dacă de asta ai nevoie, Gemini e alegerea potrivită. Dacă nu ești sigur ce cauți, <a href="/blog/asistent-ai-personal">articolul despre asistenți</a> te ajută să alegi.</p>

<p class="nota">Surse, citite pe 26 decembrie 2026: <a href="https://support.google.com/gemini/answer/14579026?hl=ro" rel="nofollow noopener" target="_blank">Google, limbile aplicației Gemini</a>, <a href="https://support.google.com/gemini/answer/13575153?hl=ro" rel="nofollow noopener" target="_blank">limbile Gemini pe web</a>, <a href="https://gemini.google/subscriptions/?hl=ro" rel="nofollow noopener" target="_blank">abonamente și prețuri</a>, <a href="https://support.google.com/gemini/answer/16275805?hl=ro" rel="nofollow noopener" target="_blank">limitele de folosire</a>, <a href="https://support.google.com/gemini/answer/13594961?hl=ro" rel="nofollow noopener" target="_blank">confidențialitatea în Gemini</a>, <a href="https://support.google.com/googlenest/answer/7550584?hl=ro" rel="nofollow noopener" target="_blank">limbile boxelor Google</a>, <a href="https://blog.google/intl/ro-ro/produse/anul-scolar-studentesc-incepe-cu-12-luni-gratuite-de-google-ai-plus/" rel="nofollow noopener" target="_blank">oferta pentru studenți</a>.</p>
`,
  },
];
