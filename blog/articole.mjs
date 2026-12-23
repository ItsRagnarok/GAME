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
<p>Dacă te întrebi ce altceva poate face un asistent într-o zi obișnuită, am scris <a href="/blog/asistent-ai-personal">aici</a>.</p>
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
<tr><td>Gemini, pe telefon</td><td>Da, cu limite</td><td>Google scrie că în română nu merge „Hey Google” și nici unele acțiuni.</td></tr>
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
];
